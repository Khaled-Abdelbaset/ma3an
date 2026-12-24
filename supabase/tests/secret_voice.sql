-- MA3-11 tests: a secret's text is readable by nobody except through open_secret(), once, by
-- the person it was sent to, inside its time; it is removed afterwards; and the chat knows nothing
-- of it. Same rules as rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of
-- the final SELECT must be ok = true.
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
-- Runs as the owner: is the text still stored?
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
  -- An m4a header and 40 KB of filler.
  note constant bytea := '\x00000018'::bytea || convert_to('ftypM4A ', 'UTF8')
    || decode(repeat('ab', 40000), 'hex');
  sound constant text := encode(note, 'base64');
  k uuid; codek text;
  v public.room_secrets; u public.room_secrets; m public.room_secrets;
  r record;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);

  perform pg_temp.act(a);
  v := public.send_voice_secret(k, id1, sound, 8000);
  perform pg_temp.check_('send: a voice envelope with no timer',
    v.kind = 'voice' and v.seconds is null and to_jsonb(v)::text not like '%abab%');
  perform pg_temp.check_('send: the same id is one secret',
    (public.send_voice_secret(k, id1, sound, 8000)).sent_at = v.sent_at);
  perform pg_temp.check_('send: words are still kind text',
    (public.send_secret(k, gen_random_uuid(), 'words', 5)).kind = 'text');
  perform pg_temp.check_('send: nothing reaches the chat',
    not exists (select 1 from public.messages where space_id = k));
  perform pg_temp.check_('send: over 100 KB is refused', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 8000)', k,
    encode(note || decode(repeat('ab', 63000), 'hex'), 'base64')), 'invalid_input'));
  perform pg_temp.check_('send: not an m4a is refused', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 8000)', k,
    encode(convert_to('just some words here', 'UTF8'), 'base64')), 'invalid_input'));
  perform pg_temp.check_('send: not base64 is refused without quoting it', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 8000)', k, '!!!not base64!!!'),
    'invalid_input'));
  perform pg_temp.check_('send: longer than 10 seconds is refused', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 11000)', k, sound),
    'invalid_input'));
  perform pg_temp.check_('send: shorter than 1 second is refused', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 500)', k, sound),
    'invalid_input'));
  perform pg_temp.check_('rls: the sender cannot select the stored audio',
    pg_temp.throws('select audio from private.secret_bodies', 'permission denied'));
  perform pg_temp.act(c);
  perform pg_temp.check_('send: an outsider is refused', pg_temp.throws(format(
    'select public.send_voice_secret(%L, gen_random_uuid(), %L, 8000)', k, sound), 'not_member'));
  perform pg_temp.check_('open: an outsider is refused',
    pg_temp.throws(format('select public.open_secret(%L, %L)', v.id, o1), 'not_found'));

  perform pg_temp.act(b);
  perform pg_temp.check_('rls: the receiver cannot select the stored audio',
    pg_temp.throws('select audio from private.secret_bodies', 'permission denied'));
  select * into r from public.open_secret(v.id, o1);
  perform pg_temp.check_('open: returns the same bytes, on one line, and the length',
    r.status = 'open' and r.body is null and r.duration_ms = 8000
    and position(E'\n' in r.audio) = 0 and decode(r.audio, 'base64') = note);
  perform pg_temp.check_('open: kept long enough to play', r.remaining_ms >= 119000);
  select * into r from public.open_secret(v.id, o2);
  perform pg_temp.check_('open: a second request gets nothing',
    r.status = 'already_opened' and r.audio is null);
  select * into r from public.open_secret(v.id, o1);
  perform pg_temp.check_('open: the same request may retry a lost answer',
    decode(r.audio, 'base64') = note);
  perform public.close_secret(v.id);
  perform pg_temp.check_('close: the audio is removed', not pg_temp.stored(v.id));
  select * into r from public.open_secret(v.id, o1);
  perform pg_temp.check_('open: gone after closing', r.status = 'gone' and r.audio is null);

  perform pg_temp.act(a);
  u := public.send_voice_secret(k, gen_random_uuid(), sound, 2000);
  m := public.send_voice_secret(k, gen_random_uuid(), sound, 2000);
  perform public.take_back_secret(u.id);
  perform pg_temp.check_('take back: the audio is removed', not pg_temp.stored(u.id));
  perform pg_temp.act(b);
  perform public.open_secret(m.id, o1);
  reset role;
  update private.secret_bodies set deadline = clock_timestamp() - interval '1 second'
  where secret_id = m.id;
  perform private.wipe_due_secrets();
  perform pg_temp.check_('sweep: removes the due audio', not pg_temp.stored(m.id));

  perform pg_temp.act(a);
  m := public.send_voice_secret(k, gen_random_uuid(), sound, 2000);
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leave: the waiting audio is removed', not pg_temp.stored(m.id));
end $$;

reset role;
select name, ok from results order by ok, name;
rollback;
