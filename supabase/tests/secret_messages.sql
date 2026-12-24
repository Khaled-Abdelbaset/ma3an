-- MA3-11 tests: a secret's text is readable by nobody except through open_secret(), once, by
-- the person it was sent to, inside its time; and it is removed afterwards. Same rules as
-- rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of the final SELECT
-- must be ok = true.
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
-- Runs as the owner: is the text still stored?
create function pg_temp.stored(p_message uuid) returns boolean
language sql security definer as $$
  select exists (select 1 from private.secret_bodies where message_id = p_message);
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  o1 constant uuid := '11111111-0000-4000-8000-000000000001';
  o2 constant uuid := '22222222-0000-4000-8000-000000000002';
  cl constant uuid := '33333333-0000-4000-8000-000000000003';
  k uuid; codek text;
  once public.messages; timed public.messages; m public.messages; u public.messages;
  r record;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.check_('send: refused while alone',
    pg_temp.throws(format('select public.send_secret(%L, gen_random_uuid(), ''x'')', k), 'no_partner'));
  perform pg_temp.act(b);
  perform public.join_room(codek);

  perform pg_temp.act(a);
  once := public.send_secret(k, cl, '  hello secret  ');
  timed := public.send_secret(k, gen_random_uuid(), 'quick', 5);
  perform pg_temp.check_('send: the chat row carries no text',
    once.kind = 'secret' and once.body is null and once.item_id = 'once'
    and timed.item_id = 'timer-5');
  perform pg_temp.check_('send: the same client id is one message',
    (public.send_secret(k, cl, 'again')).id = once.id);
  perform pg_temp.check_('send: an envelope row is made for each',
    (select count(*) = 2 from public.message_secrets where space_id = k));
  perform pg_temp.check_('send: a timer outside 3 to 10 is refused',
    pg_temp.throws(format('select public.send_secret(%L, gen_random_uuid(), ''x'', 2)', k), 'invalid_input')
    and pg_temp.throws(format('select public.send_secret(%L, gen_random_uuid(), ''x'', 11)', k), 'invalid_input'));
  perform pg_temp.check_('send: empty and over 1000 are refused',
    pg_temp.throws(format('select public.send_secret(%L, gen_random_uuid(), ''  '')', k), 'invalid_input')
    and pg_temp.throws(format('select public.send_secret(%L, gen_random_uuid(), %L)', k, repeat('x', 1001)), 'invalid_input'));
  perform pg_temp.check_('send: send_message cannot make a secret',
    pg_temp.throws(format('select public.send_message(%L, gen_random_uuid(), ''x'', ''secret'')', k), 'invalid_kind'));

  -- Nobody reads the text directly.
  perform pg_temp.check_('rls: the sender cannot select the stored text',
    pg_temp.throws('select * from private.secret_bodies', 'permission denied'));
  perform pg_temp.check_('rls: a client cannot write the envelope',
    pg_temp.throws('update public.message_secrets set wiped_at = null', 'permission denied'));
  perform pg_temp.act(b);
  perform pg_temp.check_('rls: the receiver cannot select the stored text',
    pg_temp.throws('select * from private.secret_bodies', 'permission denied'));
  perform pg_temp.check_('rls: the receiver sees the sealed envelope',
    (select count(*) = 2 from public.message_secrets where space_id = k));
  perform pg_temp.act(c);
  perform pg_temp.check_('rls: an outsider sees no envelope',
    (select count(*) = 0 from public.message_secrets));
  perform pg_temp.check_('open: an outsider is refused',
    pg_temp.throws(format('select public.open_secret(%L, %L)', once.id, o1), 'not_found'));
  perform pg_temp.check_('close: an outsider is refused',
    pg_temp.throws(format('select public.close_secret(%L)', once.id), 'not_found'));
  perform pg_temp.act(a);
  perform pg_temp.check_('open: the sender is refused',
    pg_temp.throws(format('select public.open_secret(%L, %L)', once.id, o1), 'not_found'));

  -- View once.
  perform pg_temp.act(b);
  perform public.close_secret(once.id);
  perform pg_temp.check_('close: before opening changes nothing', pg_temp.stored(once.id));
  select * into r from public.open_secret(once.id, o1);
  perform pg_temp.check_('open: returns the trimmed text',
    r.status = 'open' and r.body = 'hello secret' and r.seconds is null
    and r.remaining_ms between 119000 and 120000);
  perform pg_temp.check_('open: records when',
    (select opened_at is not null and wiped_at is null from public.message_secrets
      where message_id = once.id));
  select * into r from public.open_secret(once.id, o2);
  perform pg_temp.check_('open: a second request gets nothing',
    r.status = 'already_opened' and r.body is null);
  select * into r from public.open_secret(once.id, o1);
  perform pg_temp.check_('open: the same request may retry a lost answer',
    r.status = 'open' and r.body = 'hello secret');
  perform public.close_secret(once.id);
  perform public.close_secret(once.id);
  perform pg_temp.check_('close: the text is removed', not pg_temp.stored(once.id));
  perform pg_temp.check_('close: records when',
    (select wiped_at is not null and opened_at is not null from public.message_secrets
      where message_id = once.id));
  select * into r from public.open_secret(once.id, o1);
  perform pg_temp.check_('open: gone after closing', r.status = 'gone' and r.body is null);

  -- Timer, expired on the server's clock.
  select * into r from public.open_secret(timed.id, o1);
  perform pg_temp.check_('timer: the seconds come back, kept 15 more for a retry',
    r.seconds = 5 and r.remaining_ms between 19000 and 20000);
  reset role;
  update private.secret_bodies set deadline = clock_timestamp() - interval '1 second'
  where message_id = timed.id;
  perform pg_temp.act(b);
  select * into r from public.open_secret(timed.id, o1);
  perform pg_temp.check_('timer: past the deadline even the opener gets nothing',
    r.status = 'gone' and r.body is null);
  perform pg_temp.check_('timer: and the text is removed', not pg_temp.stored(timed.id));

  -- The sweep, for an app that never closed it.
  perform pg_temp.act(a);
  m := public.send_secret(k, gen_random_uuid(), 'left open');
  u := public.send_secret(k, gen_random_uuid(), 'never opened');
  perform pg_temp.act(b);
  perform public.open_secret(m.id, o1);
  reset role;
  update private.secret_bodies set deadline = clock_timestamp() - interval '1 second'
  where message_id = m.id;
  perform pg_temp.check_('sweep: removes what is due, only that',
    private.wipe_due_secrets() = 1 and not pg_temp.stored(m.id) and pg_temp.stored(u.id));

  -- Unsend.
  perform pg_temp.act(a);
  perform public.unsend_message(u.id);
  perform pg_temp.check_('unsend: the text is removed', not pg_temp.stored(u.id));
  perform pg_temp.check_('unsend: never opened, marked removed',
    (select wiped_at is not null and opened_at is null from public.message_secrets
      where message_id = u.id));

  -- The receiver leaves: a later partner gets nothing.
  m := public.send_secret(k, gen_random_uuid(), 'for Bassma only');
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leave: the waiting text is removed', not pg_temp.stored(m.id));
  perform pg_temp.act(c);
  perform public.join_room(codek);
  -- now() is the transaction's start; a real later join is after the messages.
  reset role;
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('leave: a later partner sees no old envelope',
    (select count(*) = 0 from public.message_secrets));
  perform pg_temp.check_('leave: and cannot open one',
    pg_temp.throws(format('select public.open_secret(%L, %L)', m.id, o2), 'not_found'));
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
