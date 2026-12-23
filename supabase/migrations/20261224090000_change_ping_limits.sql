-- MA3-183: new ping limits, decided by the owner on 2026-12-24.
--   3 pings to the partner in any 5 minutes (was 5 a minute, all kinds together);
--   200 pings of any kind in any 24 hours (was 30);
--   habit reminders keep their own limit: 3 in 24 hours to one person in a space.
-- Grants are kept by create or replace.
create or replace function public.send_ping(
  p_space uuid,
  p_client_id uuid,
  p_kind text,
  p_target uuid default null
)
returns public.pings
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  target uuid;
  result public.pings;
  message_id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null or p_kind is null then
    raise exception 'invalid_input';
  end if;
  if p_kind not in ('thinking', 'nudge_soft', 'nudge_long', 'habit') then
    raise exception 'invalid_kind';
  end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;

  -- One ping at a time per person: keeps the limits and the retry check honest.
  perform pg_advisory_xact_lock(hashtextextended('send_ping:' || me::text, 0));

  -- A retry of a ping that did arrive returns it again.
  select * into result from public.pings where sender_id = me and client_id = p_client_id;
  if found then return result; end if;

  if p_kind = 'habit' then
    if not exists (select 1 from public.spaces where id = p_space and type in ('couple', 'group')) then
      raise exception 'not_shared';
    end if;
    select user_id into target from public.space_members
    where space_id = p_space and user_id = p_target and user_id <> me;
    if target is null then raise exception 'no_target'; end if;
  else
    if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
    select user_id into target from public.space_members
    where space_id = p_space and user_id <> me;
    if target is null then raise exception 'no_partner'; end if;
    if p_target is not null and p_target <> target then raise exception 'no_target'; end if;
  end if;

  if p_kind = 'habit' and (select count(*) from public.pings
        where sender_id = me and receiver_id = target and space_id = p_space and kind = 'habit'
          and created_at > clock_timestamp() - interval '24 hours') >= 3 then
    raise exception 'reminder_limit';
  end if;
  -- Habit reminders have their own limit above, so only pings to the partner count in a burst.
  if p_kind <> 'habit' and (select count(*) from public.pings
        where sender_id = me and kind <> 'habit'
          and created_at > clock_timestamp() - interval '5 minutes') >= 3 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.pings
        where sender_id = me and created_at > clock_timestamp() - interval '24 hours') >= 200 then
    raise exception 'rate_limited';
  end if;

  insert into public.pings (space_id, sender_id, receiver_id, client_id, kind)
  values (p_space, me, target, p_client_id, p_kind)
  returning * into result;

  if p_kind <> 'habit' then
    insert into public.messages (space_id, sender_id, client_id, kind, item_id)
    values (p_space, me, p_client_id, 'ping', p_kind)
    returning id into message_id;
    insert into public.message_push_log (message_id) values (message_id);
  end if;

  return result;
end;
$$;

create or replace function public.ping_usage()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'used', (select count(*) from public.pings
             where sender_id = (select auth.uid())
               and created_at > clock_timestamp() - interval '24 hours'),
    'limit', 200
  );
$$;

