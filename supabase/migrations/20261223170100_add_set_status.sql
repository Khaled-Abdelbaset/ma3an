-- MA3-182 (MS5): the only way to write a status. Two modes:
--   set  (p_send false): add an entry to the log; the newest unexpired entry is shown.
--   send (p_send true):  the same, plus a status sticker message in the room.
-- Its own function on purpose: send_message() belongs to text and stickers.
--
-- A preset is stored as its id (the wording and emoji live in the app). A custom status is an
-- emoji and a few words. p_minutes is a duration, not a time, so a phone with a wrong clock
-- cannot make a status expire at the wrong moment. p_day is the phone's local day.
--
-- Consent `mood_sharing` is checked here: a status is by definition shown to the partner, so it
-- cannot be set while the person has sharing switched off.
create function public.set_status(
  p_space uuid,
  p_client_id uuid,
  p_day date,
  p_preset text default null,
  p_emoji text default null,
  p_label text default null,
  p_minutes integer default null,
  p_send boolean default false
)
returns public.statuses
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean_emoji constant text := nullif(btrim(p_emoji, E' \t\n\r'), '');
  clean_label constant text := nullif(btrim(p_label, E' \t\n\r'), '');
  now_ constant timestamptz := clock_timestamp();
  result public.statuses;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null or p_day is null or p_send is null then
    raise exception 'invalid_input';
  end if;
  -- Time zones put a phone's day at most one day away from the server's (UTC) day.
  if abs(p_day - (now_ at time zone 'utc')::date) > 1 then raise exception 'invalid_day'; end if;
  if p_minutes is not null and p_minutes not between 1 and 10080 then
    raise exception 'invalid_input';
  end if;
  -- Either a preset id, or an emoji with words.
  if p_preset is not null then
    if p_preset !~ '^[a-z0-9_-]{1,32}$' or clean_emoji is not null or clean_label is not null then
      raise exception 'invalid_input';
    end if;
  elsif clean_emoji is null or clean_label is null
     or char_length(clean_emoji) > 16 or char_length(clean_label) > 80 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  -- The same lock as send_message(): one write at a time per person.
  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.statuses
  where space_id = p_space and user_id = me and client_id = p_client_id;
  if found then return result; end if;

  if not private.has_consent(me, 'mood_sharing') then raise exception 'mood_sharing_off'; end if;
  if p_send and not exists (
    select 1 from public.space_members where space_id = p_space and user_id <> me
  ) then
    raise exception 'no_partner';
  end if;

  if (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 minute') >= 10
     or (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 day') >= 200 then
    raise exception 'rate_limited';
  end if;

  insert into public.statuses
    (space_id, user_id, client_id, day, preset_id, emoji, label, expires_at, created_at)
  values
    (p_space, me, p_client_id, p_day, p_preset, clean_emoji, clean_label,
     now_ + make_interval(mins => p_minutes), now_)
  returning * into result;

  if p_send then
    -- A preset message carries the id, a custom one its emoji and words as text.
    insert into public.messages (space_id, sender_id, client_id, kind, body, item_id)
    values (p_space, me, p_client_id, 'status', clean_emoji || ' ' || clean_label, p_preset);
  end if;
  return result;
end;
$$;

revoke all on function public.set_status(uuid, uuid, date, text, text, text, integer, boolean)
  from public, anon;
grant execute on function public.set_status(uuid, uuid, date, text, text, text, integer, boolean)
  to authenticated;

-- Removing my status ends it now; the entry stays in the log. Allowed with sharing off.
create function public.clear_status(p_space uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;
  update public.statuses set expires_at = clock_timestamp()
  where id = (
      select id from public.statuses
      where space_id = p_space and user_id = me
      order by created_at desc
      limit 1
    )
    and (expires_at is null or expires_at > clock_timestamp());
end;
$$;

revoke all on function public.clear_status(uuid) from public, anon;
grant execute on function public.clear_status(uuid) to authenticated;
