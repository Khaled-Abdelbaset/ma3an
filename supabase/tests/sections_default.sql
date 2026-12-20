-- MA3-28 tests: sections.is_default. One transaction that ends in ROLLBACK; every row of the
-- final SELECT must be ok.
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
begin reset role; end $$;
create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{"full_name":"Ali"}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  sp public.spaces; def uuid; extra uuid;
begin
  perform pg_temp.act(a);
  sp := public.create_space('Sections', 'personal');
  perform pg_temp.act_admin();
  select id into def from public.sections where space_id = sp.id;
  perform pg_temp.check_('sections: a new space has one default section',
    (select count(*) = 1 and bool_and(is_default) from public.sections where space_id = sp.id));

  perform pg_temp.act(a);
  insert into public.sections (space_id, title, position) values (sp.id, 'Morning', 1) returning id into extra;
  perform pg_temp.check_('sections: a user-added section is not default',
    (select not is_default from public.sections where id = extra));
  perform pg_temp.check_('sections: a client cannot set is_default on insert',
    pg_temp.throws(format($q$insert into public.sections (space_id, title, position, is_default) values (%L, 'X', 2, true)$q$, sp.id), 'permission denied'));
  perform pg_temp.check_('sections: a client cannot update is_default',
    pg_temp.throws(format($q$update public.sections set is_default = true where id = %L$q$, extra), 'permission denied'));

  update public.sections set title = 'Wake up' where id = def;
  perform pg_temp.check_('sections: renaming the default makes it a normal section',
    (select not is_default and title = 'Wake up' from public.sections where id = def));

  perform pg_temp.act_admin();
  perform pg_temp.check_('sections: only one default per space (index)',
    pg_temp.throws(format($q$update public.sections set is_default = true where space_id = %L$q$, sp.id), 'sections_one_default_per_space'));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
