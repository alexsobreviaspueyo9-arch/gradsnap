-- Admin Home: weekly plan synced read-only from a Google Doc (2026-12).
-- Idempotent, safe to re-run. Run in the SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Rows are never deleted: a task missing from the doc becomes status 'removed'
-- and keeps its done state. All tables are admin-only: RLS on, no policies,
-- grants revoked, so only the service role (used after requireAdmin() or by
-- the CRON_SECRET cron) can read or write.

create table if not exists public.plan_weeks (
  week        integer primary key,
  label       text not null,
  start_date  date not null,
  end_date    date not null,
  goal        text not null default ''
);

create table if not exists public.plan_tasks (
  key            text primary key, -- sha1(week|person|normalized title), or 'week-N-monday'
  week           integer not null,
  person         text not null check (person in ('alex', 'anthony', 'shared')),
  title          text not null,
  steps          jsonb not null default '[]'::jsonb,
  due            text,
  position       integer not null default 0,
  status         text not null default 'active' check (status in ('active', 'removed')),
  first_seen_at  timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  done           boolean not null default false,
  done_by        text,
  done_at        timestamptz
);
create index if not exists plan_tasks_week_idx on public.plan_tasks (week);

create table if not exists public.plan_gates (
  n      integer primary key,
  date   date not null,
  text   text not null,
  owner  text not null default ''
);

create table if not exists public.plan_sync (
  id                 integer primary key default 1 check (id = 1),
  last_synced_at     timestamptz,
  doc_modified_time  text,
  error              text
);

create table if not exists public.plan_seen (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  last_seen_at  timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['plan_weeks', 'plan_tasks', 'plan_gates', 'plan_sync', 'plan_seen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
