-- Recruiting agent, section 4: activation funnel (2026-12) — idempotent.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- The funnel stage (found -> first_booking) is DERIVED at read time from the
-- app's own tables (see src/lib/recruiting/activation.ts); nothing is stored
-- for it. The only new state is a task list the stuck-detector and the
-- zero-bookings alert write to. Admin-only (RLS on, no policies).

create table if not exists public.recruiting_tasks (
  id                       uuid primary key default gen_random_uuid(),
  lead_id                  uuid references public.leads(id) on delete cascade,
  photographer_profile_id  uuid references public.photographer_profiles(id) on delete cascade,
  kind                     text not null check (kind in ('stuck', 'zero_bookings')),
  detail                   text not null,
  resolved                 boolean not null default false,
  created_at               timestamptz not null default now()
);

-- One open task of a kind per lead / per photographer, so the daily run never
-- piles up duplicates.
create unique index if not exists recruiting_tasks_open_lead
  on public.recruiting_tasks (kind, lead_id) where not resolved and lead_id is not null;
create unique index if not exists recruiting_tasks_open_photog
  on public.recruiting_tasks (kind, photographer_profile_id)
  where not resolved and photographer_profile_id is not null;

alter table public.recruiting_tasks enable row level security;
revoke all on public.recruiting_tasks from anon, authenticated;
