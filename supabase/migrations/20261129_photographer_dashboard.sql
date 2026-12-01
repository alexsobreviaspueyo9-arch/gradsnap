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

-- ── COMMIT 3: notifications + booking trigger ───────────────────────────────

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text not null,
  link       text,
  source     text not null default 'system' check (source in ('system', 'admin')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;

-- Users read their own rows and may only touch read_at (guarded below). No
-- insert/delete policy: rows are created only through create_notification().
drop policy if exists "Users read their notifications" on public.notifications;
create policy "Users read their notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users mark their notifications read" on public.notifications;
create policy "Users mark their notifications read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Freeze every column except read_at on direct (non-service-role) updates.
create or replace function public.notifications_freeze_except_read_at()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.user_id := old.user_id; new.type := old.type; new.title := old.title;
    new.body := old.body; new.link := old.link; new.source := old.source;
    new.created_by := old.created_by; new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists notifications_freeze_except_read_at on public.notifications;
create trigger notifications_freeze_except_read_at before update on public.notifications
  for each row execute function public.notifications_freeze_except_read_at();

-- Only entry point for creating notifications (service_role / a future admin
-- tool, and the booking trigger). Not callable by clients directly.
create or replace function public.create_notification(
  p_user_id uuid, p_type text, p_title text, p_body text,
  p_link text default null, p_source text default 'system'
) returns public.notifications
language plpgsql security definer set search_path = '' as $$
declare v_row public.notifications;
begin
  insert into public.notifications (user_id, type, title, body, link, source, created_by)
  values (p_user_id, p_type, p_title, p_body, p_link, p_source,
          case when p_source = 'admin' then auth.uid() else null end)
  returning * into v_row;
  return v_row;
end $$;
revoke all on function public.create_notification(uuid, text, text, text, text, text)
  from public, anon, authenticated;

-- On booking: open the client+photographer conversation, post the client's first
-- message, and notify the photographer. SECURITY DEFINER + idempotent per booking.
create or replace function public.on_booking_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_slot               public.availability_slots%rowtype;
  v_photographer_user  uuid;
  v_photographer_first text;
  v_client_name        text;
  v_conv               public.conversations%rowtype;
  v_start              timestamptz;
  v_when               text;
  v_place              text;
begin
  select * into v_slot from public.availability_slots where id = new.slot_id;
  select user_id, coalesce(display_name, '') into v_photographer_user, v_photographer_first
    from public.photographer_profiles where id = v_slot.photographer_id;
  select coalesce(full_name, 'A client') into v_client_name
    from public.profiles where id = new.client_id;

  v_start := coalesce(new.occurrence_start,
                      (v_slot.date + v_slot.start_time) at time zone 'America/New_York');
  v_when  := to_char(v_start at time zone 'America/New_York', 'Dy, Mon FMDD "at" FMHH12:MI AM');
  v_place := coalesce(nullif(v_slot.place_name, ''), 'your session');
  v_photographer_first := split_part(v_photographer_first, ' ', 1);
  if coalesce(v_photographer_first, '') = '' then v_photographer_first := 'there'; end if;

  select * into v_conv from public.conversations
    where client_id = new.client_id and photographer_id = v_slot.photographer_id;
  if not found then
    insert into public.conversations (client_id, photographer_id, created_by)
      values (new.client_id, v_slot.photographer_id, new.client_id)
      on conflict (client_id, photographer_id) do nothing;
    select * into v_conv from public.conversations
      where client_id = new.client_id and photographer_id = v_slot.photographer_id;
  end if;

  if not exists (select 1 from public.booking_messages where booking_id = new.id) then
    insert into public.booking_messages (conversation_id, booking_id, sender_id, body)
    values (v_conv.id, new.id, new.client_id,
      'Hi ' || v_photographer_first || '! I just booked a photography session with you for '
        || v_when || ' at ' || v_place || '. Looking forward to it!');
  end if;

  perform public.create_notification(
    v_photographer_user, 'booking_created', 'New session booked',
    v_client_name || ' booked ' || v_when || ' at ' || v_place
      || '. Message them to finalize the details.',
    '/photographer/messages?conversation=' || v_conv.id::text, 'system');

  return new;
end $$;
drop trigger if exists on_booking_created on public.bookings;
create trigger on_booking_created after insert on public.bookings
  for each row execute function public.on_booking_created();

-- book_slot overload for booking a specific occurrence of a recurring slot.
-- Non-recurring slots keep using book_slot(uuid, text). Recurring slots are not
-- flagged is_booked (they have many occurrences); the occurrence is recorded on
-- the booking row instead.
create or replace function public.book_slot(
  p_slot_id uuid, p_occurrence_start timestamptz, p_ref_code text default null
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_slot    public.availability_slots%rowtype;
  v_booking public.bookings%rowtype;
  v_source  text := 'marketplace';
begin
  if auth.uid() is null then raise exception 'You must be signed in to book a slot.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then
    raise exception 'Only client accounts can book sessions.';
  end if;

  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;
  if p_occurrence_start <= now() then raise exception 'This time has already passed.'; end if;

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

-- Realtime for notifications.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;
