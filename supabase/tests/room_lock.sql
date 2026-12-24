-- MA3-322 tests: the Room apart from the couple spaces, one Room per person, and its date lock.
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
  k uuid; other uuid; couple uuid; codek text; codeother text; codecouple text; r jsonb; i int;
  stamp text;
  today date := current_date;
begin
  -- couple spaces are only Tasks now: any number of them, and none is a Room
  perform pg_temp.act(a);
  couple := (public.create_space('C1', 'couple')).id;
  perform pg_temp.check_('tasks: a second couple space is allowed',
    (public.create_space('C2', 'couple')).id is not null);
  select invite_code into codecouple from public.spaces where id = couple;
  perform pg_temp.act(b);
  perform public.join_space(codecouple);
  perform pg_temp.check_('tasks: a couple space has no chat', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', couple, 'hi'), 'not_couple'));
  perform pg_temp.check_('tasks: a couple space has no status', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', couple, today, 'happy'),
    'not_couple'));
  perform pg_temp.check_('tasks: a couple space has no pings', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', couple, 'thinking'),
    'not_couple'));
  perform pg_temp.check_('tasks: a couple space has no board', pg_temp.throws(
    format('select public.draw_stroke(%L, gen_random_uuid(), 0::smallint, %L::smallint[])', couple, '{1,1}'),
    'not_couple'));
  perform pg_temp.check_('tasks: a couple space has no sticker tray', pg_temp.throws(
    format('select public.add_sticker(%L, gen_random_uuid())', couple), 'not_couple'));
  perform pg_temp.check_('tasks: a couple space has no lock', pg_temp.throws(
    format('select public.room_lock_state(%L)', couple), 'not_couple'));
  perform pg_temp.check_('tasks: habit reminders still work between the two',
    (public.send_ping(couple, gen_random_uuid(), 'habit', a)).receiver_id = a);

  -- a Room is made with its question, and only one per person
  perform pg_temp.check_('create: not through the Tasks function', pg_temp.throws(
    $q$select public.create_space('R', 'room')$q$, 'invalid_type'));
  perform pg_temp.act(a);
  perform pg_temp.check_('create: no Room without a question', pg_temp.throws(
    $q$select public.create_room('  ', '2024-05-01')$q$, 'invalid_input'));
  perform pg_temp.check_('create: no Room without a date', pg_temp.throws(
    $q$select public.create_room('When?', null)$q$, 'invalid_input'));
  k := (public.create_room('When?', '2024-05-01')).id;
  select invite_code into codek from public.spaces where id = k;
  r := public.room_lock_state(k);
  perform pg_temp.check_('create: the lock is there from the start',
    (r ->> 'has_lock')::boolean and r ->> 'question' = 'When?');
  perform pg_temp.check_('one room: no second by creating', pg_temp.throws(
    $q$select public.create_room('Again', '2024-05-01')$q$, 'already_has_room'));
  reset role;
  perform pg_temp.check_('one room: the refused Room leaves nothing behind',
    (select count(*) = 1 from public.spaces where type = 'room' and owner_id = a));
  perform pg_temp.check_('hash: bcrypt, not the answer',
    (select answer_hash like '$2a$%' and position('2024' in answer_hash) = 0
     from public.room_locks where space_id = k));
  perform pg_temp.act(c);
  other := (public.create_room('Theirs', '2020-02-02')).id;
  select invite_code into codeother from public.spaces where id = other;
  perform pg_temp.act(a);
  perform pg_temp.check_('one room: no second by joining', pg_temp.throws(
    format('select public.join_room(%L)', codeother), 'already_has_room'));
  perform pg_temp.check_('tables: no direct read of the hash', pg_temp.throws(
    'select answer_hash from public.room_locks', 'permission denied'));
  perform pg_temp.check_('tables: no direct write of the tries', pg_temp.throws(
    'delete from public.room_lock_tries', 'permission denied'));

  -- joining: by the Room's own function only
  perform pg_temp.act(b);
  perform pg_temp.check_('join: the Tasks join refuses a Room code', pg_temp.throws(
    format('select public.join_space(%L)', codek), 'invalid_code'));
  perform pg_temp.check_('join: join_room refuses a couple space code', pg_temp.throws(
    format('select public.join_room(%L)', codecouple), 'invalid_code'));
  perform public.join_room(lower(codek));
  r := public.room_lock_state(k);
  perform pg_temp.check_('join: the partner finds the creator lock in place',
    (r ->> 'has_lock')::boolean and not r ? 'answer_hash');
  perform pg_temp.check_('join: two is the limit', pg_temp.throws(
    format('select public.join_room(%L)', codek), 'already_member'));
  perform pg_temp.act(c);
  perform pg_temp.check_('state: a stranger is refused', pg_temp.throws(
    format('select public.room_lock_state(%L)', k), 'not_couple'));

  -- answering, and the wait after 5 wrong tries
  perform pg_temp.act(b);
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

  -- when the lock last changed: how a phone notices a new date under the same question.
  -- now() stands still inside this transaction, so the old value is moved back first.
  reset role;
  update public.room_locks set updated_at = now() - interval '1 day' where space_id = k;
  perform pg_temp.act(a);
  stamp := public.room_lock_state(k) ->> 'changed_at';
  perform pg_temp.check_('changed_at: the state says it', stamp is not null);
  perform public.check_room_lock(k, '2024-05-01');
  perform pg_temp.check_('changed_at: answering does not move it',
    public.room_lock_state(k) ->> 'changed_at' = stamp);
  perform public.set_room_lock(k, 'When?', '2024-05-02', null, '2000-01-01');
  perform pg_temp.check_('changed_at: a refused change does not move it',
    public.room_lock_state(k) ->> 'changed_at' = stamp);
  perform public.set_room_lock(k, 'When?', '2024-05-02', null, '2024-05-01');
  r := public.room_lock_state(k);
  perform pg_temp.check_('changed_at: a new date alone moves it',
    r ->> 'question' = 'When?' and r ->> 'changed_at' <> stamp);
  perform pg_temp.act(b);
  perform pg_temp.check_('changed_at: the partner reads the same',
    public.room_lock_state(k) ->> 'changed_at' = r ->> 'changed_at');
  perform public.set_room_lock(k, 'When?', '2024-05-01', null, '2024-05-02');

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

  -- forgotten answer: ask, then only the partner can choose a new one
  perform pg_temp.check_('reset: nothing to approve without a request', pg_temp.throws(
    format('select public.reset_partner_room_lock(%L, %L, %L)', k, 'Q', '2022-02-02'),
    'no_request'));
  perform public.request_room_lock_reset(k);
  perform pg_temp.check_('reset: nobody resets their own', pg_temp.throws(
    format('select public.reset_partner_room_lock(%L, %L, %L)', k, 'Q', '2022-02-02'),
    'no_request'));
  perform pg_temp.act(a);
  perform pg_temp.check_('reset: the partner sees the request',
    (public.room_lock_state(k) ->> 'partner_asked_reset')::boolean);
  perform pg_temp.check_('reset: not without a question', pg_temp.throws(
    format('select public.reset_partner_room_lock(%L, %L, %L)', k, ' ', '2022-02-02'),
    'invalid_input'));
  perform public.reset_partner_room_lock(k, 'Fresh?', '2022-02-02');
  r := public.room_lock_state(k);
  perform pg_temp.check_('reset: a new question replaces the old, never none',
    (r ->> 'has_lock')::boolean and r ->> 'question' = 'Fresh?'
    and not (r ->> 'partner_asked_reset')::boolean);
  perform pg_temp.check_('reset: the new answer opens',
    (public.check_room_lock(k, '2022-02-02') ->> 'ok')::boolean);

  -- leaving: the Room and its lock stay for the one left, then take a new partner
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leave: the one who left reads nothing', pg_temp.throws(
    format('select public.room_lock_state(%L)', k), 'not_couple'));
  perform pg_temp.act(a);
  perform pg_temp.check_('leave: alone, there is nobody to ask', pg_temp.throws(
    format('select public.request_room_lock_reset(%L)', k), 'no_partner'));
  perform pg_temp.act(c);
  perform public.leave_space(other);
  perform public.join_room(codek);
  perform pg_temp.check_('join: a later partner meets the same lock',
    public.room_lock_state(k) ->> 'question' = 'Fresh?');
  reset role;
  perform pg_temp.check_('leave: an empty Room is deleted',
    not exists (select 1 from public.spaces where id = other));
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
