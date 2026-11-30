-- ─────────────────────────────────────────────
-- SETTINGS v2 (2026-12-01) — idempotent. Run by hand.
-- Extends notification_prefs, adds photographer_settings (booking preferences +
-- privacy) and data_export_requests (+ private exports bucket). `listed` stays
-- on photographer_profiles (already there; the public_* RPCs filter it).
-- ─────────────────────────────────────────────

-- More email channels (default on).
alter table public.notification_prefs
  add column if not exists email_new_message boolean not null default true,
  add column if not exists email_reminders   boolean not null default true;

-- Booking preferences + privacy, one row per photographer.
create table if not exists public.photographer_settings (
  photographer_id     uuid primary key references public.photographer_profiles(id) on delete cascade,
  resume_on           date,
  min_notice_hours    integer not null default 24 check (min_notice_hours in (0, 12, 24, 48, 72, 168)),
  booking_window_days integer not null default 90 check (booking_window_days in (30, 60, 90, 180)),
  buffer_minutes      integer not null default 0  check (buffer_minutes in (0, 15, 30, 60)),
  max_sessions_per_day integer check (max_sessions_per_day between 1 and 10),
  search_indexing     boolean not null default true,
  show_last_name      boolean not null default false,
  analytics_opt_out   boolean not null default false,
  updated_at          timestamptz not null default now()
);
alter table public.photographer_settings enable row level security;

drop policy if exists "Photographer reads own settings" on public.photographer_settings;
create policy "Photographer reads own settings" on public.photographer_settings
  for select to authenticated using (
    exists (select 1 from public.photographer_profiles p
            where p.id = photographer_settings.photographer_id and p.user_id = auth.uid())
  );
drop policy if exists "Photographer writes own settings" on public.photographer_settings;
create policy "Photographer writes own settings" on public.photographer_settings
  for all to authenticated using (
    exists (select 1 from public.photographer_profiles p
            where p.id = photographer_settings.photographer_id and p.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.photographer_profiles p
            where p.id = photographer_settings.photographer_id and p.user_id = auth.uid())
  );

-- Data export requests.
create table if not exists public.data_export_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  status       text not null default 'pending'
                 check (status in ('pending', 'ready', 'failed', 'expired')),
  file_path    text,
  requested_at timestamptz not null default now(),
  ready_at     timestamptz,
  expires_at   timestamptz
);
create index if not exists data_export_requests_user_idx
  on public.data_export_requests (user_id, requested_at desc);
alter table public.data_export_requests enable row level security;

drop policy if exists "Users read their export requests" on public.data_export_requests;
create policy "Users read their export requests" on public.data_export_requests
  for select to authenticated using (user_id = auth.uid());
-- Inserts/updates happen via the service role (the export job).

-- Private exports bucket (downloads via signed URLs only).
insert into storage.buckets (id, name, public)
values ('exports', 'exports', false)
on conflict (id) do nothing;

-- Auto-resume: the daily reminders cron can flip listed back on when the date
-- arrives (enforced in app code too).
create or replace function public.resume_due_photographers()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  with resumed as (
    update public.photographer_settings s
      set resume_on = null, updated_at = now()
      from public.photographer_profiles p
      where p.id = s.photographer_id
        and s.resume_on is not null
        and s.resume_on <= (now() at time zone 'America/New_York')::date
      returning p.id
  )
  update public.photographer_profiles p set listed = true
    from resumed r where p.id = r.id;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.resume_due_photographers() from public, anon, authenticated;
