-- MA3-178 (MS1): the one rule of the couple Room, used by every Room policy and function.
--
-- Returns the moment from which the caller may read the room of p_space: the time they joined it,
-- or null when the space is not a couple space or they are not a member (null compares as "no").
-- "Couple only" is decided here, in the database, so a group can never inherit a room.
--
-- Why "from when I joined": if one partner leaves and someone new takes the seat, the newcomer
-- must not read what the two people before them wrote. Nothing can be sent while a person is
-- alone (send_message refuses), so a couple never misses a message because of this.
create function private.room_since(p_space uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select m.joined_at
  from public.space_members m
  join public.spaces s on s.id = m.space_id
  where m.space_id = p_space
    and m.user_id = (select auth.uid())
    and s.type = 'couple';
$$;

revoke all on function private.room_since(uuid) from public, anon;
grant execute on function private.room_since(uuid) to authenticated;
