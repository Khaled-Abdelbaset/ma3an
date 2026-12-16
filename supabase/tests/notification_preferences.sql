-- MA3-168 tests: notification_preferences and notification_quiet_hours (own rows only, space
-- scope needs membership, one switch per scope). One transaction that ends in ROLLBACK.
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
create function pg_temp.act_admin() returns void language plpgsql as $$
begin
  reset role;
end $$;
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;
create function pg_temp.affected(p_sql text) returns integer
language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"name":"Ali"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  sa public.spaces; sb public.spaces;
begin
  perform pg_temp.act(a); sa := public.create_space('A space', 'personal');
  perform pg_temp.act(b); sb := public.create_space('B space', 'personal');

  -- a: all-spaces switch and a space switch
  perform pg_temp.act(a);
  insert into public.notification_preferences (user_id, category, space_id, enabled)
    values (a, 'habit_added', null, false);
  insert into public.notification_preferences (user_id, category, space_id, enabled)
    values (a, 'habit_added', sa.id, true);
  perform pg_temp.check_('prefs: own all-spaces and own-space rows are stored',
    (select count(*) = 2 from public.notification_preferences));
  perform pg_temp.check_('prefs: a second all-spaces row for the same category is rejected',
    pg_temp.throws(format($q$insert into public.notification_preferences (user_id, category, space_id, enabled) values (%L, 'habit_added', null, true)$q$, a), 'notification_preferences_scope_key'));
  perform pg_temp.check_('prefs: a second row for the same space is rejected',
    pg_temp.throws(format($q$insert into public.notification_preferences (user_id, category, space_id, enabled) values (%L, 'habit_added', %L, false)$q$, a, sa.id), 'notification_preferences_scope_key'));
  perform pg_temp.check_('prefs: an unknown category is rejected',
    pg_temp.throws(format($q$insert into public.notification_preferences (user_id, category, enabled) values (%L, 'spam', true)$q$, a), 'notification_preferences_category_check'));
  perform pg_temp.check_('prefs: a switch for a space I am not in is refused',
    pg_temp.throws(format($q$insert into public.notification_preferences (user_id, category, space_id, enabled) values (%L, 'reminders', %L, false)$q$, a, sb.id), 'row-level security'));
  perform pg_temp.check_('prefs: a row for another user is refused',
    pg_temp.throws(format($q$insert into public.notification_preferences (user_id, category, enabled) values (%L, 'reminders', false)$q$, b), 'row-level security'));
  perform pg_temp.check_('prefs: I can flip my own switch',
    pg_temp.affected(format($q$update public.notification_preferences set enabled = true where user_id = %L and space_id is null$q$, a)) = 1);

  -- b cannot see or touch a's rows
  perform pg_temp.act(b);
  perform pg_temp.check_('prefs: another user sees none of my rows',
    (select count(*) = 0 from public.notification_preferences));
  perform pg_temp.check_('prefs: another user cannot update or delete my rows',
    pg_temp.affected($q$update public.notification_preferences set enabled = false$q$) = 0
    and pg_temp.affected($q$delete from public.notification_preferences$q$) = 0);

  -- quiet hours
  perform pg_temp.act(a);
  insert into public.notification_quiet_hours (user_id, enabled, timezone) values (a, true, 'Africa/Cairo');
  perform pg_temp.check_('quiet: defaults are 22:00 to 07:00',
    (select start_minute = 1320 and end_minute = 420 from public.notification_quiet_hours));
  perform pg_temp.check_('quiet: a minute above 1439 is rejected',
    pg_temp.throws(format($q$update public.notification_quiet_hours set end_minute = 1440 where user_id = %L$q$, a), 'notification_quiet_hours_end_minute_check'));
  perform pg_temp.check_('quiet: a row for another user is refused',
    pg_temp.throws(format($q$insert into public.notification_quiet_hours (user_id) values (%L)$q$, b), 'row-level security'));
  perform pg_temp.act(b);
  perform pg_temp.check_('quiet: another user sees none of my quiet hours',
    (select count(*) = 0 from public.notification_quiet_hours));

  -- deleting the space removes its switches
  perform pg_temp.act(a);
  delete from public.spaces where id = sa.id;
  perform pg_temp.check_('prefs: deleting a space removes its own switches',
    (select count(*) = 1 from public.notification_preferences));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
