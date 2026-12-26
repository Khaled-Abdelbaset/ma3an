-- The chat's theme: either partner sets or clears it, nobody else, and never by a direct update.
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
  perform pg_temp.check_('theme: none at first',
    (select chat_theme is null from public.spaces where id = k));
  perform pg_temp.check_('theme: one partner sets it, upper case',
    public.set_chat_theme(k, '#1565c0') = '#1565C0');
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform pg_temp.check_('theme: the other reads it',
    (select chat_theme = '#1565C0' from public.spaces where id = k));
  perform pg_temp.check_('theme: and may change it',
    public.set_chat_theme(k, '#2E7D4F') = '#2E7D4F');
  perform pg_temp.check_('theme: not a colour refused', pg_temp.throws(
    format('select public.set_chat_theme(%L, %L)', k, 'blue'), 'invalid_input'));
  perform pg_temp.check_('theme: no direct update', pg_temp.throws(
    format('update public.spaces set chat_theme = %L where id = %L', '#000000', k),
    'permission denied'));
  perform pg_temp.check_('theme: null returns none', public.set_chat_theme(k, null) is null);
  perform pg_temp.check_('theme: and clears it',
    (select chat_theme is null from public.spaces where id = k));
  perform pg_temp.check_('theme: a group has none', pg_temp.throws(
    format('select public.set_chat_theme(%L, %L)', g, '#000000'), 'not_member'));
  perform pg_temp.act(c);
  perform pg_temp.check_('theme: an outsider cannot set it', pg_temp.throws(
    format('select public.set_chat_theme(%L, %L)', k, '#000000'), 'not_member'));
end $$;

reset role;

select pg_temp.check_('grants: anon cannot set a theme',
  not has_function_privilege('anon', 'public.set_chat_theme(uuid, text)', 'execute'));

select name, ok from results order by ok, name;
rollback;
