-- MA3-169: the first jobs on the framework, both harmless housekeeping.
--  * habit_push_log: the new-habit push only fires for a habit created in the last two minutes,
--    so log rows older than 30 days can never matter again.
--  * job tables: keep the failure log and finished queue items for 30 days.
create function private.cleanup_habit_push_log()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_rows bigint;
begin
  delete from public.habit_push_log where sent_at < now() - interval '30 days';
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

create function private.cleanup_job_tables()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_runs  bigint;
  v_queue bigint;
begin
  delete from private.job_runs where started_at < now() - interval '30 days';
  get diagnostics v_runs = row_count;
  delete from private.job_queue
   where status in ('done', 'dead') and finished_at < now() - interval '30 days';
  get diagnostics v_queue = row_count;
  return v_runs + v_queue;
end;
$$;

revoke all on function private.cleanup_habit_push_log(), private.cleanup_job_tables()
  from public, anon, authenticated;

-- daily, UTC. cron.schedule with an existing name replaces it, so this file is re-runnable.
select cron.schedule('cleanup_habit_push_log', '15 3 * * *',
  $$select private.run_job('cleanup_habit_push_log', 'private.cleanup_habit_push_log'::regproc)$$);
select cron.schedule('cleanup_job_tables', '30 3 * * *',
  $$select private.run_job('cleanup_job_tables', 'private.cleanup_job_tables'::regproc)$$);
