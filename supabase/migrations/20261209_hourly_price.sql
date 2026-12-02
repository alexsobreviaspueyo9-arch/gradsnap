-- ─────────────────────────────────────────────
-- PHOTOGRAPHER HOURLY PRICE (2026-12-09). Idempotent. Run by hand.
-- Additive: a new hourly_price column + exposing it on the two client-facing
-- RPCs. Sample photos reuse the existing portfolio_photos table + bucket
-- (publicly readable, owner-writable) — no new table. Nothing dropped/renamed.
-- ─────────────────────────────────────────────

alter table public.photographer_profiles
  add column if not exists hourly_price numeric;

-- Expose hourly_price to guests (photographer detail view). Return type changes,
-- so drop + recreate + re-grant.
drop function if exists public.public_photographers(uuid);
create function public.public_photographers(p_id uuid default null)
returns table (
  id uuid, display_name text, bio text, city text, specialty text, specialty_other text,
  base_price numeric, price_max numeric, hourly_price numeric, session_duration_minutes integer,
  instagram_url text, social_links jsonb, weekly_availability jsonb
)
language sql stable security definer set search_path = '' as $$
  select pp.id, pp.display_name, pp.bio, pp.city, pp.specialty, pp.specialty_other,
         pp.base_price, pp.price_max, pp.hourly_price, pp.session_duration_minutes,
         pp.instagram_url, pp.social_links, pp.weekly_availability
  from public.photographer_profiles pp
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and (p_id is null or pp.id = p_id)
  order by pp.display_name nulls last, pp.id
  limit 200
$$;
revoke all on function public.public_photographers(uuid) from public, anon, authenticated;
grant execute on function public.public_photographers(uuid) to anon, authenticated;

-- Expose hourly_price on the client calendar feed (session popover).
drop function if exists public.client_calendar_slots();
create function public.client_calendar_slots()
returns table (
  slot_id uuid, photographer_id uuid, photographer_name text, specialty text, bio text,
  avatar_url text, instagram_url text, tiktok_url text,
  slot_date date, start_time time, end_time time, place_name text,
  base_price numeric, hourly_price numeric, status text,
  rrule text, starts_at timestamptz, ends_at timestamptz, exdates text[]
)
language sql stable security definer set search_path = '' as $$
  select s.id, pp.id, pp.display_name, pp.specialty, pp.bio, pp.avatar_url,
         pp.instagram_url, pp.tiktok_url,
         s.date, s.start_time, s.end_time, s.place_name, pp.base_price, pp.hourly_price,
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
