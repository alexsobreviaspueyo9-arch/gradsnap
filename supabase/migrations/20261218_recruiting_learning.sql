-- Recruiting draft quality, step 3: internal learning (2026-12) — idempotent.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Two new tables, no UI. draft_feedback records what was actually sent vs the
-- draft (with a diff and the technique tags) and the eventual outcome; after
-- every 5 rows the agent may distill learned_rules from the recent history.
-- Admin-only (RLS on, no policies; reached via the service-role client).

create table if not exists public.draft_feedback (
  id             uuid primary key default gen_random_uuid(),
  draft_id       uuid references public.lead_messages(id) on delete set null,
  lead_id        uuid references public.leads(id) on delete cascade,
  zona           text,                                   -- snapshot for example similarity (city/zone)
  original_text  text not null,
  final_text     text not null,
  diff           text not null,
  technique_tags jsonb not null default '[]'::jsonb,
  outcome        text check (outcome in ('replied', 'interested', 'signed_up', 'declined')),
  created_at     timestamptz not null default now()
);
create index if not exists draft_feedback_created_idx on public.draft_feedback (created_at desc);
create index if not exists draft_feedback_outcome_idx on public.draft_feedback (outcome) where outcome is not null;

alter table public.draft_feedback enable row level security;
revoke all on public.draft_feedback from anon, authenticated;

-- Rules the agent distilled from edits. Active ones are injected into the draft
-- prompt; retired ones are kept for history. source_ids = the draft_feedback
-- rows a rule was derived from.
create table if not exists public.learned_rules (
  id          uuid primary key default gen_random_uuid(),
  text        text not null,
  status      text not null default 'active' check (status in ('active', 'retired')),
  source_ids  jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists learned_rules_active_idx on public.learned_rules (created_at) where status = 'active';

alter table public.learned_rules enable row level security;
revoke all on public.learned_rules from anon, authenticated;
