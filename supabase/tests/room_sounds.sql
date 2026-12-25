-- MA3-11 (R3-6) tests: the couple's own sounds. Only the two partners see them and their files,
-- every row is written by a function, type, size, length and count are enforced, a newcomer gets
-- nothing of an earlier partner, and files nothing uses are found. Same rules as room.sql: one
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
-- What the Storage API does on upload, as the current user (so the insert policy applies).
create function pg_temp.upload(p_name text, p_size int, p_mime text default 'audio/mp4')
returns void language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('room-sounds', p_name, auth.uid()::text,
    jsonb_build_object('size', p_size, 'mimetype', p_mime));
end $$;
create function pg_temp.files() returns bigint language sql as
$$ select count(*) from storage.objects where bucket_id = 'room-sounds' $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  s1 constant uuid := '44444444-0000-0000-0000-000000000001';
  s2 constant uuid := '44444444-0000-0000-0000-000000000002';
  s3 constant uuid := '44444444-0000-0000-0000-000000000003';
  s4 constant uuid := '44444444-0000-0000-0000-000000000004';
  k uuid; g uuid; codek text; codeg text;
  r public.room_sounds;
  m public.messages; u record; i int; extra uuid;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  perform pg_temp.upload(k || '/' || s1 || '.m4a', 100000);
  perform pg_temp.check_('add: not before a partner joined', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s1, 'Hi', 'heart', 'm4a'),
    'no_partner'));

  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);

  -- uploading
  perform pg_temp.check_('file: an outsider cannot upload', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/' || s2 || '.m4a'), 'row-level security'));
  perform pg_temp.check_('file: a group has no sounds', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', g || '/' || s2 || '.m4a'), 'row-level security'));
  perform pg_temp.act(a);
  perform pg_temp.check_('file: only the known path shape', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/' || s2 || '.exe'), 'row-level security')
    and pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/x/' || s2 || '.m4a'), 'row-level security'));

  -- saving
  perform pg_temp.act(b);
  perform pg_temp.check_('file: the partner cannot read it before it is saved', pg_temp.files() = 0);
  perform pg_temp.check_('add: not a file somebody else uploaded', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s1, 'Hi', 'heart', 'm4a'),
    'no_file'));
  perform pg_temp.act(a);
  perform pg_temp.check_('add: over 30 seconds is refused', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 31000)', k, s1, 'Hi', 'heart', 'm4a'),
    'invalid_input'));
  perform pg_temp.check_('add: a name is needed, up to 30 letters', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s1, '   ', 'heart', 'm4a'),
    'invalid_input') and pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s1, repeat('x', 31), 'heart', 'm4a'),
    'invalid_input'));
  perform pg_temp.check_('add: an unknown format is refused', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s1, 'Hi', 'heart', 'exe'),
    'invalid_input'));
  r := public.add_room_sound(k, s1, E'  My \n laugh ', 'laugh', 'm4a', 5000);
  perform pg_temp.check_('add: keeps the size of the file and a clean name',
    r.bytes = 100000 and r.name = 'My laugh' and r.created_by = a and r.duration_ms = 5000);
  perform pg_temp.check_('add: a retry returns the same sound',
    (public.add_room_sound(k, s1, 'Other', 'heart', 'm4a', 5000)).name = 'My laugh');
  perform pg_temp.upload(k || '/' || s2 || '.mp3', 600000, 'audio/mpeg');
  perform pg_temp.check_('add: over 500 KB is refused', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s2, 'Hi', 'heart', 'mp3'),
    'too_large'));
  perform pg_temp.upload(k || '/' || s3 || '.mp3', 1000, 'audio/mp4');
  perform pg_temp.check_('add: a type that does not match is refused', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s3, 'Hi', 'heart', 'mp3'),
    'wrong_type'));
  perform pg_temp.check_('add: a direct write is refused', pg_temp.throws(
    format('insert into public.room_sounds (id, space_id, created_by, name, icon, format, bytes, duration_ms) values (%L, %L, %L, %L, %L, %L, 1, 1)',
      s4, k, a, 'x', 'heart', 'm4a'), 'permission denied')
    and pg_temp.throws(format('delete from public.room_sounds where id = %L', s1), 'permission denied'));

  -- reading and sending
  perform pg_temp.act(b);
  perform pg_temp.check_('read: the partner has the sound and its file, and only that file',
    (select count(*) = 1 from public.list_room_sounds(k)) and pg_temp.files() = 1);
  m := public.send_sound(k, gen_random_uuid(), 'u/' || s1);
  perform pg_temp.check_('send: the partner sends it like a built-in one',
    m.kind = 'sound' and m.item_id = 'u/' || s1 and m.body is null);
  perform pg_temp.check_('send: built-in sounds still go',
    (public.send_sound(k, gen_random_uuid(), 'kiss')).item_id = 'kiss');
  perform pg_temp.check_('send: an unknown sound is refused', pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'u/' || s4), 'sound_gone')
    and pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'airhorn'), 'invalid_sound')
    and pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), null)', k), 'invalid_sound'));
  perform pg_temp.act(c);
  perform pg_temp.check_('read: an outsider has no sound and no file',
    (select count(*) = 0 from public.room_sounds)
    and (select count(*) = 0 from public.list_room_sounds(k)) and pg_temp.files() = 0);
  perform pg_temp.check_('add: an outsider cannot', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s4, 'Hi', 'heart', 'm4a'),
    'not_member'));
  perform pg_temp.check_('add: a group cannot', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', g, s4, 'Hi', 'heart', 'm4a'),
    'not_couple'));
  perform public.remove_room_sound(s1);
  reset role;
  perform pg_temp.check_('remove: an outsider changes nothing',
    exists (select 1 from public.room_sounds where id = s1));

  -- storage
  perform pg_temp.act(a);
  select * into u from public.room_storage_usage(k);
  perform pg_temp.check_('usage: counts the sounds', u.sound_bytes = 100000 and u.photo_bytes = 0);
  reset role;
  perform pg_temp.check_('usage: sounds are part of the budget', private.room_bytes(k) = 100000);

  -- the limit
  perform pg_temp.act(b);
  for i in 1..19 loop
    extra := gen_random_uuid();
    perform pg_temp.upload(k || '/' || extra || '.ogg', 1000, 'audio/ogg');
    perform public.add_room_sound(k, extra, 'n' || i, 'star', 'ogg', 1000);
  end loop;
  perform pg_temp.upload(k || '/' || s4 || '.wav', 1000, 'audio/wav');
  perform pg_temp.check_('limit: 20 sounds for a Room', pg_temp.throws(
    format('select public.add_room_sound(%L, %L, %L, %L, %L, 5000)', k, s4, 'Hi', 'heart', 'wav'),
    'sound_limit'));

  -- deleting
  perform pg_temp.check_('remove: only its maker', pg_temp.throws(
    format('select public.remove_room_sound(%L)', s1), 'not_yours'));
  perform pg_temp.act(a);
  perform public.remove_room_sound(s1);
  perform public.remove_room_sound(s1);
  perform pg_temp.check_('remove: gone, and a repeat is fine',
    not exists (select 1 from public.room_sounds where id = s1));
  perform pg_temp.check_('remove: the message stays as it was',
    (select item_id = 'u/' || s1 and deleted_at is null from public.messages where id = m.id));
  perform pg_temp.check_('remove: it cannot be sent again', pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'u/' || s1), 'sound_gone'));
  perform pg_temp.act(b);
  perform pg_temp.check_('remove: the partner loses the file at once',
    not exists (select 1 from storage.objects where name = k || '/' || s1 || '.m4a'));
  perform pg_temp.check_('remove: makes room for another',
    (public.add_room_sound(k, s4, 'Hi', 'heart', 'wav', 5000)).id = s4);

  -- cleanup: only day-old files that nothing keeps
  reset role;
  update storage.objects set created_at = now() - interval '2 days'
  where bucket_id = 'room-sounds' and name <> k || '/' || s3 || '.mp3';
  perform pg_temp.check_('cleanup: deleted and never saved files, not a fresh upload or a kept one',
    (select array_agg(name order by name) = array[k || '/' || s1 || '.m4a', k || '/' || s2 || '.mp3']
     from public.stale_sound_files() where name like k || '/%'));

  -- a pile of files that were never saved
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  select 'room-sounds', k || '/' || gen_random_uuid() || '.m4a', a::text, '{"size": 1}'
  from generate_series(1, 40);
  perform pg_temp.act(a);
  perform pg_temp.check_('file: not a pile of uploads that are never saved', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/' || gen_random_uuid() || '.m4a'),
    'row-level security'));

  -- one partner leaves, another joins
  reset role;
  delete from public.space_members where space_id = k and user_id = b;
  perform pg_temp.act(b);
  perform pg_temp.check_('leaving: the one who left hears nothing any more',
    (select count(*) = 0 from public.room_sounds) and pg_temp.files() = 0);
  reset role;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(c);
  perform public.join_room(codek);
  reset role;
  -- One transaction has one now(): move the joining after what was made.
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('newcomer: gets no sound and no file from before',
    (select count(*) = 0 from public.room_sounds) and pg_temp.files() = 0);
  perform pg_temp.act(a);
  perform pg_temp.check_('newcomer: the one who stayed starts a fresh list, and keeps old messages',
    (select count(*) = 0 from public.list_room_sounds(k))
    and exists (select 1 from public.room_sounds where id = s4));
  perform pg_temp.check_('newcomer: an earlier sound cannot be sent to them', pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'u/' || s4), 'sound_gone'));

  -- account deletion
  reset role;
  delete from auth.users where id = b;
  perform pg_temp.check_('deletion: a deleted account takes its sounds, and their files go',
    not exists (select 1 from public.room_sounds where created_by = b)
    and exists (select 1 from public.stale_sound_files(1000) where name = k || '/' || s4 || '.wav'));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no sound function',
  not has_function_privilege('anon', 'public.add_room_sound(uuid, uuid, text, text, text, int)', 'execute')
  and not has_function_privilege('anon', 'public.list_room_sounds(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.remove_room_sound(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.send_sound(uuid, uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.room_storage_usage(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.stale_sound_files(integer)', 'execute'));
select pg_temp.check_('grants: anon reads no sounds',
  not has_table_privilege('anon', 'public.room_sounds', 'select'));
select pg_temp.check_('bucket: private, audio or encrypted, 500 KB plus the 33 bytes of encryption',
  (select not public and file_size_limit = 512033
      and allowed_mime_types = array['audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'application/octet-stream']
   from storage.buckets where id = 'room-sounds'));

select name, ok from results order by ok, name;
rollback;
