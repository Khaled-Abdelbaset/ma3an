-- MA3-322 tests: the Memory Tree's rows, sealed content, locked letters, photos and their cleanup.
-- One transaction that ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
-- What an upload by the current person leaves in storage (the insert policy applies).
create function pg_temp.upload(p_space uuid, p_photo uuid, p_size int) returns void
language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('room-memories', p_space || '/' || p_photo || '.bin', auth.uid()::text,
          jsonb_build_object('size', p_size));
end $$;
create function pg_temp.files() returns bigint language sql as
$$ select count(*) from storage.objects where bucket_id = 'room-memories' $$;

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
  pub constant text := repeat('A', 43) || '=';
  v constant text := repeat('a', 400);
  v2 constant text := repeat('b', 400);
  k constant uuid := '50000000-0000-4000-8000-000000000005';
  old_room uuid; code text;
  m1 constant uuid := '10000000-0000-4000-8000-000000000001';
  letter constant uuid := '20000000-0000-4000-8000-000000000002';
  opened constant uuid := '30000000-0000-4000-8000-000000000003';
  p1 constant uuid := '70000000-0000-4000-8000-000000000007';
  p2 constant uuid := '80000000-0000-4000-8000-000000000008';
  p3 constant uuid := '90000000-0000-4000-8000-000000000009';
  later constant date := (current_date + 30);
  opens constant timestamptz := (current_date + 30)::timestamp at time zone 'UTC';
  today constant date := current_date;
