-- Recruiting agent, section 2: scoring (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- A lead carries the raw signals we collected (jsonb), a 0-100 score computed
-- from them by the one config in src/lib/recruiting/scoring.ts, the one-line
-- reason, the config version used, and a manual "skip" flag. Admin-only (RLS on,
-- no policies); reached through the service-role client after requireAdmin().

alter table public.leads
  add column if not exists signals       jsonb   not null default '{}'::jsonb,
  add column if not exists score         integer check (score between 0 and 100),
  add column if not exists score_reason  text,
  add column if not exists score_version integer,
  add column if not exists skip          boolean not null default false;

-- List is sorted by score; skipped leads drop to the bottom. Partial index on
-- the live (not skipped) leads keeps that sort cheap.
create index if not exists leads_score_idx
  on public.leads (score desc nulls last) where not skip;
