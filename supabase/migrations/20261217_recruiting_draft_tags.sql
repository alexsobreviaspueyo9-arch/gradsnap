-- Recruiting draft quality, step 2 (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Each draft now records the persuasion techniques it leans on (so the learning
-- step can correlate them with outcomes) and a "flagged" bit set when a
-- model-written draft failed validation and fell back to the template. Admin-
-- only; lead_messages already has RLS on with no policies.

alter table public.lead_messages
  add column if not exists technique_tags jsonb    not null default '[]'::jsonb,
  add column if not exists flagged        boolean  not null default false;
