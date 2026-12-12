-- Multi-market refactor, phase A (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- Markets (M1-M7) are the primary marketing taxonomy. Posts gain a `market`
-- column (existing seniors posts default to M1); a small marketing_markets table
-- tracks each market's strategy approval status. Admin-only, like the other
-- marketing tables (RLS on, no policies; reached via the service-role client).

-- 1. Posts: add the market column, backfill existing rows to M1, then lock it down.
alter table public.marketing_posts
  add column if not exists market text;

update public.marketing_posts
  set market = 'M1'
  where market is null;

alter table public.marketing_posts
  alter column market set default 'M1',
  alter column market set not null;

alter table public.marketing_posts
  drop constraint if exists marketing_posts_market_check;
alter table public.marketing_posts
  add constraint marketing_posts_market_check
  check (market in ('M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7'));

create index if not exists marketing_posts_market_week_idx
  on public.marketing_posts (market, week);

-- 2. Per-market strategy approval status. The strategy CONTENT lives in the repo
-- (data/markets/<id>.json); this table holds only the live approval the admin
-- toggles.
create table if not exists public.marketing_markets (
  id          text primary key
                check (id in ('M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7')),
  status      text not null default 'draft' check (status in ('draft', 'approved')),
  approved_at timestamptz,
  updated_at  timestamptz not null default now()
);

insert into public.marketing_markets (id)
values ('M1'), ('M2'), ('M3'), ('M4'), ('M5'), ('M6'), ('M7')
on conflict (id) do nothing;

alter table public.marketing_markets enable row level security;
revoke all on public.marketing_markets from anon, authenticated;
