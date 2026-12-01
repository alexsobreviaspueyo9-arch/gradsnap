-- ─────────────────────────────────────────────
-- PHOTO DELIVERY + PAYOUT LEDGER (2026-11-30) — idempotent. Run by hand.
-- Photographers deliver photos; clients review; a ledger tracks payouts
-- (dormant until PAYMENTS_ENABLED). Fee math lives in src/lib/fees.ts only.
-- ─────────────────────────────────────────────

-- ── Tables ──────────────────────────────────────────────────────────────────
create table if not exists public.deliveries (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null unique references public.bookings(id) on delete cascade,
  status          text not null default 'awaiting_photos'
                    check (status in ('awaiting_photos', 'submitted', 'approved', 'issue_reported')),
  submitted_at    timestamptz,
  review_deadline timestamptz,
  approved_at     timestamptz,
  approved_by     text check (approved_by in ('client', 'auto')),
  issue_note      text,
  created_at      timestamptz not null default now()
);
alter table public.deliveries enable row level security;

create table if not exists public.delivery_files (
  id           uuid primary key default gen_random_uuid(),
  delivery_id  uuid not null references public.deliveries(id) on delete cascade,
  storage_path text not null,
  filename     text not null,
  size_bytes   bigint,
  created_at   timestamptz not null default now()
);
alter table public.delivery_files enable row level security;

create table if not exists public.payout_ledger (
  id                 uuid primary key default gen_random_uuid(),
  booking_id         uuid not null unique references public.bookings(id) on delete cascade,
  photographer_id    uuid not null references public.photographer_profiles(id) on delete cascade,
  gross_cents        integer not null default 0,
  client_fee_cents   integer,
  platform_fee_cents integer,
  net_cents          integer,
  status             text not null default 'pending'
                       check (status in ('pending', 'eligible', 'paid', 'failed', 'void')),
  eligible_at        timestamptz,
  paid_at            timestamptz,
  stripe_transfer_id text,
  created_at         timestamptz not null default now()
);
alter table public.payout_ledger enable row level security;

-- ── Helpers ─────────────────────────────────────────────────────────────────
-- True when the signed-in user is the photographer for this booking.
create or replace function public.is_booking_photographer(p_booking_id uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    join public.photographer_profiles p on p.id = s.photographer_id
    where b.id = p_booking_id and p.user_id = auth.uid()
  );
$$;

create or replace function public.is_booking_client(p_booking_id uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.bookings b where b.id = p_booking_id and b.client_id = auth.uid());
$$;

-- ── RLS (read) ──────────────────────────────────────────────────────────────
drop policy if exists "Photographer reads own deliveries" on public.deliveries;
create policy "Photographer reads own deliveries" on public.deliveries
  for select to authenticated using (public.is_booking_photographer(booking_id));

drop policy if exists "Client reads own delivery once submitted" on public.deliveries;
create policy "Client reads own delivery once submitted" on public.deliveries
  for select to authenticated
  using (public.is_booking_client(booking_id) and status <> 'awaiting_photos');

drop policy if exists "Participants read delivery files" on public.delivery_files;
create policy "Participants read delivery files" on public.delivery_files
  for select to authenticated using (
    exists (
      select 1 from public.deliveries d
      where d.id = delivery_files.delivery_id
        and (public.is_booking_photographer(d.booking_id)
             or (public.is_booking_client(d.booking_id) and d.status <> 'awaiting_photos'))
    )
  );

-- Photographer manages their own files while the delivery is open.
drop policy if exists "Photographer writes own delivery files" on public.delivery_files;
create policy "Photographer writes own delivery files" on public.delivery_files
  for insert to authenticated with check (
    exists (
      select 1 from public.deliveries d
      where d.id = delivery_files.delivery_id
        and public.is_booking_photographer(d.booking_id)
        and d.status in ('awaiting_photos', 'issue_reported')
    )
  );
drop policy if exists "Photographer deletes own delivery files" on public.delivery_files;
create policy "Photographer deletes own delivery files" on public.delivery_files
  for delete to authenticated using (
    exists (
      select 1 from public.deliveries d
      where d.id = delivery_files.delivery_id
        and public.is_booking_photographer(d.booking_id)
        and d.status in ('awaiting_photos', 'issue_reported')
    )
  );

drop policy if exists "Photographer reads own ledger" on public.payout_ledger;
create policy "Photographer reads own ledger" on public.payout_ledger
  for select to authenticated using (
    exists (select 1 from public.photographer_profiles p
            where p.id = payout_ledger.photographer_id and p.user_id = auth.uid())
  );

