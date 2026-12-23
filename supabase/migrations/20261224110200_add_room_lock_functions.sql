-- MA3-322: every read and write of the date lock. Error codes: not_authenticated, not_couple,
-- not_creator, invalid_input, no_lock, no_partner, no_request.
--
-- A wrong answer is a normal result ({"ok": false}), never an exception: an exception would roll
-- back the counter of wrong tries.

-- One canonical text per answer, so the same date and time always hash the same way.
create function private.room_answer(p_date date, p_time time, p_has_time boolean)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_date, 'YYYY-MM-DD')
      || case when p_has_time then ' ' || to_char(p_time, 'HH24:MI') else '' end;
$$;
revoke all on function private.room_answer(date, time, boolean) from public, anon, authenticated;

-- Checks an answer and keeps the count. 5 wrong tries, then a wait of 15 minutes that doubles
-- each time until a right answer (at most 24 hours). Callers have checked membership.
create function private.try_room_answer(p_space uuid, p_user uuid, p_date date, p_time time)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  lock_row public.room_locks;
  tries public.room_lock_tries;
  wait interval;
begin
  select * into lock_row from public.room_locks where space_id = p_space;
  if not found then raise exception 'no_lock'; end if;
  if p_date is null or (lock_row.has_time and p_time is null) then
    raise exception 'invalid_input';
  end if;

  insert into public.room_lock_tries (space_id, user_id)
  values (p_space, p_user)
  on conflict do nothing;
  -- The row lock makes parallel guesses count one after another.
  select * into tries from public.room_lock_tries
  where space_id = p_space and user_id = p_user
  for update;

  if tries.locked_until > clock_timestamp() then
    return jsonb_build_object('ok', false, 'tries_left', 0,
      'wait_seconds', ceil(extract(epoch from tries.locked_until - clock_timestamp())));
  end if;

  if extensions.crypt(private.room_answer(p_date, p_time, lock_row.has_time),
                      lock_row.answer_hash) = lock_row.answer_hash then
    update public.room_lock_tries
    set failed = 0, strikes = 0, locked_until = null, reset_requested_at = null
    where space_id = p_space and user_id = p_user;
    return jsonb_build_object('ok', true, 'tries_left', 5, 'wait_seconds', 0);
  end if;

  if tries.failed + 1 >= 5 then
    wait := least(interval '15 minutes' * power(2, least(tries.strikes, 10)), interval '24 hours');
    update public.room_lock_tries
    set failed = 0, strikes = strikes + 1, locked_until = clock_timestamp() + wait
    where space_id = p_space and user_id = p_user;
    return jsonb_build_object('ok', false, 'tries_left', 0,
      'wait_seconds', ceil(extract(epoch from wait)));
  end if;

  update public.room_lock_tries
  set failed = failed + 1, locked_until = null
  where space_id = p_space and user_id = p_user;
  return jsonb_build_object('ok', false, 'tries_left', 4 - tries.failed, 'wait_seconds', 0);
end;
$$;
revoke all on function private.try_room_answer(uuid, uuid, date, time)
  from public, anon, authenticated;

