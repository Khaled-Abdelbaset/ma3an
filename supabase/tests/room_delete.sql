-- MA3-180 tests: delete for me hides a message from one person only; unsend empties it for both,
-- only for its sender and only for 15 minutes. Same rules as rls_and_checkins.sql: one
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
  k uuid; codek text;
  m1 public.messages; m2 public.messages; old public.messages; s public.messages; u public.messages;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  -- Joined an hour ago, so a message from 16 minutes ago is readable.
  reset role;
  update public.space_members set joined_at = now() - interval '1 hour' where space_id = k;

  perform pg_temp.act(a);
  m1 := public.send_message(k, gen_random_uuid(), 'first');
  m2 := public.send_message(k, gen_random_uuid(), 'second');
  s := public.send_message(k, gen_random_uuid(), null, 'sticker', 'noto/2764');
  reset role;
  insert into public.messages (space_id, sender_id, client_id, body, created_at)
  values (k, a, gen_random_uuid(), 'old', now() - interval '16 minutes')
  returning * into old;

  -- unsend
  perform pg_temp.act(b);
  perform pg_temp.check_('unsend: not the partner''s message',
    pg_temp.throws(format('select public.unsend_message(%L)', m1.id), 'not_found'));
  perform pg_temp.act(c);
  perform pg_temp.check_('unsend: an outsider is refused',
    pg_temp.throws(format('select public.unsend_message(%L)', m1.id), 'not_found'));
  perform pg_temp.act(a);
  perform pg_temp.check_('unsend: refused after 15 minutes',
    pg_temp.throws(format('select public.unsend_message(%L)', old.id), 'too_late'));
  u := public.unsend_message(m1.id);
  perform pg_temp.check_('unsend: content removed, row kept',
    u.id = m1.id and u.deleted_at is not null and u.body is null and u.item_id is null);
  perform pg_temp.check_('unsend: a repeat succeeds and changes nothing',
    (public.unsend_message(m1.id)).deleted_at = u.deleted_at);
  u := public.unsend_message(s.id);
  perform pg_temp.check_('unsend: a sticker loses its id', u.item_id is null and u.deleted_at is not null);
  perform pg_temp.act(b);
  perform pg_temp.check_('unsend: the partner sees an empty deleted message',
    (select deleted_at is not null and body is null from public.messages where id = m1.id));

  -- delete for me
  perform public.delete_message_for_me(m2.id);
  perform public.delete_message_for_me(m2.id);
  perform pg_temp.check_('hide: gone for me',
    not exists (select 1 from public.messages where id = m2.id));
  perform pg_temp.check_('hide: an old message can be hidden too',
    not pg_temp.throws(format('select public.delete_message_for_me(%L)', old.id), ''));
  perform pg_temp.act(a);
  perform pg_temp.check_('hide: the sender still has it',
    (select body = 'second' from public.messages where id = m2.id));
  perform pg_temp.check_('hide: nobody else''s hides are readable',
    (select count(*) = 0 from public.message_hides));
  perform public.delete_message_for_me(m1.id);
  perform pg_temp.check_('hide: an unsent placeholder can be hidden',
    not exists (select 1 from public.messages where id = m1.id));
  perform pg_temp.act(c);
  perform pg_temp.check_('hide: an outsider is refused',
    pg_temp.throws(format('select public.delete_message_for_me(%L)', m2.id), 'not_found'));

  -- no write path around the functions
  perform pg_temp.act(a);
  perform pg_temp.check_('direct: no insert into message_hides', pg_temp.throws(
    format('insert into public.message_hides (user_id, message_id) values (%L, %L)', a, m2.id),
    'permission denied'));
  perform pg_temp.check_('direct: no update of a message', pg_temp.throws(
    format('update public.messages set body = null where id = %L', m2.id), 'permission denied'));

  reset role;
  delete from public.spaces where id = k;
  perform pg_temp.check_('deletion: deleting the space removes the hides',
    not exists (select 1 from public.message_hides where user_id in (a, b)));
end $$;

reset role;

select pg_temp.check_('schema: RLS on message_hides',
  (select relrowsecurity from pg_class where oid = 'public.message_hides'::regclass));
select pg_temp.check_('grants: anon calls neither function and reads no hide',
  not has_function_privilege('anon', 'public.unsend_message(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.delete_message_for_me(uuid)', 'execute')
  and not has_table_privilege('anon', 'public.message_hides', 'select'));

select name, ok from results order by ok, name;
rollback;
