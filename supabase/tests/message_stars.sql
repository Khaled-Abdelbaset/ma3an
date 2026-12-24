-- MA3-322 tests: starred messages. Private to whoever starred, written only through
-- set_message_star(), gone with the Room membership. Same rules as room.sql: one transaction that
-- ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated'),
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{"name":"Dee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  k uuid; code text;
  m1 public.messages; m2 public.messages;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  m1 := public.send_message(k, gen_random_uuid(), 'one');
  m2 := public.send_message(k, gen_random_uuid(), 'two');

  perform pg_temp.act(a);
  perform public.set_message_star(m1.id, true);
  perform public.set_message_star(m1.id, true);
  perform public.set_message_star(m2.id, true);
  perform pg_temp.check_('star: once each, however often',
    (select count(*) = 2 from public.message_stars));
  perform pg_temp.check_('list: latest star first',
    (select array_agg(id) = array[m2.id, m1.id] from public.starred_messages(k)));
  perform public.set_message_star(m2.id, false);
  perform pg_temp.check_('unstar: gone from the list',
    (select count(*) = 1 from public.starred_messages(k)));
  perform pg_temp.check_('refused: a message that does not exist', pg_temp.throws(
    'select public.set_message_star(gen_random_uuid(), true)', 'not_found'));

  perform pg_temp.act(b);
  perform pg_temp.check_('private: the partner reads no star of mine',
    (select count(*) = 0 from public.message_stars)
    and (select count(*) = 0 from public.starred_messages(k)));
  perform public.set_message_star(m1.id, false);
  perform pg_temp.act(a);
  perform pg_temp.check_('private: the partner cannot take my star away',
    (select count(*) = 1 from public.message_stars));

  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: cannot star', pg_temp.throws(
    format('select public.set_message_star(%L, true)', m1.id), 'not_found'));
  perform pg_temp.check_('outsider: lists nothing',
    (select count(*) = 0 from public.starred_messages(k)));

  perform pg_temp.act(b);
  perform public.unsend_message(m1.id);
  perform pg_temp.act(a);
  perform pg_temp.check_('unsent: not listed',
    (select count(*) = 0 from public.starred_messages(k)));
  perform pg_temp.check_('refused: an unsent message', pg_temp.throws(
    format('select public.set_message_star(%L, true)', m1.id), 'not_starrable'));

  perform public.set_message_star(m2.id, true);
  perform public.delete_message_for_me(m2.id);
  perform pg_temp.check_('hidden: not listed',
    (select count(*) = 0 from public.starred_messages(k)));

  perform public.leave_space(k);
  reset role;
  perform pg_temp.check_('leave: my stars go with my membership',
    not exists (select 1 from public.message_stars where user_id = a));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no star function',
  not has_function_privilege('anon', 'public.set_message_star(uuid, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.starred_messages(uuid)', 'execute'));
select pg_temp.check_('grants: clients cannot write stars directly',
  not has_table_privilege('authenticated', 'public.message_stars', 'insert')
  and not has_table_privilege('authenticated', 'public.message_stars', 'delete'));

select name, ok from results order by ok, name;
rollback;
