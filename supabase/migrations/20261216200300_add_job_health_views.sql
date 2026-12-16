-- MA3-169: monitoring. Read them as postgres / with the Supabase MCP:
--   select * from private.job_health;        -- last run and failures per cron job
--   select * from private.job_queue_health;  -- open and dead items per queue
--   select jobname, schedule, active from cron.job;
create view private.job_health with (security_invoker = true) as
select
  r.job_name,
  max(r.started_at)                                              as last_run_at,
  (array_agg(r.status order by r.started_at desc))[1]            as last_status,
  (array_agg(r.error order by r.started_at desc))[1]             as last_error,
  count(*) filter (where r.started_at > now() - interval '24 hours')                       as runs_24h,
  count(*) filter (where r.started_at > now() - interval '24 hours' and r.status = 'failed') as failures_24h
from private.job_runs r
group by r.job_name;

create view private.job_queue_health with (security_invoker = true) as
select
  job,
  count(*) filter (where status = 'pending')    as pending,
  count(*) filter (where status = 'processing') as processing,
  count(*) filter (where status = 'dead')       as dead,
  min(run_at) filter (where status in ('pending', 'processing')) as oldest_open_run_at
from private.job_queue
group by job;

revoke all on private.job_health, private.job_queue_health from public, anon, authenticated;
