-- ─────────────────────────────────────────────
-- SETTINGS v2 — privacy wiring (2026-12-03). Idempotent. Run by hand.
--   1. New-message email honors notification_prefs.email_new_message.
--   2. Public profile indexability (search_indexing) exposed to anon for
--      noindex + sitemap exclusion.
-- ─────────────────────────────────────────────

-- 1) Gate the throttled new-message email on the recipient's email_new_message
--    pref (default on when no row). Same return type as before, so no drop.
create or replace function public.claim_message_notification(p_message_id uuid, p_sender_id uuid)
returns table (
  recipient_email text,
  recipient_name  text,
  recipient_role  text,
  sender_name     text,
  conversation_id uuid
)
language plpgsql
security definer set search_path = ''
as $$
declare
  v_message      public.booking_messages;
  v_conversation public.conversations;
  v_photographer public.photographer_profiles;
  v_to_client    boolean;
  v_recipient    uuid;
  v_latest       timestamptz;
begin
  select * into v_message
  from public.booking_messages
  where id = p_message_id and sender_id = p_sender_id;
  if not found then
    return;
  end if;

  select * into v_conversation
  from public.conversations
  where id = v_message.conversation_id
  for update;

  select * into v_photographer
  from public.photographer_profiles
  where id = v_conversation.photographer_id;

  select max(created_at) into v_latest
  from public.booking_messages
  where booking_messages.conversation_id = v_conversation.id;

  v_to_client := v_message.sender_id <> v_conversation.client_id;

  if v_to_client then
    if v_conversation.client_last_read_at >= v_latest
       or v_conversation.client_last_notified_at > now() - interval '30 minutes'
       or not coalesce((select np.email_new_message from public.notification_prefs np
                        where np.user_id = v_conversation.client_id), true) then
      return;
    end if;
    update public.conversations set client_last_notified_at = now() where id = v_conversation.id;
    v_recipient := v_conversation.client_id;
  else
    if v_photographer.user_id is null
       or v_conversation.photographer_last_read_at >= v_latest
       or v_conversation.photographer_last_notified_at > now() - interval '30 minutes'
       or not coalesce((select np.email_new_message from public.notification_prefs np
                        where np.user_id = v_photographer.user_id), true) then
      return;
    end if;
    update public.conversations set photographer_last_notified_at = now() where id = v_conversation.id;
    v_recipient := v_photographer.user_id;
  end if;

  return query
  select
    r.email,
    r.full_name,
    case when v_to_client then 'client' else 'photographer' end,
    coalesce(nullif(s.full_name, ''), case when v_to_client then v_photographer.display_name end),
    v_conversation.id
  from public.profiles r, public.profiles s
  where r.id = v_recipient and s.id = v_message.sender_id;
end;
$$;
revoke all on function public.claim_message_notification(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_message_notification(uuid, uuid) to service_role;

-- 1b) Repair: 20261201 recreated public_photographer_cards() without photo_spots
--     (a regression — the campus map reads it). Restore the 7-column version.
drop function if exists public.public_photographer_cards();
create function public.public_photographer_cards()
returns table (
  photographer_id uuid, cover_image_url text, rating_avg numeric, review_count integer,
  response_hours numeric, min_package_price numeric, photo_spots text[]
)
language sql stable security definer set search_path = '' as $$
  select
    pp.id,
    (select ph.image_url from public.portfolio_photos ph
     where ph.photographer_id = pp.id order by ph.sort_order, ph.id limit 1),
    (select round(avg(r.rating)::numeric, 1) from public.reviews r
     where r.photographer_id = pp.id and r.removed_at is null),
    (select count(*)::integer from public.reviews r
     where r.photographer_id = pp.id and r.removed_at is null),
    (select case when count(*) >= 3 then round(
       (percentile_cont(0.5) within group (
         order by extract(epoch from (b.responded_at - b.created_at)) / 3600))::numeric, 1) end
     from public.bookings b
     join public.availability_slots s on s.id = b.slot_id
     where s.photographer_id = pp.id and b.responded_at is not null
       and b.created_at > now() - interval '90 days'),
    (select min(pk.price) from public.photographer_packages pk where pk.photographer_id = pp.id),
    pp.photo_spots
  from public.photographer_profiles pp
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
  limit 200
$$;
revoke all on function public.public_photographer_cards() from public, anon, authenticated;
grant execute on function public.public_photographer_cards() to anon, authenticated;

-- 2) Indexability for anon (robots noindex + sitemap). photographer_settings is
--    owner-only via RLS, so expose just the indexable flag through security
--    definer helpers. "Indexable" = listed, claimed, contracted AND opted in.
create or replace function public.public_photographer_indexable(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.photographer_profiles pp
    left join public.photographer_settings ps on ps.photographer_id = pp.id
    where pp.id = p_id
      and pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
      and coalesce(ps.search_indexing, true)
  )
$$;
revoke all on function public.public_photographer_indexable(uuid) from public, anon, authenticated;
grant execute on function public.public_photographer_indexable(uuid) to anon, authenticated;

create or replace function public.public_indexable_photographer_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select pp.id
  from public.photographer_profiles pp
  left join public.photographer_settings ps on ps.photographer_id = pp.id
  where pp.status = 'claimed' and pp.has_signed_contract and coalesce(pp.listed, true)
    and coalesce(ps.search_indexing, true)
  limit 200
$$;
revoke all on function public.public_indexable_photographer_ids() from public, anon, authenticated;
grant execute on function public.public_indexable_photographer_ids() to anon, authenticated;
