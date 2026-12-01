-- ─────────────────────────────────────────────
-- CLIENT PAYMENT + POST-BOOKING (2026-12-07). Idempotent. Run by hand.
-- Service-role booking (called after payment, since the webhook has no
-- auth.uid()), webhook idempotency, and a message kind for auto/system chat
-- lines. All dormant until Stripe is live; the dev simulator exercises it.
-- ─────────────────────────────────────────────

-- Auto (client's first message) and system (the "booked" pill) chat lines.
alter table public.booking_messages
  add column if not exists kind text not null default 'user'
    check (kind in ('user', 'auto', 'system'));

-- Webhook idempotency: each Stripe event id is processed at most once.
create table if not exists public.processed_stripe_events (
  event_id   text primary key,
  created_at timestamptz not null default now()
);
alter table public.processed_stripe_events enable row level security;
-- No policies: only the service role (webhook) touches it.

-- Book a slot for a client after payment. Service role only (webhook / dev
-- simulator): takes an explicit client, re-validates the slot, books it
-- (confirmed + paid), clears the hold, writes the payout ledger entry. Idempotent:
-- an existing non-cancelled booking for the slot is returned unchanged.
create or replace function public.book_held_slot(
  p_slot_id uuid, p_client_id uuid, p_ref_code text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_slot    public.availability_slots%rowtype;
  v_existing uuid;
  v_booking uuid;
  v_source  text := 'marketplace';
  v_price   numeric;
  v_gross   integer;
  v_fee     integer;
  v_plat    integer;
  v_start   timestamptz;
begin
  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;

  -- Idempotency: already booked by this client?
  select id into v_existing from public.bookings
    where slot_id = p_slot_id and client_id = p_client_id and status <> 'cancelled'
    limit 1;
  if v_existing is not null then return v_existing; end if;

  if v_slot.is_booked then raise exception 'This slot has already been booked.'; end if;
  if not public.is_setup_complete(v_slot.photographer_id) then
    raise exception 'This photographer is not taking bookings yet.';
  end if;

  v_start := (v_slot.date + v_slot.start_time) at time zone 'America/New_York';

  if p_ref_code is not null and exists (
    select 1 from public.photographer_profiles
    where id = v_slot.photographer_id and ref_code = p_ref_code
  ) then
    v_source := 'photographer_link';
  end if;

  update public.availability_slots
    set is_booked = true, held_by = null, held_until = null
    where id = p_slot_id;

  insert into public.bookings (slot_id, client_id, status, payment_status, source, occurrence_start)
  values (p_slot_id, p_client_id, 'confirmed', 'paid', v_source, v_start)
  returning id into v_booking;

  -- Payout ledger (dollars -> cents; client 6% min $6, platform 15%).
  v_price := coalesce((select base_price from public.photographer_profiles where id = v_slot.photographer_id), 0);
  v_gross := round(v_price * 100);
  v_fee   := greatest(round(v_gross * 0.06), 600);
  v_plat  := round(v_gross * 0.15);
  insert into public.payout_ledger
    (booking_id, photographer_id, gross_cents, client_fee_cents, platform_fee_cents, net_cents, status)
  values (v_booking, v_slot.photographer_id, v_gross, v_fee, v_plat, v_gross - v_plat, 'pending');

  return v_booking;
end $$;
revoke all on function public.book_held_slot(uuid, uuid, text) from public, anon, authenticated;
-- service_role only (no grant to authenticated).
