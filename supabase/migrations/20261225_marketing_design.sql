-- Marketing design step (2026-12) — idempotent, admin-only.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Adds per-post slides (rendered into images), a published date, and an
-- admin-only Storage bucket for optional photo backgrounds.

-- Slides for static formats: [{ "headline": "...", "sub": "..." }]. Reels stay null.
alter table public.marketing_posts add column if not exists slides jsonb;

-- Set when a human marks a rendered post as published.
alter table public.marketing_posts add column if not exists published_at date;

-- Admin-only bucket for photo backgrounds: not public, no Storage policies, so
-- only the service-role client (behind requireAdmin) can read or write it —
-- same pattern as the marketing tables.
insert into storage.buckets (id, name, public)
values ('marketing-assets', 'marketing-assets', false)
on conflict (id) do nothing;
