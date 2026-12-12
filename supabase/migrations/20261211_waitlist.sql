-- Public launch waitlist (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor of the project in .env.local.
--
-- Anyone can join from /waitlist, but only through the security-definer RPCs
-- below: the table has RLS on with no policies and is revoked from anon /
-- authenticated, so no one reads or writes it directly. `market` is nullable
-- so the upcoming multi-market refactor can backfill it without another column.

create table if not exists public.waitlist_signups (
  id                 uuid primary key default gen_random_uuid(),
  email              text not null,
  graduation_date    date,
  role               text not null check (role in ('student', 'parent', 'photographer', 'other')),
  market             text,
  utm_source         text,
  utm_medium         text,
  utm_campaign       text,
  unsubscribe_token  uuid not null default gen_random_uuid(),
  unsubscribed_at    timestamptz,
  created_at         timestamptz not null default now()
);

-- One row per email (case-insensitive); re-signup updates the same row.
create unique index if not exists waitlist_signups_email_unique
  on public.waitlist_signups (lower(email));
create unique index if not exists waitlist_signups_token_unique
  on public.waitlist_signups (unsubscribe_token);

alter table public.waitlist_signups enable row level security;
revoke all on public.waitlist_signups from anon, authenticated;

-- Join (or refresh) a waitlist signup. Returns the unsubscribe token so the
-- caller can put an unsubscribe link in the welcome email. A re-signup updates
-- the optional fields and clears any earlier unsubscribe.
create or replace function public.join_waitlist(
  p_email           text,
  p_role            text,
  p_graduation_date date default null,
  p_market          text default null,
  p_utm_source      text default null,
  p_utm_medium      text default null,
  p_utm_campaign    text default null
)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_token uuid;
begin
  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'invalid email';
  end if;
  if p_role not in ('student', 'parent', 'photographer', 'other') then
    raise exception 'invalid role';
  end if;

  insert into public.waitlist_signups (
    email, role, graduation_date, market, utm_source, utm_medium, utm_campaign
  )
  values (
    v_email, p_role, p_graduation_date, p_market, p_utm_source, p_utm_medium, p_utm_campaign
  )
  on conflict (lower(email)) do update set
    role            = excluded.role,
    graduation_date = excluded.graduation_date,
    market          = excluded.market,
    utm_source      = excluded.utm_source,
    utm_medium      = excluded.utm_medium,
    utm_campaign    = excluded.utm_campaign,
    unsubscribed_at = null
  returning unsubscribe_token into v_token;

  return v_token;
end;
$$;

grant execute on function public.join_waitlist(text, text, date, text, text, text, text)
  to anon, authenticated;

-- One-click unsubscribe by token. Returns true if a matching row was found.
create or replace function public.unsubscribe_waitlist(p_token uuid)
returns boolean
language plpgsql
security definer set search_path = ''
as $$
declare
  v_found boolean;
begin
  update public.waitlist_signups
    set unsubscribed_at = coalesce(unsubscribed_at, now())
    where unsubscribe_token = p_token
    returning true into v_found;
  return coalesce(v_found, false);
end;
$$;

grant execute on function public.unsubscribe_waitlist(uuid) to anon, authenticated;
