-- CP2/CP3 tests: special dates belong to a Room. Only its two partners read and change them,
-- a later partner sees nothing from before joining, and nothing is taken from the date lock.
-- Same rules as rls_and_checkins.sql: one transaction that ends in ROLLBACK; every row of the
-- final SELECT must be ok = true.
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
-- How many rows a statement touched (RLS hides what it may not change).
create function pg_temp.rows_(p_sql text) returns integer
language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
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
  r uuid; g uuid; code text; d uuid; i integer;
begin
  perform pg_temp.act(a);
  r := (public.create_room('q', '2020-01-01')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into code from public.spaces where id = r;

  perform pg_temp.check_('alone in the Room, nothing can be added', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
           r, 'x', '2027-01-01'), 'row-level security'));
  perform pg_temp.check_('a Tasks space takes no dates', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
           g, 'x', '2027-01-01'), 'row-level security'));

  perform pg_temp.act(b);
  perform public.join_room(code);
  insert into public.special_dates (space_id, title, date) values (r, 'trip', '2027-03-01')
    returning id into d;
  perform pg_temp.check_('a partner adds a date, with safe defaults',
    (select repeat = 'none' and direction = 'until' and not show_on_home
            and reminder_offsets = '{0,1}' and created_by = b
     from public.special_dates where id = d));

  perform pg_temp.act(a);
  perform pg_temp.check_('the other partner reads it',
    (select count(*) = 1 from public.special_dates where space_id = r));
  perform pg_temp.check_('and edits it', pg_temp.rows_(format(
    'update public.special_dates set title = %L, show_on_home = true where id = %L', 'Trip', d)) = 1);
  perform pg_temp.check_('created_at cannot be set', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date, created_at) values (%L, %L, %L, now())',
           r, 'x', '2027-01-01'), 'permission denied'));
  perform pg_temp.check_('a date cannot be moved to another space', pg_temp.throws(
    format('update public.special_dates set space_id = %L where id = %L', g, d), 'permission denied'));
  perform pg_temp.check_('a yearly date cannot count since', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date, repeat, direction) values (%L, %L, %L, %L, %L)',
           r, 'x', '2020-01-01', 'yearly', 'since'), 'special_dates_yearly_counts_down'));
  perform pg_temp.check_('an unknown reminder offset is refused', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date, reminder_offsets) values (%L, %L, %L, %L)',
           r, 'x', '2027-01-01', '{2}'), 'reminder_offsets'));
  perform pg_temp.check_('a blank title is refused', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
           r, '   ', '2027-01-01'), 'title'));

  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider reads nothing',
    (select count(*) = 0 from public.special_dates));
  perform pg_temp.check_('an outsider changes nothing', pg_temp.rows_(format(
    'update public.special_dates set title = %L where id = %L', 'mine', d)) = 0);
  perform pg_temp.check_('an outsider deletes nothing', pg_temp.rows_(format(
    'delete from public.special_dates where id = %L', d)) = 0);
  perform pg_temp.check_('an outsider adds nothing', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
           r, 'x', '2027-01-01'), 'row-level security'));

  -- the time of day (V6-11)
  perform pg_temp.act(a);
  perform pg_temp.check_('a date starts with no time',
    (select at_time is null from public.special_dates where id = d));
  perform pg_temp.check_('a partner gives it a time', pg_temp.rows_(format(
    'update public.special_dates set at_time = %L where id = %L', '19:30', d)) = 1);
  perform pg_temp.check_('an update that does not name the time keeps it', pg_temp.rows_(format(
    'update public.special_dates set title = %L where id = %L', 'Trip 2', d)) = 1
    and (select at_time = '19:30' from public.special_dates where id = d));
  perform pg_temp.act(c);
  perform pg_temp.check_('an outsider sets no time', pg_temp.rows_(format(
    'update public.special_dates set at_time = %L where id = %L', '01:00', d)) = 0);

  -- the limit
  perform pg_temp.act(a);
  for i in 1..49 loop
    insert into public.special_dates (space_id, title, date) values (r, 'n' || i, '2027-01-01');
  end loop;
  perform pg_temp.check_('a Room keeps at most 50 dates', pg_temp.throws(
    format('insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
           r, 'x', '2027-01-01'), 'too_many_dates'));

  -- a partner leaves, another joins
  perform pg_temp.act(b);
  perform public.leave_space(r);
  perform pg_temp.check_('who left reads nothing',
    (select count(*) = 0 from public.special_dates));
  perform pg_temp.act(a);
  perform pg_temp.check_('who stayed keeps the dates',
    (select count(*) = 50 from public.special_dates where space_id = r));

  -- now() is fixed inside a transaction, so make the old rows older than the next join
  perform set_config('role', 'postgres', true);
  update public.special_dates set created_at = created_at - interval '1 day' where space_id = r;
  select invite_code into code from public.spaces where id = r;
  perform pg_temp.act(c);
  perform public.join_room(code);
  perform pg_temp.check_('a later partner sees nothing from before',
    (select count(*) = 0 from public.special_dates));
  perform pg_temp.check_('and can still add one', pg_temp.rows_(format(
    'insert into public.special_dates (space_id, title, date) values (%L, %L, %L)',
    r, 'new', '2027-05-05')) = 1);

  perform set_config('role', 'postgres', true);
  delete from public.spaces where id = r;
  perform pg_temp.check_('the Room takes its dates with it',
    (select count(*) = 0 from public.special_dates where space_id = r));
  perform pg_temp.check_('the app cannot reach the table without signing in',
    not has_table_privilege('anon', 'public.special_dates', 'select'));
end $$;

select name, ok from results order by ok, name;
rollback;
