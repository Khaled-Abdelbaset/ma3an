-- MA3-183: when a ping is sent, ask the notify-ping Edge Function to push to the receiver.
-- pg_net is asynchronous: pinging never waits for the push and never fails because of it. The
-- request carries only the ping id; the function reads everything else itself.
create function private.notify_ping()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-ping',
      body := jsonb_build_object('ping_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Saving the ping matters more than the push.
    raise warning 'notify_ping failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_ping() from public, anon, authenticated;

create trigger on_ping_created_notify
  after insert on public.pings
  for each row execute function private.notify_ping();
