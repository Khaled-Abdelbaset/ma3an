-- MS7: delivery. A plain SQL job (docs/JOBS.md): inserting the message fires the trigger that
-- already pushes new messages (notify-new-message), so no new Edge Function or secret is needed,
-- and nothing depends on the sender's phone.

-- Sends what is due. One bad row is paused and logged without holding up the others.
create function private.deliver_scheduled_messages()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  s public.scheduled_messages;
  v_next timestamptz;
  v_sent bigint := 0;
begin
  for s in
    select * from public.scheduled_messages
    where status = 'active' and next_at <= clock_timestamp()
    order by next_at
    limit 200
    for update skip locked
  loop
    begin
      if not exists (
        select 1 from public.space_members m
        join public.spaces r on r.id = m.space_id and r.type = 'room'
        where m.space_id = s.space_id and m.user_id = s.sender_id
      ) then
        delete from public.scheduled_messages where id = s.id;
      elsif not exists (select 1 from public.space_members
                        where space_id = s.space_id and user_id <> s.sender_id) then
        update public.scheduled_messages
           set status = 'paused', pause_reason = 'partner_left', updated_at = clock_timestamp()
         where id = s.id;
      else
        insert into public.messages (space_id, sender_id, client_id, kind, body)
        values (s.space_id, s.sender_id, gen_random_uuid(), 'text', s.body);
        v_sent := v_sent + 1;

        v_next := null;
        if s.repeat <> 'none' then
          -- From the day after this one; occurrences missed by an outage are not sent in a burst.
          v_next := private.next_occurrence(
            (s.next_at at time zone s.timezone)::date + 1, s.send_time, s.timezone, s.repeat,
            s.weekdays, s.until_date, clock_timestamp());
        end if;
        if v_next is null then
          delete from public.scheduled_messages where id = s.id;
        else
          update public.scheduled_messages
             set next_at = v_next, last_sent_at = clock_timestamp()
           where id = s.id;
        end if;
      end if;
    exception when others then
      update public.scheduled_messages
         set status = 'paused', pause_reason = 'failed', updated_at = clock_timestamp()
       where id = s.id;
      raise warning 'scheduled message % failed: %', s.id, sqlerrm;
    end;
  end loop;
  return v_sent;
end;
$$;

-- Leaving the Room ends my schedules there. The one who stays keeps theirs, paused, so nothing
-- written for one partner can later reach another without the sender saying so.
create function private.stop_scheduled_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.scheduled_messages
   where space_id = old.space_id and sender_id = old.user_id;
  update public.scheduled_messages
     set status = 'paused', pause_reason = 'partner_left', updated_at = clock_timestamp()
   where space_id = old.space_id;
  return old;
end;
$$;

create trigger space_members_stop_scheduled
  after delete on public.space_members
  for each row execute function private.stop_scheduled_messages();

-- The per-minute job runs on every tick, so cron's own history needs pruning too.
create function private.cleanup_scheduled_history()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_writes bigint;
  v_cron bigint;
begin
  delete from private.schedule_writes where at < now() - interval '1 day';
  get diagnostics v_writes = row_count;
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  get diagnostics v_cron = row_count;
  return v_writes + v_cron;
end;
$$;

revoke all on function
  private.deliver_scheduled_messages(),
  private.stop_scheduled_messages(),
  private.cleanup_scheduled_history()
  from public, anon, authenticated;

-- The WHERE keeps an idle minute out of job_runs: nothing due, nothing runs.
select cron.schedule('deliver_scheduled_messages', '* * * * *',
  $$select private.run_job('deliver_scheduled_messages', 'private.deliver_scheduled_messages'::regproc)
    where exists (select 1 from public.scheduled_messages where status = 'active' and next_at <= now())$$);
select cron.schedule('cleanup_scheduled_history', '45 3 * * *',
  $$select private.run_job('cleanup_scheduled_history', 'private.cleanup_scheduled_history'::regproc)$$);
