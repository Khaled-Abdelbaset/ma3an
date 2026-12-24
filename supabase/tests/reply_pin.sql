-- MA3-11 (SM5) tests: replies and pins. Only through send_reply() and set_message_pin(). Same
-- rules as room.sql: one transaction that ends in ROLLBACK; every row of the final SELECT must
-- be ok = true.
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
  k uuid; other uuid; code text;
  m1 public.messages; m2 public.messages; r public.messages; r2 public.messages;
  elsewhere public.messages;
  cid constant uuid := gen_random_uuid();
  i int;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  m1 := public.send_message(k, gen_random_uuid(), 'one');
  m2 := public.send_message(k, gen_random_uuid(), 'two');

  -- reply
  perform pg_temp.act(a);
  r := public.send_reply(k, cid, m1.id, 'answer');
  perform pg_temp.check_('reply: stored with its link', r.reply_to = m1.id and r.body = 'answer');
  r2 := public.send_reply(k, cid, m2.id, 'answer');
  perform pg_temp.check_('reply: a retry returns the first one unchanged',
    r2.id = r.id and r2.reply_to = m1.id);
  r2 := public.send_reply(k, gen_random_uuid(), r.id, null, 'sticker', 'noto/2764');
  perform pg_temp.check_('reply: a sticker can answer, and my own message can be answered',
    r2.reply_to = r.id and r2.kind = 'sticker');
  perform pg_temp.check_('reply: to nothing is refused and sends nothing', pg_temp.throws(
    format('select public.send_reply(%L, gen_random_uuid(), gen_random_uuid(), %L)', k, 'lost'),
    'not_found')
    and not exists (select 1 from public.messages where body = 'lost'));
  perform pg_temp.check_('reply: without a target is refused', pg_temp.throws(
    format('select public.send_reply(%L, gen_random_uuid(), null, %L)', k, 'x'), 'invalid_input'));

  -- a message of another room cannot be quoted
  perform pg_temp.act(c);
  other := (public.create_room('z', '2020-01-01')).id;
  perform pg_temp.check_('outsider: cannot reply into the room', pg_temp.throws(
    format('select public.send_reply(%L, gen_random_uuid(), %L, %L)', k, m1.id, 'x'), 'not_member'));
  perform pg_temp.check_('outsider: cannot pin', pg_temp.throws(
    format('select public.set_message_pin(%L, true)', m1.id), 'not_found'));
  perform pg_temp.check_('outsider: reads nothing', (select count(*) = 0 from public.messages));

  -- pin
  perform pg_temp.act(a);
  r2 := public.set_message_pin(m1.id, true);
  perform pg_temp.check_('pin: the partner''s message', r2.pinned_at is not null and r2.pinned_by = a);
  perform pg_temp.act(b);
  r := public.set_message_pin(m1.id, true);
  perform pg_temp.check_('pin: a repeat keeps who and when',
    r.pinned_by = a and r.pinned_at = r2.pinned_at);
  r := public.set_message_pin(m1.id, false);
  perform pg_temp.check_('pin: either one may unpin', r.pinned_at is null and r.pinned_by is null);
  perform pg_temp.check_('writes: no direct update', pg_temp.throws(
    format('update public.messages set pinned_at = now() where id = %L', m1.id), 'permission denied'));

  -- unsend takes the pin with it
  perform public.set_message_pin(m2.id, true);
  r := public.unsend_message(m2.id);
  perform pg_temp.check_('unsend: unpins', r.pinned_at is null and r.pinned_by is null);
  perform pg_temp.check_('unsend: cannot be pinned again', pg_temp.throws(
    format('select public.set_message_pin(%L, true)', m2.id), 'not_pinnable'));

  -- delete for me
  perform public.delete_message_for_me(m1.id);
  perform pg_temp.check_('hidden: cannot be pinned by the one who hid it', pg_temp.throws(
    format('select public.set_message_pin(%L, true)', m1.id), 'not_found'));
  r := public.send_reply(k, gen_random_uuid(), m1.id, 'still linked');
  perform pg_temp.check_('hidden: a reply written before hiding still sends', r.reply_to = m1.id);

  -- the limit
  for i in 1..20 loop
    r := public.send_message(k, gen_random_uuid(), 'p' || i);
    perform public.set_message_pin(r.id, true);
  end loop;
  r := public.send_message(k, gen_random_uuid(), 'one too many');
  perform pg_temp.check_('limit: the 21st pin is refused', pg_temp.throws(
    format('select public.set_message_pin(%L, true)', r.id), 'pin_limit'));
end $$;

reset role;

-- deleting a quoted message keeps the answer, without the link
delete from public.messages where body = 'one';
select pg_temp.check_('delete: the answer stays without its quote',
  (select reply_to is null from public.messages where body = 'answer'));
select pg_temp.check_('anon: cannot call either function',
  not has_function_privilege('anon', 'public.send_reply(uuid, uuid, uuid, text, text, text)', 'execute')
  and not has_function_privilege('anon', 'public.set_message_pin(uuid, boolean)', 'execute'));

select * from results;
rollback;
