-- MS7 tests: scheduled messages. Only the sender reads a schedule, the partner sees a message
-- only once it is delivered, repeats move on, limits hold, and leaving stops or pauses.
-- Same rules as rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of the
-- final SELECT must be ok = true. Run as postgres (the Supabase MCP execute_sql does).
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
-- "schedule <body> in <zone> for tomorrow 09:00", as the current user.
create function pg_temp.plan(p_space uuid, p_body text, p_repeat text default 'none',
                             p_days smallint[] default '{}', p_until date default null,
                             p_id uuid default gen_random_uuid())
returns public.scheduled_messages language sql as $$
  select * from public.create_scheduled_message(
    p_id, p_space, p_body, current_date + 1, time '09:00', 'Africa/Cairo', p_repeat, p_days, p_until);
$$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated');

-- next_occurrence, with fixed instants (Cairo moved its clocks forward on 2026-04-24 00:00).
select pg_temp.check_('next: one time, later today',
  private.next_occurrence('2026-04-20', '09:00', 'Africa/Cairo', 'none', '{}', null,
                          '2026-04-20 01:00+02') = '2026-04-20 09:00+02');
select pg_temp.check_('next: one time in the past is nothing',
  private.next_occurrence('2026-04-20', '09:00', 'Africa/Cairo', 'none', '{}', null,
                          '2026-04-20 10:00+02') is null);
select pg_temp.check_('next: daily keeps 09:00 local across daylight saving',
  private.next_occurrence('2026-04-23', '09:00', 'Africa/Cairo', 'daily', '{}', null,
                          '2026-04-23 09:00+02') = '2026-04-24 09:00+03');
select pg_temp.check_('next: a skipped clock time still sends once',
  private.next_occurrence('2026-04-24', '00:30', 'Africa/Cairo', 'daily', '{}', null,
                          '2026-04-23 12:00+02') = '2026-04-24 01:30+03');
select pg_temp.check_('next: weekly on Friday (5) and Monday (1)',
  private.next_occurrence('2026-04-21', '09:00', 'Africa/Cairo', 'weekly', '{1,5}', null,
                          '2026-04-21 00:00+02') = '2026-04-24 09:00+03');
select pg_temp.check_('next: nothing after the end date',
  private.next_occurrence('2026-04-21', '09:00', 'Africa/Cairo', 'daily', '{}', '2026-04-22',
                          '2026-04-22 09:00+02') is null);

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  once constant uuid := '22222222-0000-0000-0000-000000000001';
  k uuid; g uuid; alone uuid; codek text;
  s public.scheduled_messages; daily public.scheduled_messages; theirs public.scheduled_messages;
  n bigint;
