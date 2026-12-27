-- MA3-322: tells the other person that the sit-down's day moved, or that it started. The Edge
-- Function notify-sit-down reads the cycle itself and sends no content.
create function private.notify_sit_down()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  event text;
begin
  if old.started_at is null and new.started_at is not null then
    event := 'started';
  elsif new.moved_at is distinct from old.moved_at then
    event := 'moved';
  else
    return new;
  end if;
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-sit-down',
      body := jsonb_build_object('cycle_id', new.id, 'event', event),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'notify_sit_down failed: %', sqlerrm;
  end;
  return new;
end;
$$;
revoke all on function private.notify_sit_down() from public, anon, authenticated;

create trigger on_sit_cycle_notify
  after update on public.sit_cycles
  for each row execute function private.notify_sit_down();
