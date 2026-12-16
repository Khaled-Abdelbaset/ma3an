-- MA3-169: tables of the scheduled-jobs framework (docs/JOBS.md).
--  * job_runs  : one row per run of a cron job (success or failure) = the failure log.
--  * job_queue : generic due-queue. A feature enqueues work with run_at in the future; a cron
--                job asks "is anything due?" in SQL and only then calls an Edge Function.
-- Both live in the private schema (not exposed by the API); RLS is on with no policy and
-- clients have no privileges. Only the postgres role (cron) and service_role (via the
-- functions of the next migrations) touch them.
create table private.job_runs (
  id            bigint generated always as identity primary key,
  job_name      text not null,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  status        text not null default 'running' check (status in ('running', 'ok', 'failed')),
  rows_affected bigint,
  error         text
);
create index job_runs_job_started_idx on private.job_runs (job_name, started_at desc);

create table private.job_queue (
  id           uuid primary key default gen_random_uuid(),
  job          text not null,
  dedupe_key   text,
  payload      jsonb not null default '{}'::jsonb,
  run_at       timestamptz not null default now(),
  status       text not null default 'pending'
               check (status in ('pending', 'processing', 'done', 'dead')),
  attempts     integer not null default 0,
  max_attempts integer not null default 5 check (max_attempts between 1 and 20),
  claimed_at   timestamptz,
  finished_at  timestamptz,
  last_error   text,
  created_at   timestamptz not null default now(),
  -- the same logical item can be enqueued only once (null keys are never equal)
  unique (job, dedupe_key)
);
-- the "anything due?" check reads only open rows
create index job_queue_open_idx on private.job_queue (job, run_at)
  where status in ('pending', 'processing');

alter table private.job_runs enable row level security;
alter table private.job_queue enable row level security;
revoke all on private.job_runs, private.job_queue from public, anon, authenticated;
