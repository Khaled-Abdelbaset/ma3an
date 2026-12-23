-- MA3-322 tests: one Room per person, and the date lock of the Room.
-- Same rules as rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of the
-- final SELECT must be ok = true.
begin;

create temp table results (name text, ok boolean);
grant all on results to public;

create function pg_temp.check_(p_name text, p_ok boolean) returns void
language sql as $$ insert into pg_temp.results values (p_name, coalesce(p_ok, false)); $$;
create function pg_temp.act(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  k uuid; other uuid; codek text; codeother text; r jsonb; i int;
begin
  perform pg_temp.act(a);
  k := (public.create_space('K', 'couple')).id;
  select invite_code into codek from public.spaces where id = k;

  -- one Room per person
  perform pg_temp.check_('one room: no second couple space by creating', pg_temp.throws(
    $q$select public.create_space('K2', 'couple')$q$, 'already_has_room'));
  perform pg_temp.check_('one room: groups and personal spaces are not counted',
    (public.create_space('G', 'group')).id is not null
    and (public.create_space('S', 'personal')).id is not null);
  perform pg_temp.act(c);
  other := (public.create_space('C', 'couple')).id;
  select invite_code into codeother from public.spaces where id = other;
  perform pg_temp.act(a);
  perform pg_temp.check_('one room: no second couple space by joining', pg_temp.throws(
    format('select public.join_space(%L)', codeother), 'already_has_room'));

  -- the first lock: creator only
  perform pg_temp.check_('set: not while waiting for the partner', pg_temp.throws(
    format('select public.set_room_lock(%L, %L, %L)', k, 'When?', '2024-05-01'), 'no_partner'));
  perform pg_temp.act(b);
  perform public.join_space(codek);
  perform pg_temp.check_('set: the partner cannot set the first lock', pg_temp.throws(
    format('select public.set_room_lock(%L, %L, %L)', k, 'When?', '2024-05-01'), 'not_creator'));
  perform pg_temp.act(c);
  perform pg_temp.check_('set: a stranger is refused', pg_temp.throws(
    format('select public.set_room_lock(%L, %L, %L)', k, 'When?', '2024-05-01'), 'not_couple'));
  perform pg_temp.check_('state: a stranger is refused', pg_temp.throws(
    format('select public.room_lock_state(%L)', k), 'not_couple'));
  perform pg_temp.act(a);
  perform pg_temp.check_('set: an empty question is refused', pg_temp.throws(
    format('select public.set_room_lock(%L, %L, %L)', k, '  ', '2024-05-01'), 'invalid_input'));
  r := public.set_room_lock(k, 'When?', '2024-05-01');
  perform pg_temp.check_('set: the creator sets it', (r ->> 'ok')::boolean);
  perform pg_temp.check_('tables: no direct read of the hash', pg_temp.throws(
    'select answer_hash from public.room_locks', 'permission denied'));
  perform pg_temp.check_('tables: no direct write of the tries', pg_temp.throws(
    'delete from public.room_lock_tries', 'permission denied'));
  reset role;
  perform pg_temp.check_('hash: bcrypt, not the answer',
    (select answer_hash like '$2a$%' and position('2024' in answer_hash) = 0
     from public.room_locks where space_id = k));

  -- answering, and the wait after 5 wrong tries
  perform pg_temp.act(b);
  r := public.room_lock_state(k);
  perform pg_temp.check_('state: question, no hash',
    r ->> 'question' = 'When?' and (r ->> 'has_lock')::boolean and not r ? 'answer_hash');
  perform pg_temp.check_('check: the right date opens',
    (public.check_room_lock(k, '2024-05-01') ->> 'ok')::boolean);
  for i in 1..4 loop r := public.check_room_lock(k, '2024-05-02'); end loop;
  perform pg_temp.check_('check: 4 wrong, 1 left',
    not (r ->> 'ok')::boolean and (r ->> 'tries_left')::int = 1);
  r := public.check_room_lock(k, '2024-05-02');
  perform pg_temp.check_('check: the 5th wrong starts a 15 minute wait',
    (r ->> 'wait_seconds')::int = 900);
  r := public.check_room_lock(k, '2024-05-01');
  perform pg_temp.check_('check: even the right answer waits',
    not (r ->> 'ok')::boolean and (r ->> 'wait_seconds')::int > 0);
  perform pg_temp.act(a);
  perform pg_temp.check_('check: the other partner is not held back',
    (public.check_room_lock(k, '2024-05-01') ->> 'ok')::boolean);
  reset role;
  update public.room_lock_tries set locked_until = now() - interval '1 second'
  where space_id = k and user_id = b;
  perform pg_temp.act(b);
  for i in 1..5 loop r := public.check_room_lock(k, '2024-05-02'); end loop;
  perform pg_temp.check_('check: the next wait is double', (r ->> 'wait_seconds')::int = 1800);
  reset role;
  update public.room_lock_tries set locked_until = null where space_id = k;

  -- changing needs the current answer; a time becomes part of the answer
  perform pg_temp.act(b);
  r := public.set_room_lock(k, 'New?', '2023-01-02', '21:30', '2000-01-01');
  perform pg_temp.check_('change: a wrong current answer changes nothing',
    not (r ->> 'ok')::boolean and public.room_lock_state(k) ->> 'question' = 'When?');
  r := public.set_room_lock(k, 'New?', '2023-01-02', '21:30', '2024-05-01');
  perform pg_temp.check_('change: the partner changes it with the current answer',
    (r ->> 'ok')::boolean and (public.room_lock_state(k) ->> 'has_time')::boolean);
  perform pg_temp.check_('time: the date alone is not an answer', pg_temp.throws(
    format('select public.check_room_lock(%L, %L)', k, '2023-01-02'), 'invalid_input'));
  perform pg_temp.check_('time: a wrong minute stays shut',
    not (public.check_room_lock(k, '2023-01-02', '21:31') ->> 'ok')::boolean);
  perform pg_temp.check_('time: the exact answer opens',
    (public.check_room_lock(k, '2023-01-02', '21:30') ->> 'ok')::boolean);

  -- forgotten answer: ask, then only the partner can reset
  perform pg_temp.check_('reset: nothing to approve without a request', pg_temp.throws(
    format('select public.reset_partner_room_lock(%L)', k), 'no_request'));
  perform public.request_room_lock_reset(k);
  perform pg_temp.check_('reset: nobody resets their own', pg_temp.throws(
    format('select public.reset_partner_room_lock(%L)', k), 'no_request'));
  perform pg_temp.act(a);
  perform pg_temp.check_('reset: the partner sees the request',
    (public.room_lock_state(k) ->> 'partner_asked_reset')::boolean);
  perform public.reset_partner_room_lock(k);
  perform pg_temp.check_('reset: the lock is gone',
    not (public.room_lock_state(k) ->> 'has_lock')::boolean);

  -- leaving keeps the lock; a new partner starts without it
  perform public.set_room_lock(k, 'Again?', '2022-02-02');
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.act(a);
  perform pg_temp.check_('leave: the lock stays while alone',
    (public.room_lock_state(k) ->> 'has_lock')::boolean);
  perform pg_temp.check_('leave: alone, there is nobody to ask', pg_temp.throws(
    format('select public.request_room_lock_reset(%L)', k), 'no_partner'));
  perform pg_temp.act(c);
  perform public.leave_space(other);
  perform public.join_space(codek);
  perform pg_temp.check_('join: a new partner starts without the old lock',
    not (public.room_lock_state(k) ->> 'has_lock')::boolean);
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
