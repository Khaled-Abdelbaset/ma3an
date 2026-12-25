-- MA3-11 tests: Room photos, voice notes and sounds. Only the two partners of a Room see them
-- and their files, every row is written by a function, sizes and the budget are enforced, and
-- files nothing uses are found. Same rules as room.sql: one transaction that ends in ROLLBACK;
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
  values ('room-media', p_name, auth.uid()::text, jsonb_build_object('size', p_size));
end $$;
create function pg_temp.files() returns bigint language sql as
$$ select count(*) from storage.objects where bucket_id = 'room-media' $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  p1 constant uuid := '33333333-0000-0000-0000-000000000001';
  p2 constant uuid := '33333333-0000-0000-0000-000000000002';
  v1 constant uuid := '33333333-0000-0000-0000-000000000003';
  s1 constant uuid := '33333333-0000-0000-0000-000000000004';
  k uuid; g uuid; codek text; codeg text;
  photo text; thumb text; voice text;
  m public.messages; u record;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  photo := k || '/photo/' || p1 || '.jpg';
  thumb := k || '/photo/' || p1 || '_thumb.jpg';
  voice := k || '/voice/' || v1 || '.m4a';

  perform pg_temp.upload(photo, 300000);
  perform pg_temp.upload(thumb, 20000);
  perform pg_temp.check_('send: not before a partner joined', pg_temp.throws(
    format('select public.send_media_message(%L, %L, %L, null, 1200, 900)', k, p1, 'photo'),
    'no_partner'));

  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);

  -- uploading
  perform pg_temp.check_('file: an outsider cannot upload into the room', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/photo/' || p2 || '.jpg'),
    'row-level security'));
  perform pg_temp.check_('file: a group has no media', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', g || '/voice/' || v1 || '.m4a'),
    'row-level security'));
  perform pg_temp.act(a);
  perform pg_temp.check_('file: only the three path shapes', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/video/' || p2 || '.mp4'),
    'row-level security'));

  -- sending
  perform pg_temp.act(b);
  perform pg_temp.check_('file: the partner cannot read it before it is sent', pg_temp.files() = 0);
  perform pg_temp.check_('send: the partner cannot send a file it did not upload', pg_temp.throws(
    format('select public.send_media_message(%L, %L, %L, null, 1200, 900)', k, p1, 'photo'),
    'no_file'));
  perform pg_temp.act(a);
  m := public.send_media_message(k, p1, 'photo', null, 1200, 900);
  perform pg_temp.check_('send: a photo message points at its media',
    m.kind = 'photo' and m.item_id = p1::text and m.client_id = p1 and m.body is null);
  perform pg_temp.check_('send: bytes of the photo and its thumbnail',
    (select bytes = 320000 and width = 1200 from public.room_media where id = p1));
  perform pg_temp.check_('send: a retry returns the same message',
    (public.send_media_message(k, p1, 'photo', null, 1200, 900)).id = m.id);
  perform pg_temp.check_('send: a direct insert is refused', pg_temp.throws(
    format('insert into public.room_media (id, space_id, created_by, kind, bytes) values (%L, %L, %L, %L, 1)',
      p2, k, a, 'photo'), 'permission denied'));

  perform pg_temp.upload(k || '/photo/' || p2 || '.jpg', 500000);
  perform pg_temp.upload(k || '/photo/' || p2 || '_thumb.jpg', 1000);
  perform pg_temp.check_('send: a photo over 400 KB is refused', pg_temp.throws(
    format('select public.send_media_message(%L, %L, %L, null, 10, 10)', k, p2, 'photo'),
    'too_large'));
  perform pg_temp.upload(voice, 200000);
  perform pg_temp.check_('send: a note over two minutes is refused', pg_temp.throws(
    format('select public.send_media_message(%L, %L, %L, 130000)', k, v1, 'voice'),
    'invalid_input'));
  perform pg_temp.check_('send: an unknown kind is refused', pg_temp.throws(
    format('select public.send_media_message(%L, %L, %L)', k, v1, 'video'), 'invalid_kind'));
  perform public.send_media_message(k, v1, 'voice', 9000, null, null, array[1, 50, 100]::smallint[]);
  perform pg_temp.check_('send: a voice note keeps its length and bars',
    (select duration_ms = 9000 and cardinality(waveform) = 3 and width is null
     from public.room_media where id = v1));

  m := public.send_sound(k, s1, 'heartbeat');
  perform pg_temp.check_('sound: a message with its name only',
    m.kind = 'sound' and m.item_id = 'heartbeat');
  perform pg_temp.check_('sound: an unknown name is refused', pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'airhorn'), 'invalid_sound'));
  perform pg_temp.act(c);
  perform pg_temp.check_('sound: an outsider cannot send', pg_temp.throws(
    format('select public.send_sound(%L, gen_random_uuid(), %L)', k, 'kiss'), 'not_member'));

  -- reading
  perform pg_temp.check_('read: a third user sees no media and no file',
    (select count(*) = 0 from public.room_media) and pg_temp.files() = 0);
  perform pg_temp.check_('usage: an outsider cannot ask', pg_temp.throws(
    format('select * from public.room_storage_usage(%L)', k), 'not_member'));
  perform pg_temp.check_('clean: an outsider cannot', pg_temp.throws(
    format('select public.clean_old_voice_notes(%L)', k), 'not_member'));
  perform pg_temp.act(b);
  perform pg_temp.check_('read: the partner sees the rows and the sent files',
    (select count(*) = 2 from public.room_media) and pg_temp.files() = 3);

  -- usage
  select * into u from public.room_storage_usage(k);
  perform pg_temp.check_('usage: bytes by kind',
    u.photo_bytes = 320000 and u.voice_bytes = 200000 and u.sticker_bytes = 0
    and u.old_voice_bytes = 0 and u.percent = 0);

  -- clearing old voice notes
  reset role;
  update public.room_media set created_at = now() - interval '40 days' where id = v1;
  update public.space_members set joined_at = now() - interval '60 days' where space_id = k;
  perform pg_temp.act(b);
  select public.clean_old_voice_notes(k) into u;
  perform pg_temp.check_('clean: removes notes older than 30 days only',
    u.clean_old_voice_notes = 1 and (select count(*) = 1 from public.room_media));
  perform pg_temp.check_('clean: the message stays',
    (select count(*) = 1 from public.messages where space_id = k and kind = 'voice'));
  perform pg_temp.check_('clean: the partner loses the file at once', pg_temp.files() = 2);

  -- unsending
  perform pg_temp.act(a);
  perform public.unsend_message((select id from public.messages where client_id = p1));
  perform pg_temp.check_('unsend: the media row goes with the message',
    not exists (select 1 from public.room_media where id = p1));
  perform pg_temp.act(b);
  perform pg_temp.check_('unsend: the partner cannot read the photo', pg_temp.files() = 0);

  -- cleanup: only day-old files that nothing keeps
  reset role;
  update storage.objects set created_at = now() - interval '2 days'
  where bucket_id = 'room-media' and name <> k || '/photo/' || p2 || '.jpg';
  perform pg_temp.check_('cleanup: unsent, cleared and never sent files, not a fresh upload',
    (select count(*) = 4 from public.stale_media_files() where name like k || '/%'));

  -- the budget
  reset role;
  insert into public.room_media (id, space_id, created_by, kind, bytes)
  select gen_random_uuid(), k, a, 'photo', 716800 from generate_series(1, 1171);
  perform pg_temp.act(a);
  select * into u from public.room_storage_usage(k);
  perform pg_temp.check_('budget: full Room reads 100 percent', u.percent >= 100);
  perform pg_temp.check_('budget: a full Room takes no upload', pg_temp.throws(
    format('select pg_temp.upload(%L, 1000)', k || '/voice/' || s1 || '.m4a'),
    'row-level security'));
  perform pg_temp.check_('budget: sounds still go', (public.send_sound(k, gen_random_uuid(), 'kiss')).id is not null);

  -- leaving and joining again shows nothing from before
  reset role;
  delete from public.space_members where space_id = k and user_id = b;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(c);
  perform public.join_room(codek);
  reset role;
  -- One transaction has one now(): move the joining after what was sent.
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('read: a newcomer sees nothing from before',
    (select count(*) = 0 from public.room_media) and pg_temp.files() = 0);

  -- account deletion
  reset role;
  delete from auth.users where id = a;
  perform pg_temp.check_('deletion: a deleted account takes its media',
    not exists (select 1 from public.room_media where created_by = a));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no media function',
  not has_function_privilege('anon', 'public.send_media_message(uuid, uuid, text, int, int, int, smallint[])', 'execute')
  and not has_function_privilege('anon', 'public.send_sound(uuid, uuid, text)', 'execute')
  and not has_function_privilege('anon', 'public.room_storage_usage(uuid)', 'execute')
  and not has_function_privilege('anon', 'public.clean_old_voice_notes(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.stale_media_files(integer)', 'execute'));
select pg_temp.check_('grants: anon reads no media',
  not has_table_privilege('anon', 'public.room_media', 'select'));
select pg_temp.check_('bucket: private, jpeg, m4a or encrypted, 700 KB plus the 33 bytes of encryption',
  (select not public and file_size_limit = 716833
      and allowed_mime_types = array['image/jpeg', 'audio/mp4', 'application/octet-stream']
   from storage.buckets where id = 'room-media'));

select name, ok from results order by ok, name;
rollback;
