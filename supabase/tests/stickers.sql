-- MA3-249 tests: photo stickers. Only the two partners of a Room see them and their files,
-- every row is written by a function, the 200 limit holds, and only a sticker of this room that
-- was not removed can be sent. Same rules as room.sql: one transaction that ends in ROLLBACK;
-- every row of the final SELECT must be ok = true.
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
-- What the Storage API does on upload, as the current user (so the insert policy applies).
create function pg_temp.upload(p_name text, p_size int) returns void language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('space-stickers', p_name, auth.uid()::text, jsonb_build_object('size', p_size));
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
  s1 constant uuid := '22222222-0000-0000-0000-000000000001';
  s2 constant uuid := '22222222-0000-0000-0000-000000000002';
  s3 constant uuid := '22222222-0000-0000-0000-000000000003';
  k uuid; other uuid; g uuid; codek text; codeg text;
  row_ public.space_stickers; m public.messages;
begin
  -- k = room of a, b   other = a's second room   g = group a, b, c
  -- Nobody can have two rooms (MA3-322); one is made here to have somewhere else to send to,
  -- so that rule is off for this test; the rollback turns it back on.
  alter table public.space_members disable trigger space_members_one_room;
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  other := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);

  -- uploading
  perform pg_temp.act(c);
  perform pg_temp.check_('file: an outsider cannot upload into the room', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/' || s3 || '.webp'), 'row-level security'));
  perform pg_temp.check_('file: a group has no stickers', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', g || '/' || s3 || '.webp'), 'row-level security'));
  perform pg_temp.act(a);
  perform pg_temp.check_('file: only <space>/<id>.webp', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/photo.jpg'), 'row-level security'));
  perform pg_temp.check_('add: without the file it is refused', pg_temp.throws(
    format('select public.add_sticker(%L, %L)', k, s1), 'no_file'));
  perform pg_temp.upload(k || '/' || s1 || '.webp', 5000);
  perform pg_temp.upload(k || '/' || s2 || '.webp', 200000);
  perform pg_temp.check_('add: over 100 KB is refused', pg_temp.throws(
    format('select public.add_sticker(%L, %L)', k, s2), 'too_large'));
  perform pg_temp.act(b);
  perform pg_temp.check_('add: the partner cannot record a file it did not upload', pg_temp.throws(
    format('select public.add_sticker(%L, %L)', k, s1), 'no_file'));
  perform pg_temp.check_('file: the partner cannot read it before it is a sticker',
    (select count(*) = 0 from storage.objects where bucket_id = 'space-stickers'));

  perform pg_temp.act(a);
  row_ := public.add_sticker(k, s1);
  perform pg_temp.check_('add: stored with the size of the file',
    row_.bytes = 5000 and row_.created_by = a);
  perform pg_temp.check_('add: again returns the same sticker',
    (public.add_sticker(k, s1)).id = s1);
  perform pg_temp.check_('add: a direct insert is refused', pg_temp.throws(
    format('insert into public.space_stickers (id, space_id, created_by, bytes) values (%L, %L, %L, 1)',
      s3, k, a), 'permission denied'));

  -- reading
  perform pg_temp.act(b);
  perform pg_temp.check_('read: the partner sees the sticker and its file',
    (select count(*) = 1 from public.space_stickers where space_id = k)
    and (select count(*) = 1 from storage.objects
         where bucket_id = 'space-stickers' and name = k || '/' || s1 || '.webp'));
  perform pg_temp.act(c);
  perform pg_temp.check_('read: a third user sees no sticker and no file',
    (select count(*) = 0 from public.space_stickers)
    and (select count(*) = 0 from storage.objects where bucket_id = 'space-stickers'));

  -- sending
  perform pg_temp.act(b);
  m := public.send_message(k, gen_random_uuid(), p_kind => 'sticker', p_item => 'u/' || s1);
  perform pg_temp.check_('send: a sticker of the room', m.item_id = 'u/' || s1);
  perform pg_temp.check_('send: an unknown sticker is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'u/' || s3),
    'invalid_sticker'));
  reset role;
  -- b joins a's second space too, to have somewhere to send another room's sticker
  insert into public.space_members (space_id, user_id) values (other, b);
  perform pg_temp.act(a);
  perform pg_temp.check_('send: a sticker of another room is refused', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', other, 'sticker', 'u/' || s1),
    'invalid_sticker'));

  -- removing
  perform pg_temp.act(c);
  perform pg_temp.check_('remove: an outsider cannot', pg_temp.throws(
    format('select public.remove_sticker(%L)', s1), 'not_found'));
  perform pg_temp.act(b);
  perform public.remove_sticker(s1);
  perform pg_temp.check_('remove: either partner, and old messages keep the file',
    (select deleted_at is not null from public.space_stickers where id = s1)
    and (select count(*) = 1 from storage.objects
         where bucket_id = 'space-stickers' and name = k || '/' || s1 || '.webp'));
  perform pg_temp.check_('remove: a removed sticker cannot be sent', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'u/' || s1),
    'invalid_sticker'));

  -- cleanup: only day-old files that nothing keeps
  reset role;
  update storage.objects set created_at = now() - interval '2 days' where bucket_id = 'space-stickers';
  perform pg_temp.check_('cleanup: keeps a removed sticker a message shows, takes the orphan',
    (select array_agg(name) = array[k || '/' || s2 || '.webp']
     from public.stale_sticker_files() where name like k || '/%'));
  delete from public.messages where space_id = k;
  perform pg_temp.check_('cleanup: takes it once no message shows it',
    (select count(*) = 2 from public.stale_sticker_files() where name like k || '/%'));

  -- the limit
  insert into public.space_stickers (id, space_id, created_by, bytes)
  select gen_random_uuid(), k, a, 10 from generate_series(1, 200);
  perform pg_temp.act(a);
  perform pg_temp.upload(k || '/' || s3 || '.webp', 100);
  perform pg_temp.check_('add: the 201st sticker is refused', pg_temp.throws(
    format('select public.add_sticker(%L, %L)', k, s3), 'sticker_limit'));

  -- account deletion
  reset role;
  delete from auth.users where id = a;
  perform pg_temp.check_('deletion: a deleted account takes its stickers',
    not exists (select 1 from public.space_stickers where created_by = a));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no sticker function',
  not has_function_privilege('anon', 'public.add_sticker(uuid, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.remove_sticker(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.stale_sticker_files(integer)', 'execute'));
select pg_temp.check_('grants: anon reads no sticker',
  not has_table_privilege('anon', 'public.space_stickers', 'select'));
select pg_temp.check_('bucket: private, webp or encrypted, 100 KB plus the 33 bytes of encryption',
  (select not public and file_size_limit = 102433
      and allowed_mime_types = array['image/webp', 'application/octet-stream']
   from storage.buckets where id = 'space-stickers'));

select name, ok from results order by ok, name;
rollback;
