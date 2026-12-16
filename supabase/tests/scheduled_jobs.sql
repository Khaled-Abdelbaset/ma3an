-- MA3-169 tests: scheduled-jobs framework (run_job, queue, retry, dead letter, cleanup job).
-- Same rules as the other test files: one transaction ending in ROLLBACK (also undoes the
-- test rows and the deleted log rows); the final SELECT must show ok = true on every row.
-- Run as postgres (the Supabase MCP execute_sql does).
begin;

create temp table results (name text, ok boolean);
grant all on results to public;

create function pg_temp.check_(p_name text, p_ok boolean) returns void
language sql as $$ insert into pg_temp.results values (p_name, coalesce(p_ok, false)); $$;

create function pg_temp.throws(p_sql text, p_expected text) returns boolean
language plpgsql as $$
begin
  execute p_sql;
  return false;
exception when others then
  return position(p_expected in sqlerrm) > 0;
end $$;

-- two job bodies for run_job: one fine, one failing
create function pg_temp.job_ok() returns bigint language sql as $$ select 7::bigint $$;
create function pg_temp.job_boom() returns bigint language plpgsql as $$
begin raise exception 'boom'; end $$;

insert into auth.users (id, email, raw_user_meta_data, aud, role) values
 ('aaaaaaaa-0000-0000-0000-000000000001', 'a@test.local', '{}', 'authenticated', 'authenticated');

do $$
declare
  a constant uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  q1 uuid; q2 uuid; q3 uuid; q4 uuid;
  s uuid; sec uuid; h_old uuid; h_new uuid;
  r private.job_queue;
  n bigint;
