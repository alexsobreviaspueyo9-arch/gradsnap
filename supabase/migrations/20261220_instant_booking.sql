-- Instant booking, step 2 (2026-12) — idempotent, safe to re-run.
-- Run in the Supabase SQL Editor (or: node scripts/run-sql.mjs <this file>).
--
-- "Pay = booked" already lives in reserveSession (hold_slot -> checkout ->
-- book_held_slot -> runPostBooking); there is no photographer approval step and
-- booked slots can't be edited or deleted (the delete is FK-guarded). This bumps
-- the hold window to 15 minutes and records a photographer's acknowledgement
-- that open slots are binding bookings.

-- Hold a slot for 15 minutes (was 10). Body unchanged otherwise.
create or replace function public.hold_slot(p_slot_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_slot public.availability_slots%rowtype; v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'You must be signed in to reserve a slot.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then
    raise exception 'Only client accounts can book sessions.';
  end if;

  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;
  if v_slot.is_booked then raise exception 'This slot has already been booked.'; end if;
  if v_slot.held_until is not null and v_slot.held_until > now() and v_slot.held_by <> auth.uid() then
    raise exception 'Someone else is reserving this slot right now. Try another time.';
  end if;
  if not public.is_setup_complete(v_slot.photographer_id) then
    raise exception 'This photographer is not taking bookings yet.';
  end if;
  if not coalesce((select listed from public.photographer_profiles where id = v_slot.photographer_id), true) then
    raise exception 'This photographer is not accepting new bookings right now.';
  end if;

  -- One hold per client.
  update public.availability_slots set held_by = null, held_until = null
    where held_by = auth.uid() and id <> p_slot_id;

  v_until := now() + interval '15 minutes';
  update public.availability_slots set held_by = auth.uid(), held_until = v_until where id = p_slot_id;
  return v_until;
end $$;
revoke all on function public.hold_slot(uuid) from public, anon, authenticated;
grant execute on function public.hold_slot(uuid) to authenticated;

-- A photographer's acknowledgement that posting open slots creates binding
-- bookings with cancellation penalties, tied to the terms version acknowledged.
alter table public.photographer_profiles
  add column if not exists availability_terms_version     text,
  add column if not exists availability_terms_accepted_at timestamptz;
