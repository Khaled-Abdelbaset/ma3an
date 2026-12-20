-- MA3-8 tests: RLS isolation, direct check-in writes, bump_checkin clamping.
-- Run the whole file with the Supabase MCP execute_sql (or as postgres in
-- any SQL client). It runs in one transaction that ends in ROLLBACK, so the
-- database is left untouched. The final SELECT returns one row per check and
-- every row must have ok = true. A failed setup step raises an error.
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
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  g uuid; p uuid; sec uuid; h_check uuid; h_count uuid; code text;
  r public.checkins;
  n int;
begin
  -- profiles created by the auth.users trigger
  perform pg_temp.check_('trigger: profile name and avatar from Google metadata',
    (select name = 'Ali' and avatar_url = 'https://x/a.png' from public.profiles where id = a));
  perform pg_temp.check_('trigger: profile name from sign-up name',
    (select name = 'Bassma' from public.profiles where id = b));
  perform pg_temp.check_('trigger: profile falls back to email prefix',
    (select name = 'c' from public.profiles where id = c));

  -- setup through the real functions: a owns group G, b joins; c has a personal space
  perform pg_temp.act(a);
  g := (public.create_space('Group G', 'group')).id;
  select invite_code into code from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_space(code);
  perform pg_temp.act(c);
  p := (public.create_space('Personal P', 'personal')).id;

  perform pg_temp.act_admin();
  select id into sec from public.sections where space_id = g;
  perform pg_temp.check_('trigger: new space gets one default section',
    (select count(*) = 1 from public.sections where space_id = g));

  -- habits (members only)
  perform pg_temp.act(a);
  insert into public.habits (space_id, section_id, title, kind, target, created_by)
    values (g, sec, 'Study', 'check', 1, a) returning id into h_check;
  insert into public.habits (space_id, section_id, title, kind, target, created_by)
    values (g, sec, 'Istighfar', 'counter', 5, a) returning id into h_count;

  perform pg_temp.act(b);
  perform pg_temp.check_('habit: member b can read the group habits',
    (select count(*) = 2 from public.habits where space_id = g));
  perform pg_temp.act(a);
  perform pg_temp.check_('habit: cannot insert with someone else as created_by',
    pg_temp.throws(format($q$insert into public.habits (space_id, section_id, title, kind, target, created_by) values (%L,%L,'x','check',1,%L)$q$, g, sec, b), 'row-level security'));
  perform pg_temp.check_('habit: counter target 1 rejected',
    pg_temp.throws(format($q$insert into public.habits (space_id, section_id, title, kind, target, created_by) values (%L,%L,'x','counter',1,%L)$q$, g, sec, a), 'habits_kind_target'));
  perform pg_temp.check_('habit: counter target 100001 rejected',
    pg_temp.throws(format($q$insert into public.habits (space_id, section_id, title, kind, target, created_by) values (%L,%L,'x','counter',100001,%L)$q$, g, sec, a), 'habits_kind_target'));
  perform pg_temp.check_('habit: check with target 2 rejected',
    pg_temp.throws(format($q$insert into public.habits (space_id, section_id, title, kind, target, created_by) values (%L,%L,'x','check',2,%L)$q$, g, sec, a), 'habits_kind_target'));

  -- outsider c reads nothing of G
  perform pg_temp.act(c);
  perform pg_temp.check_('rls: outsider sees only their own space',
    (select count(*) = 1 and min(id::text) = p::text from public.spaces));
  perform pg_temp.check_('rls: outsider cannot read G members', (select count(*) = 0 from public.space_members where space_id = g));
  perform pg_temp.check_('rls: outsider cannot read G sections', (select count(*) = 0 from public.sections where space_id = g));
  perform pg_temp.check_('rls: outsider cannot read G habits', (select count(*) = 0 from public.habits where space_id = g));
  perform pg_temp.check_('rls: outsider cannot insert a habit into G',
    pg_temp.throws(format($q$insert into public.habits (space_id, section_id, title, kind, target, created_by) values (%L,%L,'x','check',1,%L)$q$, g, sec, c), 'row-level security'));
  perform pg_temp.check_('rls: outsider cannot read G members profiles',
    (select count(*) = 1 from public.profiles));  -- only their own
  perform pg_temp.check_('rls: outsider bump_checkin on G habit -> not_member',
    pg_temp.throws(format($q$select public.bump_checkin(%L, current_date, 1)$q$, h_check), 'not_member'));
  perform pg_temp.check_('rls: outsider cannot update G title',
    pg_temp.affected(format($q$update public.spaces set title = 'hacked' where id = %L$q$, g)) = 0);
  perform pg_temp.check_('rls: outsider cannot delete G',
    pg_temp.affected(format($q$delete from public.spaces where id = %L$q$, g)) = 0);

  -- members see each other (a sees G only, b's profile, not c's)
  perform pg_temp.act(a);
  perform pg_temp.check_('rls: member sees only spaces they are in',
    (select count(*) = 1 and min(id::text) = g::text from public.spaces));
  perform pg_temp.check_('rls: member sees both members of G', (select count(*) = 2 from public.space_members where space_id = g));
  perform pg_temp.check_('rls: member sees fellow member profile, not an outsider',
    (select count(*) = 2 from public.profiles where id in (a, b)) and (select count(*) = 0 from public.profiles where id = c));
  perform pg_temp.check_('rls: member cannot rename another profile',
    pg_temp.affected(format($q$update public.profiles set name = 'x' where id = %L$q$, b)) = 0);
  perform pg_temp.check_('rls: member can rename own profile',
    pg_temp.affected(format($q$update public.profiles set name = 'Ali2' where id = %L$q$, a)) = 1);

  -- column grants: no one changes owner/type/invite code from the client
  perform pg_temp.check_('rls: cannot change owner_id directly',
    pg_temp.throws(format($q$update public.spaces set owner_id = %L where id = %L$q$, b, g), 'permission denied'));
  perform pg_temp.check_('rls: cannot change invite_code directly',
    pg_temp.throws(format($q$update public.spaces set invite_code = 'AAAAAA' where id = %L$q$, g), 'permission denied'));
  perform pg_temp.check_('rls: cannot insert into spaces directly',
    pg_temp.throws(format($q$insert into public.spaces (title,type,max_members,owner_id) values ('x','group',10,%L)$q$, a), 'permission denied'));
  perform pg_temp.check_('rls: cannot add self-chosen members directly',
    pg_temp.throws(format($q$insert into public.space_members (space_id,user_id,role) values (%L,%L,'member')$q$, p, a), 'permission denied'));
  perform pg_temp.act(b);
  perform pg_temp.check_('rls: non-owner member can change the title',
    pg_temp.affected(format($q$update public.spaces set title = 'Renamed' where id = %L$q$, g)) = 1);
  perform pg_temp.check_('rls: non-owner member cannot delete the space',
    pg_temp.affected(format($q$delete from public.spaces where id = %L$q$, g)) = 0);

  -- direct check-in writes are impossible
  perform pg_temp.act(a);
  perform pg_temp.check_('checkins: direct INSERT is denied',
    pg_temp.throws(format($q$insert into public.checkins (habit_id,user_id,day,count) values (%L,%L,current_date,1)$q$, h_check, a), 'permission denied'));
  perform pg_temp.check_('checkins: direct UPDATE is denied',
    pg_temp.throws(format($q$update public.checkins set count = 1 where habit_id = %L$q$, h_check), 'permission denied'));
  perform pg_temp.check_('checkins: direct DELETE is denied',
    pg_temp.throws(format($q$delete from public.checkins where habit_id = %L$q$, h_check), 'permission denied'));
  perform pg_temp.act_admin();
  perform pg_temp.check_('checkins: anon cannot call bump_checkin',
    pg_temp.throws(format($q$set local role anon; select public.bump_checkin(%L, current_date, 1)$q$, h_check), 'permission denied'));
  perform pg_temp.act(a);

  -- bump_checkin: check habit
  r := public.bump_checkin(h_check, current_date, 1);
  perform pg_temp.check_('bump: check habit +1 -> count 1, completed_at set', r.count = 1 and r.completed_at is not null);
  r := public.bump_checkin(h_check, current_date, 1);
  perform pg_temp.check_('bump: check habit clamps at target 1', r.count = 1);
  r := public.bump_checkin(h_check, current_date, -5);
  perform pg_temp.check_('bump: check habit clamps at 0 and clears completed_at', r.count = 0 and r.completed_at is null);

  -- bump_checkin: counter habit target 5
  r := public.bump_checkin(h_count, current_date, 3);
  perform pg_temp.check_('bump: counter +3 -> 3, not completed', r.count = 3 and r.completed_at is null);
  r := public.bump_checkin(h_count, current_date, 100);
  perform pg_temp.check_('bump: counter +100 clamps to target 5, completed_at set', r.count = 5 and r.completed_at is not null);
  r := public.bump_checkin(h_count, current_date, 1);
  perform pg_temp.check_('bump: reaching target again keeps the first completed_at',
    r.count = 5 and r.completed_at = (select completed_at from public.checkins where habit_id = h_count and user_id = a));
  r := public.bump_checkin(h_count, current_date, -1);
  perform pg_temp.check_('bump: counter -1 from target -> 4, completed_at cleared', r.count = 4 and r.completed_at is null);
  r := public.bump_checkin(h_count, current_date, -100);
  perform pg_temp.check_('bump: counter -100 clamps to 0', r.count = 0);
  r := public.bump_checkin(h_count, current_date - 3, 2);
  perform pg_temp.check_('bump: each day is its own row', r.count = 2 and r.day = current_date - 3);
  perform pg_temp.check_('bump: first bump negative on a new day gives 0',
    (public.bump_checkin(h_count, current_date - 5, -4)).count = 0);
  perform pg_temp.check_('bump: day far in the future rejected',
    pg_temp.throws(format($q$select public.bump_checkin(%L, current_date + 5, 1)$q$, h_check), 'invalid_day'));
  perform pg_temp.check_('bump: unknown habit -> not_member',
    pg_temp.throws($q$select public.bump_checkin(gen_random_uuid(), current_date, 1)$q$, 'not_member'));

  -- each member writes only their own row
  perform pg_temp.act(b);
  r := public.bump_checkin(h_check, current_date, 1);
  perform pg_temp.check_('bump: member b writes b''s own row', r.user_id = b and r.count = 1);
  perform pg_temp.check_('checkins: b sees a''s and b''s rows', (select count(distinct user_id) = 2 from public.checkins where habit_id = h_count or habit_id = h_check));
  perform pg_temp.act(c);
  perform pg_temp.check_('checkins: outsider reads no check-ins', (select count(*) = 0 from public.checkins));

  -- lowering a counter target caps counts (F10)
  perform pg_temp.act(a);
  r := public.bump_checkin(h_count, current_date, 4);
  update public.habits set target = 3 where id = h_count;
  select * into r from public.checkins where habit_id = h_count and user_id = a and day = current_date;
  perform pg_temp.check_('habit: lowering target caps count (4 -> 3)', r.count = 3);
  perform pg_temp.check_('habit: capped count at new target gets completed_at', r.completed_at is not null);

  -- nicknames
  -- (per space since MA3-24; the full set of cases is in nicknames.sql)
  perform pg_temp.act(a);
  insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (a, b, g, 'Bassoum');
  perform pg_temp.check_('nickname: a can nickname fellow member b in their space',
    (select nickname = 'Bassoum' from public.nicknames where owner_id = a and target_user_id = b and space_id = g));
  perform pg_temp.check_('nickname: cannot nickname someone who is not in that space',
    pg_temp.throws(format($q$insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (%L,%L,%L,'Cee')$q$, a, c, g), 'row-level security'));
  perform pg_temp.check_('nickname: cannot write as another owner',
    pg_temp.throws(format($q$insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (%L,%L,%L,'Ali!')$q$, b, a, g), 'row-level security'));
  perform pg_temp.check_('nickname: owner reads it', (select count(*) = 1 from public.nicknames));
  perform pg_temp.act(b);
  perform pg_temp.check_('nickname: target cannot read it', (select count(*) = 0 from public.nicknames));

  -- push tokens
  perform pg_temp.act(a);
  insert into public.push_tokens (user_id, token) values (a, 'ExponentPushToken[aaa]');
  perform pg_temp.check_('push_tokens: cannot register a token for someone else',
    pg_temp.throws(format($q$insert into public.push_tokens (user_id, token) values (%L,'t')$q$, b), 'row-level security'));
  perform pg_temp.act(b);
  perform pg_temp.check_('push_tokens: others cannot read my tokens', (select count(*) = 0 from public.push_tokens));

  -- every table has RLS on
  perform pg_temp.act_admin();
  perform pg_temp.check_('meta: RLS enabled on every public table',
    (select count(*) = 0 from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity));
  perform pg_temp.check_('meta: realtime publishes checkins, habits, space_members',
    (select count(*) = 3 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
        and tablename in ('checkins','habits','space_members')));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
