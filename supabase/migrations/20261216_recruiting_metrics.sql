-- Recruiting agent, section 5: metrics (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- Funnel/conversion metrics are computed at read time from the tables we
-- already have. The only new state is a tagged objection log and the stored
-- weekly reports. Admin-only (RLS on, no policies).

-- What objection a lead raised, with a tag so we can rank the common ones.
create table if not exists public.objection_log (
  id          uuid primary key default gen_random_uuid(),
  lead_id     uuid references public.leads(id) on delete cascade,
  tag         text not null,
  note        text,
  created_at  timestamptz not null default now()
);
create index if not exists objection_log_tag_idx on public.objection_log (tag);

alter table public.objection_log enable row level security;
revoke all on public.objection_log from anon, authenticated;

-- Weekly report snapshots: the computed body is stored so admins can look back
-- and the row doubles as the "did we already send this week" guard.
create table if not exists public.recruiting_reports (
  id            uuid primary key default gen_random_uuid(),
  period_start  date not null,
  period_end    date not null,
  body          jsonb not null,
  created_at    timestamptz not null default now()
);
create unique index if not exists recruiting_reports_period_unique
  on public.recruiting_reports (period_start);

alter table public.recruiting_reports enable row level security;
revoke all on public.recruiting_reports from anon, authenticated;
