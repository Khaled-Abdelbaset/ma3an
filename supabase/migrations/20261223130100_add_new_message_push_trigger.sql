-- MA3-179: when a message is sent, ask the notify-new-message Edge Function to push to the
-- partner. pg_net is asynchronous: sending never waits for the push and never fails because of
-- it. The request carries only the message id; the function reads everything else itself.
create function private.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-new-message',
      body := jsonb_build_object('message_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Saving the message matters more than the push.
    raise warning 'notify_new_message failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_new_message() from public, anon, authenticated;

create trigger on_message_created_notify
  after insert on public.messages
  for each row execute function private.notify_new_message();
