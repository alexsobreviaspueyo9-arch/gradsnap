-- Reminder cadence for "fewer cancellations", step 3 (2026-12) — idempotent.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- Replaces the 48h/day-of cadence with 7-day, 72h and 24h reminders sent to BOTH
-- the client and the photographer. Reuses the existing due_booking_reminders /
-- claim_booking_email idempotency idiom; the old reminder_48h / reminder_day
-- columns and branches stay (harmless) so nothing in flight breaks.

alter table public.bookings
  add column if not exists reminder_7d_sent_at  timestamptz,
  add column if not exists reminder_72h_sent_at timestamptz,
  add column if not exists reminder_24h_sent_at timestamptz;

-- Confirmed sessions due a reminder, by New York date offset.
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
    )
  limit 500
$$;

revoke all on function public.due_booking_reminders(text) from public, anon, authenticated;
grant execute on function public.due_booking_reminders(text) to service_role;

-- claim_booking_email learns the three new reminder kinds and returns the
-- photographer's email too, so a reminder can go to both parties off one claim.
-- Dropped first: adding a return column changes the signature, which
-- create-or-replace cannot do.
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
  photographer_email  text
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
    pu.email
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
