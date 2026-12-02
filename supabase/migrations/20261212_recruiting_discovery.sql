-- Recruiting agent, section 1: discovery (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- Extends public.leads (admin-only: RLS on, no policies; reached via the
-- service-role client after requireAdmin()). No new table here: discovery just
-- needs a phone, a record of which source(s) found a lead, and a referral link.

alter table public.leads
  add column if not exists phone       text,
  add column if not exists sources     jsonb not null default '[]'::jsonb,
  add column if not exists referred_by uuid references public.leads(id) on delete set null;

-- One lead per phone (digits only, compared case-insensitively is moot for
-- digits but keep the lower() for a uniform index shape); leads without a
-- phone never collide.
create unique index if not exists leads_phone_unique
  on public.leads (phone) where phone is not null;

create index if not exists leads_referred_by_idx
  on public.leads (referred_by) where referred_by is not null;
