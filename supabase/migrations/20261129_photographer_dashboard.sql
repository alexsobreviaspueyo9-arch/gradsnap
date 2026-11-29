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
