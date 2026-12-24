-- MS7: the only ways to write a schedule. Errors are plain codes: not_authenticated,
-- invalid_input, not_member, not_couple, no_partner, past_time, scheduled_limit, rate_limited,
-- not_found.
--
-- Limits: 20 schedules waiting per person, 30 creations or edits an hour.

-- The first send time after p_after, on or after p_from in the sender's zone; null when none is
-- left. A clock time that daylight saving skips moves forward; one it repeats is sent once.
create function private.next_occurrence(
  p_from date,
  p_time time,
  p_timezone text,
  p_repeat text,
  p_weekdays smallint[],
  p_until date,
  p_after timestamptz
)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
declare
  v_day date := case when p_repeat = 'none' then p_from
                     else greatest(p_from, (p_after at time zone p_timezone)::date) end;
  v_at timestamptz;
begin
  -- Eight days always contain a next occurrence of a daily or weekly repeat.
  for i in 0..(case when p_repeat = 'none' then 0 else 8 end) loop
    exit when p_until is not null and v_day + i > p_until;
    v_at := (v_day + i + p_time) at time zone p_timezone;
    if v_at > p_after
       and (p_repeat <> 'weekly' or extract(dow from v_day + i)::smallint = any (p_weekdays)) then
      return v_at;
    end if;
  end loop;
  return null;
end;
$$;

