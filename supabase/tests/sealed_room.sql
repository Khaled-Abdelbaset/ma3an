-- MA3-322 (PB12) tests: the Room key, sealed dates, board, moods, reactions, names and the date lock.
-- beside readable words, and the old plain functions still work. One transaction that ends in
-- ROLLBACK; every row of the final SELECT must be ok = true.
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
  ka constant uuid := '10000000-0000-4000-8000-000000000001';
  kb constant uuid := '20000000-0000-4000-8000-000000000002';
  kc constant uuid := '30000000-0000-4000-8000-000000000003';
  pub constant text := repeat('A', 43) || '=';
  v constant text := repeat('a', 400);
  v2 constant text := repeat('b', 400);
  p1 constant text := repeat('1', 64);
  p2 constant text := repeat('2', 64);
  k uuid; code text; born constant uuid := '50000000-0000-4000-8000-000000000005';
  d1 constant uuid := '60000000-0000-4000-8000-000000000006';
  d2 uuid; s1 uuid; s2 uuid; st uuid; msg uuid; r jsonb;
  today date := current_date;
begin
  -- A Room made by version 4: readable until it is switched.
  perform pg_temp.act(a);
  k := (public.create_room('When?', '2024-05-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform pg_temp.act(a);

  insert into public.special_dates (space_id, title, date, at_time)
  values (k, 'Met', '2020-02-02', '18:00')
  returning id into d2;
  s1 := (public.draw_stroke(k, gen_random_uuid(), 1::smallint, '{1,1,2,2}'::smallint[])).id;
  perform public.set_room_name(k, 'Home');
  perform public.set_space_nickname(k, b, 'Bee');
  msg := (public.send_message(k, gen_random_uuid(), 'hi')).id;
  perform pg_temp.act(b);
  perform public.set_reaction(k, 'message', msg, '❤️');
  perform pg_temp.act(a);

  perform pg_temp.check_('before: sealed values are refused', pg_temp.throws(
    format('insert into public.special_dates (id, space_id, sealed, epoch) values (%L, %L, %L, 0)',
           d1, k, v), 'not_switched'));
  perform pg_temp.check_('switch: needs keys and a wrap', pg_temp.throws(
    format('select public.switch_room(%L)', k), 'not_ready'));
  perform public.publish_device_key(ka, pub);
  perform pg_temp.check_('wrap: not for a phone without a key', pg_temp.throws(
    format('select public.put_room_key_wrap(%L, 1, %L, %L, %L)', k, ka, kb, v), 'stale_key'));
  perform pg_temp.act(b);
  perform public.publish_device_key(kb, pub);
  perform pg_temp.act(a);
  perform pg_temp.check_('wrap: only the current epoch', pg_temp.throws(
    format('select public.put_room_key_wrap(%L, 3, %L, %L, %L)', k, ka, kb, v), 'stale_epoch'));
  perform public.put_room_key_wrap(k, 1, ka, kb, v);
  perform pg_temp.act(b);
  perform pg_temp.check_('wrap: the partner reads it',
    (select wrapped from public.room_key_wraps where space_id = k and user_id = b) = v);
  perform pg_temp.act(c);
  perform pg_temp.check_('wrap: an outsider reads nothing',
    (select count(*) from public.room_key_wraps) = 0);
  perform pg_temp.check_('wrap: an outsider writes none', pg_temp.throws(
    format('select public.put_room_key_wrap(%L, 1, %L, %L, %L)', k, ka, kb, v), 'not_couple'));
  perform pg_temp.act(a);
  perform pg_temp.check_('wrap: no direct writes', pg_temp.throws(
    'delete from public.room_key_wraps', 'permission denied'));
  perform pg_temp.check_('switch: not by hand', pg_temp.throws(
    format('update public.spaces set sealed_from = now() where id = %L', k), 'not_allowed')
    or (select sealed_from is null from public.spaces where id = k));
  perform public.switch_room(k);
  perform pg_temp.check_('switch: set, and safe to repeat',
    public.switch_room(k) = (select sealed_from from public.spaces where id = k));

  -- After the switch, version 4's writes are refused.
  perform pg_temp.check_('old app: no readable date', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, ''x'', ''2024-01-01'')', k),
    'sealed_room'));
  perform pg_temp.check_('old app: no readable stroke', pg_temp.throws(
    format('select public.draw_stroke(%L, gen_random_uuid(), 1::smallint, ''{1,1}''::smallint[])', k),
    'sealed_room'));
  perform pg_temp.check_('old app: no readable room name', pg_temp.throws(
    format('select public.set_room_name(%L, ''New'')', k), 'sealed_room'));
  perform pg_temp.check_('old app: no readable nickname', pg_temp.throws(
    format('select public.set_space_nickname(%L, %L, ''New'')', k, b), 'sealed_room'));
  perform pg_temp.check_('old app: no readable lock', pg_temp.throws(
    format('select public.set_room_lock(%L, ''When?'', ''2024-06-01'', null, ''2024-05-01'')', k),
    'sealed_room'));
  perform pg_temp.check_('old app: no readable reaction', pg_temp.throws(
    format('select public.set_reaction(%L, ''message'', %L, ''😀'')', k, msg), 'sealed_room'));
  perform pg_temp.check_('old app: the old lock still opens',
    (public.check_room_lock(k, '2024-05-01') ->> 'ok')::boolean);
  perform public.set_room_name(k, '');

  -- The time of a date is a readable value too (V6-11).
  perform pg_temp.check_('no readable time', pg_temp.throws(
    format('update public.special_dates set at_time = %L where id = %L', '10:00', d2),
    'sealed_room'));

  -- Sealed writes.
  perform pg_temp.check_('date: an old epoch is refused', pg_temp.throws(
    format('insert into public.special_dates (id, space_id, sealed, epoch) values (%L, %L, %L, 2)',
           d1, k, v), 'stale_epoch'));
  insert into public.special_dates (id, space_id, sealed, epoch) values (d1, k, v, 1);
  update public.special_dates set sealed = v2, epoch = 1 where id = d1;
  perform pg_temp.check_('date: sealed row holds no words',
    (select title is null and date is null and sealed = v2 from public.special_dates where id = d1));
  perform pg_temp.check_('date: never both', pg_temp.throws(
    format('update public.special_dates set title = ''x'' where id = %L', d1), 'sealed_room'));

  s2 := (public.draw_stroke_sealed(k, gen_random_uuid(), v, 1)).id;
  perform pg_temp.check_('board: a sealed stroke has no points',
    (select points is null and sealed = v from public.board_strokes where id = s2));
  perform pg_temp.check_('board: a retry is one stroke',
    (public.draw_stroke_sealed(k, s2, v, 1)).id = s2);
  perform public.erase_strokes(k, array[s2]);
  perform pg_temp.check_('board: erasing empties it',
    (select sealed is null and erased_at is not null from public.board_strokes where id = s2));

  perform public.set_consent('mood_sharing', true);
  st := (public.set_status_sealed(k, gen_random_uuid(), today, v, 1, 60)).id;
  perform pg_temp.check_('mood: sealed, no words',
    (select preset_id is null and emoji is null and label is null from public.statuses where id = st));
  perform public.clear_status(k);
  perform pg_temp.check_('mood: clearing still works',
    (select expires_at <= clock_timestamp() from public.statuses where id = st));

  perform pg_temp.act(b);
  perform public.set_reaction_sealed(k, 'message', msg, v, 1);
  perform pg_temp.check_('reaction: sealed replaces the emoji',
    (select emoji is null and sealed = v from public.reactions where target_id = msg and user_id = b));
  perform public.set_reaction_sealed(k, 'message', msg);
  perform pg_temp.check_('reaction: removing empties it',
    (select emoji is null and sealed is null from public.reactions where target_id = msg and user_id = b));
  perform public.set_reaction_sealed(k, 'message', msg, v, 1);
  perform pg_temp.act(a);
  perform public.unsend_message(msg);
  perform pg_temp.check_('reaction: unsending removes a sealed one',
    (select sealed is null from public.reactions where target_id = msg and user_id = b));

  perform public.set_room_name_sealed(k, v, 1);
  perform public.set_room_nickname_sealed(k, b, v, 1);
  perform pg_temp.check_('names: sealed, not readable',
    (select room_name is null and room_name_sealed = v from public.spaces where id = k)
    and (select nickname is null and sealed = v from public.nicknames where space_id = k and owner_id = a));
  perform pg_temp.act(b);
  perform pg_temp.check_('names: the partner reads the sealed nickname',
    (select sealed from public.nicknames where space_id = k and owner_id = a) = v);
  perform pg_temp.act(a);

  -- The old rows: only with the owner''s yes.
  perform pg_temp.check_('old rows: not without the yes', pg_temp.throws(
    format('select public.seal_existing(%L, ''special_dates'', %L, %L, 1)', k, d2, v), 'not_allowed'));
  reset role;
  update public.spaces set seal_old_ok = true where id = k;
  perform pg_temp.act(a);
  perform pg_temp.check_('old rows: a date is taken',
    public.seal_existing(k, 'special_dates', d2, v, 1));
  perform pg_temp.check_('old rows: a date is replaced', (select title is null and at_time is null and sealed = v from public.special_dates where id = d2));
  perform pg_temp.check_('old rows: safe to repeat',
    not public.seal_existing(k, 'special_dates', d2, v2, 1));
  perform pg_temp.check_('old rows: a stroke is taken',
    public.seal_existing(k, 'board_strokes', s1, v, 1));
  perform pg_temp.check_('old rows: a stroke is replaced', (select points is null and color = 0 and sealed = v from public.board_strokes where id = s1));

  -- The lock: the next right answer turns it into a proof.
  r := public.upgrade_room_lock(k, '2024-01-01', null, v, 1, p1);
  perform pg_temp.check_('lock: a wrong date upgrades nothing',
    not (r ->> 'ok')::boolean and not (public.room_lock_state(k) ->> 'uses_proof')::boolean);
  r := public.upgrade_room_lock(k, '2024-05-01', null, v, 1, p1);
  perform pg_temp.check_('lock: the right date upgrades it',
    (r ->> 'ok')::boolean and (public.room_lock_state(k) ->> 'uses_proof')::boolean
    and public.room_lock_state(k) ->> 'question' is null
    and public.room_lock_state(k) ->> 'sealed' = v);
  perform pg_temp.check_('lock: the proof opens it',
    (public.check_room_lock_sealed(k, p1) ->> 'ok')::boolean);
  perform pg_temp.check_('lock: another proof does not',
    not (public.check_room_lock_sealed(k, p2) ->> 'ok')::boolean);
  perform pg_temp.check_('lock: an old app is told to update', pg_temp.throws(
    format('select public.check_room_lock(%L, ''2024-05-01'')', k), 'update_app'));
  perform pg_temp.check_('lock: a date is not a proof', pg_temp.throws(
    format('select public.check_room_lock_sealed(%L, ''2024-05-01'')', k), 'invalid_input'));
  r := public.set_room_lock_sealed(k, v2, 1, false, p2, p_current_proof => p1);
  perform pg_temp.check_('lock: changed with the current proof',
    (r ->> 'ok')::boolean and (public.check_room_lock_sealed(k, p2) ->> 'ok')::boolean);
  perform public.request_room_lock_reset(k);
  perform pg_temp.act(b);
  perform public.reset_partner_room_lock_sealed(k, v, 1, false, p1);
  perform pg_temp.check_('lock: the partner resets it',
    (public.check_room_lock_sealed(k, p1) ->> 'ok')::boolean);

  -- Alone again: a new key epoch.
  perform pg_temp.check_('epoch: not while both are there', pg_temp.throws(
    format('select public.next_room_epoch(%L, 1)', k), 'not_needed'));
  perform public.leave_space(k);
  perform pg_temp.check_('epoch: the leaver keeps no wrap',
    (select count(*) from public.room_key_wraps) = 0);
  perform pg_temp.act(a);
  perform pg_temp.check_('epoch: the one who stays makes the next',
    public.next_room_epoch(k, 1) = 2 and public.next_room_epoch(k, 1) = 2);
  perform public.reseal_room_lock(k, v2, 2);
  perform pg_temp.check_('epoch: the question moves to it',
    (public.room_lock_state(k) ->> 'epoch')::int = 2);

  -- A Room that is sealed from the start.
  perform pg_temp.act(c);
  perform pg_temp.check_('born sealed: needs a phone key', pg_temp.throws(
    format('select public.create_room_sealed(%L, %L, false, %L)', born, v, p1), 'not_ready'));
  perform public.publish_device_key(kc, pub);
  perform public.create_room_sealed(born, v, false, p1);
  perform pg_temp.check_('born sealed: switched, epoch 1, no question in words',
    (select sealed_from is not null and key_epoch = 1 from public.spaces where id = born)
    and public.room_lock_state(born) ->> 'question' is null);
  perform pg_temp.check_('born sealed: a retry is one Room',
    (public.create_room_sealed(born, v, false, p1)).id = born);
end $$;

reset role;

select pg_temp.check_('grants: anon calls no sealed room function', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('put_room_key_wrap', 'switch_room', 'next_room_epoch', 'draw_stroke_sealed',
      'set_status_sealed', 'set_reaction_sealed', 'set_room_name_sealed',
      'set_room_nickname_sealed', 'seal_existing', 'create_room_sealed',
      'check_room_lock_sealed', 'upgrade_room_lock', 'set_room_lock_sealed',
      'reset_partner_room_lock_sealed', 'reseal_room_lock')
    and has_function_privilege('anon', p.oid, 'execute')));

select name, ok from results order by ok, name;
rollback;
