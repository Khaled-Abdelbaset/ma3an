-- MA3-40 tests: habits.days (weekday bitmask) and habits.days_from. Same rules as the other
-- test files: one transaction that ends in ROLLBACK; every row of the final SELECT must be ok.
begin;

create temp table results (name text, ok boolean);
grant all on results to public;
create temp table ids (k text primary key, v text);
grant all on ids to public;

create function pg_temp.check_(p_name text, p_ok boolean) returns void
language sql as $$ insert into pg_temp.results values (p_name, coalesce(p_ok, false)); $$;

-- act as a signed-in user (authenticated role + JWT claims, like PostgREST)
create function pg_temp.act(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
-- back to the superuser, e.g. for setup and for reading the truth
create function pg_temp.act_admin() returns void language plpgsql as $$
begin
  reset role;
end $$;
-- true when running p_sql raises an error whose text contains p_expected
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

-- number of rows an UPDATE or DELETE statement touched
create function pg_temp.affected(p_sql text) returns integer
language plpgsql as $$
declare n integer;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

-- three users: a, b, c
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"full_name":"Ali","picture":"https://x/a.png"}', 'authenticated', 'authenticated'),
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  sp public.spaces; sec uuid; h public.habits;
begin
  perform pg_temp.act(a);
  sp := public.create_space('Days', 'personal');
  perform pg_temp.act_admin();
  select id into sec from public.sections where space_id = sp.id limit 1;

  perform pg_temp.act(a);
  insert into public.habits (space_id, section_id, title, kind, target, created_by)
    values (sp.id, sec, 'Daily', 'check', 1, a) returning * into h;
  perform pg_temp.check_('days: a new habit repeats every day (127) with no start day',
    h.days = 127 and h.days_from is null);

  insert into public.habits (space_id, section_id, title, kind, target, created_by, days, days_from)
    values (sp.id, sec, 'Kahf', 'check', 1, a, 32, '2026-12-18') returning * into h;
  perform pg_temp.check_('days: Friday only (bit 5 = 32) with a start day is stored',
    h.days = 32 and h.days_from = date '2026-12-18');

  perform pg_temp.check_('days: a member can change the schedule (one row)',
    pg_temp.affected(format($q$update public.habits set days = 62, days_from = '2026-12-20' where id = %L$q$, h.id)) = 1);
  -- a separate statement, so it sees the update above
  perform pg_temp.check_('days: the new schedule is stored',
    (select days = 62 and days_from = date '2026-12-20' from public.habits where id = h.id));
  perform pg_temp.check_('days: 0 (no day) is rejected',
    pg_temp.throws(format($q$update public.habits set days = 0 where id = %L$q$, h.id), 'habits_days_valid'));
  perform pg_temp.check_('days: 128 is rejected',
    pg_temp.throws(format($q$update public.habits set days = 128 where id = %L$q$, h.id), 'habits_days_valid'));
  perform pg_temp.check_('days: negative is rejected',
    pg_temp.throws(format($q$update public.habits set days = -1 where id = %L$q$, h.id), 'habits_days_valid'));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