-- What the lock screen and the settings show. The hash never leaves the database.
create function public.room_lock_state(p_space uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  lock_row public.room_locks;
  mine public.room_lock_tries;
  result jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  select * into lock_row from public.room_locks where space_id = p_space;
  select * into mine from public.room_lock_tries where space_id = p_space and user_id = me;

  result := jsonb_build_object(
    'has_lock', lock_row.space_id is not null,
    'question', lock_row.question,
    'has_time', coalesce(lock_row.has_time, false),
    'is_creator', exists (select 1 from public.spaces where id = p_space and owner_id = me),
    'has_partner', exists (select 1 from public.space_members
                           where space_id = p_space and user_id <> me),
    'tries_left', 5 - coalesce(mine.failed, 0),
    'wait_seconds', greatest(0, coalesce(
      ceil(extract(epoch from mine.locked_until - clock_timestamp())), 0)),
    'i_asked_reset', coalesce(mine.reset_requested_at > clock_timestamp() - interval '24 hours',
                              false),
    'partner_asked_reset', exists (
      select 1 from public.room_lock_tries
      where space_id = p_space and user_id <> me
        and reset_requested_at > clock_timestamp() - interval '24 hours'));
  return result;
end;
$$;

create function public.check_room_lock(p_space uuid, p_date date, p_time time default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  return private.try_room_answer(p_space, me, p_date, p_time);
end;
$$;

-- The first lock is set by the room creator. After that either partner changes it, and proves
-- they know the current answer (counted like any other try), so an unlocked phone is not enough.
create function public.set_room_lock(
  p_space uuid,
  p_question text,
  p_date date,
  p_time time default null,
  p_current_date date default null,
  p_current_time time default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  checked jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 200
     or p_date is null then
    raise exception 'invalid_input';
  end if;

  -- Serialises two partners saving at once.
  perform 1 from public.spaces where id = p_space for update;

  if exists (select 1 from public.room_locks where space_id = p_space) then
    checked := private.try_room_answer(p_space, me, p_current_date, p_current_time);
    if not (checked ->> 'ok')::boolean then return checked; end if;
  elsif not exists (select 1 from public.spaces where id = p_space and owner_id = me) then
    raise exception 'not_creator';
  elsif not exists (select 1 from public.space_members
                    where space_id = p_space and user_id <> me) then
    -- the Room exists once there are two, and a new partner starts without a lock
    raise exception 'no_partner';
  end if;

  insert into public.room_locks (space_id, question, has_time, answer_hash, updated_by)
  values (p_space, btrim(p_question), p_time is not null,
          extensions.crypt(private.room_answer(p_date, p_time, p_time is not null),
                           extensions.gen_salt('bf', 10)),
          me)
  on conflict (space_id) do update
    set question = excluded.question,
        has_time = excluded.has_time,
        answer_hash = excluded.answer_hash,
        updated_by = excluded.updated_by,
        updated_at = now();

  -- A new answer: earlier "I forgot" requests were about the old one.
  update public.room_lock_tries set reset_requested_at = null where space_id = p_space;
  return jsonb_build_object('ok', true, 'tries_left', 5, 'wait_seconds', 0);
end;
$$;

-- "I forgot the answer": asks the partner. On its own it opens nothing.
create function public.request_room_lock_reset(p_space uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if not exists (select 1 from public.room_locks where space_id = p_space) then
    raise exception 'no_lock';
  end if;
  if not exists (select 1 from public.space_members
                 where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  insert into public.room_lock_tries (space_id, user_id, reset_requested_at)
  values (p_space, me, clock_timestamp())
  on conflict (space_id, user_id) do update set reset_requested_at = excluded.reset_requested_at;
end;
$$;

-- The partner, from their own account, removes the lock the other one forgot. It needs the
-- other one's request: a reset anyone could do for themselves would be no lock at all.
create function public.reset_partner_room_lock(p_space uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if not exists (
    select 1 from public.room_lock_tries
    where space_id = p_space and user_id <> me
      and reset_requested_at > clock_timestamp() - interval '24 hours'
  ) then
    raise exception 'no_request';
  end if;
  delete from public.room_locks where space_id = p_space;
end;
$$;

revoke all on function public.room_lock_state(uuid) from public, anon;
revoke all on function public.check_room_lock(uuid, date, time) from public, anon;
revoke all on function public.set_room_lock(uuid, text, date, time, date, time) from public, anon;
revoke all on function public.request_room_lock_reset(uuid) from public, anon;
revoke all on function public.reset_partner_room_lock(uuid) from public, anon;
grant execute on function public.room_lock_state(uuid) to authenticated;
grant execute on function public.check_room_lock(uuid, date, time) to authenticated;
grant execute on function public.set_room_lock(uuid, text, date, time, date, time) to authenticated;
grant execute on function public.request_room_lock_reset(uuid) to authenticated;
grant execute on function public.reset_partner_room_lock(uuid) to authenticated;