begin
  -- run_job: success is logged with the row count
  perform private.run_job('t_ok', 'pg_temp.job_ok'::regproc);
  perform pg_temp.check_('run_job: success logged as ok with rows_affected',
    (select status = 'ok' and rows_affected = 7 and finished_at is not null
       from private.job_runs where job_name = 't_ok'));

  -- run_job: a failing job is logged as failed and does not raise
  perform private.run_job('t_boom', 'pg_temp.job_boom'::regproc);
  perform pg_temp.check_('run_job: failure logged with the error, not raised',
    (select status = 'failed' and error like '%boom%' from private.job_runs where job_name = 't_boom'));
  perform pg_temp.check_('job_health: shows last status and failure count',
    (select last_status = 'failed' and failures_24h = 1 from private.job_health where job_name = 't_boom'));

  -- queue: dedupe, future items not due
  q1 := private.job_enqueue('t_q', '{"n":1}', now() - interval '1 minute', 'k1');
  perform pg_temp.check_('enqueue: same dedupe key stored once',
    private.job_enqueue('t_q', '{"n":1}', now(), 'k1') is null);
  q2 := private.job_enqueue('t_q', '{"n":2}', now() + interval '1 hour', 'k2');
  perform pg_temp.check_('enqueue: future item is not due, due item is',
    private.job_has_due('t_q') and (select count(*) = 1 from public.job_claim('t_q', 10)));

  -- claim: an item is claimed once
  perform pg_temp.check_('claim: second claim gets nothing (claimed once)',
    (select count(*) = 0 from public.job_claim('t_q', 10)));
  perform pg_temp.check_('claim: attempts counted',
    (select attempts = 1 and status = 'processing' from private.job_queue where id = q1));

  -- complete
  perform public.job_complete(q1);
  perform pg_temp.check_('complete: item is done', (select status = 'done' from private.job_queue where id = q1));

  -- fail: backoff then dead letter after max_attempts
  q3 := private.job_enqueue('t_f', '{}', now() - interval '1 minute', 'f1', 2);
  perform public.job_claim('t_f', 1);
  perform public.job_fail(q3, 'first');
  perform pg_temp.check_('fail: back to pending with a later run_at',
    (select status = 'pending' and run_at > now() and last_error = 'first' from private.job_queue where id = q3));
  update private.job_queue set run_at = now() - interval '1 second' where id = q3;
  perform public.job_claim('t_f', 1);
  perform public.job_fail(q3, 'second');
  perform pg_temp.check_('fail: dead after max_attempts',
    (select status = 'dead' and finished_at is not null from private.job_queue where id = q3));
  perform pg_temp.check_('dead items are never claimed again',
    (select count(*) = 0 from public.job_claim('t_f', 10)));
  perform pg_temp.check_('job_queue_health: counts the dead item',
    (select dead = 1 from private.job_queue_health where job = 't_f'));

  -- stale processing item (function crashed) is claimable again
  q4 := private.job_enqueue('t_s', '{}', now() - interval '1 hour', 's1');
  perform public.job_claim('t_s', 1);
  update private.job_queue set claimed_at = now() - interval '11 minutes' where id = q4;
  perform pg_temp.check_('stale: processing item over 10 minutes is claimed again',
    (select count(*) = 1 from public.job_claim('t_s', 1)));

  -- dispatch: nothing due = no call and no error even without a project URL
  perform pg_temp.check_('dispatch: empty queue makes no call',
    private.dispatch_due('t_none', 'some-function') = 0);
  perform pg_temp.check_('dispatch: due item without project_url raises a clear error',
    private.job_enqueue('t_d', '{}', now(), 'd1') is not null
    and (pg_temp.throws($q$select private.dispatch_due('t_d', 'some-function')$q$, 'project_url_not_configured')
         or private.project_url() is not null));

  -- cleanup job: only habit_push_log rows older than 30 days go
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select (public.create_space('S', 'personal')).id into s;
  select id into sec from public.sections where space_id = s;
  insert into public.habits (space_id, section_id, title, kind, target, created_by)
    values (s, sec, 'old', 'check', 1, a) returning id into h_old;
  insert into public.habits (space_id, section_id, title, kind, target, created_by)
    values (s, sec, 'new', 'check', 1, a) returning id into h_new;
  delete from public.habit_push_log;
  insert into public.habit_push_log (habit_id, sent_at) values
    (h_old, now() - interval '31 days'), (h_new, now() - interval '29 days');
  n := private.cleanup_habit_push_log();
  perform pg_temp.check_('cleanup: deletes only the row older than 30 days',
    n = 1 and (select count(*) = 1 and min(habit_id::text) = h_new::text from public.habit_push_log));

  -- cleanup of the job tables keeps recent items
  perform pg_temp.check_('cleanup_job_tables: keeps recent rows',
    private.cleanup_job_tables() = 0);

  -- cron registration
  perform pg_temp.check_('cron: both cleanup jobs scheduled and active',
    (select count(*) = 2 from cron.job
      where jobname in ('cleanup_habit_push_log', 'cleanup_job_tables') and active));
end $$;

-- privileges: the app roles cannot run any of it, the service role can claim
select pg_temp.check_('privileges: anon cannot execute job_claim',
  not has_function_privilege('anon', 'public.job_claim(text,integer)', 'execute'));
select pg_temp.check_('privileges: authenticated cannot execute job_claim, job_complete, job_fail',
  not has_function_privilege('authenticated', 'public.job_claim(text,integer)', 'execute')
  and not has_function_privilege('authenticated', 'public.job_complete(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.job_fail(uuid,text)', 'execute'));
select pg_temp.check_('privileges: service_role can execute job_claim',
  has_function_privilege('service_role', 'public.job_claim(text,integer)', 'execute'));
select pg_temp.check_('privileges: authenticated cannot run run_job or dispatch_due',
  not has_function_privilege('authenticated', 'private.run_job(text,regproc)', 'execute')
  and not has_function_privilege('authenticated', 'private.dispatch_due(text,text)', 'execute'));
select pg_temp.check_('rls: job_runs and job_queue have RLS on and no client privileges',
  (select bool_and(c.relrowsecurity) from pg_class c where c.oid in ('private.job_runs'::regclass, 'private.job_queue'::regclass))
  and not has_table_privilege('authenticated', 'private.job_runs', 'select')
  and not has_table_privilege('authenticated', 'private.job_queue', 'select'));

select name, ok from results order by ok, name;
rollback;
