-- ─────────────────────────────────────────────
-- book_slot: respect active holds (2026-12-08). Idempotent. Run by hand.
-- A slot held by another client can't be booked through the direct book_slot
-- path either, so a hold (from the calendar reserve flow) and a direct booking
-- can never collide. Only the held-by-other guard is new vs 20261205.
-- ─────────────────────────────────────────────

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

  -- NEW: a live hold by someone else blocks a direct booking too.
  if v_slot.held_until is not null and v_slot.held_until > now() and v_slot.held_by <> auth.uid() then
    raise exception 'Someone else is reserving this slot right now. Try another time.';
  end if;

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

-- Client calendar feed gains the recurrence fields so the UI can expand rrule
-- slots into their occurrences (FullCalendar rrulePlugin), like the photographer
-- calendar. Return type changes, so drop + recreate + re-grant.
drop function if exists public.client_calendar_slots();
create function public.client_calendar_slots()
returns table (
  slot_id uuid, photographer_id uuid, photographer_name text, specialty text, bio text,
  avatar_url text, instagram_url text, tiktok_url text,
  slot_date date, start_time time, end_time time, place_name text,
  base_price numeric, status text,
  rrule text, starts_at timestamptz, ends_at timestamptz, exdates text[]
)
language sql stable security definer set search_path = '' as $$
  select s.id, pp.id, pp.display_name, pp.specialty, pp.bio, pp.avatar_url,
         pp.instagram_url, pp.tiktok_url,
         s.date, s.start_time, s.end_time, s.place_name, pp.base_price,
         case
           when s.is_booked then 'booked'
           when s.held_until is not null and s.held_until > now() then 'held'
           else 'open'
         end,
         s.rrule, s.starts_at, s.ends_at, s.exdates
  from public.availability_slots s
  join public.photographer_profiles pp on pp.id = s.photographer_id
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and s.date >= (now() at time zone 'America/New_York')::date
    and s.date <= (now() at time zone 'America/New_York')::date + 90
  order by s.date, s.start_time
  limit 3000
$$;
revoke all on function public.client_calendar_slots() from public, anon, authenticated;
grant execute on function public.client_calendar_slots() to authenticated;

-- book_held_slot gains an explicit occurrence_start (for recurring slots). When
-- null it falls back to the slot's base date (single slots). Idempotency keys on
-- the occurrence so two occurrences of one recurring slot are distinct bookings.
-- Drop the 3-arg version first so there is no ambiguous overload.
drop function if exists public.book_held_slot(uuid, uuid, text);
create or replace function public.book_held_slot(
  p_slot_id uuid, p_client_id uuid, p_ref_code text default null, p_occurrence_start timestamptz default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_slot    public.availability_slots%rowtype;
  v_existing uuid;
  v_booking uuid;
  v_source  text := 'marketplace';
  v_price   numeric;
  v_gross   integer;
  v_fee     integer;
  v_plat    integer;
  v_start   timestamptz;
begin
  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;

  v_start := coalesce(p_occurrence_start, (v_slot.date + v_slot.start_time) at time zone 'America/New_York');

  select id into v_existing from public.bookings
    where slot_id = p_slot_id and client_id = p_client_id and status <> 'cancelled'
      and (occurrence_start = v_start or (occurrence_start is null and p_occurrence_start is null))
    limit 1;
  if v_existing is not null then return v_existing; end if;

  -- A non-recurring slot can only be booked once.
  if v_slot.rrule is null and v_slot.is_booked then
    raise exception 'This slot has already been booked.';
  end if;
  if not public.is_setup_complete(v_slot.photographer_id) then
    raise exception 'This photographer is not taking bookings yet.';
  end if;

  if p_ref_code is not null and exists (
    select 1 from public.photographer_profiles
    where id = v_slot.photographer_id and ref_code = p_ref_code
  ) then
    v_source := 'photographer_link';
  end if;

  -- Single slots flip is_booked + clear the hold; recurring slots stay open for
  -- other occurrences (the hold, if any, is cleared).
  if v_slot.rrule is null then
    update public.availability_slots set is_booked = true, held_by = null, held_until = null
      where id = p_slot_id;
  else
    update public.availability_slots set held_by = null, held_until = null where id = p_slot_id;
  end if;

  insert into public.bookings (slot_id, client_id, status, payment_status, source, occurrence_start)
  values (p_slot_id, p_client_id, 'confirmed', 'paid', v_source, v_start)
  returning id into v_booking;

  v_price := coalesce((select base_price from public.photographer_profiles where id = v_slot.photographer_id), 0);
  v_gross := round(v_price * 100);
  v_fee   := greatest(round(v_gross * 0.06), 600);
  v_plat  := round(v_gross * 0.15);
  insert into public.payout_ledger
    (booking_id, photographer_id, gross_cents, client_fee_cents, platform_fee_cents, net_cents, status)
  values (v_booking, v_slot.photographer_id, v_gross, v_fee, v_plat, v_gross - v_plat, 'pending');

  return v_booking;
end $$;
revoke all on function public.book_held_slot(uuid, uuid, text, timestamptz) from public, anon, authenticated;
