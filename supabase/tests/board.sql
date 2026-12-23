-- MA3-322 tests: the shared board. Only the two partners of a couple space read it, every write
-- goes through a function, either partner may erase anything, a retry cannot bring an erased
-- stroke back, the limits hold, and a new partner sees an empty board.
-- One transaction that ends in ROLLBACK; every row of the final SELECT must be ok = true.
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
 ('cccccccc-0000-0000-0000-000000000003', 'c@test.local', '{"name":"Cee"}', 'authenticated', 'authenticated'),
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{"name":"Dee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  c constant uuid := 'cccccccc-0000-0000-0000-000000000003';
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  s1 constant uuid := '11111111-0000-0000-0000-000000000001';
  s2 constant uuid := '22222222-0000-0000-0000-000000000002';
  k uuid; g uuid; alone uuid; codek text; codeg text;
  r public.board_strokes;
  draw constant text := 'select public.draw_stroke(%L, %L, 0::smallint, %L::smallint[])';
begin
  -- k = couple a, b   g = group a, b, c   alone = couple with only d
  perform pg_temp.act(a);
  k := (public.create_space('K', 'couple')).id;
  g := (public.create_space('G', 'group')).id;
  select invite_code into codek from public.spaces where id = k;
  select invite_code into codeg from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_space(codek);
  perform public.join_space(codeg);
  perform pg_temp.act(c);
  perform public.join_space(codeg);
  perform pg_temp.act(d);
  alone := (public.create_space('Alone', 'couple')).id;

  perform pg_temp.act(a);
  r := public.draw_stroke(k, s1, 1::smallint, '{10,20,30,40}');
  perform pg_temp.check_('draw: stored as mine', r.author_id = a and r.points = '{10,20,30,40}');
  r := public.draw_stroke(k, s1, 1::smallint, '{10,20,30,40}');
  perform pg_temp.check_('draw: a retry adds nothing',
    (select count(*) = 1 from public.board_strokes where space_id = k));

  perform pg_temp.check_('bad: odd number of values', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,2,3}'), 'invalid_input'));
  perform pg_temp.check_('bad: empty', pg_temp.throws(format(draw, k, gen_random_uuid(), '{}'), 'invalid_input'));
  perform pg_temp.check_('bad: off the board', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,1901}'), 'invalid_input'));
  perform pg_temp.check_('bad: negative', pg_temp.throws(format(draw, k, gen_random_uuid(), '{-1,1}'), 'invalid_input'));
  perform pg_temp.check_('bad: null value', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,null}'), 'invalid_input'));
  perform pg_temp.check_('bad: unknown colour', pg_temp.throws(
    format('select public.draw_stroke(%L, gen_random_uuid(), 9::smallint, ''{1,1}'')', k), 'invalid_input'));

  perform pg_temp.check_('direct: no insert', pg_temp.throws(format(
    'insert into public.board_strokes (id, space_id, author_id, color, points) values (gen_random_uuid(), %L, %L, 0, ''{1,1}'')', k, a), 'permission denied'));
  perform pg_temp.check_('direct: no update', pg_temp.throws('update public.board_strokes set color = 2', 'permission denied'));
  perform pg_temp.check_('direct: no delete', pg_temp.throws('delete from public.board_strokes', 'permission denied'));

  perform pg_temp.act(b);
  perform pg_temp.check_('partner: sees the stroke',
    (select count(*) = 1 from public.board_strokes where space_id = k));
  perform pg_temp.check_('partner: cannot redraw my id', pg_temp.throws(format(draw, k, s1, '{1,1}'), 'invalid_input'));
  perform public.draw_stroke(k, s2, 2::smallint, '{5,5}');

  perform pg_temp.act(c);
  perform pg_temp.check_('outsider: reads nothing',
    (select count(*) = 0 from public.board_strokes where space_id = k));
  perform pg_temp.check_('outsider: cannot draw', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,1}'), 'not_member'));
  perform pg_temp.check_('outsider: cannot erase', pg_temp.throws(
    format('select public.erase_strokes(%L, array[%L]::uuid[])', k, s1), 'not_member'));
  perform pg_temp.check_('group: has no board', pg_temp.throws(format(draw, g, gen_random_uuid(), '{1,1}'), 'not_couple'));

  perform pg_temp.act(d);
  perform pg_temp.check_('alone: cannot draw', pg_temp.throws(format(draw, alone, gen_random_uuid(), '{1,1}'), 'no_partner'));
  perform pg_temp.check_('other space: cannot erase by naming my own board',
    (select count(*) = 0 from public.erase_strokes(alone, array[s1])));

  -- either partner erases anything
  perform pg_temp.act(b);
  perform pg_temp.check_('erase: the partner erases my stroke',
    (select count(*) = 1 from public.erase_strokes(k, array[s1])));
  perform pg_temp.check_('erase: a repeat does nothing',
    (select count(*) = 0 from public.erase_strokes(k, array[s1, gen_random_uuid()])));
  perform pg_temp.act(a);
  perform pg_temp.check_('erase: the tombstone has no points',
    (select erased_at is not null and points is null from public.board_strokes where id = s1));
  r := public.draw_stroke(k, s1, 1::smallint, '{10,20}');
  perform pg_temp.check_('erase: a late retry does not bring it back', r.erased_at is not null);

  -- pens, the eraser and drawing order
  perform pg_temp.act(a);
  r := public.draw_stroke(k, gen_random_uuid(), 0::smallint, '{1,1900}', 'glow', 4::smallint, 16777215);
  perform pg_temp.check_('style: pen, size and colour are stored',
    r.tool = 'glow' and r.size = 4 and r.rgb = 16777215);
  r := public.draw_stroke(k, gen_random_uuid(), 0::smallint, '{1,1}', 'eraser', 2::smallint);
  perform pg_temp.check_('style: an eraser is a stroke of its own', r.tool = 'eraser');
  perform pg_temp.check_('style: unknown pen', pg_temp.throws(format(
    'select public.draw_stroke(%L, gen_random_uuid(), 0::smallint, ''{1,1}'', ''spray'')', k), 'invalid_input'));
  perform pg_temp.check_('style: unknown size', pg_temp.throws(format(
    'select public.draw_stroke(%L, gen_random_uuid(), 0::smallint, ''{1,1}'', ''pen'', 5::smallint)', k), 'invalid_input'));
  perform pg_temp.check_('style: colour out of range', pg_temp.throws(format(
    'select public.draw_stroke(%L, gen_random_uuid(), 0::smallint, ''{1,1}'', ''pen'', 1::smallint, 16777216)', k), 'invalid_input'));
  r := public.draw_stroke(k, gen_random_uuid(), 0::smallint, '{1,1}', p_age_ms => 2000000000);
  perform pg_temp.check_('late: never older than the board',
    r.created_at >= (select max(joined_at) from public.space_members where space_id = k)
    and r.saved_at >= r.created_at);
  -- a board that existed before today, to see the age being applied
  reset role;
  update public.space_members set joined_at = joined_at - interval '1 hour' where space_id = k;
  perform pg_temp.act(a);
  r := public.draw_stroke(k, gen_random_uuid(), 0::smallint, '{1,1}', p_age_ms => 60000);
  perform pg_temp.check_('late: keeps its place in the drawing order',
    r.created_at between r.saved_at - interval '61 seconds' and r.saved_at - interval '59 seconds');

  -- limits
  reset role;
  insert into public.board_strokes (id, space_id, author_id, color, points)
  select gen_random_uuid(), k, a, 0, '{1,1}' from generate_series(1, 150);
  perform pg_temp.act(a);
  perform pg_temp.check_('rate: limited after 150 a minute', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,1}'), 'rate_limited'));
  reset role;
  insert into public.board_strokes (id, space_id, author_id, color, points)
  select gen_random_uuid(), k, a, 0, '{1,1}' from generate_series(1, 1850);
  perform pg_temp.act(b);
  perform pg_temp.check_('full: 2000 strokes at most', pg_temp.throws(format(draw, k, gen_random_uuid(), '{1,1}'), 'board_full'));

  -- b leaves, c takes the seat: the board is empty for both
  perform public.leave_space(k);
  perform pg_temp.check_('leave: no read after leaving',
    (select count(*) = 0 from public.board_strokes where space_id = k));
  perform pg_temp.act(c);
  perform public.join_space(codek);
  reset role;
  -- the whole test is one transaction, so give the newcomer a real join time
  update public.space_members set joined_at = clock_timestamp() where space_id = k and user_id = c;
  perform pg_temp.act(c);
  perform pg_temp.check_('new partner: sees an empty board',
    (select count(*) = 0 from public.board_strokes where space_id = k));
  perform pg_temp.check_('new partner: cannot erase old strokes',
    (select count(*) = 0 from public.erase_strokes(k, array[s2])));
  perform pg_temp.act(a);
  perform pg_temp.check_('new partner: both see the same board',
    (select count(*) = 0 from public.board_strokes where space_id = k));

  reset role;
  delete from auth.users where id = a;
  perform pg_temp.check_('deletion: a deleted account takes its strokes',
    not exists (select 1 from public.board_strokes where author_id = a));
end $$;

reset role;

select pg_temp.check_('schema: RLS on board_strokes',
  (select relrowsecurity from pg_class where oid = 'public.board_strokes'::regclass));
select pg_temp.check_('schema: board_strokes is in Realtime',
  exists (select 1 from pg_publication_tables
   where pubname = 'supabase_realtime' and tablename = 'board_strokes'));
select pg_temp.check_('grants: anon has nothing',
  not has_function_privilege('anon', 'public.draw_stroke(uuid, uuid, smallint, smallint[], text, smallint, integer, integer)', 'execute')
  and not has_function_privilege('anon', 'public.erase_strokes(uuid, uuid[])', 'execute')
  and not has_table_privilege('anon', 'public.board_strokes', 'select'));

select name, ok from results order by ok, name;
rollback;
