-- MA3-11 (SM6): typing and "here now" travel over a private Realtime channel, one per Room, named
-- 'presence:<space id>'. Nothing is stored. Realtime asks these policies when a phone joins:
--
--   receive: a member of that Room;
--   send:    a member who has switched `presence_visible` on. It is off by default, so nothing is
--            said about a person until they ask for it, whatever their app does.
--
-- Realtime remembers the answer for the connection, so the app also leaves and rejoins the channel
-- when the switch changes.
create function private.presence_allowed(p_topic text, p_send boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- Checked before the cast: any other channel name must answer "no", not fail.
  if p_topic is null or p_topic !~
    '^presence:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  if private.room_since(substr(p_topic, 10)::uuid) is null then return false; end if;
  return not p_send or private.has_consent((select auth.uid()), 'presence_visible');
end;
$$;

revoke all on function private.presence_allowed(text, boolean) from public, anon;
grant execute on function private.presence_allowed(text, boolean) to authenticated;

create policy room_presence_receive on realtime.messages
  for select to authenticated
  using (
    extension in ('broadcast', 'presence')
    and private.presence_allowed((select realtime.topic()), false)
  );

create policy room_presence_send on realtime.messages
  for insert to authenticated
  with check (
    extension in ('broadcast', 'presence')
    and private.presence_allowed((select realtime.topic()), true)
  );
