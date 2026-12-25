-- MA3-322 tests (PB4): sealed items. The server takes them only for the current keys, never
-- beside readable words, and the old plain functions still work. One transaction that ends in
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
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;
-- Runs as the owner: what is stored for a secret, and a file as if it had been uploaded.
create function pg_temp.secret_row(p_secret uuid) returns jsonb
language sql security definer as $$
  select to_jsonb(b) from private.secret_bodies b where secret_id = p_secret;
$$;
create function pg_temp.upload(p_bucket text, p_name text, p_owner uuid, p_size int)
returns void language sql security definer as $$
  insert into storage.objects (bucket_id, name, owner_id, metadata)
  values (p_bucket, p_name, p_owner::text,
    jsonb_build_object('size', p_size, 'mimetype', 'application/octet-stream'));
$$;
create function pg_temp.deliver() returns void language sql security definer as $$
  update public.scheduled_messages set next_at = now() - interval '1 second';
  select private.deliver_scheduled_messages();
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
  ka constant uuid := '10000000-0000-4000-8000-000000000001';
  kb constant uuid := '20000000-0000-4000-8000-000000000002';
  kb2 constant uuid := '30000000-0000-4000-8000-000000000003';
  pub constant text := repeat('A', 43) || '=';
  v1 constant text := repeat('a', 400);
  v2 constant text := repeat('b', 400);
  v3 constant text := repeat('c', 400);
  k uuid; code text;
  c1 constant uuid := '40000000-0000-4000-8000-000000000004';
  p1 constant uuid := '50000000-0000-4000-8000-000000000005';
  s1 constant uuid := '60000000-0000-4000-8000-000000000006';
  q1 constant uuid := '70000000-0000-4000-8000-000000000007';
  n1 constant uuid := '80000000-0000-4000-8000-000000000008';
  t1 constant uuid := '90000000-0000-4000-8000-000000000009';
  m public.messages; m2 public.messages; r record;
  sch public.scheduled_messages;
  arr public.scheduled_arrivals;
  send text;
  day_ date := (now() at time zone 'UTC')::date + 2;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);

  perform pg_temp.act(a);
  perform public.publish_device_key(ka, pub);
  send := 'select public.send_sealed(%L, %L, %L, %L, %L, %L)';
  perform pg_temp.check_('refused: a partner with no key', pg_temp.throws(
    format(send, k, c1, 'text', v1, ka, kb), 'stale_key'));
  perform pg_temp.act(b);
  perform public.publish_device_key(kb, pub);

  perform pg_temp.act(a);
  m := public.send_sealed(k, c1, 'text', v1, ka, kb);
  perform pg_temp.check_('send: words are sealed, none readable',
    m.body is null and m.item_id is null and m.sealed = v1 and m.rev = 1);
  perform pg_temp.check_('send: a repeat is the same message',
    (public.send_sealed(k, c1, 'text', v2, ka, kb)).id = m.id);
  perform pg_temp.check_('refused: a key that is not mine', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'text', v1, kb, kb), 'stale_key'));
  perform pg_temp.check_('refused: kinds that carry nothing sealed', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'ping', v1, ka, kb), 'invalid_kind'));
  perform pg_temp.check_('refused: readable words in place of a sealed value', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'text', repeat('a b ', 100), ka, kb), 'invalid_input'));
  perform pg_temp.check_('refused: too long', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'text', repeat('a', 110001), ka, kb), 'invalid_input'));
  perform pg_temp.check_('plain: version 4 still sends',
    (public.send_message(k, gen_random_uuid(), 'hello')).body = 'hello');
  perform pg_temp.check_('refused: a plain preview beside a sealed message', pg_temp.throws(
    format('select public.set_link_preview(%L, %L)', m.id,
      '{"url":"https://a.b","title":"t"}'), 'invalid_input'));

  -- The card travels inside; once for each version of the words.
  m2 := public.add_sealed_preview(m.id, v2, ka, kb, 2);
  perform pg_temp.check_('preview: sealed again, not marked as edited',
    m2.sealed = v2 and m2.rev = 2 and m2.edited_at is null and m2.link_preview_at is not null);
  perform pg_temp.check_('preview: only once',
    (public.add_sealed_preview(m.id, v3, ka, kb, 3)).sealed = v2);

  m2 := public.edit_sealed_message(m.id, v3, ka, kb, 3);
  perform pg_temp.check_('edit: new value, new version',
    m2.sealed = v3 and m2.rev = 3 and m2.edited_at is not null and m2.link_preview_at is null);
  perform pg_temp.check_('edit: a repeat changes nothing',
    (public.edit_sealed_message(m.id, v3, ka, kb, 3)).edited_at = m2.edited_at);
  perform pg_temp.check_('refused: an edit from an old version', pg_temp.throws(
    format('select public.edit_sealed_message(%L, %L, %L, %L, 3)', m.id, v1, ka, kb),
    'stale_rev'));
  perform pg_temp.act(b);
  perform pg_temp.check_('refused: the partner edits or re-seals nothing of mine',
    pg_temp.throws(format('select public.edit_sealed_message(%L, %L, %L, %L, 4)',
      m.id, v1, kb, ka), 'not_found')
    and pg_temp.throws(format('select public.reseal_item(%L, %L, %L, %L, %L, 4)',
      'messages', m.id, v1, kb, ka), 'not_found'));

  -- Media: the files are bigger by the header, the details are not on the server.
  perform pg_temp.act(a);
  perform pg_temp.upload('room-media', k || '/photo/' || p1 || '.jpg', a, 409633);
  perform pg_temp.upload('room-media', k || '/photo/' || p1 || '_thumb.jpg', a, 40993);
  m2 := public.send_sealed_media(k, p1, 'photo', v1, ka, kb);
  perform pg_temp.check_('photo: sent with its media id and no readable shape',
    m2.item_id = p1::text and m2.body is null and exists (
      select 1 from public.room_media
      where id = p1 and width is null and height is null and bytes = 450626));

  -- A secret.
  perform public.send_sealed_secret(k, s1, 'text', v1, ka, kb, 5);
  perform pg_temp.check_('secret: only the sealed value is stored',
    pg_temp.secret_row(s1) ->> 'sealed' = v1 and pg_temp.secret_row(s1) ->> 'body' is null);
  perform pg_temp.act(b);
  perform pg_temp.check_('secret: an app that cannot open it does not use it up', pg_temp.throws(
    format('select * from public.open_secret(%L, %L)', s1, q1), 'update_app'));
  select * into r from public.open_secret(s1, q1, true, true);
  perform pg_temp.check_('secret: handed out sealed, with its keys',
    r.status = 'open' and r.sealed = v1 and r.body is null and r.sender_key = ka
    and r.recipient_key = kb);

  -- A schedule.
  perform pg_temp.act(a);
  sch := public.save_sealed_scheduled(q1, k, v1, ka, kb, day_, '10:00', 'UTC', 'none', '{}',
    null, false, 1);
  perform pg_temp.check_('schedule: no readable words', sch.body is null and sch.sealed = v1);
  sch := public.save_sealed_scheduled(q1, k, v2, ka, kb, day_, '11:00', 'UTC', 'none', '{}',
    null, true, 2);
  perform pg_temp.check_('schedule: an edit replaces the value',
    sch.sealed = v2 and sch.rev = 2 and sch.body is null);
  perform pg_temp.check_('refused: a schedule edit from an old version', pg_temp.throws(
    format('select public.save_sealed_scheduled(%L, %L, %L, %L, %L, %L, ''11:00'', ''UTC'', ''none'', ''{}'', null, true, 2)',
      q1, k, v3, ka, kb, day_), 'stale_rev'));
  perform pg_temp.deliver();
  select * into arr from public.scheduled_arrivals where space_id = k;
  perform pg_temp.check_('schedule: arrives sealed, knowing its schedule',
    arr.body is null and arr.sealed = v2 and arr.rev = 2 and arr.schedule_id = q1
    and arr.recipient_key = kb);

  -- A sound and a sticker.
  perform pg_temp.upload('room-sounds', k || '/' || n1 || '.m4a', a, 512033);
  perform pg_temp.check_('sound: the name is not on the server',
    (public.add_sealed_room_sound(k, n1, v1, ka, kb, 'heart', 'm4a', 1000)).name = '-');
  perform pg_temp.upload('space-stickers', k || '/' || t1 || '.webp', a, 102433);
  perform pg_temp.check_('sticker: sealed beside its file',
    (public.add_sealed_sticker(k, t1, v1, ka, kb)).sealed = v1);

  -- My partner gets a new phone.
  perform public.mark_rooms_delivered();
  perform pg_temp.act(b);
  perform public.mark_rooms_delivered();
  perform public.publish_device_key(kb2, pub);
  perform pg_temp.check_('new key: remembers what the old phone had heard of',
    (select delivered_before is not null from public.device_keys where key_id = kb2));
  perform pg_temp.act(a);
  perform pg_temp.check_('stale: the old key is refused', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'text', v1, ka, kb), 'stale_key'));
  perform public.reseal_item('messages', m.id, v2, ka, kb2, 4);
  perform public.reseal_item('messages', m.id, v2, ka, kb2, 4);
  perform pg_temp.check_('reseal: my message, encrypted for the new key',
    (select sealed = v2 and rev = 4 and recipient_key = kb2 and resealed_at is not null
     from public.messages where id = m.id));
  perform public.reseal_item('scheduled_arrivals', arr.id, v3, ka, kb2, 3);
  perform public.reseal_item('room_sounds', n1, v3, ka, kb2, 2);
  perform public.reseal_item('space_stickers', t1, v3, ka, kb2, 2);
  perform pg_temp.check_('reseal: arrivals, sounds and stickers too',
    (select recipient_key = kb2 from public.scheduled_arrivals where id = arr.id)
    and (select recipient_key = kb2 from public.room_sounds where id = n1)
    and (select recipient_key = kb2 from public.space_stickers where id = t1));
  perform pg_temp.check_('refused: resealing another table', pg_temp.throws(
    format('select public.reseal_item(%L, %L, %L, %L, %L, 2)', 'room_secrets', s1, v1, ka, kb2),
    'invalid_input'));

  perform public.unsend_message(m.id);
  perform pg_temp.check_('unsend: the sealed value goes too',
    (select sealed is null and body is null and deleted_at is not null
     from public.messages where id = m.id));

  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: sends nothing', pg_temp.throws(
    format(send, k, gen_random_uuid(), 'text', v1, ka, kb2), 'not_member'));
end $$;

reset role;

select pg_temp.check_('grants: anon calls no sealed function', not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('send_sealed', 'send_sealed_media', 'edit_sealed_message',
      'add_sealed_preview', 'reseal_item', 'send_sealed_secret', 'open_secret',
      'save_sealed_scheduled', 'add_sealed_sticker', 'add_sealed_room_sound')
    and has_function_privilege('anon', p.oid, 'execute')));

select name, ok from results order by ok, name;
rollback;
