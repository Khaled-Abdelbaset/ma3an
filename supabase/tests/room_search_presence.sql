-- MA3-11 tests: message search (SM7), who may use the Room's presence channel (SM6) and who may
-- read the mood log that the month view draws (CP6). Same rules as room.sql: one transaction that
-- ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
create function pg_temp.found(p_space uuid, p_query text) returns bigint
language sql as $$ select count(*) from public.search_messages(p_space, p_query); $$;
-- What Realtime asks when a phone joins: may this person receive (false) or send (true)?
create function pg_temp.may(p_space uuid, p_send boolean) returns boolean
language sql as $$ select private.presence_allowed('presence:' || p_space, p_send); $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  today constant date := (now() at time zone 'utc')::date;
  k uuid; codek text;
  gone public.messages; hidden public.messages; first_ public.messages;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);

  -- search
  perform pg_temp.act(a);
  first_ := public.send_message(k, gen_random_uuid(), 'نروح القَهْوَة الساعة ٥');
  perform public.send_message(k, gen_random_uuid(), 'Coffee tomorrow 100%');
  gone := public.send_message(k, gen_random_uuid(), 'secretword unsent');
  perform public.unsend_message(gone.id);
  hidden := public.send_message(k, gen_random_uuid(), 'hiddenword for me');
  perform public.delete_message_for_me(hidden.id);
  perform pg_temp.check_('search: a plain word', pg_temp.found(k, 'coffee') = 1);
  perform pg_temp.check_('search: harakat and ta marbuta do not matter', pg_temp.found(k, 'القهوه') = 1);
  perform pg_temp.check_('search: alef spellings and Latin digits', pg_temp.found(k, 'الساعه 5') = 1);
  perform pg_temp.check_('search: a percent sign is only a character', pg_temp.found(k, '100%') = 1 and pg_temp.found(k, '%%') = 0);
  perform pg_temp.check_('search: one letter finds nothing', pg_temp.found(k, 'c') = 0);
  perform pg_temp.check_('search: an unsent message is not found', pg_temp.found(k, 'secretword') = 0);
  perform pg_temp.check_('search: deleted for me is not found by me', pg_temp.found(k, 'hiddenword') = 0);
  perform pg_temp.check_('search: a page continues before its last row',
    (select count(*) = 0 from public.search_messages(k, 'القهوة', first_.created_at, first_.id)));
  perform pg_temp.act(b);
  perform pg_temp.check_('search: deleted for one is still found by the other', pg_temp.found(k, 'hiddenword') = 1);

  -- only text is searched: any other kind, whatever a later story adds, stays out
  reset role;
  insert into public.messages (space_id, sender_id, client_id, kind, body, item_id)
  values (k, a, gen_random_uuid(), 'status', '☕ kindword', null);
  perform pg_temp.act(a);
  perform pg_temp.check_('search: other kinds are not searched', pg_temp.found(k, 'kindword') = 0);
  perform pg_temp.act(c);
  perform pg_temp.check_('search: an outsider finds nothing', pg_temp.found(k, 'coffee') = 0);

  -- presence: off until asked for
  perform pg_temp.act(a);
  perform pg_temp.check_('presence: a member may listen', pg_temp.may(k, false));
  perform pg_temp.check_('presence: off by default, a member may not send', not pg_temp.may(k, true));
  perform public.set_consent('presence_visible', true);
  perform pg_temp.check_('presence: after switching it on, may send', pg_temp.may(k, true));
  perform pg_temp.act(b);
  perform pg_temp.check_('presence: one partner''s switch is not the other''s', not pg_temp.may(k, true));
  perform pg_temp.act(c);
  perform public.set_consent('presence_visible', true);
  perform pg_temp.check_('presence: an outsider may neither listen nor send',
    not pg_temp.may(k, false) and not pg_temp.may(k, true));
  perform pg_temp.check_('presence: another channel name is refused',
    not private.presence_allowed('presence:nonsense', false)
    and not private.presence_allowed('room-' || k, false));

  -- the same rules through the policies of realtime.messages
  perform pg_temp.act(a);
  perform set_config('realtime.topic', 'presence:' || k, true);
  insert into realtime.messages (topic, extension) values ('presence:' || k, 'broadcast');
  perform pg_temp.check_('policy: a sharing member sends and reads',
    (select count(*) > 0 from realtime.messages where topic = 'presence:' || k));
  perform pg_temp.act(b);
  begin
    insert into realtime.messages (topic, extension) values ('presence:' || k, 'presence');
    perform pg_temp.check_('policy: a member who has not switched it on cannot send', false);
  exception when insufficient_privilege then
    perform pg_temp.check_('policy: a member who has not switched it on cannot send', true);
  end;
  perform pg_temp.act(c);
  perform pg_temp.check_('policy: an outsider reads nothing',
    (select count(*) = 0 from realtime.messages where topic = 'presence:' || k));

  -- mood log
  perform pg_temp.act(a);
  perform public.set_consent('mood_sharing', true);
  perform public.set_status(k, gen_random_uuid(), today, 'happy');
  perform pg_temp.act(b);
  perform pg_temp.check_('moods: the partner reads the log',
    (select count(*) = 1 from public.statuses where space_id = k and day = today));
  perform pg_temp.act(c);
  perform pg_temp.check_('moods: an outsider does not',
    (select count(*) = 0 from public.statuses where space_id = k));
end $$;

reset role;

select pg_temp.check_('grants: anon cannot search',
  not has_function_privilege('anon', 'public.search_messages(uuid, text, timestamptz, uuid)', 'execute'));

select name, ok from results order by ok, name;
rollback;
