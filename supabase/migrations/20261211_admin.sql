-- ─────────────────────────────────────────────
-- ADMIN BROADCASTS + DELIVERY REMINDERS (2026-12-11). Idempotent. Run by hand.
-- Admin-only broadcast notifications + an automatic "send photos" reminder.
-- The admin RPCs are service_role only (the server action checks requireAdmin
-- first, like /admin/leads). pg_cron drives the reminder every 5 minutes.
-- ─────────────────────────────────────────────

-- Notification action button (nullable; renders an orange CTA when set).
alter table public.notifications
  add column if not exists action_label text,
  add column if not exists action_url   text;

-- ── A1) Admin broadcasts ──────────────────────
create table if not exists public.admin_broadcasts (
  id              uuid primary key,
  title           text not null,
  body            text not null,
  link            text,
  audience        text not null check (audience in ('photographers', 'clients', 'everyone')),
  recipient_count integer not null default 0,
  created_by      uuid, -- admin auth.uid(); admins have no profiles row, so no FK
  created_at      timestamptz not null default now()
);
alter table public.admin_broadcasts enable row level security;
-- No policies: only the service role (admin server actions) touches it.
create index if not exists admin_broadcasts_created_idx
  on public.admin_broadcasts (created_at desc);

-- How many recipients an audience has right now (for the confirm dialog).
create or replace function public.admin_audience_count(p_audience text)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.profiles p
  where p_audience = 'everyone'
     or (p_audience = 'photographers' and p.role = 'photographer')
     or (p_audience = 'clients' and p.role = 'client')
$$;
revoke all on function public.admin_audience_count(text) from public, anon, authenticated;

-- Send a broadcast: one notification per recipient. Idempotent by broadcast id,
-- rate limited to 10/hour per admin. Service role only.
create or replace function public.send_admin_broadcast(
  p_broadcast_id uuid, p_title text, p_body text, p_link text, p_audience text, p_admin_id uuid
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  if exists (select 1 from public.admin_broadcasts where id = p_broadcast_id) then
    return (select recipient_count from public.admin_broadcasts where id = p_broadcast_id);
  end if;
  if (select count(*) from public.admin_broadcasts
      where created_by = p_admin_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Rate limit: up to 10 broadcasts per hour.';
  end if;

  insert into public.notifications (user_id, type, title, body, link, source, created_by)
  select p.id, 'admin_broadcast', p_title, p_body, p_link, 'admin', p_admin_id
  from public.profiles p
  where p_audience = 'everyone'
     or (p_audience = 'photographers' and p.role = 'photographer')
     or (p_audience = 'clients' and p.role = 'client');
  get diagnostics v_count = row_count;

  insert into public.admin_broadcasts (id, title, body, link, audience, recipient_count, created_by)
  values (p_broadcast_id, p_title, p_body, p_link, p_audience, v_count, p_admin_id);
  return v_count;
end $$;
revoke all on function public.send_admin_broadcast(uuid, text, text, text, text, uuid)
  from public, anon, authenticated;

-- ── B) Delivery reminders ─────────────────────
-- One row per (booking, stage); its presence means that reminder was sent.
create table if not exists public.delivery_reminders (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  stage      text not null check (stage in ('first', 'followup')),
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (booking_id, stage)
);
alter table public.delivery_reminders enable row level security;

-- Create the "send photos" notifications for finished, undelivered sessions.
-- Idempotent: the primary key blocks duplicates. Stops once a delivery is
-- submitted/approved or the booking is cancelled. Returns rows created.
create or replace function public.send_delivery_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_made integer := 0;
  v_client_first text;
  v_date text;
begin
  for r in
    select b.id as booking_id, b.client_id, s.photographer_id, b.occurrence_start,
           (s.end_time - s.start_time) as dur,
           coalesce(dr.stage, '') as sent_stage
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    left join public.deliveries d on d.booking_id = b.id
    left join lateral (
      select stage from public.delivery_reminders x where x.booking_id = b.id
      order by case stage when 'followup' then 2 else 1 end desc limit 1
    ) dr on true
    where b.status = 'confirmed'
      and (d.id is null or d.status in ('awaiting_photos', 'issue_reported'))
      and b.occurrence_start is not null
      and (b.occurrence_start + (s.end_time - s.start_time)) < now()
  loop
    -- Determine which stage (if any) is due now.
    declare v_stage text;
    begin
      if r.sent_stage = '' then
        v_stage := 'first';
      elsif r.sent_stage = 'first'
            and (select created_at from public.delivery_reminders
                 where booking_id = r.booking_id and stage = 'first') < now() - interval '24 hours' then
        v_stage := 'followup';
      else
        continue;
      end if;

      insert into public.delivery_reminders (booking_id, stage) values (r.booking_id, v_stage)
      on conflict do nothing;
      if not found then continue; end if;

      select split_part(coalesce(nullif(btrim(full_name), ''), 'your client'), ' ', 1)
        into v_client_first from public.profiles where id = r.client_id;
      v_date := to_char(r.occurrence_start at time zone 'America/New_York', 'Dy, Mon DD');

      perform public.create_notification(
        (select user_id from public.photographer_profiles where id = r.photographer_id),
        'deliver_reminder',
        case when v_stage = 'first'
             then 'Time to send ' || v_client_first || '''s photos'
             else 'Reminder: ' || v_client_first || ' is waiting for their photos' end,
        'Your session with ' || v_client_first || ' on ' || v_date ||
          ' is finished. Upload the photos now so they can be reviewed and your payout released.',
        '/photographer/sessions/' || r.booking_id,
        'system'
      );
      -- Attach the CTA button.
      update public.notifications
        set action_label = 'Send photos', action_url = '/photographer/sessions/' || r.booking_id
        where user_id = (select user_id from public.photographer_profiles where id = r.photographer_id)
          and type = 'deliver_reminder' and action_url is null
          and created_at > now() - interval '1 minute';
      v_made := v_made + 1;
    end;
  end loop;
  return v_made;
end $$;
revoke all on function public.send_delivery_reminders() from public, anon, authenticated;
grant execute on function public.send_delivery_reminders() to authenticated; -- lazy dashboard fallback

-- pg_cron every 5 minutes (enable the extension once in the Supabase dashboard).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'delivery-reminders') then
      perform cron.unschedule('delivery-reminders');
    end if;
    perform cron.schedule('delivery-reminders', '*/5 * * * *', 'select public.send_delivery_reminders()');
  end if;
end $$;
