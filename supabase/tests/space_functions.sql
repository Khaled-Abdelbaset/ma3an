-- MA3-8 tests: space functions (create, join, renew, leave, remove) and
-- owner transfer. Same rules as rls_and_checkins.sql: one transaction that
-- ends in ROLLBACK; the final SELECT must show ok = true on every row.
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
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  sp public.spaces; cp public.spaces; gp public.spaces; pp public.spaces;
  old_code text; new_code text; extra uuid; i int;
begin
  -- create_space
  perform pg_temp.act(a);
  pp := public.create_space('  Mine ', 'personal');
  perform pg_temp.check_('create: personal has no code, 1 seat, owner a, title trimmed',
    pp.invite_code is null and pp.max_members = 1 and pp.owner_id = a and pp.title = 'Mine');
  cp := public.create_space('Us', 'couple');
  perform pg_temp.check_('create: couple has a 6-char code and 2 seats',
    cp.invite_code ~ '^[A-Z0-9]{6}$' and cp.max_members = 2);
  gp := public.create_space('Family', 'group');
  perform pg_temp.check_('create: group has 10 seats', gp.max_members = 10);
  perform pg_temp.check_('create: owner is a member with role owner',
    (select role = 'owner' from public.space_members where space_id = gp.id and user_id = a));
  perform pg_temp.check_('create: empty name rejected', pg_temp.throws($q$select public.create_space('  ', 'group')$q$, 'invalid_name'));
  perform pg_temp.check_('create: bad type rejected', pg_temp.throws($q$select public.create_space('x', 'team')$q$, 'invalid_type'));
  perform pg_temp.act_admin();
  perform set_config('request.jwt.claims', '', true);
  perform pg_temp.check_('create: not allowed without a signed-in user',
    pg_temp.throws($q$select public.create_space('x', 'group')$q$, 'not_authenticated'));

  -- join_space errors
  perform pg_temp.act(b);
  perform pg_temp.check_('join: wrong code -> invalid_code', pg_temp.throws($q$select public.join_space('ZZZZZZ')$q$, 'invalid_code'));
  perform pg_temp.check_('join: null code -> invalid_code', pg_temp.throws($q$select public.join_space(null)$q$, 'invalid_code'));
  sp := public.join_space(' ' || lower(cp.invite_code) || ' ');
  perform pg_temp.check_('join: code is case- and space-insensitive', sp.id = cp.id);
  perform pg_temp.check_('join: b is now a member (role member)',
    (select role = 'member' from public.space_members where space_id = cp.id and user_id = b));
  perform pg_temp.check_('join: already a member -> already_member',
    pg_temp.throws(format($q$select public.join_space(%L)$q$, cp.invite_code), 'already_member'));
  perform pg_temp.act(c);
  perform pg_temp.check_('join: couple is full at 2 -> space_full',
    pg_temp.throws(format($q$select public.join_space(%L)$q$, cp.invite_code), 'space_full'));
  -- a full space reports already_member before space_full for existing members
  perform pg_temp.act(a);
  perform pg_temp.check_('join: owner re-entering a full couple -> already_member',
    pg_temp.throws(format($q$select public.join_space(%L)$q$, cp.invite_code), 'already_member'));
  -- personal spaces have no code, so give one by hand to prove the guard
  perform pg_temp.act_admin();
  update public.spaces set invite_code = 'PERSNL' where id = pp.id;
  perform pg_temp.act(b);
  perform pg_temp.check_('join: personal space -> personal_space',
    pg_temp.throws($q$select public.join_space('PERSNL')$q$, 'personal_space'));
  perform pg_temp.act_admin();
  update public.spaces set invite_code = null where id = pp.id;

  -- group fills to 10
  perform pg_temp.act_admin();
  for i in 1..8 loop
    extra := gen_random_uuid();
    insert into auth.users (id, email, aud, role) values (extra, 'x' || i || '@test.local', 'authenticated', 'authenticated');
    perform pg_temp.act(extra);
    perform public.join_space(gp.invite_code);
    perform pg_temp.act_admin();
  end loop;
  perform pg_temp.check_('join: group holds 9 after 8 joins', (select count(*) = 9 from public.space_members where space_id = gp.id));
  perform pg_temp.act(b);
  perform public.join_space(gp.invite_code);
  perform pg_temp.check_('join: group takes its 10th member', (select count(*) = 10 from public.space_members where space_id = gp.id));
  perform pg_temp.act(c);
  perform pg_temp.check_('join: group of 10 is full -> space_full',
    pg_temp.throws(format($q$select public.join_space(%L)$q$, gp.invite_code), 'space_full'));

  -- renew_invite_code
  perform pg_temp.act(b);
  perform pg_temp.check_('renew: non-owner -> not_owner',
    pg_temp.throws(format($q$select public.renew_invite_code(%L)$q$, gp.id), 'not_owner'));
  perform pg_temp.act(c);
  perform pg_temp.check_('renew: outsider -> not_owner',
    pg_temp.throws(format($q$select public.renew_invite_code(%L)$q$, gp.id), 'not_owner'));
  perform pg_temp.act(a);
  perform pg_temp.check_('renew: personal space -> personal_space',
    pg_temp.throws(format($q$select public.renew_invite_code(%L)$q$, pp.id), 'personal_space'));
  old_code := gp.invite_code;
  new_code := public.renew_invite_code(gp.id);
  perform pg_temp.check_('renew: new code differs and is 6 chars', new_code <> old_code and new_code ~ '^[A-Z0-9]{6}$');
  -- make a seat free so only the code can be the reason for failure
  perform public.remove_member(gp.id, b);
  perform pg_temp.act(c);
  perform pg_temp.check_('renew: old code stops working',
    pg_temp.throws(format($q$select public.join_space(%L)$q$, old_code), 'invalid_code'));
  perform pg_temp.check_('renew: new code works', (public.join_space(new_code)).id = gp.id);

  -- remove_member (owner only)
  perform pg_temp.act(c);
  perform pg_temp.check_('remove: non-owner -> not_owner',
    pg_temp.throws(format($q$select public.remove_member(%L, %L)$q$, gp.id, a), 'not_owner'));
  perform pg_temp.act(a);
  perform pg_temp.check_('remove: owner cannot remove self', pg_temp.throws(format($q$select public.remove_member(%L, %L)$q$, gp.id, a), 'cannot_remove_self'));
  perform pg_temp.check_('remove: removing a non-member -> not_member',
    pg_temp.throws(format($q$select public.remove_member(%L, %L)$q$, gp.id, d), 'not_member'));
  perform pg_temp.check_('remove: b (removed earlier) is no longer a member',
    (select count(*) = 0 from public.space_members where space_id = gp.id and user_id = b));
  perform pg_temp.act(b);
  perform pg_temp.check_('remove: removed member loses access at once', (select count(*) = 0 from public.spaces where id = gp.id));

  -- leave_space + owner transfer. Make joined_at deterministic: c is earliest after a.
  perform pg_temp.act_admin();
  update public.space_members set joined_at = now() - interval '10 days' where space_id = gp.id and user_id = a;
  update public.space_members set joined_at = now() - interval '5 days'  where space_id = gp.id and user_id = c;
  update public.space_members set joined_at = now() - interval '1 day'
    where space_id = gp.id and user_id not in (a, c);
  perform pg_temp.act(a);
  perform pg_temp.check_('leave: non-member -> not_member', pg_temp.throws($q$select public.leave_space(gen_random_uuid())$q$, 'not_member'));
  perform public.leave_space(gp.id);
  perform pg_temp.act_admin();
  perform pg_temp.check_('leave: owner left, earliest joiner (c) becomes owner',
    (select owner_id = c from public.spaces where id = gp.id)
    and (select role = 'owner' from public.space_members where space_id = gp.id and user_id = c));
  perform pg_temp.check_('leave: exactly one owner remains',
    (select count(*) = 1 from public.space_members where space_id = gp.id and role = 'owner'));
  perform pg_temp.check_('leave: a is gone from the group',
    (select count(*) = 0 from public.space_members where space_id = gp.id and user_id = a));
  -- couple: owner a leaves, b becomes owner
  perform pg_temp.act(a);
  perform public.leave_space(cp.id);
  perform pg_temp.act_admin();
  perform pg_temp.check_('leave: couple owner left, partner b becomes owner',
    (select owner_id = b from public.spaces where id = cp.id));
  -- a plain member leaving does not change the owner
  perform pg_temp.act(c);
  perform pg_temp.check_('leave: space still readable by new owner', (select count(*) = 1 from public.spaces where id = gp.id));
  perform pg_temp.act_admin();
  update public.space_members set joined_at = now() - interval '2 days' where space_id = gp.id and user_id not in (c);
  perform pg_temp.act((select user_id from public.space_members where space_id = gp.id and user_id <> c limit 1));
  perform public.leave_space(gp.id);
  perform pg_temp.act_admin();
  perform pg_temp.check_('leave: member leaving keeps the owner', (select owner_id = c from public.spaces where id = gp.id));
  -- last member leaving deletes the space (personal too)
  perform pg_temp.act(a);
  perform public.leave_space(pp.id);
  perform pg_temp.act_admin();
  perform pg_temp.check_('leave: last member leaving deletes the space', (select count(*) = 0 from public.spaces where id = pp.id));
