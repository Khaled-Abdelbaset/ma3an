-- MA3-24 tests: nicknames are per space and written only by their owner. In a group or personal
-- space only the owner reads them; in a COUPLE space the partner they are for reads them too
-- (QA #45). They are set through
-- set_space_nickname() (QA #29: the old upsert hit "permission denied" on every save).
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
 ('bbbbbbbb-0000-0000-0000-000000000002', 'b@test.local', '{"name":"Bassma"}', 'authenticated', 'authenticated'),
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated'),
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{"name":"Dee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  g1 uuid; g2 uuid; k uuid; code1 text; code2 text; codek text; res text; t1 timestamptz;
begin
  -- g1 = a, b, c   g2 = a, b   k = couple a, b   (d is in no space with anyone)
  perform pg_temp.act(a);
  g1 := (public.create_space('G1', 'group')).id;
  g2 := (public.create_space('G2', 'group')).id;
  select invite_code into code1 from public.spaces where id = g1;
  select invite_code into code2 from public.spaces where id = g2;
  k := (public.create_space('K', 'couple')).id;
  select invite_code into codek from public.spaces where id = k;
  perform pg_temp.act(b);
  perform public.join_space(code1);
  perform public.join_space(code2);
  perform public.join_space(codek);
  perform pg_temp.act(c);
  perform public.join_space(code1);
  perform pg_temp.act(d);
  perform public.create_space('D alone', 'personal');

  -- the QA #29 case: the first save, then an overwrite, both through the function
  perform pg_temp.act(a);
  res := public.set_space_nickname(g1, b, '  Habibti ');
  perform pg_temp.check_('set: first save returns the trimmed nickname', res = 'Habibti');
  perform public.set_space_nickname(g1, b, 'Habibti 2');
  perform pg_temp.check_('set: saving again overwrites the same row',
    (select count(*) = 1 and min(nickname) = 'Habibti 2' from public.nicknames where space_id = g1 and target_user_id = b));

  -- a different nickname for the same person in another space
  perform public.set_space_nickname(g2, b, 'Boss');
  perform pg_temp.check_('per space: same person, two spaces, two nicknames',
    (select count(*) = 2 from public.nicknames where owner_id = a and target_user_id = b));
  perform pg_temp.check_('per space: each space keeps its own text',
    (select nickname from public.nicknames where space_id = g1 and target_user_id = b) = 'Habibti 2'
    and (select nickname from public.nicknames where space_id = g2) = 'Boss');

  -- the plain table insert (what a client could do) also works for a member pair
  insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (a, c, g1, 'Cee-nick');
  perform pg_temp.check_('direct insert: a member pair in the space is allowed',
    (select count(*) = 1 from public.nicknames where target_user_id = c and space_id = g1));

  -- group spaces: the target reads nothing of what others call them
  perform pg_temp.act(b);
  perform pg_temp.check_('group: the target cannot read a nickname set for them',
    (select count(*) = 0 from public.nicknames where owner_id = a));

  -- QA #45, couple space: the partner reads what the other calls them, but cannot change it
  perform pg_temp.act(a);
  perform public.set_space_nickname(k, b, 'Amar');
  perform pg_temp.act(b);
  perform pg_temp.check_('couple: the partner reads the nickname set for them',
    (select nickname from public.nicknames where owner_id = a and target_user_id = b and space_id = k) = 'Amar');
  perform pg_temp.check_('couple: the partner reads only the couple row, not the group ones',
    (select count(*) = 1 from public.nicknames where owner_id = a));
  perform pg_temp.check_('couple: the partner sees when it was last set',
    (select updated_at is not null from public.nicknames where owner_id = a and space_id = k));
  perform pg_temp.check_('couple: the partner cannot overwrite it',
    pg_temp.affected(format($q$update public.nicknames set nickname = 'mine now' where owner_id = %L$q$, a)) = 0);
  perform pg_temp.check_('couple: the partner cannot delete it',
    pg_temp.affected(format($q$delete from public.nicknames where owner_id = %L$q$, a)) = 0);
  perform pg_temp.check_('couple: the partner cannot write a row as the setter',
    pg_temp.throws(format($q$insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (%L,%L,%L,'x')$q$, a, b, k), 'row-level security'));
  perform pg_temp.check_('couple: set_space_nickname only writes the caller''s own row',
    public.set_space_nickname(k, a, 'Qamar') = 'Qamar');
  perform pg_temp.act(a);
  perform pg_temp.check_('couple: both directions are visible to both partners',
    (select count(*) = 2 from public.nicknames where space_id = k));
  perform pg_temp.act_admin();
  perform pg_temp.check_('couple: the setter''s rows are unchanged',
    (select nickname = 'Amar' from public.nicknames where owner_id = a and target_user_id = b and space_id = k)
    and (select nickname = 'Habibti 2' from public.nicknames where owner_id = a and target_user_id = b and space_id = g1)
    and (select nickname = 'Boss' from public.nicknames where owner_id = a and target_user_id = b and space_id = g2));

  -- updated_at moves when the setter changes the text
  update public.nicknames set updated_at = now() - interval '1 day' where owner_id = a and space_id = k;
  select updated_at into t1 from public.nicknames where owner_id = a and space_id = k;
  perform pg_temp.act(a);
  perform public.set_space_nickname(k, b, 'Amar 2');
  perform pg_temp.act(b);
  perform pg_temp.check_('couple: a change moves updated_at forward',
    (select updated_at > t1 and nickname = 'Amar 2' from public.nicknames where owner_id = a and space_id = k));
  perform pg_temp.act_admin();

  -- privacy: a third member reads nothing, not even the nickname set for them in a group
  perform pg_temp.act(c);
  perform pg_temp.check_('privacy: a third member reads nothing', (select count(*) = 0 from public.nicknames));
  perform pg_temp.check_('privacy: a third member cannot overwrite it',
    pg_temp.affected(format($q$update public.nicknames set nickname = 'hack' where space_id = %L$q$, g1)) = 0);
  perform pg_temp.check_('privacy: a third member cannot delete it',
    pg_temp.affected(format($q$delete from public.nicknames where space_id = %L$q$, g1)) = 0);
  perform pg_temp.act_admin();
  perform pg_temp.check_('privacy: the third member changed nothing',
    (select nickname = 'Habibti 2' from public.nicknames where owner_id = a and target_user_id = b and space_id = g1));

  -- membership rules
  perform pg_temp.act(a);
  perform pg_temp.check_('rule: cannot nickname someone who is not in that space',
    pg_temp.throws(format($q$select public.set_space_nickname(%L,%L,'Dee')$q$, g1, d), 'row-level security'));
  perform pg_temp.check_('rule: c is in g1 but not in g2',
    pg_temp.throws(format($q$select public.set_space_nickname(%L,%L,'Cee')$q$, g2, c), 'row-level security'));
  perform pg_temp.act(d);
  perform pg_temp.check_('rule: a non-member cannot set one in a space they are not in',
    pg_temp.throws(format($q$select public.set_space_nickname(%L,%L,'x')$q$, g1, a), 'row-level security'));
  perform pg_temp.check_('rule: a non-member cannot insert directly either',
    pg_temp.throws(format($q$insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (%L,%L,%L,'x')$q$, d, a, g1), 'row-level security'));
  perform pg_temp.act(a);
  perform pg_temp.check_('rule: cannot write a row as another owner',
    pg_temp.throws(format($q$insert into public.nicknames (owner_id, target_user_id, space_id, nickname) values (%L,%L,%L,'x')$q$, b, a, g1), 'row-level security'));
  perform pg_temp.check_('rule: cannot nickname yourself',
    pg_temp.throws(format($q$select public.set_space_nickname(%L,%L,'me')$q$, g1, a), 'check constraint'));
  perform pg_temp.check_('rule: more than 40 characters is refused',
    pg_temp.throws(format($q$select public.set_space_nickname(%L,%L,%L)$q$, g1, b, repeat('x', 41)), 'check constraint'));

  -- the partner reads a couple nickname only while both are members of that space
  perform pg_temp.act_admin();
  delete from public.space_members where space_id = k and user_id = a;
  perform pg_temp.act(b);
  perform pg_temp.check_('leave: the partner cannot read it after the setter left',
    (select count(*) = 0 from public.nicknames where owner_id = a));
  perform pg_temp.act(a);

  -- clearing one space leaves the other alone
  res := public.set_space_nickname(g1, b, '   ');
  perform pg_temp.check_('clear: a blank text returns null', res is null);
  perform pg_temp.check_('clear: only that space lost its nickname',
    (select count(*) = 0 from public.nicknames where space_id = g1 and target_user_id = b)
    and (select count(*) = 1 from public.nicknames where space_id = g2 and target_user_id = b));

  -- the function is for signed-in users only
  perform pg_temp.act_admin();
  perform pg_temp.check_('grants: anon cannot execute set_space_nickname',
    not has_function_privilege('anon', 'public.set_space_nickname(uuid,uuid,text)', 'execute'));

  -- deleting a space removes its nicknames
  delete from public.spaces where id = g2;
  perform pg_temp.check_('cascade: deleting a space removes its nicknames',
    (select count(*) = 0 from public.nicknames where space_id = g2));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