-- The checks shared by creating and editing. Returns the first send time.
create function private.check_schedule(
  p_space uuid,
  p_body text,
  p_date date,
  p_time time,
  p_timezone text,
  p_repeat text,
  p_weekdays smallint[],
  p_until date
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  v_today date;
  v_next timestamptz;
begin
  if p_space is null or p_body is null or p_date is null or p_time is null or p_timezone is null
     or p_weekdays is null or p_repeat is null or p_repeat not in ('none', 'daily', 'weekly')
     or char_length(p_body) not between 1 and 4000 then
    raise exception 'invalid_input';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'invalid_input';
  end if;
  if p_repeat = 'weekly' then
    if cardinality(p_weekdays) not between 1 and 7
       or not coalesce(p_weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[], false) then
      raise exception 'invalid_input';
    end if;
  elsif cardinality(p_weekdays) <> 0 then
    raise exception 'invalid_input';
  end if;

  v_today := (clock_timestamp() at time zone p_timezone)::date;
  -- A year ahead at most, and no date from the distant past.
  if p_date < v_today - 1 or p_date > v_today + 366 then raise exception 'invalid_input'; end if;
  if p_until is not null and (p_repeat = 'none' or p_until < p_date or p_until > v_today + 3660) then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  v_next := private.next_occurrence(p_date, p_time, p_timezone, p_repeat, p_weekdays, p_until,
                                    clock_timestamp());
  if v_next is null then raise exception 'past_time'; end if;
  return v_next;
end;
$$;

-- One write at a time per person, so both limits hold under parallel calls.
create function private.count_schedule_write(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from private.schedule_writes
        where user_id = p_user and at > clock_timestamp() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;
  insert into private.schedule_writes (user_id) values (p_user);
end;
$$;

create function public.create_scheduled_message(
  p_id uuid,
  p_space uuid,
  p_body text,
  p_date date,
  p_time time,
  p_timezone text,
  p_repeat text default 'none',
  p_weekdays smallint[] default '{}',
  p_until date default null
)
returns public.scheduled_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean constant text := btrim(p_body, E' \t\n\r');
  v_next timestamptz;
  result public.scheduled_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_id is null then raise exception 'invalid_input'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scheduled_message:' || me::text, 0));

  -- A retry of a create that did arrive returns it again.
  select * into result from public.scheduled_messages where id = p_id;
  if found then
    if result.sender_id <> me or result.space_id is distinct from p_space then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  v_next := private.check_schedule(p_space, clean, p_date, p_time, p_timezone, p_repeat,
                                   p_weekdays, p_until);
  if (select count(*) from public.scheduled_messages where sender_id = me) >= 20 then
    raise exception 'scheduled_limit';
  end if;
  perform private.count_schedule_write(me);

  insert into public.scheduled_messages
    (id, space_id, sender_id, body, repeat, weekdays, start_date, send_time, timezone,
     until_date, next_at)
  values (p_id, p_space, me, clean, p_repeat, p_weekdays, p_date, p_time, p_timezone,
          p_until, v_next)
  returning * into result;
  return result;
end;
$$;

-- Saving an edit also resumes a paused schedule: the sender has just chosen when it goes.
create function public.update_scheduled_message(
  p_id uuid,
  p_body text,
  p_date date,
  p_time time,
  p_timezone text,
  p_repeat text default 'none',
  p_weekdays smallint[] default '{}',
  p_until date default null
)
returns public.scheduled_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean constant text := btrim(p_body, E' \t\n\r');
  v_next timestamptz;
  result public.scheduled_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scheduled_message:' || me::text, 0));

  select * into result from public.scheduled_messages
  where id = p_id and sender_id = me
  for update;
  -- Also what a one-time message answers once it has been delivered.
  if not found then raise exception 'not_found'; end if;

  v_next := private.check_schedule(result.space_id, clean, p_date, p_time, p_timezone, p_repeat,
                                   p_weekdays, p_until);
  perform private.count_schedule_write(me);

  update public.scheduled_messages
     set body = clean, repeat = p_repeat, weekdays = p_weekdays, start_date = p_date,
         send_time = p_time, timezone = p_timezone, until_date = p_until, next_at = v_next,
         status = 'active', pause_reason = null, updated_at = clock_timestamp()
   where id = p_id
  returning * into result;
  return result;
end;
$$;

create function public.set_scheduled_message_paused(p_id uuid, p_paused boolean)
returns public.scheduled_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  v_next timestamptz;
  result public.scheduled_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_paused is null then raise exception 'invalid_input'; end if;

  select * into result from public.scheduled_messages s
  where s.id = p_id and s.sender_id = me and private.room_since(s.space_id) is not null
  for update;
  if not found then raise exception 'not_found'; end if;

  if p_paused then
    update public.scheduled_messages
       set status = 'paused', pause_reason = 'user', updated_at = clock_timestamp()
     where id = p_id
    returning * into result;
    return result;
  end if;

  if not exists (select 1 from public.space_members
                 where space_id = result.space_id and user_id <> me) then
    raise exception 'no_partner';
  end if;
  -- What was missed while paused is not sent; a one-time message whose time passed needs a new one.
  v_next := private.next_occurrence(result.start_date, result.send_time, result.timezone,
                                    result.repeat, result.weekdays, result.until_date,
                                    clock_timestamp());
  if v_next is null then raise exception 'past_time'; end if;

  update public.scheduled_messages
     set status = 'active', pause_reason = null, next_at = v_next, updated_at = clock_timestamp()
   where id = p_id
  returning * into result;
  return result;
end;
$$;

-- Cancelling something already gone succeeds, so a lost answer can be retried.
create function public.delete_scheduled_message(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.scheduled_messages where id = p_id and sender_id = auth.uid();
end;
$$;

revoke all on function
  private.next_occurrence(date, time, text, text, smallint[], date, timestamptz),
  private.check_schedule(uuid, text, date, time, text, text, smallint[], date),
  private.count_schedule_write(uuid)
  from public, anon, authenticated;
revoke all on function
  public.create_scheduled_message(uuid, uuid, text, date, time, text, text, smallint[], date),
  public.update_scheduled_message(uuid, text, date, time, text, text, smallint[], date),
  public.set_scheduled_message_paused(uuid, boolean),
  public.delete_scheduled_message(uuid)
  from public, anon;
grant execute on function
  public.create_scheduled_message(uuid, uuid, text, date, time, text, text, smallint[], date),
  public.update_scheduled_message(uuid, text, date, time, text, text, smallint[], date),
  public.set_scheduled_message_paused(uuid, boolean),
  public.delete_scheduled_message(uuid)
  to authenticated;
