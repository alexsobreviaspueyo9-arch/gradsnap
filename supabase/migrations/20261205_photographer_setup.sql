-- ─────────────────────────────────────────────
-- PHOTOGRAPHER SETUP GATE (2026-12-05). Idempotent. Run by hand.
-- A photographer can't be booked until their profile is complete. The source
-- of truth is is_setup_complete() (computed from real data, never stale);
-- book_slot and the public listings call it inline. photographer_profiles.
-- setup_complete is a cached copy for cheap reads, kept in sync by the app
-- (refresh_setup_complete) and backfilled here.
-- NOTE: payout is a *recommended* step and is NOT required here (payments are
-- off). When payments launch, add the payout condition to is_setup_complete.
-- ─────────────────────────────────────────────

alter table public.photographer_profiles
  add column if not exists setup_complete boolean not null default false;

-- The 8 required steps: name, photo, city, style, bio, open availability,
-- a price or package, and 3 portfolio photos. Grandfather clause: a photographer
-- who already has a non-cancelled booking stays bookable even if "incomplete",
-- so the gate never hides an established account.
create or replace function public.is_setup_complete(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    (
      nullif(btrim(coalesce(pp.display_name, '')), '') is not null
      and pp.avatar_url is not null
      and nullif(btrim(coalesce(pp.city, '')), '') is not null
      and pp.specialty is not null
      and nullif(btrim(coalesce(pp.bio, '')), '') is not null
      and (
        exists (
          select 1 from public.availability_slots s
          where s.photographer_id = pp.id and not s.is_booked
            and s.date >= (now() at time zone 'America/New_York')::date
        )
        or (pp.weekly_availability is not null
            and pp.weekly_availability <> '[]'::jsonb
            and pp.weekly_availability <> '{}'::jsonb
            and pp.weekly_availability <> 'null'::jsonb)
      )
      and (pp.base_price is not null
           or exists (select 1 from public.photographer_packages pk where pk.photographer_id = pp.id))
      and (select count(*) from public.portfolio_photos ph where ph.photographer_id = pp.id) >= 3
    )
    or exists (
      select 1 from public.availability_slots s
      join public.bookings b on b.slot_id = s.id
      where s.photographer_id = pp.id and b.status <> 'cancelled'
    )
  from public.photographer_profiles pp
  where pp.id = p_id
$$;
revoke all on function public.is_setup_complete(uuid) from public, anon, authenticated;
grant execute on function public.is_setup_complete(uuid) to anon, authenticated;

-- Cache refresher the app calls after profile/portfolio/calendar/pricing edits.
create or replace function public.refresh_setup_complete(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_done boolean;
begin
  if not exists (select 1 from public.photographer_profiles where id = p_id and user_id = auth.uid()) then
    return false; -- only the owner may refresh their own flag
  end if;
  v_done := public.is_setup_complete(p_id);
  update public.photographer_profiles set setup_complete = v_done where id = p_id;
  return v_done;
end $$;
revoke all on function public.refresh_setup_complete(uuid) from public, anon, authenticated;
grant execute on function public.refresh_setup_complete(uuid) to authenticated;

-- Keep the cached column in sync with is_setup_complete() so the authenticated
-- client search can filter cheaply. Triggers fire on every table that feeds a
-- setup step, so no app wiring is needed.
create or replace function public.sync_setup_complete_self()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.photographer_profiles
    set setup_complete = public.is_setup_complete(new.id)
    where id = new.id
      and setup_complete is distinct from public.is_setup_complete(new.id);
  return null;
end $$;

create or replace function public.sync_setup_complete_child()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_pid uuid := coalesce(new.photographer_id, old.photographer_id);
begin
  if v_pid is not null then
    update public.photographer_profiles
      set setup_complete = public.is_setup_complete(v_pid)
      where id = v_pid and setup_complete is distinct from public.is_setup_complete(v_pid);
  end if;
  return null;
end $$;

drop trigger if exists sync_setup_complete_profiles on public.photographer_profiles;
create trigger sync_setup_complete_profiles
  after insert or update on public.photographer_profiles
  for each row when (pg_trigger_depth() = 0)
  execute function public.sync_setup_complete_self();

drop trigger if exists sync_setup_complete_photos on public.portfolio_photos;
create trigger sync_setup_complete_photos
  after insert or update or delete on public.portfolio_photos
  for each row execute function public.sync_setup_complete_child();

drop trigger if exists sync_setup_complete_slots on public.availability_slots;
create trigger sync_setup_complete_slots
  after insert or update or delete on public.availability_slots
  for each row execute function public.sync_setup_complete_child();

drop trigger if exists sync_setup_complete_packages on public.photographer_packages;
create trigger sync_setup_complete_packages
  after insert or update or delete on public.photographer_packages
  for each row execute function public.sync_setup_complete_child();

-- Backfill the cache (is_setup_complete already grandfathers real-booking ones).
update public.photographer_profiles pp set setup_complete = public.is_setup_complete(pp.id);

-- Booking gate: block book_slot for an incomplete photographer.
create or replace function public.book_slot(
  p_slot_id uuid, p_occurrence_start timestamptz, p_ref_code text default null
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_slot     public.availability_slots%rowtype;
  v_booking  public.bookings%rowtype;
  v_source   text := 'marketplace';
  v_listed   boolean;
  v_notice   integer;
  v_window   integer;
  v_buffer   integer;
  v_max      integer;
  v_duration interval;
  v_start    timestamptz;
  v_end      timestamptz;
  v_today    date;
  v_day      date;
  v_count    integer;
begin
  if auth.uid() is null then raise exception 'You must be signed in to book a slot.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then
    raise exception 'Only client accounts can book sessions.';
  end if;

  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;
  if p_occurrence_start <= now() then raise exception 'This time has already passed.'; end if;

  perform pg_advisory_xact_lock(hashtext(v_slot.photographer_id::text));

  if not public.is_setup_complete(v_slot.photographer_id) then
    raise exception 'This photographer is still setting up and can''t take bookings yet.';
  end if;

  select coalesce(pp.listed, true),
         coalesce(ps.min_notice_hours, 24),
         coalesce(ps.booking_window_days, 90),
         coalesce(ps.buffer_minutes, 0),
         ps.max_sessions_per_day
    into v_listed, v_notice, v_window, v_buffer, v_max
  from public.photographer_profiles pp
  left join public.photographer_settings ps on ps.photographer_id = pp.id
  where pp.id = v_slot.photographer_id;

  if not coalesce(v_listed, true) then
    raise exception 'This photographer is not accepting new bookings right now.';
  end if;

  if p_occurrence_start < now() + make_interval(hours => v_notice) then
    raise exception 'This photographer needs more notice. Please pick a later time.';
  end if;

  v_today := (now() at time zone 'America/New_York')::date;
  v_day   := (p_occurrence_start at time zone 'America/New_York')::date;
  if v_day > v_today + v_window then
    raise exception 'This time is too far out. Please pick an earlier date.';
  end if;

  v_duration := v_slot.end_time - v_slot.start_time;
  v_start := p_occurrence_start;
  v_end   := p_occurrence_start + v_duration;

  if v_buffer > 0 and exists (
    select 1
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    where s.photographer_id = v_slot.photographer_id
      and b.status in ('pending', 'confirmed')
      and b.occurrence_start is not null
      and tstzrange(
            b.occurrence_start - make_interval(mins => v_buffer),
            b.occurrence_start + (s.end_time - s.start_time) + make_interval(mins => v_buffer),
            '[]'
          ) && tstzrange(v_start, v_end, '[]')
  ) then
    raise exception 'This time is too close to another session. Please pick another time.';
  end if;

  if v_max is not null then
    select count(*) into v_count
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    where s.photographer_id = v_slot.photographer_id
      and b.status in ('pending', 'confirmed')
      and b.occurrence_start is not null
      and (b.occurrence_start at time zone 'America/New_York')::date = v_day;
    if v_count >= v_max then
      raise exception 'This photographer is fully booked that day. Please pick another date.';
    end if;
  end if;

  if v_slot.rrule is null then
    if v_slot.is_booked then raise exception 'This slot has already been booked.'; end if;
    update public.availability_slots set is_booked = true where id = p_slot_id;
  elsif exists (
    select 1 from public.bookings
    where slot_id = p_slot_id and occurrence_start = p_occurrence_start and status <> 'cancelled'
  ) then
    raise exception 'This time has already been booked.';
  end if;

  if p_ref_code is not null and exists (
    select 1 from public.photographer_profiles
    where id = v_slot.photographer_id and ref_code = p_ref_code
  ) then
    v_source := 'photographer_link';
  end if;

  insert into public.bookings (slot_id, client_id, status, source, occurrence_start)
  values (p_slot_id, auth.uid(), 'pending', v_source, p_occurrence_start)
  returning * into v_booking;
  return v_booking;
end $$;
revoke all on function public.book_slot(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_slot(uuid, timestamptz, text) to authenticated;

-- Listings: hide incomplete photographers from guests.
create or replace function public.public_photographers(p_id uuid default null)
returns table (
  id uuid, display_name text, bio text, city text, specialty text, specialty_other text,
  base_price numeric, price_max numeric, session_duration_minutes integer,
  instagram_url text, social_links jsonb, weekly_availability jsonb
)
language sql stable security definer set search_path = '' as $$
  select pp.id, pp.display_name, pp.bio, pp.city, pp.specialty, pp.specialty_other,
         pp.base_price, pp.price_max, pp.session_duration_minutes,
         pp.instagram_url, pp.social_links, pp.weekly_availability
  from public.photographer_profiles pp
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and (p_id is null or pp.id = p_id)
  order by pp.display_name nulls last, pp.id
  limit 200
$$;

create or replace function public.public_open_slots(p_photographer_id uuid default null)
returns table (id uuid, photographer_id uuid, date date, start_time time, end_time time)
language sql stable security definer set search_path = '' as $$
  select s.id, s.photographer_id, s.date, s.start_time, s.end_time
  from public.availability_slots s
  join public.photographer_profiles pp on pp.id = s.photographer_id
  left join public.photographer_settings ps on ps.photographer_id = pp.id
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and not s.is_booked
    and (p_photographer_id is null or s.photographer_id = p_photographer_id)
    and s.date + s.start_time
        > (now() at time zone 'America/New_York') + make_interval(hours => coalesce(ps.min_notice_hours, 24))
    and s.date <= (now() at time zone 'America/New_York')::date + coalesce(ps.booking_window_days, 90)
  order by s.date, s.start_time
  limit 2000
$$;

create or replace function public.public_photographer_cards()
returns table (
  photographer_id uuid, cover_image_url text, rating_avg numeric, review_count integer,
  response_hours numeric, min_package_price numeric, photo_spots text[]
)
language sql stable security definer set search_path = '' as $$
  select
    pp.id,
    (select ph.image_url from public.portfolio_photos ph
     where ph.photographer_id = pp.id order by ph.sort_order, ph.id limit 1),
    (select round(avg(r.rating)::numeric, 1) from public.reviews r
     where r.photographer_id = pp.id and r.removed_at is null),
    (select count(*)::integer from public.reviews r
     where r.photographer_id = pp.id and r.removed_at is null),
    (select case when count(*) >= 3 then round(
       (percentile_cont(0.5) within group (
         order by extract(epoch from (b.responded_at - b.created_at)) / 3600))::numeric, 1) end
     from public.bookings b
     join public.availability_slots s on s.id = b.slot_id
     where s.photographer_id = pp.id and b.responded_at is not null
       and b.created_at > now() - interval '90 days'),
    (select min(pk.price) from public.photographer_packages pk where pk.photographer_id = pp.id),
    pp.photo_spots
  from public.photographer_profiles pp
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
  limit 200
$$;
