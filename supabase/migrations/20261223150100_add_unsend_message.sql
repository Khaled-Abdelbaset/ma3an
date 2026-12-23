-- MA3-180 (MS3): "unsend for both", within 15 minutes of sending (decision Q9). The limit is
-- checked here with the server's clock, so a phone with a wrong time or a modified app cannot
-- stretch it. The row stays, without its content, so both phones show "message deleted" and the
-- change reaches them through Realtime. A message has no file in storage today (stickers are
-- bundled in the app); a later media kind must delete its file when it is unsent.
--
-- Errors: not_authenticated, not_found (not mine, or not in a room I can read), too_late.
create function public.unsend_message(p_message uuid)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  select * into result from public.messages m
  where m.id = p_message and m.sender_id = me and m.created_at >= private.room_since(m.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;

  -- A repeat after a lost answer succeeds, even once the time has passed.
  if result.deleted_at is not null then return result; end if;

  if result.created_at < clock_timestamp() - interval '15 minutes' then
    raise exception 'too_late';
  end if;

  update public.messages
  set deleted_at = clock_timestamp(), body = null, item_id = null
  where id = result.id
  returning * into result;
  return result;
end;
$$;

revoke all on function public.unsend_message(uuid) from public, anon;
grant execute on function public.unsend_message(uuid) to authenticated;
