-- MA3-182 (MS5): the newest status of each current member of one couple space. Older entries are
-- history, so an expired newest entry never brings back the one before it. Expiry is judged by
-- the app (it has to redraw at that moment anyway), and the entry's day also answers "checked in
-- today?". Security invoker: the select policies of statuses and space_members apply. A partner
-- who left is not a member any more, so their last status is not shown.
create function public.room_statuses(p_space uuid)
returns setof public.statuses
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (s.user_id) s.*
  from public.statuses s
  join public.space_members m on m.space_id = s.space_id and m.user_id = s.user_id
  where s.space_id = p_space
  order by s.user_id, s.created_at desc;
$$;

revoke all on function public.room_statuses(uuid) from public, anon;
grant execute on function public.room_statuses(uuid) to authenticated;
