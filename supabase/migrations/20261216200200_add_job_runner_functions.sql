-- MA3-169: runner and queue functions. See docs/JOBS.md for the rules.
--
-- private.run_job   : runs one job function under a per-job lock and logs it in job_runs. An
--                     error is caught and logged, never raised, so cron stays healthy and the
--                     next tick retries naturally.
-- private.job_enqueue / dispatch_due / invoke_edge_function : timed work done by an Edge Function.
-- public.job_claim / job_complete / job_fail : the Edge Function's side (service_role only).

-- Runs p_fn() (a no-argument function returning the number of rows it handled) as job p_job.
create function private.run_job(p_job text, p_fn regproc)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_run  bigint;
  v_rows bigint;
begin
  -- a slow previous run still holds the lock: skip this tick instead of overlapping
  if not pg_try_advisory_xact_lock(hashtextextended('job:' || p_job, 0)) then
    return;
  end if;

  insert into private.job_runs (job_name) values (p_job) returning id into v_run;
  begin
    execute format('select %s()', p_fn) into v_rows;
    update private.job_runs
       set status = 'ok', finished_at = clock_timestamp(), rows_affected = v_rows
     where id = v_run;
  exception when others then
    -- the block's own changes are rolled back; the log row written before it survives
    update private.job_runs
       set status = 'failed', finished_at = clock_timestamp(), error = left(sqlerrm, 1000)
     where id = v_run;
    raise warning 'job % failed: %', p_job, sqlerrm;
  end;
end;
$$;

-- Adds one item. The same (job, dedupe_key) is stored once: calling again returns null.
create function private.job_enqueue(
  p_job text,
  p_payload jsonb default '{}'::jsonb,
  p_run_at timestamptz default now(),
  p_dedupe_key text default null,
  p_max_attempts integer default 5
)
returns uuid
language sql
set search_path = ''
as $$
  insert into private.job_queue (job, payload, run_at, dedupe_key, max_attempts)
  values (p_job, coalesce(p_payload, '{}'::jsonb), coalesce(p_run_at, now()), p_dedupe_key, p_max_attempts)
  on conflict (job, dedupe_key) do nothing
  returning id;
$$;

-- True when at least one item is due now (pending, or stuck in processing for over 10 minutes).
create function private.job_has_due(p_job text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from private.job_queue
     where job = p_job
       and run_at <= now()
       and (status = 'pending' or (status = 'processing' and claimed_at < now() - interval '10 minutes'))
  );
$$;

-- The project's public URL. Not a secret, but kept out of the code: Vault secret "project_url".
create function private.project_url()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'project_url' limit 1;
$$;

-- Calls an Edge Function through pg_net (asynchronous: returns the request id, never waits).
-- If a Vault secret "job_runner_secret" exists it is sent as the x-job-secret header so the
-- function can reject other callers. Functions called this way are deployed with verify_jwt off.
create function private.invoke_edge_function(p_function text, p_body jsonb default '{}'::jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url    text := private.project_url();
  v_secret text;
  v_headers jsonb := jsonb_build_object('Content-Type', 'application/json');
begin
  if v_url is null then
    raise exception 'project_url_not_configured';
  end if;
  select decrypted_secret into v_secret from vault.decrypted_secrets
   where name = 'job_runner_secret' limit 1;
  if v_secret is not null then
    v_headers := v_headers || jsonb_build_object('x-job-secret', v_secret);
  end if;
  return net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/' || p_function,
    body := p_body || jsonb_build_object('job', p_function),
    headers := v_headers,
    timeout_milliseconds := 5000
  );
end;
$$;

-- The per-minute check: calls the Edge Function only when something is due, so an idle queue
-- costs no function invocation. Returns the number of due items found (0 = no call made).
create function private.dispatch_due(p_job text, p_function text)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_due bigint;
begin
  select count(*) into v_due from private.job_queue
   where job = p_job and run_at <= now()
     and (status = 'pending' or (status = 'processing' and claimed_at < now() - interval '10 minutes'));
  if v_due > 0 then
    perform private.invoke_edge_function(p_function, jsonb_build_object('queue', p_job, 'due', v_due));
  end if;
  return v_due;
end;
$$;

-- Edge Function side. Claiming is atomic (FOR UPDATE SKIP LOCKED): two overlapping callers never
-- get the same item. Each claim counts one attempt; an item stuck in "processing" for 10 minutes
-- (function crashed) becomes claimable again, or dead once its attempts are used up.
create function public.job_claim(p_job text, p_limit integer default 20)
returns setof private.job_queue
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.job_queue
     set status = 'dead', finished_at = now(), last_error = coalesce(last_error, 'timed out')
   where job = p_job and status = 'processing'
     and claimed_at < now() - interval '10 minutes' and attempts >= max_attempts;

  return query
  with due as (
    select id from private.job_queue
     where job = p_job and run_at <= now()
       and (status = 'pending' or (status = 'processing' and claimed_at < now() - interval '10 minutes'))
     order by run_at
     limit least(greatest(p_limit, 1), 100)
     for update skip locked
  )
  update private.job_queue q
     set status = 'processing', attempts = q.attempts + 1, claimed_at = now()
    from due where q.id = due.id
  returning q.*;
end;
$$;

create function public.job_complete(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.job_queue
     set status = 'done', finished_at = now(), last_error = null
   where id = p_id and status = 'processing';
$$;

-- Retry later with exponential backoff (1, 2, 4 ... minutes, at most 1 hour); dead after
-- max_attempts. "dead" is the dead-letter marker: it is never claimed again and shows in job_health.
create function public.job_fail(p_id uuid, p_error text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.job_queue
     set last_error = left(p_error, 1000),
         status = case when attempts >= max_attempts then 'dead' else 'pending' end,
         finished_at = case when attempts >= max_attempts then now() else null end,
         run_at = case when attempts >= max_attempts then run_at
                       else now() + make_interval(secs => least(60 * power(2, attempts - 1), 3600)) end
   where id = p_id and status = 'processing';
$$;

-- Only cron (postgres) and the service role may call these; the app (anon/authenticated) never.
revoke all on function
  private.run_job(text, regproc),
  private.job_enqueue(text, jsonb, timestamptz, text, integer),
  private.job_has_due(text),
  private.project_url(),
  private.invoke_edge_function(text, jsonb),
  private.dispatch_due(text, text),
  public.job_claim(text, integer),
  public.job_complete(uuid),
  public.job_fail(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.job_claim(text, integer),
  public.job_complete(uuid),
  public.job_fail(uuid, text)
  to service_role;
