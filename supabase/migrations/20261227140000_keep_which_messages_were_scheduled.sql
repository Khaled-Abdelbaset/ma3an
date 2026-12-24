-- MS7: the sender and the partner can list the scheduled messages that have arrived. A delivered
-- message stays an ordinary `messages` row; this table only remembers that it was scheduled.
-- A waiting schedule is still visible to its sender alone.
create table public.scheduled_deliveries (
  message_id   uuid primary key references public.messages (id) on delete cascade,
  space_id     uuid not null references public.spaces (id) on delete cascade,
  delivered_at timestamptz not null default clock_timestamp()
);
create index scheduled_deliveries_space_idx
  on public.scheduled_deliveries (space_id, delivered_at desc);

-- Readable exactly when the message is: the policies of `messages` apply inside the subquery.
alter table public.scheduled_deliveries enable row level security;
revoke all on public.scheduled_deliveries from anon, authenticated;
grant select on public.scheduled_deliveries to authenticated;

create policy scheduled_deliveries_select on public.scheduled_deliveries
  for select to authenticated
  using (exists (select 1 from public.messages m where m.id = scheduled_deliveries.message_id));

create or replace function private.deliver_scheduled_messages()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  s public.scheduled_messages;
  v_next timestamptz;
  v_sent bigint := 0;
  v_message uuid;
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
        values (s.space_id, s.sender_id, gen_random_uuid(), 'text', s.body)
        returning id into v_message;
        insert into public.scheduled_deliveries (message_id, space_id)
        values (v_message, s.space_id);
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
