-- MS7, amended by the owner: scheduled messages are their own feature, not part of the chat.
--
-- A delivered one is now a row of `scheduled_arrivals` instead of a `messages` row, so the chat,
-- its unread marks, search, pins, replies and reactions cannot see it, with no filter anywhere
-- to forget. Its delivered and seen marks are on the row: reading the chat says nothing about it.
create table public.scheduled_arrivals (
  id           uuid primary key default gen_random_uuid(),
  space_id     uuid not null references public.spaces (id) on delete cascade,
  sender_id    uuid not null references auth.users (id) on delete cascade,
  body         text not null constraint scheduled_arrival_body check (char_length(body) between 1 and 4000),
  delivered_at timestamptz not null default clock_timestamp(),
  -- The receiver's phone has heard of it.
  received_at  timestamptz,
  -- The receiver opened the Received tab. Filled only while they allow read receipts.
  seen_at      timestamptz,
  seen_by      uuid references auth.users (id) on delete set null,
  -- Set once by notify-new-message, so a repeated call cannot push twice.
  pushed_at    timestamptz,
  -- Who had deleted it for themselves while it was still a chat message.
  hidden_by    uuid[] not null default '{}'
);
create index scheduled_arrivals_space_idx
  on public.scheduled_arrivals (space_id, delivered_at desc);

-- Both of the Room read what arrived; a newcomer sees nothing from before joining.
-- Every write goes through a function or the delivery job.
alter table public.scheduled_arrivals enable row level security;
revoke all on public.scheduled_arrivals from anon, authenticated;
grant select on public.scheduled_arrivals to authenticated;

create policy scheduled_arrivals_select on public.scheduled_arrivals
  for select to authenticated
  using (
    delivered_at >= private.room_since(space_id)
    and not ((select auth.uid()) = any (hidden_by))
  );

-- Move the ones already delivered out of the chat. An unsent one has no words left to keep.
-- Their reactions and pins go with the chat row.
insert into public.scheduled_arrivals
  (id, space_id, sender_id, body, delivered_at, received_at, seen_at, seen_by, pushed_at, hidden_by)
select m.id, m.space_id, m.sender_id, m.body, m.created_at,
       case when r.delivered_at >= m.created_at then m.created_at end,
       case when r.read_at >= m.created_at then m.created_at end,
       case when r.read_at >= m.created_at then r.user_id end,
       m.created_at,
       array(select h.user_id from public.message_hides h where h.message_id = m.id)
from public.scheduled_deliveries d
join public.messages m on m.id = d.message_id
left join public.room_receipts r on r.space_id = m.space_id and r.user_id <> m.sender_id
where m.deleted_at is null and m.body is not null;

delete from public.messages m
using public.scheduled_deliveries d
where m.id = d.message_id;

drop table public.scheduled_deliveries;

alter publication supabase_realtime add table public.scheduled_arrivals;

create or replace function private.deliver_scheduled_messages()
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
        insert into public.scheduled_arrivals (space_id, sender_id, body)
        values (s.space_id, s.sender_id, s.body);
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

-- The push, through the same Edge Function as a message. Created after the move above, so the
-- old ones are not announced again.
create function private.notify_scheduled_arrival()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-new-message',
      body := jsonb_build_object('scheduled_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Delivering matters more than the push.
    raise warning 'notify_scheduled_arrival failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_scheduled_arrival() from public, anon, authenticated;

create trigger on_scheduled_arrival_notify
  after insert on public.scheduled_arrivals
  for each row execute function private.notify_scheduled_arrival();

-- "My phone has the messages" now covers the scheduled ones too.
create or replace function public.mark_rooms_delivered()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;

  insert into public.room_receipts as r (space_id, user_id, delivered_at)
  select m.space_id, me, max(msg.created_at)
  from public.space_members m
  join public.spaces s on s.id = m.space_id and s.type = 'room'
  join public.messages msg
    on msg.space_id = m.space_id and msg.sender_id <> me and msg.created_at >= m.joined_at
  where m.user_id = me
  group by m.space_id
  on conflict (space_id, user_id) do update
    set delivered_at = excluded.delivered_at, updated_at = now()
    where r.delivered_at is null or r.delivered_at < excluded.delivered_at;

  update public.scheduled_arrivals a
     set received_at = now()
    from public.space_members m
   where m.user_id = me and a.space_id = m.space_id and a.sender_id <> me
     and a.received_at is null and a.delivered_at >= private.room_since(a.space_id);
end;
$$;
