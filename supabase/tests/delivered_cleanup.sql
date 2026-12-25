-- MA3-322 tests (PB9): removal of delivered items. Off unless the owner switches a Room on; a
-- saved item loses its content, an unsaved one only after 30 days. One transaction that ends in
-- ROLLBACK; every row of the final SELECT must be ok = true.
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
create function pg_temp.owner() returns void language plpgsql as $$
begin
  perform set_config('role', 'none', true);
end $$;
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;
create function pg_temp.upload(p_bucket text, p_name text, p_owner uuid, p_size int)
returns void language sql security definer as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata, created_at)
  values (p_bucket, p_name, p_owner::text,
    jsonb_build_object('size', p_size, 'mimetype', 'image/jpeg'), now() - interval '2 days');
$$;
create function pg_temp.msg(p_id uuid) returns public.messages
language sql security definer as $$ select * from public.messages where id = p_id; $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  pub constant text := repeat('A', 43) || '=';
  photo constant uuid := '50000000-0000-4000-8000-000000000005';
  extra constant uuid := '60000000-0000-4000-8000-000000000006';
  k uuid; code text;
  saved public.messages; unsaved public.messages; old public.messages; pic public.messages;
  mine public.messages;
  run_ text := 'select private.cleanup_delivered_items()';
  n bigint;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);

  perform pg_temp.act(a);
  saved := public.send_message(k, gen_random_uuid(), 'saved words');
  unsaved := public.send_message(k, gen_random_uuid(), 'not yet');
  old := public.send_message(k, gen_random_uuid(), 'old and unsaved');
  perform pg_temp.upload('room-media', k || '/photo/' || photo || '.jpg', a, 100);
  perform pg_temp.upload('room-media', k || '/photo/' || photo || '_thumb.jpg', a, 10);
  pic := public.send_media_message(k, photo, 'photo', null, 10, 10);
  perform pg_temp.owner();
  update public.messages set created_at = now() - interval '40 days' where id = old.id;
  update public.space_members set joined_at = now() - interval '60 days' where space_id = k;

  perform pg_temp.act(a);
  perform pg_temp.check_('I cannot mark my own messages',
    public.confirm_saved('message', array[saved.id], array[1]) = 0);
  perform pg_temp.act(c);
  perform pg_temp.check_('a stranger marks nothing',
    public.confirm_saved('message', array[saved.id], array[1]) = 0);
  perform pg_temp.check_('a stranger confirms no history',
    pg_temp.throws(format('select public.confirm_history_saved(%L, 0)', k), 'not_member'));
  perform pg_temp.act(b);
  perform pg_temp.check_('a wrong version is not marked',
    public.confirm_saved('message', array[saved.id], array[2]) = 0);
  perform pg_temp.check_('the partner marks what arrived',
    public.confirm_saved('message', array[saved.id, pic.id], array[1, 1]) = 2);
  perform pg_temp.check_('lists must match', pg_temp.throws(
    format('select public.confirm_saved(%L, array[%L::uuid], array[1, 2])', 'message', saved.id),
    'invalid_input'));
  perform pg_temp.check_('no app can switch removal on', pg_temp.throws(
    format('select private.enable_room_cleanup(%L)', k), 'permission denied'));
  perform pg_temp.check_('no app can run the job', pg_temp.throws(run_, 'permission denied'));

  -- Off: the job touches nothing, saved or old.
  perform pg_temp.owner();
  select private.cleanup_delivered_items() into n;
  perform pg_temp.check_('switched off, nothing is removed',
    n = 0 and (pg_temp.msg(saved.id)).body = 'saved words'
    and (pg_temp.msg(old.id)).body = 'old and unsaved'
    and exists (select 1 from public.room_media where id = photo));

  perform pg_temp.check_('refused without keys', pg_temp.throws(
    format('select private.enable_room_cleanup(%L)', k), 'phone_without_key'));
  perform pg_temp.act(a);
  perform public.publish_device_key(gen_random_uuid(), pub);
  perform pg_temp.act(b);
  perform public.publish_device_key(gen_random_uuid(), pub);
  perform pg_temp.owner();
  perform pg_temp.check_('refused without the history', pg_temp.throws(
    format('select private.enable_room_cleanup(%L)', k), 'history_not_saved'));
  perform pg_temp.act(a);
  perform public.confirm_history_saved(k, 0);
  perform pg_temp.act(b);
  perform public.confirm_history_saved(k, 1);
  perform pg_temp.owner();
  perform pg_temp.check_('refused while something is missing', pg_temp.throws(
    format('select private.enable_room_cleanup(%L)', k), 'items_missing'));
  perform pg_temp.act(b);
  perform public.confirm_history_saved(k, 0);
  perform pg_temp.owner();
  perform private.enable_room_cleanup(k);

  select private.cleanup_delivered_items() into n;
  perform pg_temp.check_('the two saved items are removed', n = 2);
  perform pg_temp.check_('a saved message keeps its row without the words',
    (pg_temp.msg(saved.id)).body is null and (pg_temp.msg(saved.id)).removed_at is not null
    and (pg_temp.msg(saved.id)).expired_at is null);
  perform pg_temp.check_('a saved photo loses its record, so its files are stale',
    not exists (select 1 from public.room_media where id = photo)
    and (select count(*) from public.stale_media_files(10) f
         where position(photo::text in f.name) > 0) = 2);
  perform pg_temp.check_('an unsaved message stays',
    (pg_temp.msg(unsaved.id)).body = 'not yet');
  perform pg_temp.check_('30 days count from the switch at the earliest',
    (pg_temp.msg(old.id)).body = 'old and unsaved');

  update private.room_cleanup set enabled_at = now() - interval '40 days' where space_id = k;
  perform private.cleanup_delivered_items();
  perform pg_temp.check_('after 30 days unsaved, it is removed as not delivered',
    (pg_temp.msg(old.id)).body is null and (pg_temp.msg(old.id)).expired_at is not null);
  perform pg_temp.check_('a newer unsaved one still stays',
    (pg_temp.msg(unsaved.id)).body = 'not yet');

  -- Version 4 edits and unsends as before.
  perform pg_temp.act(b);
  perform public.confirm_saved('message', array[unsaved.id], array[1]);
  perform pg_temp.act(a);
  mine := public.edit_message(unsaved.id, 'changed');
  perform pg_temp.check_('a plain edit is a new version', mine.rev = 2);
  perform pg_temp.owner();
  perform private.cleanup_delivered_items();
  perform pg_temp.check_('which the old mark does not cover',
    (pg_temp.msg(unsaved.id)).body = 'changed');
  perform pg_temp.act(b);
  perform public.confirm_saved('message', array[unsaved.id], array[2]);
  perform pg_temp.owner();
  perform private.cleanup_delivered_items();
  perform pg_temp.act(a);
  mine := public.edit_message(unsaved.id, 'put back');
  perform pg_temp.check_('an edit after removal puts words back',
    mine.body = 'put back' and mine.removed_at is null);
  mine := public.unsend_message(saved.id);
  perform pg_temp.check_('a removed message can still be unsent', mine.deleted_at is not null);

  -- Scheduled arrivals go like messages; a sound or sticker file only once saved.
  perform pg_temp.owner();
  insert into public.scheduled_arrivals (id, space_id, sender_id, body)
  values (extra, k, a, 'planned');
  insert into public.room_sounds (id, space_id, created_by, name, icon, format, bytes, duration_ms,
                                  created_at)
  values (extra, k, a, 'hi', 'music-note', 'mp3', 10, 1000, now() - interval '40 days');
  insert into public.space_stickers (id, space_id, created_by, bytes, created_at)
  values (extra, k, a, 10, now() - interval '40 days');
  perform pg_temp.upload('room-sounds', k || '/' || extra || '.mp3', a, 10);
  perform pg_temp.upload('space-stickers', k || '/' || extra || '.webp', a, 10);
  perform private.cleanup_delivered_items();
  perform pg_temp.check_('unsaved sounds and stickers keep their files, however old',
    not exists (select 1 from public.stale_sound_files(10))
    and not exists (select 1 from public.stale_sticker_files(10)));
  perform pg_temp.check_('a new unsaved arrival stays',
    (select body from public.scheduled_arrivals where id = extra) = 'planned');
  perform pg_temp.act(b);
  perform pg_temp.check_('the partner marks arrivals, sounds and stickers',
    public.confirm_saved('arrival', array[extra], array[1])
    + public.confirm_saved('sound', array[extra], array[1])
    + public.confirm_saved('sticker', array[extra], array[1]) = 3);
  perform pg_temp.owner();
  perform private.cleanup_delivered_items();
  perform pg_temp.check_('a saved arrival is emptied',
    (select body is null and removed_at is not null and expired_at is null
     from public.scheduled_arrivals where id = extra));
  perform pg_temp.check_('a saved sound and sticker become stale files',
    exists (select 1 from public.stale_sound_files(10))
    and exists (select 1 from public.stale_sticker_files(10)));

  perform pg_temp.owner();
  perform private.disable_room_cleanup(k);
  perform pg_temp.act(b);
  perform public.confirm_saved('message', array[unsaved.id], array[3]);
  perform pg_temp.owner();
  select private.cleanup_delivered_items() into n;
  perform pg_temp.check_('switched off again, nothing more goes',
    n = 0 and (pg_temp.msg(unsaved.id)).body = 'put back');

  -- My old phone heard of a sealed message and never saved it: it counts for re-sealing.
  insert into public.room_receipts (space_id, user_id, delivered_at)
  values (k, b, clock_timestamp())
  on conflict (space_id, user_id) do update set delivered_at = excluded.delivered_at;
  insert into public.messages
    (space_id, sender_id, client_id, kind, sealed, sender_key, recipient_key, created_at)
  values (k, a, gen_random_uuid(), 'text', repeat('a', 200), gen_random_uuid(), gen_random_uuid(),
          now() - interval '3 days');
  perform pg_temp.act(b);
  perform pg_temp.check_('an unsaved item moves the re-seal mark back',
    (public.publish_device_key(gen_random_uuid(), pub)).delivered_before
      < now() - interval '2 days');
end $$;

select name, ok from results;
rollback;
