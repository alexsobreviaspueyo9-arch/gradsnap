-- Recruiting agent, section 3: messages (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- Humans send every message. These tables only hold DRAFTS a human approves,
-- marks sent by hand, and the permanent do-not-contact list. All admin-only
-- (RLS on, no policies; reached via the service-role client after requireAdmin).

-- A/B drafts per lead and channel. follow_up_number 0 = first touch, 1..2 =
-- the two follow-ups. status: draft -> approved -> sent, or rejected.
create table if not exists public.lead_messages (
  id                uuid primary key default gen_random_uuid(),
  lead_id           uuid not null references public.leads(id) on delete cascade,
  channel           text not null check (channel in ('email', 'instagram')),
  variant           text not null check (variant in ('A', 'B')),
  body              text not null,
  status            text not null default 'draft'
                      check (status in ('draft', 'approved', 'sent', 'rejected')),
  follow_up_number  integer not null default 0 check (follow_up_number between 0 and 2),
  sent_at           timestamptz,
  created_at        timestamptz not null default now()
);
create index if not exists lead_messages_lead_idx on public.lead_messages (lead_id);
create index if not exists lead_messages_status_idx on public.lead_messages (status);
-- Follow-up idempotency is enforced in code (the runner checks for an existing
-- draft at a stage before creating one); no unique index here because a stage
-- holds several drafts (A/B x email/instagram).

alter table public.lead_messages enable row level security;
revoke all on public.lead_messages from anon, authenticated;

-- Permanent do-not-contact. An unsubscribe / "no" inserts the person's email,
-- its domain, and their handle; every draft checks this list first.
create table if not exists public.recruiting_suppressions (
  id          uuid primary key default gen_random_uuid(),
  email       text,
  domain      text,
  handle      text,
  reason      text,
  created_at  timestamptz not null default now()
);
create unique index if not exists suppressions_email_unique
  on public.recruiting_suppressions (lower(email)) where email is not null;
create unique index if not exists suppressions_domain_unique
  on public.recruiting_suppressions (lower(domain)) where domain is not null;
create unique index if not exists suppressions_handle_unique
  on public.recruiting_suppressions (lower(handle)) where handle is not null;

alter table public.recruiting_suppressions enable row level security;
revoke all on public.recruiting_suppressions from anon, authenticated;

-- One-row settings: the daily send cap the admin can change.
create table if not exists public.recruiting_settings (
  id              boolean primary key default true check (id),
  daily_send_cap  integer not null default 10 check (daily_send_cap >= 0)
);
insert into public.recruiting_settings (id) values (true) on conflict (id) do nothing;

alter table public.recruiting_settings enable row level security;
revoke all on public.recruiting_settings from anon, authenticated;

-- Closing a lead (after 2 follow-ups with no reply) is not the same as
-- suppressing it; a closed lead is just done, not do-not-contact.
alter table public.leads add column if not exists closed_at timestamptz;
