-- ─────────────────────────────────────────────
-- HOURLY RATE (cents) + PORTFOLIO SERVER VALIDATION (2026-12-10). Idempotent.
-- Supersedes the earlier hourly_price (kept, unused) with an integer cents rate.
-- Additive: new column, bucket constraints, setup gate now keys on the rate.
-- Portfolio reuses the existing portfolio_photos table + portfolio-photos bucket.
-- ─────────────────────────────────────────────

alter table public.photographer_profiles
  add column if not exists hourly_rate_cents integer;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'photographer_profiles_hourly_rate_ck') then
    alter table public.photographer_profiles
      add constraint photographer_profiles_hourly_rate_ck
      check (hourly_rate_cents is null or (hourly_rate_cents > 0 and hourly_rate_cents <= 100000));
  end if;
end $$;

-- Backfill from any existing price (hourly_price dollars, else base_price).
update public.photographer_profiles
  set hourly_rate_cents = round(coalesce(hourly_price, base_price) * 100)
  where hourly_rate_cents is null
    and coalesce(hourly_price, base_price) is not null
    and round(coalesce(hourly_price, base_price) * 100) between 1 and 100000;

-- Server-side portfolio validation: only images, max 5 MB.
update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'portfolio-photos';

-- Setup gate: the pricing step is now "price per hour is set".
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
      and pp.hourly_rate_cents is not null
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

-- Expose hourly_rate_cents to guests (detail view).
drop function if exists public.public_photographers(uuid);
create function public.public_photographers(p_id uuid default null)
returns table (
  id uuid, display_name text, bio text, city text, specialty text, specialty_other text,
  base_price numeric, price_max numeric, hourly_price numeric, hourly_rate_cents integer,
  session_duration_minutes integer, instagram_url text, social_links jsonb, weekly_availability jsonb
)
language sql stable security definer set search_path = '' as $$
  select pp.id, pp.display_name, pp.bio, pp.city, pp.specialty, pp.specialty_other,
         pp.base_price, pp.price_max, pp.hourly_price, pp.hourly_rate_cents,
         pp.session_duration_minutes, pp.instagram_url, pp.social_links, pp.weekly_availability
  from public.photographer_profiles pp
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and (p_id is null or pp.id = p_id)
  order by pp.display_name nulls last, pp.id
  limit 200
$$;
revoke all on function public.public_photographers(uuid) from public, anon, authenticated;
grant execute on function public.public_photographers(uuid) to anon, authenticated;

-- Expose hourly_rate_cents on the client calendar feed (session popover).
drop function if exists public.client_calendar_slots();
create function public.client_calendar_slots()
returns table (
  slot_id uuid, photographer_id uuid, photographer_name text, specialty text, bio text,
  avatar_url text, instagram_url text, tiktok_url text,
  slot_date date, start_time time, end_time time, place_name text,
  base_price numeric, hourly_price numeric, hourly_rate_cents integer, status text,
  rrule text, starts_at timestamptz, ends_at timestamptz, exdates text[]
)
language sql stable security definer set search_path = '' as $$
  select s.id, pp.id, pp.display_name, pp.specialty, pp.bio, pp.avatar_url,
         pp.instagram_url, pp.tiktok_url,
         s.date, s.start_time, s.end_time, s.place_name, pp.base_price, pp.hourly_price, pp.hourly_rate_cents,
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

-- Booking price now derives from the hourly rate × the slot's duration (falls
-- back to base_price for any photographer without a rate). Same signature.
create or replace function public.book_held_slot(
  p_slot_id uuid, p_client_id uuid, p_ref_code text default null, p_occurrence_start timestamptz default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_slot    public.availability_slots%rowtype;
  v_existing uuid;
  v_booking uuid;
  v_source  text := 'marketplace';
  v_rate    integer;
  v_base    numeric;
  v_hours   numeric;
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

  if v_slot.rrule is null then
    update public.availability_slots set is_booked = true, held_by = null, held_until = null
      where id = p_slot_id;
  else
    update public.availability_slots set held_by = null, held_until = null where id = p_slot_id;
  end if;

  insert into public.bookings (slot_id, client_id, status, payment_status, source, occurrence_start)
  values (p_slot_id, p_client_id, 'confirmed', 'paid', v_source, v_start)
  returning id into v_booking;

  select hourly_rate_cents, base_price into v_rate, v_base
    from public.photographer_profiles where id = v_slot.photographer_id;
  v_hours := extract(epoch from (v_slot.end_time - v_slot.start_time)) / 3600;
  v_gross := round(coalesce(v_rate * v_hours, v_base * 100, 0));
  v_fee   := greatest(round(v_gross * 0.06), 600);
  v_plat  := round(v_gross * 0.15);
  insert into public.payout_ledger
    (booking_id, photographer_id, gross_cents, client_fee_cents, platform_fee_cents, net_cents, status)
  values (v_booking, v_slot.photographer_id, v_gross, v_fee, v_plat, v_gross - v_plat, 'pending');

  return v_booking;
end $$;
revoke all on function public.book_held_slot(uuid, uuid, text, timestamptz) from public, anon, authenticated;
