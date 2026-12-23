-- MA3-183 tests: pings. Who may send which kind, the limits counted in the database, who can read
-- a ping, and the couple ping showing in the Room without a second push.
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
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated'),
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{"name":"Dee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  cl constant uuid := '11111111-0000-0000-0000-000000000001';
  k uuid; g uuid; alone uuid; solo uuid; codek text; codeg text;
  p1 public.pings; p2 public.pings;
begin
  -- k = couple a, b   g = group a, b, c   alone = couple with only d   solo = a's personal space
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  solo := (public.create_space('S', 'personal')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);
  perform pg_temp.act(d);
  alone := (public.create_room('q', '2020-01-01')).id;

  -- who may send what
  perform pg_temp.act(a);
  p1 := public.send_ping(k, cl, 'thinking');
  perform pg_temp.check_('send: a partner pings the other', p1.sender_id = a and p1.receiver_id = b);
  p2 := public.send_ping(k, cl, 'thinking');
  perform pg_temp.check_('send: the same client id again is one ping',
    p2.id = p1.id and (select count(*) = 1 from public.pings where sender_id = a));
  perform pg_temp.check_('room: a couple ping is a ping message',
    (select count(*) = 1 from public.messages
     where space_id = k and kind = 'ping' and item_id = 'thinking' and body is null));
  reset role;
  perform pg_temp.check_('room: the ping message is never pushed as a new message',
    exists (select 1 from public.message_push_log l join public.messages m on m.id = l.message_id
            where m.space_id = k and m.kind = 'ping'));
  perform pg_temp.act(a);
  perform pg_temp.check_('send: unknown kind refused', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', k, 'shout'), 'invalid_kind'));
  perform pg_temp.check_('send: send_message still refuses a ping', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L, %L)', k, 'x', 'ping'), 'invalid_kind'));
  perform pg_temp.check_('thinking: a group has none', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', g, 'thinking'), 'not_couple'));
  perform pg_temp.check_('nudge: a personal space has none', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', solo, 'nudge_soft'), 'not_couple'));
  perform pg_temp.check_('habit: a personal space has none', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L, %L)', solo, 'habit', b), 'not_shared'));
  perform pg_temp.check_('habit: needs a target', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', g, 'habit'), 'no_target'));
  perform pg_temp.check_('habit: not to myself', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L, %L)', g, 'habit', a), 'no_target'));
  perform pg_temp.check_('habit: not to someone outside the space', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L, %L)', g, 'habit', d), 'no_target'));
  perform pg_temp.act(d);
  perform pg_temp.check_('send: not a member of the space', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', k, 'thinking'), 'not_member'));
  perform pg_temp.check_('send: alone in a couple space', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', alone, 'thinking'), 'no_partner'));

  -- reading and writing
  perform pg_temp.act(b);
  perform pg_temp.check_('read: the receiver sees it', (select count(*) = 1 from public.pings));
  perform pg_temp.act(c);
  perform pg_temp.check_('read: a third person sees nothing', (select count(*) = 0 from public.pings));
  perform pg_temp.check_('write: no direct insert', pg_temp.throws(
    format('insert into public.pings (space_id, sender_id, receiver_id, client_id, kind) values (%L, %L, %L, gen_random_uuid(), %L)', g, c, a, 'habit'),
    'permission denied'));
  perform pg_temp.check_('write: no direct delete (the count cannot be reset)',
    pg_temp.throws('delete from public.pings', 'permission denied'));

  -- habit reminders: 3 a day to one person
  perform pg_temp.act(c);
  for i in 1..3 loop perform public.send_ping(g, gen_random_uuid(), 'habit', a); end loop;
  perform pg_temp.check_('habit: the fourth to the same person is refused', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L, %L)', g, 'habit', a), 'reminder_limit'));
  p2 := public.send_ping(g, gen_random_uuid(), 'habit', b);
  perform pg_temp.check_('habit: another person can still be reminded', p2.receiver_id = b);
  perform pg_temp.check_('habit: not a Room message',
    (select count(*) = 0 from public.messages where space_id = g));

  -- 200 in 24 hours
  reset role;
  insert into public.pings (space_id, sender_id, receiver_id, client_id, kind, created_at)
  select k, a, b, gen_random_uuid(), 'nudge_soft', clock_timestamp() - interval '2 hours'
  from generate_series(1, 198);
  perform pg_temp.act(a);
  perform pg_temp.check_('count: used and limit', public.ping_usage() = '{"used":199,"limit":200}'::jsonb);
  perform public.send_ping(k, gen_random_uuid(), 'nudge_long');
  perform pg_temp.check_('rate: the 201st in 24 hours is refused', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', k, 'thinking'), 'rate_limited'));
  perform pg_temp.check_('rate: a retry of an arrived ping still answers',
    (public.send_ping(k, cl, 'thinking')).id = p1.id);
  perform pg_temp.act(b);
  perform pg_temp.check_('rate: the limit is per sender',
    (public.send_ping(k, gen_random_uuid(), 'thinking')).id is not null);
  reset role;
  update public.pings set created_at = created_at - interval '25 hours' where sender_id = a;
  perform pg_temp.act(a);
  perform pg_temp.check_('count: the window moves on', public.ping_usage() ->> 'used' = '0');

  -- 3 to the partner in 5 minutes
  for i in 1..3 loop perform public.send_ping(k, gen_random_uuid(), 'nudge_soft'); end loop;
  perform pg_temp.check_('rate: the fourth in 5 minutes is refused', pg_temp.throws(
    format('select public.send_ping(%L, gen_random_uuid(), %L)', k, 'nudge_soft'), 'rate_limited'));
  reset role;
  update public.pings set created_at = created_at - interval '6 minutes' where sender_id = a;
  perform pg_temp.act(a);
  perform pg_temp.check_('rate: allowed again after 5 minutes',
    (public.send_ping(k, gen_random_uuid(), 'nudge_soft')).id is not null);

  -- account deletion removes what the person sent and received
  reset role;
  delete from auth.users where id = b;
  perform pg_temp.check_('deletion: a deleted account takes its pings',
    not exists (select 1 from public.pings where sender_id = b or receiver_id = b));
end $$;

reset role;

select pg_temp.check_('schema: RLS on pings',
  (select relrowsecurity from pg_class where oid = 'public.pings'::regclass));
select pg_temp.check_('grants: anon calls no ping function and reads no ping',
  not has_function_privilege('anon', 'public.send_ping(uuid, uuid, text, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.ping_usage()', 'execute')
  and not has_table_privilege('anon', 'public.pings', 'select'));
select pg_temp.check_('grants: no client writes pings',
  not has_table_privilege('authenticated', 'public.pings', 'insert')
  and not has_table_privilege('authenticated', 'public.pings', 'update')
  and not has_table_privilege('authenticated', 'public.pings', 'delete'));

select name, ok from results order by ok, name;
rollback;
