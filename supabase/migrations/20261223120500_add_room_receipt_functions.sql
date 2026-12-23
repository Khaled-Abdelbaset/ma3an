-- MA3-179: the two writes of the ticks. Both only move a watermark forward and change nothing
-- (so send no Realtime event) when there is nothing new.

-- "My phone has the messages": for every couple room of mine, the delivered mark moves to my
-- partner's newest message. One call covers all rooms, so the app can call it whenever it starts,
-- comes to the front, reconnects or hears of a new message.
create function public.mark_rooms_delivered()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;

  insert into public.room_receipts as r (space_id, user_id, delivered_at)
  select m.space_id, me, max(msg.created_at)
  from public.space_members m
  join public.spaces s on s.id = m.space_id and s.type = 'couple'
  join public.messages msg
    on msg.space_id = m.space_id and msg.sender_id <> me and msg.created_at >= m.joined_at
  where m.user_id = me
  group by m.space_id
  on conflict (space_id, user_id) do update
    set delivered_at = excluded.delivered_at, updated_at = now()
    where r.delivered_at is null or r.delivered_at < excluded.delivered_at;
end;
$$;

revoke all on function public.mark_rooms_delivered() from public, anon;
grant execute on function public.mark_rooms_delivered() to authenticated;

-- "I have read up to this message" (one of my partner's). The delivered mark always moves; the
-- read mark only when I allow read receipts (consent `read_receipts`, off by default).
create function public.mark_room_read(p_space uuid, p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  since timestamptz;
  seen timestamptz;
  shown timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_member'; end if;

  select created_at into seen from public.messages
  where id = p_message and space_id = p_space and sender_id <> me and created_at >= since;
  if seen is null then raise exception 'invalid_input'; end if;

  if private.has_consent(me, 'read_receipts') then shown := seen; end if;

  insert into public.room_receipts as r (space_id, user_id, delivered_at, read_at)
  values (p_space, me, seen, shown)
  on conflict (space_id, user_id) do update
    set delivered_at = greatest(r.delivered_at, excluded.delivered_at),
        read_at = greatest(r.read_at, excluded.read_at),
        updated_at = now()
    where r.delivered_at is distinct from greatest(r.delivered_at, excluded.delivered_at)
       or r.read_at is distinct from greatest(r.read_at, excluded.read_at);
end;
$$;

revoke all on function public.mark_room_read(uuid, uuid) from public, anon;
grant execute on function public.mark_room_read(uuid, uuid) to authenticated;
