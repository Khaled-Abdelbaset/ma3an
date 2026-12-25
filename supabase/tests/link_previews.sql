-- MA3-322 tests: link previews. Attached only through set_link_preview(), by the sender, for a
-- link in the words; gone when the message or the link goes. Same rules as room.sql: one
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
  card constant jsonb := '{"v":1,"url":"https://example.com/a","title":"A page"}';
  k uuid; code text;
  m public.messages; n public.messages;
  call_ text;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  perform pg_temp.act(a);
  m := public.send_message(k, gen_random_uuid(), 'see https://example.com/a now');
  n := public.send_message(k, gen_random_uuid(), 'see https://example.com/a too');
  call_ := format('select public.set_link_preview(%L, ', n.id);

  perform pg_temp.check_('refused: a link that is not in the words', pg_temp.throws(
    call_ || quote_literal(card || '{"url":"https://other.com"}') || ')', 'invalid_input'));
  perform pg_temp.check_('refused: a picture given as an address', pg_temp.throws(
    call_ || quote_literal(card || '{"image":"https://example.com/i.png"}') || ')', 'invalid_input'));
  perform pg_temp.check_('refused: no title', pg_temp.throws(
    call_ || quote_literal(card - 'title') || ')', 'invalid_input'));
  perform pg_temp.check_('refused: an unknown field', pg_temp.throws(
    call_ || quote_literal(card || '{"html":"x"}') || ')', 'invalid_input'));
  perform pg_temp.check_('refused: writing the column directly', pg_temp.throws(
    format('update public.messages set link_preview = %L where id = %L', card, n.id),
    'permission denied'));

  perform pg_temp.act(b);
  perform pg_temp.check_('refused: my partner''s message', pg_temp.throws(
    format('select public.set_link_preview(%L, %L)', m.id, card), 'not_found'));
  perform pg_temp.act(c);
  perform pg_temp.check_('refused: a stranger', pg_temp.throws(
    format('select public.set_link_preview(%L, %L)', m.id, card), 'not_found'));

  perform pg_temp.act(a);
  m := public.set_link_preview(m.id, card);
  perform pg_temp.check_('attached, with when', m.link_preview = card and m.link_preview_at is not null);
  m := public.set_link_preview(m.id, card || '{"title":"Another"}');
  perform pg_temp.check_('once: a repeat keeps the first', m.link_preview = card);

  perform pg_temp.act(b);
  perform pg_temp.check_('partner reads it',
    (select link_preview = card from public.messages where id = m.id));
  perform pg_temp.act(c);
  perform pg_temp.check_('stranger reads nothing',
    (select count(*) = 0 from public.messages where id = m.id));

  perform pg_temp.act(a);
  m := public.edit_message(m.id, 'still https://example.com/a');
  perform pg_temp.check_('edit keeping the link keeps the preview', m.link_preview = card);
  m := public.edit_message(m.id, 'no link any more');
  perform pg_temp.check_('edit removing the link removes it', m.link_preview is null);

  n := public.set_link_preview(n.id, card);
  n := public.unsend_message(n.id);
  perform pg_temp.check_('unsend removes it', n.link_preview is null);
  n := public.set_link_preview(n.id, card);
  perform pg_temp.check_('nothing attaches to an unsent message', n.link_preview is null);
end $$;

select * from results order by ok, name;
rollback;
