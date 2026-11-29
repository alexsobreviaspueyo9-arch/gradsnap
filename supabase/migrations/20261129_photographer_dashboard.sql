-- ─────────────────────────────────────────────
-- PHOTOGRAPHER DASHBOARD (2026-11-29) — idempotent. Run by hand in the SQL Editor.
-- Built in commits; each section is safe to re-run.
-- ─────────────────────────────────────────────

-- ── COMMIT 1: profile fields + avatars bucket ───────────────────────────────

alter table public.photographer_profiles
  add column if not exists avatar_url  text,
  add column if not exists tiktok_url  text,
  add column if not exists website_url text;

-- Public-read avatars bucket; owners write only inside their own {uid}/ folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880,
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Avatars are public" on storage.objects;
create policy "Avatars are public" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "Users upload their own avatar" on storage.objects;
create policy "Users upload their own avatar" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update their own avatar" on storage.objects;
create policy "Users update their own avatar" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete their own avatar" on storage.objects;
create policy "Users delete their own avatar" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ── COMMIT 2: calendar — recurring slots + location ─────────────────────────
-- Extends availability_slots (keeps date/start_time/end_time for the existing
-- weekly-sync trigger and book_slot). starts_at/ends_at are the precise event
-- bounds; rrule + exdates make a slot recurring (occurrences expanded in app
-- code for the next 90 days with the `rrule` package). Booked occurrences live
-- in bookings.occurrence_start so one recurring slot holds many bookings.

alter table public.availability_slots
  add column if not exists starts_at     timestamptz,
  add column if not exists ends_at       timestamptz,
  add column if not exists rrule         text,
  add column if not exists exdates       timestamptz[] not null default '{}',
  add column if not exists place_id      text,
  add column if not exists place_name    text,
  add column if not exists place_address text,
  add column if not exists lat           double precision,
  add column if not exists lng           double precision;

alter table public.bookings
  add column if not exists occurrence_start timestamptz;
