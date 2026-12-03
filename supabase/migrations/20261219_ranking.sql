-- Slot-first ranking, step 1 (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- rank() lives in src/lib/ranking/score.ts (server-side). This adds the state it
-- reads: a versioned weights config, an events log (impression/click/booking)
-- that feeds the fairness signal, and a per-photographer admin override
-- (boost/pin/hidden). All admin-only; the override column is guard-locked so a
-- photographer can't boost or unhide themselves.

alter table public.photographer_profiles
  add column if not exists admin_override jsonb not null default '{}'::jsonb;

-- Block changes to admin_override from a normal browser session (service-role
-- client, used after requireAdmin(), bypasses this like the other guards).
create or replace function public.lock_admin_override()
returns trigger language plpgsql as $$
begin
  if new.admin_override is distinct from old.admin_override
     and current_user in ('authenticated', 'anon') then
    raise exception 'admin_override is admin-only';
  end if;
  return new;
end $$;

drop trigger if exists lock_admin_override on public.photographer_profiles;
create trigger lock_admin_override
  before update on public.photographer_profiles
  for each row execute function public.lock_admin_override();

-- Versioned weights. Each Save writes a new row; Revert just points reads at an
-- earlier version (highest version wins unless the reader asks for one).
create table if not exists public.ranking_config (
  id          uuid primary key default gen_random_uuid(),
  weights     jsonb not null,
  version     integer not null,
  updated_by  uuid,
  created_at  timestamptz not null default now()
);
create unique index if not exists ranking_config_version_idx on public.ranking_config (version);

alter table public.ranking_config enable row level security;
revoke all on public.ranking_config from anon, authenticated;

-- Exposure log. Fairness = fewer recent impressions ranks higher.
create table if not exists public.ranking_events (
  id              uuid primary key default gen_random_uuid(),
  photographer_id uuid references public.photographer_profiles(id) on delete cascade,
  event           text not null check (event in ('impression', 'click', 'booking')),
  position        integer,
  config_version  integer,
  created_at      timestamptz not null default now()
);
create index if not exists ranking_events_photographer_idx on public.ranking_events (photographer_id, created_at desc);

alter table public.ranking_events enable row level security;
revoke all on public.ranking_events from anon, authenticated;