-- ── Private deliveries bucket (downloads only via signed URLs) ───────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deliveries', 'deliveries', false, 26214400,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Photographer writes only under {their photographer_profiles.id}/...
drop policy if exists "Photographer writes own deliveries" on storage.objects;
create policy "Photographer writes own deliveries" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'deliveries'
    and exists (select 1 from public.photographer_profiles p
                where p.user_id = auth.uid() and p.id::text = (storage.foldername(name))[1])
  );
drop policy if exists "Photographer updates own deliveries" on storage.objects;
create policy "Photographer updates own deliveries" on storage.objects
  for update to authenticated using (
    bucket_id = 'deliveries'
    and exists (select 1 from public.photographer_profiles p
                where p.user_id = auth.uid() and p.id::text = (storage.foldername(name))[1])
  );
drop policy if exists "Photographer deletes own deliveries" on storage.objects;
create policy "Photographer deletes own deliveries" on storage.objects
  for delete to authenticated using (
    bucket_id = 'deliveries'
    and exists (select 1 from public.photographer_profiles p
                where p.user_id = auth.uid() and p.id::text = (storage.foldername(name))[1])
  );
-- No public/select policy: reads happen through server-created signed URLs.

-- ── Create delivery + ledger rows inside the booking transaction ────────────
-- Extends the booking trigger from the photographer-dashboard migration.
create or replace function public.on_booking_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_slot               public.availability_slots%rowtype;
  v_photographer_user  uuid;
  v_photographer_first text;
  v_client_name        text;
  v_conv               public.conversations%rowtype;
  v_start              timestamptz;
  v_when               text;
  v_place              text;
  v_price              numeric;
begin
  select * into v_slot from public.availability_slots where id = new.slot_id;
  select user_id, coalesce(display_name, ''), coalesce(base_price, 0)
    into v_photographer_user, v_photographer_first, v_price
    from public.photographer_profiles where id = v_slot.photographer_id;
  select coalesce(full_name, 'A client') into v_client_name
    from public.profiles where id = new.client_id;

  v_start := coalesce(new.occurrence_start,
                      (v_slot.date + v_slot.start_time) at time zone 'America/New_York');
  v_when  := to_char(v_start at time zone 'America/New_York', 'Dy, Mon FMDD "at" FMHH12:MI AM');
  v_place := coalesce(nullif(v_slot.place_name, ''), 'your session');
  v_photographer_first := split_part(v_photographer_first, ' ', 1);
  if coalesce(v_photographer_first, '') = '' then v_photographer_first := 'there'; end if;

  select * into v_conv from public.conversations
    where client_id = new.client_id and photographer_id = v_slot.photographer_id;
  if not found then
    insert into public.conversations (client_id, photographer_id, created_by)
      values (new.client_id, v_slot.photographer_id, new.client_id)
      on conflict (client_id, photographer_id) do nothing;
    select * into v_conv from public.conversations
      where client_id = new.client_id and photographer_id = v_slot.photographer_id;
  end if;

  if not exists (select 1 from public.booking_messages where booking_id = new.id) then
    insert into public.booking_messages (conversation_id, booking_id, sender_id, body)
    values (v_conv.id, new.id, new.client_id,
      'Hi ' || v_photographer_first || '! I just booked a photography session with you for '
        || v_when || ' at ' || v_place || '. Looking forward to it!');
  end if;

  perform public.create_notification(
    v_photographer_user, 'booking_created', 'New session booked',
    v_client_name || ' booked ' || v_when || ' at ' || v_place
      || '. Message them to finalize the details.',
    '/photographer/messages?conversation=' || v_conv.id::text, 'system');

  -- Delivery + ledger (idempotent via unique booking_id).
  insert into public.deliveries (booking_id) values (new.id)
    on conflict (booking_id) do nothing;
  insert into public.payout_ledger (booking_id, photographer_id, gross_cents)
    values (new.id, v_slot.photographer_id,
            round(coalesce(new.package_price, v_price, 0) * 100)::int)
    on conflict (booking_id) do nothing;

  return new;
end $$;

-- ── Delivery state transitions (SECURITY DEFINER, authorized inside) ────────
create or replace function public.submit_delivery(p_booking_id uuid)
returns public.deliveries language plpgsql security definer set search_path = '' as $$
declare
  v_row         public.deliveries;
  v_client      uuid;
  v_photog_name text;
