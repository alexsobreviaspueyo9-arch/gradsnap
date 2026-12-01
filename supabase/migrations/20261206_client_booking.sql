-- ─────────────────────────────────────────────
-- CLIENT BOOKING BACKBONE (2026-12-06). Idempotent. Run by hand.
-- Slot holds (a client reserves a slot for 10 min while paying) + a single
-- cross-photographer calendar feed for clients. Holds expire lazily (any read
-- treats held_until < now() as free). book_slot now refuses a slot actively
-- held by someone else. No Stripe here (payment/webhook come next, dormant).
-- ─────────────────────────────────────────────

alter table public.availability_slots
  add column if not exists held_by    uuid references public.profiles(id) on delete set null,
  add column if not exists held_until  timestamptz;

create index if not exists availability_slots_held_by_idx
  on public.availability_slots (held_by) where held_by is not null;

-- Hold a slot for the signed-in client for 10 minutes. One active hold per
-- client (any earlier hold is released). Re-validates the slot is bookable.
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

  v_until := now() + interval '10 minutes';
  update public.availability_slots set held_by = auth.uid(), held_until = v_until where id = p_slot_id;
  return v_until;
end $$;
revoke all on function public.hold_slot(uuid) from public, anon, authenticated;
grant execute on function public.hold_slot(uuid) to authenticated;

create or replace function public.release_hold(p_slot_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.availability_slots set held_by = null, held_until = null
    where id = p_slot_id and held_by = auth.uid();
end $$;
revoke all on function public.release_hold(uuid) from public, anon, authenticated;
grant execute on function public.release_hold(uuid) to authenticated;

-- Service-role hold release (webhook / cron): clears expired holds everywhere.
create or replace function public.expire_stale_holds()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  update public.availability_slots set held_by = null, held_until = null
    where held_until is not null and held_until < now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function public.expire_stale_holds() from public, anon, authenticated;

-- One calendar feed for clients: every bookable photographer's future slots
-- (open + booked), public fields only. Status derived (held = someone else's
-- live hold). RLS-safe: security definer exposing a fixed public projection.
create or replace function public.client_calendar_slots()
returns table (
  slot_id uuid, photographer_id uuid, photographer_name text, specialty text, bio text,
  avatar_url text, instagram_url text, tiktok_url text,
  slot_date date, start_time time, end_time time, place_name text,
  base_price numeric, status text
)
language sql stable security definer set search_path = '' as $$
  select s.id, pp.id, pp.display_name, pp.specialty, pp.bio, pp.avatar_url,
         pp.instagram_url, pp.tiktok_url,
         s.date, s.start_time, s.end_time, s.place_name, pp.base_price,
         case
           when s.is_booked then 'booked'
           when s.held_until is not null and s.held_until > now() then 'held'
           else 'open'
         end
  from public.availability_slots s
  join public.photographer_profiles pp on pp.id = s.photographer_id
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and public.is_setup_complete(pp.id)
    and s.date >= (now() at time zone 'America/New_York')::date
    and s.date <= (now() at time zone 'America/New_York')::date + 90
  order by s.date, s.start_time
  limit 3000
$$;
revoke all on function public.client_calendar_slots() from public, anon, authenticated;
grant execute on function public.client_calendar_slots() to authenticated;
