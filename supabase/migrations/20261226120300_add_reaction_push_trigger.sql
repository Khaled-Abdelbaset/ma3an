-- MA3-10 (CP1): when someone reacts for the first time to a target, ask the notify-reaction Edge
-- Function to push to the other person. Changing or removing the reaction is an update and sends
-- nothing. pg_net is asynchronous: reacting never waits for the push or fails because of it.
create function private.notify_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-reaction',
      body := jsonb_build_object('reaction_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'notify_reaction failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_reaction() from public, anon, authenticated;

create trigger on_reaction_created_notify
  after insert on public.reactions
  for each row execute function private.notify_reaction();
