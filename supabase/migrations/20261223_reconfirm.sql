-- 14-day reconfirm + admin escalation, step 3 (2026-12) — idempotent.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- 14 days before a confirmed session the photographer gets a one-tap reconfirm
-- link (a per-booking token). If they haven't reconfirmed 48h after that email,
-- admins are notified once. Nothing is auto-cancelled. Reuses the existing
-- due_booking_reminders / claim_booking_email idempotency idiom.

alter table public.bookings
  add column if not exists reconfirm_token              text,
  add column if not exists reconfirm_sent_at            timestamptz,
  add column if not exists reconfirmed_at               timestamptz,
  add column if not exists reconfirm_admin_notified_at  timestamptz;

-- The token is the only credential the public reconfirm page carries; keep it unique.
create unique index if not exists bookings_reconfirm_token_idx
  on public.bookings (reconfirm_token)
  where reconfirm_token is not null;

-- Add the reconfirm kinds. 'reconfirm_14d' is date-driven (14 days out);
-- 'reconfirm_admin' is time-driven (48h after the reminder, still unanswered).
create or replace function public.due_booking_reminders(p_kind text)
returns table (booking_id uuid)
language sql
stable
security definer set search_path = ''
as $$
  select b.id
  from public.bookings b
  join public.availability_slots s on s.id = b.slot_id
  where b.status = 'confirmed'
    and (
      (p_kind = 'reminder_48h' and b.reminder_48h_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date + 2)
      or (p_kind = 'reminder_day' and b.reminder_day_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date)
      or (p_kind = 'reminder_7d' and b.reminder_7d_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date + 7)
      or (p_kind = 'reminder_72h' and b.reminder_72h_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date + 3)
      or (p_kind = 'reminder_24h' and b.reminder_24h_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date + 1)
      or (p_kind = 'reconfirm_14d' and b.reconfirm_sent_at is null
        and s.date = (now() at time zone 'America/New_York')::date + 14)
      or (p_kind = 'reconfirm_admin' and b.reconfirm_sent_at is not null
        and b.reconfirm_sent_at < now() - interval '48 hours'
        and b.reconfirmed_at is null and b.reconfirm_admin_notified_at is null)
    )
  limit 500
$$;

revoke all on function public.due_booking_reminders(text) from public, anon, authenticated;
grant execute on function public.due_booking_reminders(text) to service_role;

-- claim_booking_email learns the two reconfirm kinds and returns the booking's
-- reconfirm_token (minted on the first reconfirm_14d claim).
drop function if exists public.claim_booking_email(uuid, text);
create or replace function public.claim_booking_email(p_booking_id uuid, p_kind text)
returns table (
  recipient_email     text,
  recipient_name      text,
  client_name         text,
  photographer_name   text,
  date                date,
  start_time          time,
  end_time            time,
  base_price          numeric,
  price_max           numeric,
  payment_terms       text,
  photographer_email  text,
  reconfirm_token     text
)
language plpgsql
security definer set search_path = ''
as $$
declare
  v_claimed uuid;
begin
  if p_kind = 'client_booked' then
    update public.bookings set client_booked_notified_at = now()
    where id = p_booking_id and client_booked_notified_at is null
    returning id into v_claimed;
  elsif p_kind = 'photographer_booked' then
    update public.bookings set photographer_booked_notified_at = now()
    where id = p_booking_id and photographer_booked_notified_at is null
    returning id into v_claimed;
  elsif p_kind = 'client_confirmed' then
    update public.bookings set client_confirmed_notified_at = now()
    where id = p_booking_id and client_confirmed_notified_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reminder_48h' then
    update public.bookings set reminder_48h_sent_at = now()
    where id = p_booking_id and reminder_48h_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reminder_day' then
    update public.bookings set reminder_day_sent_at = now()
    where id = p_booking_id and reminder_day_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reminder_7d' then
    update public.bookings set reminder_7d_sent_at = now()
    where id = p_booking_id and reminder_7d_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reminder_72h' then
    update public.bookings set reminder_72h_sent_at = now()
    where id = p_booking_id and reminder_72h_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reminder_24h' then
    update public.bookings set reminder_24h_sent_at = now()
    where id = p_booking_id and reminder_24h_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reconfirm_14d' then
    update public.bookings
      set reconfirm_sent_at = now(),
          reconfirm_token = coalesce(reconfirm_token, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
    where id = p_booking_id and reconfirm_sent_at is null and status = 'confirmed'
    returning id into v_claimed;
  elsif p_kind = 'reconfirm_admin' then
    update public.bookings set reconfirm_admin_notified_at = now()
    where id = p_booking_id and reconfirm_admin_notified_at is null
      and reconfirmed_at is null and status = 'confirmed'
    returning id into v_claimed;
  else
    raise exception 'Unknown booking email kind.';
  end if;

  if v_claimed is null then
    return;
  end if;

  return query
  select
    case when p_kind = 'photographer_booked' then pu.email else c.email end,
    case when p_kind = 'photographer_booked' then pu.full_name else c.full_name end,
    c.full_name,
    pp.display_name,
    s.date,
    s.start_time,
    s.end_time,
    pp.base_price,
    pp.price_max,
    pp.payment_terms,
    pu.email,
    b.reconfirm_token
  from public.bookings b
  join public.availability_slots s on s.id = b.slot_id
  join public.photographer_profiles pp on pp.id = s.photographer_id
  join public.profiles c on c.id = b.client_id
  left join public.profiles pu on pu.id = pp.user_id
  where b.id = v_claimed;
end;
$$;

revoke all on function public.claim_booking_email(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_booking_email(uuid, text) to service_role;
