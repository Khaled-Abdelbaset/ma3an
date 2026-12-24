-- MS7: messages written now and delivered later, once or repeating.
--
-- A schedule lives in its own table and becomes an ordinary `messages` row only when it is due.
-- So the partner cannot see it early by any route (history, Realtime, push), and ticks, unsend
-- and delete-for-me need no special case. A one-time schedule is deleted once delivered; a
-- repeating one moves `next_at` on.
--
-- The time is stored as the sender meant it (date, clock time, IANA zone) plus `next_at`, the
-- instant computed from them, so a repeat stays at 07:00 local across daylight-saving changes.
create table public.scheduled_messages (
  -- Chosen by the phone, so a retry after a lost answer cannot schedule twice.
  id           uuid primary key,
  space_id     uuid not null references public.spaces (id) on delete cascade,
  sender_id    uuid not null references auth.users (id) on delete cascade,
  body         text not null constraint scheduled_body_length check (char_length(body) between 1 and 4000),
  repeat       text not null default 'none'
               constraint scheduled_repeat_allowed check (repeat in ('none', 'daily', 'weekly')),
  -- 0 = Sunday ... 6 = Saturday, only for a weekly repeat.
  weekdays     smallint[] not null default '{}',
  start_date   date not null,
  send_time    time not null,
  timezone     text not null,
  -- Last local day a repeat may send; null = until the sender stops it.
  until_date   date,
  next_at      timestamptz not null,
  status       text not null default 'active'
               constraint scheduled_status_allowed check (status in ('active', 'paused')),
  pause_reason text constraint scheduled_reason_allowed
               check (pause_reason in ('user', 'partner_left', 'failed')),
  last_sent_at timestamptz,
  created_at   timestamptz not null default clock_timestamp(),
  updated_at   timestamptz not null default clock_timestamp(),
  constraint scheduled_weekdays check (
    case when repeat = 'weekly'
      then cardinality(weekdays) between 1 and 7 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
      else cardinality(weekdays) = 0
    end
  ),
  constraint scheduled_until check (until_date is null or (repeat <> 'none' and until_date >= start_date))
);

create index scheduled_messages_due_idx on public.scheduled_messages (next_at) where status = 'active';
create index scheduled_messages_sender_idx on public.scheduled_messages (sender_id, space_id);

-- Only the sender reads a schedule; every write goes through a function.
alter table public.scheduled_messages enable row level security;
revoke all on public.scheduled_messages from anon, authenticated;
grant select on public.scheduled_messages to authenticated;

create policy scheduled_messages_select on public.scheduled_messages
  for select to authenticated
  using (sender_id = (select auth.uid()) and private.room_since(space_id) is not null);

-- Counts creations and edits for the rate limit: cancelling deletes the row, so the schedules
-- themselves cannot be counted.
create table private.schedule_writes (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default clock_timestamp()
);
create index schedule_writes_user_idx on private.schedule_writes (user_id, at);
alter table private.schedule_writes enable row level security;
revoke all on private.schedule_writes from public, anon, authenticated;