end $$;

-- MA3-22: deleting a whole space is a plain DELETE limited to the owner by RLS
do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  gp public.spaces; other public.spaces;
begin
  perform pg_temp.act(a);
  gp := public.create_space('Delete me', 'group');
  other := public.create_space('Keep me', 'group');
  perform pg_temp.act(b);
  perform public.join_space(gp.invite_code);
  perform pg_temp.act(c);
  perform pg_temp.check_('delete space: a stranger deletes nothing',
    pg_temp.affected(format('delete from public.spaces where id = %L', gp.id)) = 0);
  perform pg_temp.act(b);
  perform pg_temp.check_('delete space: a non-owner member deletes nothing',
    pg_temp.affected(format('delete from public.spaces where id = %L', gp.id)) = 0);
  perform pg_temp.act(a);
  perform pg_temp.check_('delete space: the owner deletes it',
    pg_temp.affected(format('delete from public.spaces where id = %L', gp.id)) = 1);
  perform pg_temp.act_admin();
  perform pg_temp.check_('delete space: members rows are gone',
    (select count(*) = 0 from public.space_members where space_id = gp.id));
  perform pg_temp.check_('delete space: another space of the owner stays',
    (select count(*) = 1 from public.spaces where id = other.id));
  perform pg_temp.check_('delete space: the accounts stay',
    (select count(*) = 2 from public.profiles where id in (a, b)));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