begin
  -- k = Room of a, b   alone = Room with only c   g = group of a
  perform pg_temp.act(a);
  k := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_room(codek);
  perform pg_temp.act(c);
  alone := (public.create_room('q', '2020-01-01')).id;

  -- creating
  perform pg_temp.act(a);
  s := pg_temp.plan(k, E'  good morning \n', p_id => once);
  perform pg_temp.check_('create: stored trimmed, active, at 09:00 in the sender zone',
    s.body = 'good morning' and s.status = 'active' and s.sender_id = a
    and (s.next_at at time zone 'Africa/Cairo') = (current_date + 1) + time '09:00');
  perform pg_temp.plan(k, 'good morning', p_id => once);
  perform pg_temp.check_('create: the same id again creates nothing',
    (select count(*) = 1 from public.scheduled_messages));
  perform pg_temp.check_('create: no message yet', (select count(*) = 0 from public.messages));
  perform pg_temp.check_('create: empty text refused', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', k, '  '), 'invalid_input'));
  perform pg_temp.check_('create: a past time refused', pg_temp.throws(
    format('select public.create_scheduled_message(gen_random_uuid(), %L, %L, current_date - 1, %L, %L)',
           k, 'x', '09:00', 'Africa/Cairo'), 'past_time'));
  perform pg_temp.check_('create: an unknown time zone refused', pg_temp.throws(
    format('select public.create_scheduled_message(gen_random_uuid(), %L, %L, current_date + 1, %L, %L)',
           k, 'x', '09:00', 'Mars/Olympus'), 'invalid_input'));
  perform pg_temp.check_('create: a weekly repeat needs days', pg_temp.throws(
    format('select pg_temp.plan(%L, %L, %L)', k, 'x', 'weekly'), 'invalid_input'));
  perform pg_temp.check_('create: days out of range refused', pg_temp.throws(
    format('select pg_temp.plan(%L, %L, %L, %L)', k, 'x', 'weekly', '{9}'), 'invalid_input'));
  perform pg_temp.check_('create: a group is not a Room', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', g, 'x'), 'not_couple'));
  perform pg_temp.check_('create: not a member', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', alone, 'x'), 'not_member'));
  perform pg_temp.check_('create: no direct insert', pg_temp.throws(
    format('insert into public.scheduled_messages (id, space_id, sender_id, body, start_date, send_time, timezone, next_at) values (gen_random_uuid(), %L, %L, %L, current_date, %L, %L, now())',
           k, a, 'x', '09:00', 'UTC'), 'permission denied'));
  perform pg_temp.act(c);
  perform pg_temp.check_('create: nobody to send to', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', alone, 'x'), 'no_partner'));

  -- the partner and others see nothing and can change nothing
  perform pg_temp.act(b);
  perform pg_temp.check_('rls: the partner sees no schedule',
    (select count(*) = 0 from public.scheduled_messages));
  perform pg_temp.check_('partner: cannot edit it', pg_temp.throws(
    format('select public.update_scheduled_message(%L, %L, current_date + 1, %L, %L)',
           once, 'x', '09:00', 'UTC'), 'not_found'));
  perform pg_temp.check_('partner: cannot pause it', pg_temp.throws(
    format('select public.set_scheduled_message_paused(%L, true)', once), 'not_found'));
  perform public.delete_scheduled_message(once);
  theirs := pg_temp.plan(k, 'from b', 'daily');
  perform pg_temp.act(c);
  perform pg_temp.check_('rls: an outsider sees nothing',
    (select count(*) = 0 from public.scheduled_messages));
  perform pg_temp.act(a);
  perform pg_temp.check_('partner: the delete of another person did nothing',
    (select count(*) = 1 from public.scheduled_messages));

  -- editing, pausing
  s := public.update_scheduled_message(once, 'edited', current_date + 2, '10:00', 'Africa/Cairo');
  perform pg_temp.check_('edit: new text and time',
    s.body = 'edited' and (s.next_at at time zone 'Africa/Cairo') = (current_date + 2) + time '10:00');
  s := public.set_scheduled_message_paused(once, true);
  perform pg_temp.check_('pause: marked paused by the sender',
    s.status = 'paused' and s.pause_reason = 'user');

  -- delivery: make the rows due
  daily := pg_temp.plan(k, 'every day', 'daily');
  reset role;
  update public.scheduled_messages set next_at = now() - interval '1 minute';
  n := private.deliver_scheduled_messages();
  perform pg_temp.check_('deliver: the paused one stays, the due ones are sent',
    n = 2 and (select count(*) = 1 from public.scheduled_messages where id = once));
  perform pg_temp.check_('deliver: the repeat moved to a later time',
    (select next_at > now() and last_sent_at is not null
       from public.scheduled_messages where id = daily.id));
  perform pg_temp.check_('deliver: running again sends nothing',
    private.deliver_scheduled_messages() = 0);
  perform pg_temp.act(b);
  perform pg_temp.check_('deliver: the partner can list what arrived',
    (select count(*) = 2 from public.scheduled_arrivals where space_id = k)
    and (select count(*) = 1 from public.scheduled_arrivals
          where space_id = k and sender_id = a and body = 'every day'));
  perform pg_temp.check_('deliver: nothing lands in the chat',
    (select count(*) = 0 from public.messages where space_id = k));

  perform pg_temp.act(a);
  perform public.set_scheduled_message_paused(once, false);
  reset role;
  update public.scheduled_messages set next_at = now() - interval '1 minute' where id = once;
  perform private.deliver_scheduled_messages();
  perform pg_temp.check_('deliver: a one-time message is removed once sent',
    not exists (select 1 from public.scheduled_messages where id = once)
    and exists (select 1 from public.scheduled_arrivals where space_id = k and body = 'edited'));
  perform pg_temp.act(a);
  perform pg_temp.check_('edit: a delivered one-time message cannot be edited back', pg_temp.throws(
    format('select public.update_scheduled_message(%L, %L, current_date + 1, %L, %L)',
           once, 'x', '09:00', 'UTC'), 'not_found'));

  -- limits: 20 waiting (one daily is waiting now), 30 writes an hour
  for i in 1..19 loop
    perform pg_temp.plan(k, 'n' || i);
  end loop;
  perform pg_temp.check_('limit: the 21st waiting message is refused', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', k, 'x'), 'scheduled_limit'));
  for s in select * from public.scheduled_messages where id <> daily.id loop
    perform public.delete_scheduled_message(s.id);
  end loop;
  reset role;
  insert into private.schedule_writes (user_id) select a from generate_series(1, 30);
  perform pg_temp.act(a);
  perform pg_temp.check_('limit: too many writes in an hour', pg_temp.throws(
    format('select pg_temp.plan(%L, %L)', k, 'x'), 'rate_limited'));

  -- leaving the Room
  perform pg_temp.act(b);
  perform public.leave_space(k);
  reset role;
  perform pg_temp.check_('leave: the leaver''s schedules are gone',
    not exists (select 1 from public.scheduled_messages where id = theirs.id));
  perform pg_temp.check_('leave: the one who stays has theirs paused',
    (select status = 'paused' and pause_reason = 'partner_left'
       from public.scheduled_messages where id = daily.id));
  perform pg_temp.act(a);
  perform pg_temp.check_('leave: cannot resume with nobody there', pg_temp.throws(
    format('select public.set_scheduled_message_paused(%L, false)', daily.id), 'no_partner'));
  perform public.leave_space(k);
  reset role;
  perform pg_temp.check_('leave: the last one out leaves nothing behind',
    not exists (select 1 from public.scheduled_messages where space_id = k));
end $$;

reset role;

select pg_temp.check_('schema: RLS on the two tables',
  (select bool_and(relrowsecurity) and count(*) = 2 from pg_class
   where oid in ('public.scheduled_messages'::regclass, 'private.schedule_writes'::regclass)));
select pg_temp.check_('grants: anon has nothing',
  not has_table_privilege('anon', 'public.scheduled_messages', 'select')
  and not has_function_privilege('anon', 'public.create_scheduled_message(uuid, uuid, text, date, time, text, text, smallint[], date)', 'execute')
  and not has_function_privilege('anon', 'public.delete_scheduled_message(uuid)', 'execute'));
select pg_temp.check_('grants: the app cannot run the delivery',
  not has_function_privilege('authenticated', 'private.deliver_scheduled_messages()', 'execute'));
select pg_temp.check_('cron: the two jobs are registered',
  (select count(*) = 2 from cron.job
   where jobname in ('deliver_scheduled_messages', 'cleanup_scheduled_history')));

select name, ok from results order by ok, name;
rollback;
