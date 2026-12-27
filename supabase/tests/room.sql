-- MA3-178/179 tests: the couple Room. Only the two partners of a Room read it, a group
-- member and an outsider read nothing, every write goes through a function, ticks respect the
-- read-receipt consent, and a new partner does not see the old conversation.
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
  k uuid; g uuid; alone uuid; codek text; codeg text;
  m1 public.messages; m2 public.messages; reply public.messages;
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

  -- sending
  perform pg_temp.act(a);
  m1 := public.send_message(k, cl, E'  hello \n');
  perform pg_temp.check_('send: stored trimmed, as the caller',
    m1.body = 'hello' and m1.sender_id = a and m1.kind = 'text' and m1.deleted_at is null);
  m2 := public.send_message(k, cl, 'hello');
  perform pg_temp.check_('send: the same client id again returns the same message',
    m2.id = m1.id and (select count(*) = 1 from public.messages where space_id = k));
  perform pg_temp.check_('send: empty text refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', k, '   '), 'invalid_input'));
  perform pg_temp.check_('send: too long refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), repeat(''x'', 4001))', k), 'invalid_input'));
  perform pg_temp.check_('send: status and ping are refused for now', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L, %L)', k, 'x', 'ping'), 'invalid_kind'));
  perform pg_temp.check_('sticker: text with a sticker is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L, %L, %L)', k, 'x', 'sticker', 'a/b'), 'invalid_input'));
  perform pg_temp.check_('sticker: a link is not an id', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'https://x.test/a.webp'), 'invalid_input'));
  perform pg_temp.check_('sticker: an unknown id is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'noto/nope'), 'invalid_sticker'));
  perform pg_temp.check_('send: a group has no room', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', g, 'x'), 'not_couple'));
  perform pg_temp.act(d);
  perform pg_temp.check_('send: alone in a couple space, nothing to send to', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', alone, 'x'), 'no_partner'));
  perform pg_temp.act(c);
  perform pg_temp.check_('send: a non-member is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', k, 'x'), 'not_member'));

  -- reading
  perform pg_temp.act(b);
  perform pg_temp.check_('read: the partner reads it',
    (select count(*) = 1 from public.messages where space_id = k));
  perform pg_temp.act(c);
  perform pg_temp.check_('read: an outsider reads no message',
    (select count(*) = 0 from public.messages));
  reset role;
  insert into public.messages (space_id, sender_id, client_id, body)
  values (g, c, gen_random_uuid(), 'planted in a group');
  insert into public.statuses (space_id, user_id, label) values (g, a, 'planted'), (k, a, 'busy');
  insert into public.room_receipts (space_id, user_id, delivered_at) values (g, a, now());
  perform pg_temp.act(b);
  perform pg_temp.check_('read: a member of a non-couple space reads no room message',
    (select count(*) = 0 from public.messages where space_id = g));
  perform pg_temp.check_('read: nor a status or a receipt of it',
    (select count(*) = 0 from public.statuses where space_id = g)
    and (select count(*) = 0 from public.room_receipts where space_id = g));
  perform pg_temp.check_('read: the partner reads the couple status',
    (select count(*) = 1 from public.statuses where space_id = k));
  perform pg_temp.act(c);
  perform pg_temp.check_('read: an outsider reads no status or receipt',
    (select count(*) = 0 from public.statuses) and (select count(*) = 0 from public.room_receipts));

  -- no client write path around the functions
  perform pg_temp.act(a);
  perform pg_temp.check_('write: direct insert denied', pg_temp.throws(format(
    'insert into public.messages (space_id, sender_id, client_id, body) values (%L, %L, gen_random_uuid(), %L)',
    k, b, 'as b'), 'permission denied'));
  perform pg_temp.check_('write: update denied', pg_temp.throws(
    'update public.messages set body = ''edited''', 'permission denied'));
  perform pg_temp.check_('write: delete denied', pg_temp.throws(
    'delete from public.messages', 'permission denied'));
  perform pg_temp.check_('write: statuses are read-only', pg_temp.throws(format(
    'insert into public.statuses (space_id, user_id, label) values (%L, %L, %L)', k, a, 'x'), 'permission denied'));
  perform pg_temp.check_('write: receipts are read-only', pg_temp.throws(format(
    'insert into public.room_receipts (space_id, user_id, read_at) values (%L, %L, now())', k, a), 'permission denied'));

  -- ticks
  perform pg_temp.act(b);
  perform public.set_consent('read_receipts', false);
  perform public.mark_rooms_delivered();
  perform pg_temp.check_('ticks: delivered moves to the partner''s newest message',
    (select delivered_at = m1.created_at and read_at is null from public.room_receipts where space_id = k and user_id = b));
  perform public.mark_room_read(k, m1.id);
  perform pg_temp.check_('ticks: without consent the read mark stays empty',
    (select read_at is null from public.room_receipts where space_id = k and user_id = b));
  perform public.set_consent('read_receipts', true);
  perform public.mark_room_read(k, m1.id);
  perform pg_temp.act(a);
  perform pg_temp.check_('ticks: with consent the sender sees the read mark',
    (select read_at = m1.created_at from public.room_receipts where space_id = k and user_id = b));
  perform pg_temp.check_('ticks: my own message cannot be marked read by me', pg_temp.throws(
    format('select public.mark_room_read(%L, %L)', k, m1.id), 'invalid_input'));
  perform pg_temp.act(b);
  perform public.set_consent('read_receipts', false);
  perform pg_temp.check_('ticks: switching receipts off takes the read mark back',
    (select read_at is null and delivered_at is not null from public.room_receipts where space_id = k and user_id = b));
  perform pg_temp.act(c);
  perform pg_temp.check_('ticks: an outsider cannot mark', pg_temp.throws(
    format('select public.mark_room_read(%L, %L)', k, m1.id), 'not_member'));

  -- rate limit: a already sent 1; 29 more pass, the 31st in the minute does not
  perform pg_temp.act(a);
  for i in 1..29 loop
    perform public.send_message(k, gen_random_uuid(), 'n' || i);
  end loop;
  perform pg_temp.check_('rate: the 31st message of a minute is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), %L)', k, 'x'), 'rate_limited'));
  perform pg_temp.check_('rate: a retry of an arrived message still answers',
    (public.send_message(k, cl, 'hello')).id = m1.id);
  perform pg_temp.act(b);
  reply := public.send_message(k, gen_random_uuid(), 'my own limit');
  perform pg_temp.check_('rate: the limit is per person', reply.id is not null);

  -- b leaves, c takes the seat: c must not read the old conversation
  perform public.leave_space(k);
  perform pg_temp.check_('leave: no read after leaving',
    (select count(*) = 0 from public.messages where space_id = k));
  reset role;
  perform pg_temp.check_('leave: the receipt row is removed',
    not exists (select 1 from public.room_receipts where space_id = k and user_id = b));
  perform pg_temp.act(c);
  perform public.join_room(codek);
  reset role;
  -- the whole test is one transaction, so give the newcomer a real join time
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('new partner: sees none of the old messages or statuses',
    (select count(*) = 0 from public.messages where space_id = k)
    and (select count(*) = 0 from public.statuses where space_id = k));
  perform public.send_message(k, gen_random_uuid(), 'hi, I am new');
  perform pg_temp.act(a);
  perform pg_temp.check_('new partner: the one who stayed keeps the whole history',
    (select count(*) = 32 from public.messages where space_id = k));

  -- a sticker is an id and nothing else
  perform pg_temp.act(c);
  m2 := public.send_message(k, gen_random_uuid(), p_kind => 'sticker', p_item => 'noto/2764');
  perform pg_temp.check_('sticker: stored as an id without text',
    m2.kind = 'sticker' and m2.item_id = 'noto/2764' and m2.body is null);

  -- account deletion removes what the person sent
  reset role;
  delete from auth.users where id = c;
  perform pg_temp.check_('deletion: a deleted account takes its messages',
    not exists (select 1 from public.messages where sender_id = c));
end $$;

reset role;

select pg_temp.check_('schema: RLS on the three room tables',
  (select bool_and(relrowsecurity) and count(*) = 3 from pg_class
   where oid in ('public.messages'::regclass, 'public.statuses'::regclass, 'public.room_receipts'::regclass)));
select pg_temp.check_('schema: the three tables are in Realtime',
  (select count(*) = 3 from pg_publication_tables
   where pubname = 'supabase_realtime' and tablename in ('messages', 'statuses', 'room_receipts')));
select pg_temp.check_('grants: anon calls no room function',
  not has_function_privilege('anon', 'public.send_message(uuid, uuid, text, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.mark_rooms_delivered()', 'execute')
  and not has_function_privilege('anon', 'public.mark_room_read(uuid, uuid)', 'execute'));
select pg_temp.check_('grants: anon reads no room table',
  not has_table_privilege('anon', 'public.messages', 'select')
  and not has_table_privilege('anon', 'public.statuses', 'select')
  and not has_table_privilege('anon', 'public.room_receipts', 'select'));

select name, ok from results order by ok, name;
rollback;
