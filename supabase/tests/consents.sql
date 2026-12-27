-- MA3-172 tests: profile_consents, consent_log, set_consent() and private.has_consent().
-- One transaction that ends in ROLLBACK; every row of the final SELECT must be ok.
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
  c public.profile_consents;
begin
  perform pg_temp.act(a);
  perform pg_temp.check_('consent: a new account shares read receipts and nothing else',
    (select read_receipts and not presence_visible and not push_previews and not mood_sharing
       and not photo_sharing from public.profile_consents));
  perform pg_temp.check_('consent: the default is not logged as a choice',
    (select count(*) = 0 from public.consent_log));

  c := public.set_consent('mood_sharing', true);
  perform pg_temp.check_('consent: set_consent turns a flag on and returns the row',
    c.mood_sharing and not c.photo_sharing and not c.presence_visible
    and c.read_receipts and not c.push_previews);
  perform pg_temp.check_('consent: every other default is the most private option (off)',
    (select not presence_visible and not push_previews and not photo_sharing
       from public.profile_consents));
  perform pg_temp.check_('consent: the change wrote one log row',
    (select count(*) = 1 and bool_and(flag = 'mood_sharing' and value) from public.consent_log));

  perform public.set_consent('mood_sharing', true);
  perform pg_temp.check_('consent: setting the same value again logs nothing',
    (select count(*) = 1 from public.consent_log));

  perform public.set_consent('mood_sharing', false);
  perform pg_temp.check_('consent: turning it off logs a second row',
    (select count(*) = 2 from public.consent_log where flag = 'mood_sharing'));
  perform pg_temp.check_('consent: the log row says who and when',
    (select bool_and(user_id = a and changed_at is not null) from public.consent_log));

  perform pg_temp.check_('consent: an unknown flag is rejected',
    pg_temp.throws($q$select public.set_consent('location', true)$q$, 'invalid_input'));
  perform pg_temp.check_('consent: a column name smuggled in is rejected',
    pg_temp.throws($q$select public.set_consent('user_id', true)$q$, 'invalid_input'));
  perform pg_temp.check_('consent: a null value is rejected',
    pg_temp.throws($q$select public.set_consent('mood_sharing', null)$q$, 'invalid_input'));

  perform pg_temp.check_('consent: a client cannot write the table directly',
    pg_temp.throws($q$update public.profile_consents set photo_sharing = true$q$, 'permission denied'));
  perform pg_temp.check_('consent: a client cannot insert or edit the log',
    pg_temp.throws($q$insert into public.consent_log (user_id, flag, value) values ('aaaaaaaa-0000-0000-0000-000000000001', 'mood_sharing', true)$q$, 'permission denied')
    and pg_temp.throws($q$delete from public.consent_log$q$, 'permission denied'));

  perform public.set_consent('photo_sharing', true);
  perform pg_temp.act_admin();
  perform pg_temp.check_('consent: private.has_consent reads the flags (on, off, unknown, no row)',
    private.has_consent(a, 'photo_sharing')
    and not private.has_consent(a, 'mood_sharing')
    and not private.has_consent(a, 'nonsense')
    and not private.has_consent(b, 'photo_sharing'));

  perform pg_temp.act(b);
  perform pg_temp.check_('consent: another user sees none of my flags or log rows',
    (select count(*) = 1 and bool_and(user_id = b) from public.profile_consents)
    and (select count(*) = 0 from public.consent_log));
  perform pg_temp.check_('consent: nobody can call has_consent through the API',
    pg_temp.throws($q$select private.has_consent('aaaaaaaa-0000-0000-0000-000000000001', 'photo_sharing')$q$, 'permission denied'));

  perform pg_temp.act_admin();
  perform set_config('request.jwt.claims', '', true);
  perform pg_temp.check_('consent: without a signed-in user set_consent refuses',
    pg_temp.throws($q$select public.set_consent('mood_sharing', true)$q$, 'not_authenticated'));

  delete from auth.users where id = a;
  perform pg_temp.check_('consent: deleting the account removes flags and log',
    (select count(*) = 0 from public.profile_consents where user_id = a)
    and (select count(*) = 0 from public.consent_log where user_id = a));
end $$;

select pg_temp.act_admin();
select name, ok from results order by ok, name;
rollback;
