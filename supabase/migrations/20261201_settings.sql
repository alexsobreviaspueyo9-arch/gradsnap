-- ─────────────────────────────────────────────
-- PHOTOGRAPHER SETTINGS (2026-12-01) — idempotent. Run by hand.
-- Notification prefs + a "listed" visibility flag; the listing RPCs honor it.
-- ─────────────────────────────────────────────

alter table public.photographer_profiles
  add column if not exists listed boolean not null default true;

create table if not exists public.notification_prefs (
  user_id            uuid primary key references public.profiles(id) on delete cascade,
  email_new_booking  boolean not null default true,
  email_announcements boolean not null default true,
  updated_at         timestamptz not null default now()
);
alter table public.notification_prefs enable row level security;

drop policy if exists "Users read their notification prefs" on public.notification_prefs;
create policy "Users read their notification prefs" on public.notification_prefs
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users write their notification prefs" on public.notification_prefs;
create policy "Users write their notification prefs" on public.notification_prefs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Listing RPCs: only show photographers who haven't paused bookings.
-- Drop first: `create or replace` can't change an existing function's return type.
drop function if exists public.public_photographers(uuid);
drop function if exists public.public_open_slots(uuid);
drop function if exists public.public_photographer_cards();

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
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and not s.is_booked
    and (p_photographer_id is null or s.photographer_id = p_photographer_id)
    and s.date + s.start_time > (now() at time zone 'America/New_York')
    and s.date <= (now() at time zone 'America/New_York')::date + 90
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
  limit 200
$$;

-- Re-grant: the drops above removed EXECUTE; guests (anon) call these to browse.
revoke all on function public.public_photographers(uuid) from public, anon, authenticated;
revoke all on function public.public_open_slots(uuid) from public, anon, authenticated;
revoke all on function public.public_photographer_cards() from public, anon, authenticated;
grant execute on function public.public_photographers(uuid) to anon, authenticated;
grant execute on function public.public_open_slots(uuid) to anon, authenticated;
grant execute on function public.public_photographer_cards() to anon, authenticated;
