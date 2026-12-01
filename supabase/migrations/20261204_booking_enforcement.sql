-- ─────────────────────────────────────────────
-- BOOKING PREFERENCE ENFORCEMENT (2026-12-04). Idempotent. Run by hand.
-- book_slot() now enforces the photographer's photographer_settings:
--   paused (listed), min_notice_hours, booking_window_days, buffer_minutes,
--   max_sessions_per_day — all in America/New_York. An advisory lock per
--   photographer serializes concurrent bookings so buffer / per-day caps can't
--   be raced across two different slots.
-- public_open_slots() hides slots that break notice / window for guests.
-- Signatures are unchanged, so no DROP and grants are preserved.
-- ─────────────────────────────────────────────

create or replace function public.book_slot(
  p_slot_id uuid, p_occurrence_start timestamptz, p_ref_code text default null
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_slot     public.availability_slots%rowtype;
  v_booking  public.bookings%rowtype;
  v_source   text := 'marketplace';
  v_listed   boolean;
  v_notice   integer;
  v_window   integer;
  v_buffer   integer;
  v_max      integer;
  v_duration interval;
  v_start    timestamptz;
  v_end      timestamptz;
  v_today    date;
  v_day      date;
  v_count    integer;
begin
  if auth.uid() is null then raise exception 'You must be signed in to book a slot.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'client') then
    raise exception 'Only client accounts can book sessions.';
  end if;

  select * into v_slot from public.availability_slots where id = p_slot_id for update;
  if not found then raise exception 'This slot no longer exists.'; end if;
  if p_occurrence_start <= now() then raise exception 'This time has already passed.'; end if;

  -- Serialize concurrent bookings for this photographer (buffer / per-day race).
  perform pg_advisory_xact_lock(hashtext(v_slot.photographer_id::text));

  -- Booking preferences (defaults match the photographer_settings column defaults).
  select coalesce(pp.listed, true),
         coalesce(ps.min_notice_hours, 24),
         coalesce(ps.booking_window_days, 90),
         coalesce(ps.buffer_minutes, 0),
         ps.max_sessions_per_day
    into v_listed, v_notice, v_window, v_buffer, v_max
  from public.photographer_profiles pp
  left join public.photographer_settings ps on ps.photographer_id = pp.id
  where pp.id = v_slot.photographer_id;

  if not coalesce(v_listed, true) then
    raise exception 'This photographer is not accepting new bookings right now.';
  end if;

  if p_occurrence_start < now() + make_interval(hours => v_notice) then
    raise exception 'This photographer needs more notice. Please pick a later time.';
  end if;

  v_today := (now() at time zone 'America/New_York')::date;
  v_day   := (p_occurrence_start at time zone 'America/New_York')::date;
  if v_day > v_today + v_window then
    raise exception 'This time is too far out. Please pick an earlier date.';
  end if;

  v_duration := v_slot.end_time - v_slot.start_time;
  v_start := p_occurrence_start;
  v_end   := p_occurrence_start + v_duration;

  -- Buffer: no active session within v_buffer minutes on either side.
  if v_buffer > 0 and exists (
    select 1
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    where s.photographer_id = v_slot.photographer_id
      and b.status in ('pending', 'confirmed')
      and b.occurrence_start is not null
      and tstzrange(
            b.occurrence_start - make_interval(mins => v_buffer),
            b.occurrence_start + (s.end_time - s.start_time) + make_interval(mins => v_buffer),
            '[]'
          ) && tstzrange(v_start, v_end, '[]')
  ) then
    raise exception 'This time is too close to another session. Please pick another time.';
  end if;

  -- Per-day cap (America/New_York).
  if v_max is not null then
    select count(*) into v_count
    from public.bookings b
    join public.availability_slots s on s.id = b.slot_id
    where s.photographer_id = v_slot.photographer_id
      and b.status in ('pending', 'confirmed')
      and b.occurrence_start is not null
      and (b.occurrence_start at time zone 'America/New_York')::date = v_day;
    if v_count >= v_max then
      raise exception 'This photographer is fully booked that day. Please pick another date.';
    end if;
  end if;

  -- Slot availability (unchanged): single slots flip is_booked; recurring slots
  -- reject a taken occurrence.
  if v_slot.rrule is null then
    if v_slot.is_booked then raise exception 'This slot has already been booked.'; end if;
    update public.availability_slots set is_booked = true where id = p_slot_id;
  elsif exists (
    select 1 from public.bookings
    where slot_id = p_slot_id and occurrence_start = p_occurrence_start and status <> 'cancelled'
  ) then
    raise exception 'This time has already been booked.';
  end if;

  if p_ref_code is not null and exists (
    select 1 from public.photographer_profiles
    where id = v_slot.photographer_id and ref_code = p_ref_code
  ) then
    v_source := 'photographer_link';
  end if;

  insert into public.bookings (slot_id, client_id, status, source, occurrence_start)
  values (p_slot_id, auth.uid(), 'pending', v_source, p_occurrence_start)
  returning * into v_booking;
  return v_booking;
end $$;
revoke all on function public.book_slot(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_slot(uuid, timestamptz, text) to authenticated;

-- Hide slots that break notice / window from guests (listed already filtered).
create or replace function public.public_open_slots(p_photographer_id uuid default null)
returns table (id uuid, photographer_id uuid, date date, start_time time, end_time time)
language sql stable security definer set search_path = '' as $$
  select s.id, s.photographer_id, s.date, s.start_time, s.end_time
  from public.availability_slots s
  join public.photographer_profiles pp on pp.id = s.photographer_id
  left join public.photographer_settings ps on ps.photographer_id = pp.id
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and not s.is_booked
    and (p_photographer_id is null or s.photographer_id = p_photographer_id)
    and s.date + s.start_time
        > (now() at time zone 'America/New_York') + make_interval(hours => coalesce(ps.min_notice_hours, 24))
    and s.date <= (now() at time zone 'America/New_York')::date + coalesce(ps.booking_window_days, 90)
  order by s.date, s.start_time
  limit 2000
$$;
