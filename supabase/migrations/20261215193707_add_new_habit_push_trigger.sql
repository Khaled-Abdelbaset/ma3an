-- MA3-34: when a habit is added, ask the notify-new-habit Edge Function to push to the other
-- members. The call goes through pg_net, which is asynchronous: the insert never waits for the
-- push and never fails because of it.
--
-- The request carries only the new habit's id and no secret. The function does not trust the
-- body: it reads the habit with its own service-role key, sends only for a habit created in
-- the last two minutes, and only once per habit (habit_push_log). The function is deployed with
-- verify_jwt = false for that reason; the URL is the project's public one.
create extension if not exists pg_net;

create function private.notify_new_habit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-new-habit',
      body := jsonb_build_object('habit_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Saving the habit matters more than the push.
    raise warning 'notify_new_habit failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_new_habit() from public, anon, authenticated;

create trigger on_habit_created_notify
  after insert on public.habits
  for each row execute function private.notify_new_habit();