begin
  if not public.is_booking_photographer(p_booking_id) then
    raise exception 'Not your session.';
  end if;
  if not exists (
    select 1 from public.delivery_files f join public.deliveries d on d.id = f.delivery_id
    where d.booking_id = p_booking_id
  ) then
    raise exception 'Add at least one photo before submitting.';
  end if;
  update public.deliveries
    set status = 'submitted', submitted_at = now(),
        review_deadline = now() + interval '48 hours', issue_note = null
    where booking_id = p_booking_id and status in ('awaiting_photos', 'issue_reported')
    returning * into v_row;
  if not found then raise exception 'This delivery can no longer be submitted.'; end if;

  select b.client_id, coalesce(p.display_name, 'your photographer')
    into v_client, v_photog_name
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    join public.photographer_profiles p on p.id = s.photographer_id
    where b.id = p_booking_id;

  perform public.create_notification(
    v_client, 'delivery_ready', 'Your photos are ready',
    'Your photos from ' || v_photog_name || ' are ready. You have 48 hours to review them.',
    '/account/sessions/' || v_row.id::text, 'system');
  return v_row;
end $$;

create or replace function public.approve_delivery(p_booking_id uuid, p_by text default 'client')
returns public.deliveries language plpgsql security definer set search_path = '' as $$
declare
  v_row         public.deliveries;
  v_photog_user uuid;
  v_client_name text;
begin
  if p_by = 'client' and not public.is_booking_client(p_booking_id) then
    raise exception 'Not your session.';
  end if;
  update public.deliveries
    set status = 'approved', approved_at = now(), approved_by = p_by
    where booking_id = p_booking_id and status = 'submitted'
    returning * into v_row;
  if not found then return null; end if;
  update public.payout_ledger
    set status = 'eligible', eligible_at = now()
    where booking_id = p_booking_id and status = 'pending';

  select p.user_id, coalesce(pr.full_name, 'Your client')
    into v_photog_user, v_client_name
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    join public.photographer_profiles p on p.id = s.photographer_id
    join public.profiles pr on pr.id = b.client_id
    where b.id = p_booking_id;

  perform public.create_notification(
    v_photog_user, 'delivery_approved', 'Photos approved',
    v_client_name || ' approved your photos.',
    '/photographer/sessions/' || p_booking_id::text, 'system');
  return v_row;
end $$;

create or replace function public.report_delivery_issue(p_booking_id uuid, p_note text)
returns public.deliveries language plpgsql security definer set search_path = '' as $$
declare
  v_row         public.deliveries;
  v_photog_user uuid;
  v_client_name text;
begin
  if not public.is_booking_client(p_booking_id) then raise exception 'Not your session.'; end if;
  if coalesce(btrim(p_note), '') = '' then raise exception 'Please describe the problem.'; end if;
  update public.deliveries
    set status = 'issue_reported', issue_note = left(p_note, 1000)
    where booking_id = p_booking_id and status = 'submitted'
    returning * into v_row;
  if not found then raise exception 'This delivery is not open for review.'; end if;

  select p.user_id, coalesce(pr.full_name, 'Your client')
    into v_photog_user, v_client_name
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    join public.photographer_profiles p on p.id = s.photographer_id
    join public.profiles pr on pr.id = b.client_id
    where b.id = p_booking_id;

  perform public.create_notification(
    v_photog_user, 'delivery_issue', 'A problem was reported',
    v_client_name || ' reported a problem with your photos. Open the session to see their note.',
    '/photographer/sessions/' || p_booking_id::text, 'system');
  return v_row;
end $$;

revoke all on function public.submit_delivery(uuid) from public, anon;
revoke all on function public.approve_delivery(uuid, text) from public, anon;
revoke all on function public.report_delivery_issue(uuid, text) from public, anon;
grant execute on function public.submit_delivery(uuid) to authenticated;
grant execute on function public.approve_delivery(uuid, text) to authenticated;
grant execute on function public.report_delivery_issue(uuid, text) to authenticated;

-- Realtime not needed for deliveries; notifications already published.

-- ── Backfill: deliveries + ledger for bookings made before this migration ───
insert into public.deliveries (booking_id)
  select b.id from public.bookings b
  where not exists (select 1 from public.deliveries d where d.booking_id = b.id)
  on conflict (booking_id) do nothing;

insert into public.payout_ledger (booking_id, photographer_id, gross_cents)
  select b.id, s.photographer_id, round(coalesce(b.package_price, p.base_price, 0) * 100)::int
  from public.bookings b
  join public.availability_slots s on s.id = b.slot_id
  join public.photographer_profiles p on p.id = s.photographer_id
  where not exists (select 1 from public.payout_ledger l where l.booking_id = b.id)
  on conflict (booking_id) do nothing;
