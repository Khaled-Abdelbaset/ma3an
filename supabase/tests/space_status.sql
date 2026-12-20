-- MA3-32 tests: a space's custom status. Any member may set and reset it; a non-member cannot;
-- the check constraints reject bad text, icons, tones and half-filled statuses.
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
 ('dddddddd-0000-0000-0000-000000000004', 'd@test.local', '{"name":"Dee"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  b constant uuid := 'bbbbbbbb-0000-0000-0000-000000000002';
  d constant uuid := 'dddddddd-0000-0000-0000-000000000004';
  g uuid; code text;
begin
  perform pg_temp.act(a);
  g := (public.create_space('Us', 'couple')).id;
  select invite_code into code from public.spaces where id = g;
  perform pg_temp.act(b);
  perform public.join_space(code);

  -- the owner sets it
  perform pg_temp.act(a);
  perform pg_temp.check_('owner sets a status',
    pg_temp.affected(format($q$update public.spaces set status_text='Date night', status_icon='heart', status_tone='couple' where id=%L$q$, g)) = 1);
  -- the other member (not owner) changes and resets it
  perform pg_temp.act(b);
  perform pg_temp.check_('another member sees it',
    (select status_text = 'Date night' from public.spaces where id = g));
  perform pg_temp.check_('another member sets a status',
    pg_temp.affected(format($q$update public.spaces set status_text='Rest day', status_icon='moon', status_tone=null where id=%L$q$, g)) = 1);
  perform pg_temp.check_('another member resets it',
    pg_temp.affected(format($q$update public.spaces set status_text=null, status_icon=null, status_tone=null where id=%L$q$, g)) = 1);
  -- a separate statement, so it sees the reset (one expression would use the older snapshot)
  perform pg_temp.check_('reset clears all three columns',
    (select status_text is null and status_icon is null and status_tone is null from public.spaces where id = g));

  -- a non-member changes nothing (RLS hides the row)
  perform pg_temp.act(d);
  perform pg_temp.check_('non-member cannot set a status',
    pg_temp.affected(format($q$update public.spaces set status_text='Hi', status_icon='star' where id=%L$q$, g)) = 0);

  -- constraints
  perform pg_temp.act(a);
  perform pg_temp.check_('empty text rejected',
    pg_temp.throws(format($q$update public.spaces set status_text='  ', status_icon='star' where id=%L$q$, g), 'spaces_status_text_length'));
  perform pg_temp.check_('41 characters rejected',
    pg_temp.throws(format($q$update public.spaces set status_text=%L, status_icon='star' where id=%L$q$, repeat('x', 41), g), 'spaces_status_text_length'));
  perform pg_temp.check_('40 characters accepted',
    pg_temp.affected(format($q$update public.spaces set status_text=%L, status_icon='star' where id=%L$q$, repeat('x', 40), g)) = 1);
  perform pg_temp.check_('unknown icon rejected',
    pg_temp.throws(format($q$update public.spaces set status_text='x', status_icon='skull' where id=%L$q$, g), 'spaces_status_icon_allowed'));
  perform pg_temp.check_('unknown tone rejected',
    pg_temp.throws(format($q$update public.spaces set status_text='x', status_icon='star', status_tone='red' where id=%L$q$, g), 'spaces_status_tone_allowed'));
  perform pg_temp.check_('text without icon rejected',
    pg_temp.throws(format($q$update public.spaces set status_text='x', status_icon=null where id=%L$q$, g), 'spaces_status_together'));
  perform pg_temp.check_('tone without status rejected',
    pg_temp.throws(format($q$update public.spaces set status_text=null, status_icon=null, status_tone='streak' where id=%L$q$, g), 'spaces_status_together'));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