begin
  -- A Room that has not switched takes no memory.
  perform pg_temp.act(c);
  old_room := (public.create_room('When?', '2024-05-01')).id;
  select invite_code into code from public.spaces where id = old_room;
  perform pg_temp.act(d);
  perform public.join_room(code);
  perform pg_temp.check_('add: not before the Room switched', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''moment'', %L, %L, 1)',
           old_room, today, v), 'not_switched'));

  -- A sealed Room of a and b.
  perform pg_temp.act(a);
  perform public.publish_device_key('a0000000-0000-4000-8000-00000000000a', pub);
  perform public.create_room_sealed(k, v, false, repeat('1', 64));
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.check_('add: not without a partner', pg_temp.throws(
    format('select public.add_memory(%L, %L, ''moment'', %L, %L, 1)', k, m1, today, v),
    'no_partner'));
  perform pg_temp.act(b);
  perform public.join_room(code);

  -- A moment with a photo.
  perform pg_temp.act(a);
  perform pg_temp.check_('add: the photo must be uploaded', pg_temp.throws(
    format('select public.add_memory(%L, %L, ''moment'', %L, %L, 1, null, %L)',
           k, m1, today, v, p1), 'no_file'));
  perform pg_temp.upload(k, p1, 1000);
  perform public.add_memory(k, m1, 'moment', today, v, 1, null, p1);
  perform pg_temp.check_('add: a retry is one memory',
    (public.add_memory(k, m1, 'moment', today, v, 1, null, p1)).id = m1
    and (select count(*) from public.memories where space_id = k) = 1);
  perform pg_temp.check_('add: the photo counts as a photo of the Room',
    (select photo_bytes from public.room_storage_usage(k)) = 1000);
  perform pg_temp.check_('add: not two memories with one photo', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''moment'', %L, %L, 1, null, %L)',
           k, today, v, p1), 'invalid_input'));
  perform pg_temp.check_('add: an old epoch is refused', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''trip'', %L, %L, 2)', k, today, v),
    'stale_epoch'));
  perform pg_temp.check_('add: a letter needs its opening time', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''letter'', %L, %L, 1)', k, later, v),
    'invalid_input'));
  perform pg_temp.check_('add: not an opening time far from the day', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''letter'', %L, %L, 1, now())',
           k, later, v), 'invalid_input'));
  perform pg_temp.check_('add: only a letter has one', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''date'', %L, %L, 1, %L)',
           k, later, v, opens), 'invalid_input'));
  perform pg_temp.check_('add: an unknown kind is refused', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''x'', %L, %L, 1)', k, today, v),
    'invalid_input'));
  perform pg_temp.check_('writes: none without the functions', pg_temp.throws(
    'delete from public.memories', 'permission denied')
    and pg_temp.throws('update public.memory_bodies set sealed = ''x''', 'permission denied'));

  -- A locked letter with a photo, and one whose day has come.
  perform pg_temp.upload(k, p2, 500);
  perform public.add_memory(k, letter, 'letter', later, v, 1, opens, p2);
  perform public.add_memory(k, opened, 'letter', today - 1, v, 1,
    (today - 1)::timestamp at time zone 'UTC');
  perform pg_temp.check_('letter: its writer reads it',
    (select sealed from public.memory_bodies where memory_id = letter) = v);

  perform pg_temp.act(b);
  perform pg_temp.check_('partner: sees every memory',
    (select count(*) from public.memories where space_id = k) = 3);
  perform pg_temp.check_('partner: reads a moment and an opened letter',
    (select count(*) from public.memory_bodies where memory_id in (m1, opened)) = 2);
  perform pg_temp.check_('letter: the server withholds a locked one',
    (select count(*) from public.memory_bodies where memory_id = letter) = 0);
  perform pg_temp.check_('letter: its photo is closed too',
    pg_temp.files() = 1);
  perform pg_temp.check_('partner: cannot change it', pg_temp.throws(
    format('select public.update_memory(%L, ''moment'', %L, %L, 1)', letter, today, v2),
    'not_found'));
  perform pg_temp.check_('partner: cannot delete it', pg_temp.throws(
    format('select public.delete_memory(%L)', letter), 'not_found'));

  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: reads nothing',
    (select count(*) from public.memories where space_id = k) = 0
    and (select count(*) from public.memory_bodies where memory_id in (m1, opened)) = 0
    and pg_temp.files() = 0);
  perform pg_temp.check_('outsider: adds nothing', pg_temp.throws(
    format('select public.add_memory(%L, gen_random_uuid(), ''moment'', %L, %L, 1)', k, today, v),
    'not_couple'));
  perform pg_temp.check_('outsider: uploads nothing', pg_temp.throws(
    format('select pg_temp.upload(%L, %L, 10)', k, p3), 'row-level security'));

  -- The maker changes it.
  perform pg_temp.act(a);
  perform public.update_memory(m1, 'trip', today, v2, 1, null, p1);
  perform pg_temp.check_('update: keeps the photo',
    (select kind = 'trip' and photo_id = p1 and photo_bytes = 1000 from public.memories where id = m1)
    and (select sealed = v2 from public.memory_bodies where memory_id = m1));
  perform pg_temp.upload(k, p3, 700);
  perform public.update_memory(m1, 'trip', today, v2, 1, null, p3);
  perform pg_temp.check_('update: a new photo replaces it',
    (select photo_id = p3 and photo_bytes = 700 from public.memories where id = m1));
  perform public.update_memory(m1, 'trip', today, v2, 1);
  perform pg_temp.check_('update: or removes it',
    (select photo_id is null and photo_bytes is null from public.memories where id = m1));
  perform public.delete_memory(opened);
  perform public.delete_memory(opened);
  perform pg_temp.check_('delete: gone with its content, safe to repeat',
    not exists (select 1 from public.memories where id = opened)
    and not exists (select 1 from public.memory_bodies where memory_id = opened));

  -- Cleanup: only files no memory keeps, after a day.
  reset role;
  update storage.objects set created_at = now() - interval '2 days'
  where bucket_id = 'room-memories';
  perform pg_temp.check_('cleanup: replaced and removed photos, not one a memory keeps',
    (select count(*) = 2 from public.stale_memory_files() where name like k || '/%'));

  -- A later partner sees nothing from before.
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leaver: reads nothing',
    (select count(*) from public.memories where space_id = k) = 0);
  perform pg_temp.act(c);
  perform public.leave_space(old_room);
  select null into code;
  perform pg_temp.act(a);
  perform pg_temp.check_('stayer: still sees them',
    (select count(*) from public.memories where space_id = k) = 2);
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(c);
  perform public.join_room(code);
  reset role;
  -- One transaction has one now(): move the joining after what was made.
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('newcomer: sees nothing from before',
    (select count(*) from public.memories where space_id = k) = 0
    and (select count(*) from public.memory_bodies where memory_id in (m1, letter)) = 0
    and pg_temp.files() = 0);

  -- Deleting the account removes what it made.
  reset role;
  delete from auth.users where id = a;
  perform pg_temp.check_('account deletion: no memory or content stays',
    not exists (select 1 from public.memories where id in (m1, letter))
    and not exists (select 1 from public.memory_bodies where memory_id in (m1, letter)));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no memory function', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('add_memory', 'update_memory', 'delete_memory', 'stale_memory_files')
    and has_function_privilege('anon', p.oid, 'execute')));
select pg_temp.check_('realtime: the rows are published, the content is not',
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and tablename = 'memories')
  and not exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and tablename = 'memory_bodies'));
select pg_temp.check_('cleanup: the job is scheduled',
  exists (select 1 from cron.job where jobname = 'cleanup_memory_files'));

select name, ok from results order by ok, name;
rollback;
