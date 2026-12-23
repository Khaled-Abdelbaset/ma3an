-- MA3-181 tests: the server sticker packs. Signed-in users read the catalog and the files,
-- nobody writes them from the app, and only a sticker of a visible pack can be sent. One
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
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated');

insert into public.sticker_packs (id, title_ar, title_en, credit, hidden) values
 ('zz-test', 'تجربة', 'Test', 'own work', false),
 ('zz-old', 'قديم', 'Old', 'own work', true);
insert into public.pack_stickers (pack_id, name, format, label_ar, label_en) values
 ('zz-test', 'hug', 'webp', 'حضن', 'Hug'),
 ('zz-old', 'bye', 'png', 'وداع', 'Bye');
insert into storage.objects (bucket_id, name) values ('sticker-packs', 'zz-test/hug.webp');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  k uuid; code text; m public.messages;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);

  perform pg_temp.check_('read: a signed-in user reads the catalog and the file',
    (select count(*) = 2 from public.sticker_packs where id like 'zz-%')
    and (select count(*) = 2 from public.pack_stickers where pack_id like 'zz-%')
    and (select count(*) = 1 from storage.objects
         where bucket_id = 'sticker-packs' and name = 'zz-test/hug.webp'));
  perform pg_temp.check_('write: no pack from the app', pg_temp.throws(
    $q$insert into public.sticker_packs (id, title_ar, title_en, credit) values ('zz-x', 'x', 'x', 'x')$q$,
    'permission denied'));
  perform pg_temp.check_('write: no sticker from the app', pg_temp.throws(
    $q$update public.pack_stickers set label_en = 'x'$q$, 'permission denied'));
  perform pg_temp.check_('write: no upload from the app', pg_temp.throws(
    $q$insert into storage.objects (bucket_id, name) values ('sticker-packs', 'zz-test/x.webp')$q$,
    'row-level security'));

  m := public.send_message(k, gen_random_uuid(), p_kind => 'sticker', p_item => 'zz-test/hug');
  perform pg_temp.check_('send: a pack sticker', m.item_id = 'zz-test/hug');
  perform pg_temp.check_('send: not one of a hidden pack', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'zz-old/bye'),
    'invalid_sticker'));
  perform pg_temp.check_('send: not an unknown one', pg_temp.throws(
    format('select public.send_message(%L, gen_random_uuid(), null, %L, %L)', k, 'sticker', 'zz-test/nope'),
    'invalid_sticker'));
end $$;

reset role;
select pg_temp.check_('grants: anon reads no catalog',
  not has_table_privilege('anon', 'public.sticker_packs', 'select')
  and not has_table_privilege('anon', 'public.pack_stickers', 'select'));
select pg_temp.check_('bucket: private, webp and png, 100 KB',
  (select not public and file_size_limit = 102400
     and allowed_mime_types = array['image/webp', 'image/png']
   from storage.buckets where id = 'sticker-packs'));
select pg_temp.check_('schema: the bundled and photo ids cannot be a pack', pg_temp.throws(
  $q$insert into public.sticker_packs (id, title_ar, title_en, credit) values ('noto', 'x', 'x', 'x')$q$,
  'sticker_packs_id'));

select name, ok from results order by ok, name;
rollback;
