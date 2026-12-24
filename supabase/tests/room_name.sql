-- The Room's name: either partner sets or clears it, nobody else, and never by a direct update.
-- Same rules as rls_and_checkins.sql: ends in ROLLBACK; every row must be ok = true.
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
  k uuid; g uuid; code text;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.check_('name: none at first',
    (select room_name is null from public.spaces where id = k));
  perform pg_temp.check_('name: one partner sets it, trimmed',
    public.set_room_name(k, E'  Our nest \n') = 'Our nest');
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform pg_temp.check_('name: the other reads it',
    (select room_name = 'Our nest' from public.spaces where id = k));
  perform pg_temp.check_('name: and may change it', public.set_room_name(k, 'عشّنا') = 'عشّنا');
  perform pg_temp.check_('name: too long refused', pg_temp.throws(
    format('select public.set_room_name(%L, %L)', k, repeat('x', 41)), 'invalid_input'));
  perform pg_temp.check_('name: no direct update', pg_temp.throws(
    format('update public.spaces set room_name = %L where id = %L', 'x', k), 'permission denied'));
  perform pg_temp.check_('name: empty returns none', public.set_room_name(k, '   ') is null);
  perform pg_temp.check_('name: and clears it',
    (select room_name is null from public.spaces where id = k));
  perform pg_temp.check_('name: a group has none', pg_temp.throws(
    format('select public.set_room_name(%L, %L)', g, 'x'), 'not_member'));
  perform pg_temp.act(c);
  perform pg_temp.check_('name: an outsider cannot set it', pg_temp.throws(
    format('select public.set_room_name(%L, %L)', k, 'x'), 'not_member'));
  perform pg_temp.check_('name: an outsider cannot read the Room',
    (select count(*) = 0 from public.spaces where id = k));
end $$;

reset role;

select pg_temp.check_('grants: anon cannot set a name',
  not has_function_privilege('anon', 'public.set_room_name(uuid, text)', 'execute'));

select name, ok from results order by ok, name;
rollback;
