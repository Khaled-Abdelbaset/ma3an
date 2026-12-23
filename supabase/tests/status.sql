-- MA3-182 tests: status and daily mood. Only through set_status()/clear_status(), only in a
-- couple space, only while the person shares their mood, with expiry, retries and a rate limit.
-- Same rules as room.sql: one transaction that ends in ROLLBACK; every row of the final SELECT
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
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  cl constant uuid := '11111111-0000-0000-0000-000000000001';
  today constant date := (now() at time zone 'utc')::date;
  k uuid; g uuid; alone uuid; codek text; codeg text;
  s1 public.statuses; s2 public.statuses;
begin
  -- k = couple a, b   g = group a, b, c   alone = couple with only d
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);
  perform pg_temp.act(d);
  alone := (public.create_room('q', '2020-01-01')).id;

  -- consent comes first
  perform pg_temp.act(a);
  perform pg_temp.check_('consent: refused while mood sharing is off', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', k, today, 'happy'), 'mood_sharing_off'));
  perform public.set_consent('mood_sharing', true);
  perform pg_temp.act(b);
  perform public.set_consent('mood_sharing', true);

  -- set
  perform pg_temp.act(a);
  s1 := public.set_status(k, cl, today, 'happy');
  perform pg_temp.check_('set: a preset, no expiry, no message',
    s1.preset_id = 'happy' and s1.expires_at is null and s1.day = today and s1.user_id = a
    and (select count(*) = 0 from public.messages where space_id = k));
  s2 := public.set_status(k, cl, today, 'sad');
  perform pg_temp.check_('set: a retry adds nothing', s2.id = s1.id);
  s2 := public.set_status(k, gen_random_uuid(), today, p_emoji => ' 🌷 ', p_label => ' at home ', p_minutes => 60);
  perform pg_temp.check_('set: a custom status is trimmed and expires',
    s2.emoji = '🌷' and s2.label = 'at home' and s2.preset_id is null
    and s2.expires_at = s2.created_at + interval '60 minutes');
  perform pg_temp.check_('set: an emoji without words is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, p_emoji => %L)', k, today, '🌷'), 'invalid_input'));
  perform pg_temp.check_('set: a preset with its own words is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L, null, %L)', k, today, 'happy', 'x'), 'invalid_input'));
  perform pg_temp.check_('set: nothing at all is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L)', k, today), 'invalid_input'));
  perform pg_temp.check_('set: a day far from today is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', k, today - 3, 'happy'), 'invalid_day'));
  perform pg_temp.check_('set: a zero duration is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L, p_minutes => 0)', k, today, 'happy'), 'invalid_input'));
  perform pg_temp.check_('set: a group has no status', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', g, today, 'happy'), 'not_couple'));
  perform pg_temp.act(c);
  perform pg_temp.check_('set: a non-member is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', k, today, 'happy'), 'not_member'));
  perform pg_temp.check_('read: an outsider gets nothing',
    (select count(*) = 0 from public.room_statuses(k)));

  -- send
  perform pg_temp.act(b);
  s1 := public.set_status(k, cl, today, 'love', p_send => true);
  s2 := public.set_status(k, cl, today, 'love', p_send => true);
  perform pg_temp.check_('send: one status message, also after a retry',
    (select count(*) = 1 and bool_and(kind = 'status' and item_id = 'love' and body is null)
       from public.messages where space_id = k and sender_id = b));
  s2 := public.set_status(k, gen_random_uuid(), today, p_emoji => '☕', p_label => 'coffee', p_send => true);
  perform pg_temp.check_('send: a custom status carries its text',
    exists (select 1 from public.messages
      where space_id = k and kind = 'status' and body = '☕ coffee' and item_id is null));

  -- current status
  perform pg_temp.check_('read: the newest entry of each partner',
    (select count(*) = 2 and bool_or(id = s2.id) from public.room_statuses(k)));
  perform pg_temp.check_('log: older entries are kept',
    (select count(*) = 4 from public.statuses where space_id = k));
  perform public.clear_status(k);
  perform pg_temp.check_('clear: ends mine and keeps the log',
    (select expires_at <= clock_timestamp() from public.room_statuses(k) where user_id = b)
    and (select count(*) = 4 from public.statuses where space_id = k)
    and (select expires_at > clock_timestamp() from public.room_statuses(k) where user_id = a));

  -- switching sharing off takes the showing status down
  perform pg_temp.act(a);
  perform public.set_consent('mood_sharing', false);
  perform pg_temp.check_('consent: switching off ends the current status',
    (select expires_at <= clock_timestamp() from public.room_statuses(k) where user_id = a));

  -- alone
  perform pg_temp.act(d);
  perform public.set_consent('mood_sharing', true);
  perform pg_temp.check_('send: alone, nothing to send to', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L, p_send => true)', alone, today, 'happy'), 'no_partner'));
  s1 := public.set_status(alone, gen_random_uuid(), today, 'happy');
  perform pg_temp.check_('set: alone, a status can still be set', s1.id is not null);
  for i in 1..9 loop
    perform public.set_status(alone, gen_random_uuid(), today, 'happy');
  end loop;
  perform pg_temp.check_('rate: the 11th status of a minute is refused', pg_temp.throws(
    format('select public.set_status(%L, gen_random_uuid(), %L, %L)', alone, today, 'happy'), 'rate_limited'));

  -- a partner who left is not shown
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.act(a);
  perform pg_temp.check_('leave: the status of a partner who left is gone',
    (select count(*) = 0 from public.room_statuses(k) where user_id = b));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no status function',
  not has_function_privilege('anon', 'public.set_status(uuid, uuid, date, text, text, text, integer, boolean)', 'execute')
  and not has_function_privilege('anon', 'public.clear_status(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.room_statuses(uuid)', 'execute'));
select pg_temp.check_('grants: clients still cannot write the log',
  not has_table_privilege('authenticated', 'public.statuses', 'insert')
  and not has_table_privilege('authenticated', 'public.statuses', 'update'));

select name, ok from results order by ok, name;
rollback;
