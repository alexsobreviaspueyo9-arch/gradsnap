-- Marketing agent v0 (2026-12) — idempotent, admin-only.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Two tables, both admin-only: RLS on with no policies and all grants revoked
-- from anon/authenticated, so only the service-role client (behind requireAdmin)
-- can read or write them — same pattern as public.leads. The agent only ever
-- drafts content; nothing here is published or sent.

create table if not exists public.marketing_formulas (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  hook_type   text not null,
  beats       text[] not null default '{}',
  duration_s  int,
  text_style  text,
  cta         text,
  audiences   text[] not null default '{}',
  source_note text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.marketing_posts (
  id               uuid primary key default gen_random_uuid(),
  audience         text not null check (audience in ('seniors', 'sororities', 'parents', 'orgs')),
  channel          text not null check (channel in ('instagram', 'tiktok', 'email')),
  format           text not null check (format in ('reel', 'carousel', 'story', 'post', 'email')),
  formula_id       uuid references public.marketing_formulas(id) on delete set null,
  week             int not null,
  scheduled_for    date,
  caption          text,
  hashtags         text[] not null default '{}',
  script           text,
  shot_list        text,
  target_note      text,
  asset_note       text,
  consent_confirmed boolean not null default false,
  utm_url          text,
  status           text not null default 'draft' check (status in ('draft', 'approved', 'rejected', 'posted')),
  flagged          text,
  posted_url       text,
  created_at       timestamptz not null default now()
);

create index if not exists marketing_posts_audience_week_idx
  on public.marketing_posts (audience, week);

alter table public.marketing_formulas enable row level security;
alter table public.marketing_posts enable row level security;
revoke all on public.marketing_formulas from anon, authenticated;
revoke all on public.marketing_posts from anon, authenticated;

-- Seed the six starter formulas. source_note is a short description (never a
-- script): checkOriginality rejects any generated script that reuses a 6-word
-- run from it, so keep these generic.
insert into public.marketing_formulas (name, hook_type, beats, duration_s, text_style, cta, audiences, source_note)
values
  ('Street interview: favorite photo spot', 'street_interview',
   array['stop five seniors on campus', 'ask their favorite graduation photo spot', 'quick reactions', 'end on a landmark'],
   30, 'bold on-screen captions', 'Join the waitlist',
   array['seniors'], 'Ask graduating students where they would take their graduation photos around Blacksburg.'),
  ('Price-guessing game', 'guessing_game',
   array['show a photo spot', 'ask viewers to guess a session price', 'reveal that the photographer sets it', 'one all-in price'],
   25, 'big number reveals', 'Join the waitlist',
   array['seniors', 'parents'], 'Viewers guess what a graduation session costs before learning the photographer sets one all-in price.'),
  ('Rate my pose', 'rate_my_pose',
   array['show a few grad poses', 'rate each with a caption', 'invite viewers to rate', 'tease booking a real session'],
   20, 'rating stickers', 'Join the waitlist',
   array['seniors'], 'React to and rate graduation photo poses, then invite viewers to try their own.'),
  ('What not to do in your grad photos', 'tips_listicle',
   array['open with a common mistake', 'show three quick fixes', 'light and funny tone', 'close on a confident pose'],
   35, 'numbered tips', 'Join the waitlist',
   array['seniors'], 'Light tips on common graduation photo mistakes and easy ways to fix them.'),
  ('App demo: book in two minutes', 'app_demo',
   array['open the app', 'pick a photographer and spot', 'choose a time', 'see one all-in price'],
   30, 'screen recording with captions', 'Join the waitlist',
   array['seniors', 'orgs'], 'Screen walkthrough showing how a student books a graduation session and sees one all-in price.'),
  ('Countdown to May 14', 'countdown',
   array['name the commencement date', 'count down the weeks', 'nudge to plan photos early', 'point to the waitlist'],
   15, 'text-led countdown', 'Join the waitlist',
   array['seniors', 'parents'], 'Text-driven countdown toward University Commencement reminding students to plan graduation photos early.')
on conflict (name) do nothing;
