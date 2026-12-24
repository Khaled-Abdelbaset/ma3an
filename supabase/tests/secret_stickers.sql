-- MA3-11 tests: a sticker sealed as a secret is opened once by the person it was sent to, wiped
-- like words, never opened by an app that cannot draw it, and only a sendable sticker can be
-- sealed. One transaction that ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
-- Runs as the owner: is it still stored?
create function pg_temp.stored(p_secret uuid) returns boolean
language sql security definer as $$
  select exists (select 1 from private.secret_bodies where secret_id = p_secret);
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  o1 constant uuid := '11111111-0000-4000-8000-000000000001';
  o2 constant uuid := '22222222-0000-4000-8000-000000000002';
  id1 constant uuid := '33333333-0000-4000-8000-000000000003';
  photo constant uuid := '44444444-0000-4000-8000-000000000004';
  k uuid; codek text;
  s public.room_secrets; u public.room_secrets; m public.room_secrets;
  r record;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);

  perform pg_temp.act(a);
  s := public.send_sticker_secret(k, id1, 'st/love-hug');
  perform pg_temp.check_('send: a sticker envelope that does not say which',
    s.kind = 'sticker' and s.seconds is null and to_jsonb(s)::text not like '%love-hug%');
  perform pg_temp.check_('send: the same id is one secret',
    (public.send_sticker_secret(k, id1, 'st/love-hug')).sent_at = s.sent_at);
  perform pg_temp.check_('send: a timer works for a sticker',
    (public.send_sticker_secret(k, gen_random_uuid(), 'noto/2764', 5)).seconds = 5);
  perform pg_temp.check_('send: an unknown sticker is refused', pg_temp.throws(format(
    'select public.send_sticker_secret(%L, gen_random_uuid(), %L)', k, 'st/nope'),
    'invalid_sticker'));
  perform pg_temp.check_('send: a bad timer is refused', pg_temp.throws(format(
    'select public.send_sticker_secret(%L, gen_random_uuid(), %L, 60)', k, 'st/love-hug'),
    'invalid_input'));
  perform pg_temp.check_('send: nothing reaches the chat',
    not exists (select 1 from public.messages where space_id = k));
  perform pg_temp.check_('rls: the sender cannot read it back',
    pg_temp.throws('select body from private.secret_bodies', 'permission denied'));
  perform pg_temp.check_('open: not my own',
    pg_temp.throws(format('select public.open_secret(%L, %L, true)', s.id, o1), 'not_found'));
  perform pg_temp.act(c);
  perform pg_temp.check_('send: an outsider is refused', pg_temp.throws(format(
    'select public.send_sticker_secret(%L, gen_random_uuid(), %L)', k, 'st/love-hug'),
    'not_member'));

  perform pg_temp.act(b);
  perform pg_temp.check_('old app: refused without using it up',
    pg_temp.throws(format('select public.open_secret(%L, %L)', s.id, o1), 'update_app')
    and (select opened_at is null from public.room_secrets where id = s.id)
    and pg_temp.stored(s.id));
  select * into r from public.open_secret(s.id, o1, true);
  perform pg_temp.check_('open: hands out the sticker id once',
    r.status = 'open' and r.body = 'st/love-hug' and r.audio is null);
  select * into r from public.open_secret(s.id, o2, true);
  perform pg_temp.check_('open: a second request gets nothing',
    r.status = 'already_opened' and r.body is null);
  perform public.close_secret(s.id);
  perform pg_temp.check_('close: the sticker id is removed', not pg_temp.stored(s.id));

  perform pg_temp.act(a);
  u := public.send_sticker_secret(k, gen_random_uuid(), 'st/love-hug');
  perform public.take_back_secret(u.id);
  perform pg_temp.check_('take back: removed', not pg_temp.stored(u.id));
  perform pg_temp.check_('words: still open with the old two arguments',
    (public.send_secret(k, gen_random_uuid(), 'words')).kind = 'text');

  -- A photo sticker removed after sealing keeps its file until the secret is gone.
  reset role;
  insert into storage.objects (bucket_id, name, created_at)
  values ('space-stickers', k || '/' || photo || '.webp', now() - interval '2 days');
  insert into public.space_stickers (id, space_id, created_by, bytes)
  values (photo, k, a, 10);
  perform pg_temp.act(a);
  m := public.send_sticker_secret(k, gen_random_uuid(), 'u/' || photo);
  perform public.remove_sticker(photo);
  reset role;
  perform pg_temp.check_('cleanup: keeps the file of a sealed photo sticker',
    not exists (select 1 from public.stale_sticker_files() f where f.name like '%' || photo || '%'));
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leave: the waiting sticker is removed', not pg_temp.stored(m.id));
  reset role;
  perform pg_temp.check_('cleanup: the file is stale once the secret is gone',
    exists (select 1 from public.stale_sticker_files() f where f.name like '%' || photo || '%'));
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
