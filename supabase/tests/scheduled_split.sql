-- Scheduled messages are their own feature: what is delivered never reaches the chat, its search,
-- pins or unread mark; "Seen" comes from mark_scheduled_seen alone and needs the read consent.
-- Same rules as rls_and_checkins.sql: ends in ROLLBACK; every row must be ok = true.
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
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  k uuid; code text; msg uuid; got public.scheduled_arrivals;
begin
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  select invite_code into code from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(code);
  -- On by default; the checks below start without it.
  perform public.set_consent('read_receipts', false);
  perform pg_temp.check_('unread: a new Room has nothing new',
    public.room_unread(k) = '{"chat": false, "scheduled": false, "secret": false}');

  perform pg_temp.act(a);
  perform public.create_scheduled_message(
    gen_random_uuid(), k, 'later words', current_date + 1, '09:00', 'Africa/Cairo');
  reset role;
  update public.scheduled_messages set next_at = now() - interval '1 minute';
  perform private.deliver_scheduled_messages();
  select * into got from public.scheduled_arrivals where space_id = k;
  perform pg_temp.check_('deliver: an arrival, unmarked, and no chat message',
    got.body = 'later words' and got.sender_id = a and got.received_at is null and got.seen_at is null
    and not exists (select 1 from public.messages where space_id = k));

  perform pg_temp.act(b);
  perform pg_temp.check_('unread: the receiver has a scheduled one, not a chat one',
    public.room_unread(k) = '{"chat": false, "scheduled": true, "secret": false}');
  perform pg_temp.check_('search: it is not found in the chat',
    (select count(*) = 0 from public.search_messages(k, 'later words')));
  perform pg_temp.check_('pin: it cannot be pinned', pg_temp.throws(
    format('select public.set_message_pin(%L, true)', got.id), 'not_found'));
  perform pg_temp.check_('write: no direct update', pg_temp.throws(
    'update public.scheduled_arrivals set seen_at = now()', 'permission denied'));
  perform public.mark_rooms_delivered();
  perform pg_temp.check_('delivered: the phone has it, still not seen',
    (select received_at is not null and seen_at is null from public.scheduled_arrivals));
  perform pg_temp.act(a);
  perform pg_temp.check_('unread: my own is never new to me',
    public.room_unread(k) = '{"chat": false, "scheduled": false, "secret": false}');

  -- reading the chat says nothing about it
  msg := (public.send_message(k, gen_random_uuid(), 'chat words')).id;
  perform pg_temp.act(b);
  perform public.set_consent('read_receipts', false);
  perform pg_temp.check_('unread: a chat message is new',
    (public.room_unread(k) ->> 'chat')::boolean);
  perform public.mark_room_read(k, msg);
  perform pg_temp.check_('chat read: without consent the mark clears and no read time is shared',
    public.room_unread(k) = '{"chat": false, "scheduled": true, "secret": false}'
    and (select read_at is null from public.room_receipts where user_id = b)
    and (select seen_at is null from public.scheduled_arrivals));

  perform public.mark_scheduled_seen(k, got.delivered_at);
  perform pg_temp.check_('seen: opened without consent, the mark clears and nothing is shared',
    public.room_unread(k) = '{"chat": false, "scheduled": false, "secret": false}'
    and (select seen_at is null and seen_by is null from public.scheduled_arrivals));
  perform public.set_consent('read_receipts', true);
  perform public.mark_scheduled_seen(k, got.delivered_at - interval '1 hour');
  perform pg_temp.check_('seen: only what was on the screen',
    (select seen_at is null from public.scheduled_arrivals));
  perform public.mark_scheduled_seen(k, got.delivered_at);
  perform pg_temp.check_('seen: with consent the sender is told',
    (select seen_at is not null and seen_by = b from public.scheduled_arrivals));
  perform pg_temp.act(a);
  perform public.mark_scheduled_seen(k, clock_timestamp());
  perform pg_temp.check_('seen: the sender cannot change it',
    (select seen_by = b from public.scheduled_arrivals));
  perform pg_temp.check_('rls: only my own opened row',
    (select count(*) = 1 and bool_and(user_id = a) from public.room_opened));
  perform pg_temp.act(b);
  perform public.set_consent('read_receipts', false);
  perform pg_temp.check_('seen: switching read receipts off takes it back',
    (select seen_at is null from public.scheduled_arrivals));

  perform pg_temp.act(c);
  perform pg_temp.check_('rls: an outsider sees nothing',
    (select count(*) = 0 from public.scheduled_arrivals)
    and (select count(*) = 0 from public.room_opened));
  perform pg_temp.check_('outsider: cannot mark it', pg_temp.throws(
    format('select public.mark_scheduled_seen(%L, now())', k), 'not_member'));

  -- a later partner sees nothing from before joining
  perform pg_temp.act(b);
  perform public.leave_space(k);
  perform pg_temp.check_('leave: the leaver reads it no more',
    (select count(*) = 0 from public.scheduled_arrivals));
  perform pg_temp.act(c);
  perform public.join_room(code);
  -- In one transaction now() stands still: put the join after the delivery, as it is in life.
  reset role;
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('join: the newcomer sees nothing from before',
    (select count(*) = 0 from public.scheduled_arrivals)
    and public.room_unread(k) = '{"chat": false, "scheduled": false, "secret": false}');
end $$;

reset role;

select pg_temp.check_('schema: RLS on both tables',
  (select bool_and(relrowsecurity) and count(*) = 2 from pg_class
   where oid in ('public.scheduled_arrivals'::regclass, 'public.room_opened'::regclass)));
select pg_temp.check_('grants: anon has nothing',
  not has_table_privilege('anon', 'public.scheduled_arrivals', 'select')
  and not has_table_privilege('anon', 'public.room_opened', 'select')
  and not has_function_privilege('anon', 'public.mark_scheduled_seen(uuid, timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.room_unread(uuid)', 'execute'));
select pg_temp.check_('realtime: arrivals are published',
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and tablename = 'scheduled_arrivals'));

select name, ok from results order by ok, name;
rollback;
