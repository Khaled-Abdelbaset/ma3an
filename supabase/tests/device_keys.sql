-- MA3-322 tests (PB3): phone keys. Read by their owner and the Room partner only, written only
-- through publish_device_key(), one current key per person. Same rules as room.sql: one
-- transaction that ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
  k1 constant uuid := '11111111-0000-0000-0000-000000000001';
  k2 constant uuid := '22222222-0000-0000-0000-000000000002';
  kb constant uuid := '33333333-0000-0000-0000-000000000003';
  pub1 constant text := repeat('A', 43) || '=';
  pub2 constant text := repeat('B', 43) || '=';
  room uuid; code text;
  row_ public.device_keys;
begin
  perform pg_temp.act(a);
  room := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = room;
  row_ := public.publish_device_key(k1, pub1);
  perform pg_temp.check_('publish: my key is current',
    row_.user_id = a and row_.replaced_at is null);
  perform public.publish_device_key(k1, pub1);
  perform pg_temp.check_('publish: a repeat adds nothing',
    (select count(*) = 1 from public.device_keys where user_id = a));

  perform pg_temp.check_('refused: not a public key', pg_temp.throws(
    'select public.publish_device_key(gen_random_uuid(), ''short'')', 'invalid_input'));
  perform pg_temp.check_('refused: my key id with another key', pg_temp.throws(
    format('select public.publish_device_key(%L, %L)', k1, pub2), 'invalid_input'));

  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: reads no key',
    (select count(*) = 0 from public.device_keys));
  perform pg_temp.check_('outsider: cannot take my key id', pg_temp.throws(
    format('select public.publish_device_key(%L, %L)', k1, pub1), 'invalid_input'));

  perform pg_temp.act(b);
  perform pg_temp.check_('before joining: reads no key',
    (select count(*) = 0 from public.device_keys));
  perform public.join_room(code);
  perform public.publish_device_key(kb, pub2);
  perform pg_temp.check_('partner: reads my key',
    exists (select 1 from public.device_keys where key_id = k1 and public_key = pub1));

  perform pg_temp.act(a);
  perform public.publish_device_key(k2, pub2);
  perform pg_temp.check_('new phone: one current key, the earlier one kept',
    (select count(*) = 2 and count(*) filter (where replaced_at is null) = 1
     from public.device_keys where user_id = a));
  row_ := public.publish_device_key(k1, pub1);
  perform pg_temp.check_('late retry: a replaced key stays replaced',
    row_.replaced_at is not null
    and (select key_id = k2 from public.device_keys where user_id = a and replaced_at is null));

  perform pg_temp.check_('refused: writing the table directly', pg_temp.throws(
    'update public.device_keys set replaced_at = null', 'permission denied'));
  perform pg_temp.check_('refused: deleting a key', pg_temp.throws(
    'delete from public.device_keys', 'permission denied'));

  for i in 1..18 loop
    perform public.publish_device_key(gen_random_uuid(), pub1);
  end loop;
  perform pg_temp.check_('limit: 20 keys a day', pg_temp.throws(
    format('select public.publish_device_key(gen_random_uuid(), %L)', pub1), 'rate_limited'));

  perform pg_temp.act(b);
  perform public.leave_space(room);
  perform pg_temp.check_('after leaving: only my own keys',
    (select count(*) = 1 and bool_and(user_id = b) from public.device_keys));
  perform pg_temp.act(a);
  perform pg_temp.check_('after leaving: I no longer read theirs',
    not exists (select 1 from public.device_keys where user_id = b));
end $$;

reset role;

select pg_temp.check_('grants: anon calls nothing and reads nothing',
  not has_function_privilege('anon', 'public.publish_device_key(uuid, text)', 'execute')
  and not has_table_privilege('anon', 'public.device_keys', 'select'));
select pg_temp.check_('grants: clients cannot write keys directly',
  not has_table_privilege('authenticated', 'public.device_keys', 'insert')
  and not has_table_privilege('authenticated', 'public.device_keys', 'update')
  and not has_table_privilege('authenticated', 'public.device_keys', 'delete'));

select name, ok from results order by ok, name;
rollback;
