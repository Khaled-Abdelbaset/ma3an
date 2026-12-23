-- MA3-182 (MS5): switching "share your mood" off takes the status that is showing down. The
-- update reaches the partner through Realtime. What was shared earlier stays in the log, like a
-- sent message.
create function private.end_status_on_consent_off()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.mood_sharing then
    update public.statuses set expires_at = clock_timestamp()
    where id in (
        select distinct on (space_id) id from public.statuses
        where user_id = new.user_id
        order by space_id, created_at desc
      )
      and (expires_at is null or expires_at > clock_timestamp());
  end if;
  return new;
end;
$$;

revoke all on function private.end_status_on_consent_off() from public, anon, authenticated;

create trigger on_mood_sharing_changed
  after update of mood_sharing on public.profile_consents
  for each row execute function private.end_status_on_consent_off();
