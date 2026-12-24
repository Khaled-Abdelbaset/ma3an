-- MA3-322 tests: edit_message() changes only my own text message, for 15 minutes, and keeps no
-- old text. Same rules as room.sql: one transaction that ends in ROLLBACK; every row of the final
-- SELECT must be ok = true.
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
  k uuid; code text;
  m public.messages; e public.messages; r public.messages; s public.messages;
  old public.messages; young public.messages; st public.messages;
  i int;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  reset role;
  update public.space_members set joined_at = now() - interval '1 hour' where space_id = k;

  perform pg_temp.act(a);
  m := public.send_message(k, gen_random_uuid(), 'helo');
  s := public.send_message(k, gen_random_uuid(), null, 'sticker', 'noto/2764');
  perform public.set_message_pin(m.id, true);
  perform pg_temp.act(b);
  r := public.send_reply(k, gen_random_uuid(), m.id, 'what?');
  perform public.set_reaction(k, 'message', m.id, '👍');
  reset role;
  insert into public.messages (space_id, sender_id, client_id, body, created_at)
  values (k, a, gen_random_uuid(), 'old', now() - interval '16 minutes') returning * into old;
  insert into public.messages (space_id, sender_id, client_id, body, created_at)
  values (k, a, gen_random_uuid(), 'young', now() - interval '14 minutes') returning * into young;
  insert into public.messages (space_id, sender_id, client_id, kind, body)
  values (k, a, gen_random_uuid(), 'status', 'busy') returning * into st;

  perform pg_temp.act(a);
  e := public.edit_message(m.id, E'  hello \n');
  perform pg_temp.check_('edit: new text, trimmed, with when', e.body = 'hello'
    and e.edited_at is not null and e.created_at = m.created_at and e.client_id = m.client_id);
  perform pg_temp.check_('edit: the pin stays', e.pinned_at is not null);
  perform pg_temp.check_('edit: a repeat changes nothing',
    (public.edit_message(m.id, 'hello')).edited_at = e.edited_at);
  perform pg_temp.check_('edit: inside the window', (public.edit_message(young.id, 'still')).body = 'still');
  perform pg_temp.check_('edit: refused after 15 minutes',
    pg_temp.throws(format('select public.edit_message(%L, %L)', old.id, 'new'), 'too_late'));
  perform pg_temp.check_('edit: the same text of an old message is a harmless repeat',
    (public.edit_message(old.id, 'old')).edited_at is null);
  perform pg_temp.check_('edit: empty text is refused', pg_temp.throws(
    format('select public.edit_message(%L, %L)', m.id, '   '), 'invalid_input'));
  perform pg_temp.check_('edit: too long is refused', pg_temp.throws(
    format('select public.edit_message(%L, %L)', m.id, repeat('x', 4001)), 'invalid_input'));
  perform pg_temp.check_('edit: null is refused', pg_temp.throws(
    format('select public.edit_message(%L, null)', m.id), 'invalid_input'));
  perform pg_temp.check_('edit: not a sticker', pg_temp.throws(
    format('select public.edit_message(%L, %L)', s.id, 'x'), 'not_editable'));
  perform pg_temp.check_('edit: not a status', pg_temp.throws(
    format('select public.edit_message(%L, %L)', st.id, 'x'), 'not_editable'));
  perform pg_temp.check_('search: finds the new text only',
    exists (select 1 from public.search_messages(k, 'hello') x where x.id = m.id)
    and not exists (select 1 from public.search_messages(k, 'helo') x where x.id = m.id));

  perform pg_temp.act(b);
  perform pg_temp.check_('edit: the partner reads the new text',
    (select body = 'hello' and edited_at is not null from public.messages where id = m.id));
  perform pg_temp.check_('edit: the reaction stays',
    exists (select 1 from public.reactions where target_id = m.id and emoji = '👍'));
  perform pg_temp.check_('edit: not the partner''s message', pg_temp.throws(
    format('select public.edit_message(%L, %L)', m.id, 'mine now'), 'not_found'));
  perform pg_temp.act(c);
  perform pg_temp.check_('edit: an outsider is refused', pg_temp.throws(
    format('select public.edit_message(%L, %L)', m.id, 'x'), 'not_found'));

  -- no write path around the function
  perform pg_temp.act(a);
  perform pg_temp.check_('direct: no update of the text', pg_temp.throws(
    format('update public.messages set body = %L where id = %L', 'x', m.id), 'permission denied'));
  perform pg_temp.check_('direct: the counter is private', pg_temp.throws(
    'select * from private.message_edit_usage', 'permission denied'));

  perform public.unsend_message(m.id);
  perform pg_temp.check_('edit: not an unsent message', pg_temp.throws(
    format('select public.edit_message(%L, %L)', m.id, 'back'), 'not_editable'));

  -- rate limit: two edits are counted so far (hello, still)
  for i in 1..28 loop
    perform public.edit_message(young.id, 'v' || i);
  end loop;
  perform pg_temp.check_('limit: the 31st edit in a minute is refused', pg_temp.throws(
    format('select public.edit_message(%L, %L)', young.id, 'one more'), 'rate_limited'));
  perform pg_temp.check_('limit: a refused edit changes nothing',
    (select body = 'v28' from public.messages where id = young.id));

  -- after the partner leaves
  reset role;
  delete from private.message_edit_usage;
  delete from public.space_members where space_id = k and user_id = b;
  perform pg_temp.act(a);
  perform pg_temp.check_('edit: refused with no partner', pg_temp.throws(
    format('select public.edit_message(%L, %L)', young.id, 'alone'), 'no_partner'));
  perform pg_temp.act(b);
  perform pg_temp.check_('edit: refused after leaving', pg_temp.throws(
    format('select public.edit_message(%L, %L)', r.id, 'gone'), 'not_found'));
end $$;

reset role;

select pg_temp.check_('grants: anon cannot edit',
  not has_function_privilege('anon', 'public.edit_message(uuid, text)', 'execute'));

select name, ok from results order by ok, name;
rollback;
