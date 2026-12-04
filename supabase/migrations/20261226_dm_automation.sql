-- Comment-to-DM automation for the Marketing agent (2026-12) — idempotent, admin-only.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Policy: humans still publish every post. Automation is allowed ONLY as a
-- private reply (plus optional public reply) to someone who commented a
-- configured keyword on our OWN post. No cold DMs, follows, likes, replies to
-- anyone else, or follow-gate. All three tables are admin-only: RLS on, no
-- policies, grants revoked — only the service-role client (behind requireAdmin,
-- or the signed webhook) can touch them.

-- Campaigns: one keyword -> one stored, pre-approved DM (+ optional public reply).
create table if not exists public.dm_campaigns (
  id uuid primary key default gen_random_uuid(),
  keyword text not null,
  dm_text text not null,
  public_reply_text text,
  active boolean not null default false,
  daily_cap integer not null default 50,
  created_at timestamptz not null default now()
);

-- One row per comment we acted on. comment_id is unique: the webhook claims it
-- here before sending, so a redelivered webhook can never send twice.
create table if not exists public.dm_log (
  id uuid primary key default gen_random_uuid(),
  comment_id text not null unique,
  campaign_id uuid references public.dm_campaigns(id) on delete set null,
  ig_user_id text,
  status text not null check (status in ('sent', 'skipped', 'failed', 'capped')),
  error text,
  created_at timestamptz not null default now()
);
create index if not exists dm_log_campaign_day_idx on public.dm_log (campaign_id, created_at);

-- The single connected Instagram account (GradSnap's own). The access token is
-- AES-256-GCM encrypted (never stored or logged in clear). `paused` is the DB
-- side of the kill switch.
create table if not exists public.ig_account (
  ig_user_id text primary key,
  username text,
  access_token_encrypted text not null,
  expires_at timestamptz,
  paused boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.dm_campaigns enable row level security;
alter table public.dm_log enable row level security;
alter table public.ig_account enable row level security;
revoke all on public.dm_campaigns from anon, authenticated;
revoke all on public.dm_log from anon, authenticated;
revoke all on public.ig_account from anon, authenticated;

-- Starter campaign, INACTIVE. {waitlist_url} is substituted from WAITLIST_URL at
-- send time (not personalization — a fixed env value). Insert once.
insert into public.dm_campaigns (keyword, dm_text, public_reply_text, active, daily_cap)
select
  'WAITLIST',
  'Thanks for commenting! Here''s the GradSnap waitlist: {waitlist_url}. We''ll email you when bookings open.',
  null,
  false,
  50
where not exists (select 1 from public.dm_campaigns where keyword = 'WAITLIST');
