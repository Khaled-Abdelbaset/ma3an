-- MA3-322 (V7-9) tests: "played" on a voice note. Only the partner's first play sets it, only
-- while their read receipts are on, and nobody writes it directly. Same rules as room.sql: one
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
create function pg_temp.upload(p_name text, p_size int) returns void language plpgsql as $$
begin
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values ('room-media', p_name, auth.uid()::text, jsonb_build_object('size', p_size));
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
  v1 constant uuid := '44444444-0000-0000-0000-000000000001';
  k uuid; codek text; first_play timestamptz;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform pg_temp.act(a);
  perform pg_temp.upload(k || '/voice/' || v1 || '.m4a', 1000);
  perform public.send_media_message(k, v1, 'voice', 9000);

  perform pg_temp.act(b);
  perform public.mark_voice_played(v1);
  perform pg_temp.check_('played: nothing while read receipts are off',
    (select played_at is null from public.room_media where id = v1));

  perform public.set_consent('read_receipts', true);
  perform pg_temp.act(a);
  perform public.set_consent('read_receipts', true);
  perform public.mark_voice_played(v1);
  perform pg_temp.check_('played: the sender''s own playback sets nothing',
    (select played_at is null from public.room_media where id = v1));

  perform pg_temp.act(c);
  perform public.set_consent('read_receipts', true);
  perform public.mark_voice_played(v1);
  reset role;
  perform pg_temp.check_('played: an outsider sets nothing',
    (select played_at is null from public.room_media where id = v1));

  perform pg_temp.act(b);
  perform pg_temp.check_('played: no direct write', pg_temp.throws(
    format('update public.room_media set played_at = now() where id = %L', v1),
    'permission denied'));
  perform public.mark_voice_played(v1);
  select played_at into first_play from public.room_media where id = v1;
  perform pg_temp.check_('played: the partner''s play sets it', first_play is not null);
  perform public.mark_voice_played(v1);
  perform pg_temp.check_('played: only the first play counts',
    (select played_at = first_play from public.room_media where id = v1));
  perform pg_temp.act(a);
  perform pg_temp.check_('played: the sender reads it',
    (select played_at = first_play from public.room_media where id = v1));

  perform pg_temp.act(b);
  perform public.set_consent('read_receipts', false);
  perform pg_temp.check_('played: taken back when receipts are switched off',
    (select played_at is null from public.room_media where id = v1));
end $$;

reset role;

select pg_temp.check_('grants: anon cannot mark a voice played',
  not has_function_privilege('anon', 'public.mark_voice_played(uuid)', 'execute'));

select name, ok from results order by ok, name;
rollback;
