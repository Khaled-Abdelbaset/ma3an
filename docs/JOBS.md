# Scheduled jobs (MA3-169, X6)

One safe pattern for timed server-side work: housekeeping, scheduled messages, letters that unlock later, weekly recaps. Everything runs inside Supabase Free: `pg_cron` (installed by migration `enable_pg_cron`, verified available on this project) and `pg_net` (already installed). No new service, no secret in the repo.

## Two kinds of job

| Kind | Use it when | How |
| --- | --- | --- |
| **SQL job** | The work is plain SQL (delete expired rows, build a summary). | `cron.schedule` runs `private.run_job(name, function)`. |
| **Queue job** | The work needs an Edge Function (send a push, call Expo). | Items go in `private.job_queue` with a `run_at`. A cron job each minute asks SQL "is anything due?" and calls the Edge Function **only when something is**, so an idle queue costs zero invocations. |

## Pieces (all in `supabase/migrations/2026121620*`)

| Object | What it is |
| --- | --- |
| `private.run_job(p_job, p_fn regproc)` | Runs `p_fn()` (no arguments, returns `bigint` = rows handled) under a per-job advisory lock. Writes a row in `job_runs` (`ok` or `failed` with the error text). Errors are caught and logged, never raised, so cron stays healthy and the next tick retries. A run that starts while the previous one still holds the lock is skipped. |
| `private.job_runs` | The run and failure log. Pruned after 30 days. |
| `private.job_queue` | Generic due-queue: `job`, `payload`, `run_at`, `status` (`pending`, `processing`, `done`, `dead`), `attempts`, `max_attempts` (default 5), `last_error`, `dedupe_key`. |
| `private.job_enqueue(job, payload, run_at, dedupe_key, max_attempts)` | Adds an item. The same `(job, dedupe_key)` is stored once (returns null the second time). |
| `private.job_has_due(job)` | True when an item is due. |
| `private.dispatch_due(job, function)` | Counts due items; if any, calls the Edge Function through `pg_net`; returns the count. |
| `private.invoke_edge_function(function, body)` | The `pg_net` call. Reads the URL from Vault. Asynchronous, never waits. |
| `public.job_claim(job, limit)`, `job_complete(id)`, `job_fail(id, error)` | The Edge Function's side. **`service_role` only** (revoked from `anon`, `authenticated`, `public`). |
| `private.job_health`, `private.job_queue_health` | Monitoring views (below). |

## Rules

**Idempotency.** An item is claimed once: `job_claim` uses `FOR UPDATE SKIP LOCKED` and moves it to `processing`, so two overlapping function runs never get the same item. Enqueueing is idempotent through `dedupe_key` (use a stable key such as the message id). The Edge Function must still be safe to run twice for one item (a claim that crashed after sending is retried after 10 minutes): record "sent" in your own table first, as `habit_push_log` does.

**Retry.** A failed item (`job_fail`) goes back to `pending` with backoff 1, 2, 4 ... minutes (at most 1 hour). A claim stuck in `processing` for more than 10 minutes (function crashed or timed out) is claimable again. Each claim counts one attempt.

**Dead letter.** When `attempts` reaches `max_attempts` the item becomes `dead`: never claimed again, kept 30 days for inspection, visible in `job_queue_health`. A dead item is a bug to look at, not something to retry blindly.

**Cron limits to respect.** Schedules are UTC (`cron.timezone = GMT`). Keep each job to seconds; this project allows 32 concurrent jobs but the free database is small. One minute is the finest practical granularity.

**Free-tier cost.** A SQL job costs only database time. A queue job costs Edge Function invocations only for minutes where something is due. Record rows, bytes and invocations in the PR of every feature that adds a job.

## Adding a SQL job

1. A migration creates `private.<thing>()` returning `bigint`, with `set search_path = ''`, `revoke all ... from public, anon, authenticated`.
2. In the same migration schedule it (re-running replaces the job of the same name):

```sql
select cron.schedule('my_job', '15 3 * * *',
  $$select private.run_job('my_job', 'private.my_function'::regproc)$$);
```

3. Add checks to `supabase/tests/scheduled_jobs.sql` or a new test file. To stop a job: `select cron.unschedule('my_job');` in a new migration.

Examples already live: `cleanup_habit_push_log` (daily 03:15 UTC, deletes `habit_push_log` rows older than 30 days; safe because the push only fires for habits created in the last two minutes) and `cleanup_job_tables` (daily 03:30 UTC, prunes `job_runs` and finished queue items after 30 days).

`deliver_scheduled_messages` (every minute, MS7) inserts due scheduled messages; its command has a `where exists` so an idle minute writes no `job_runs` row. `cleanup_scheduled_history` (daily 03:45 UTC) prunes the rate-limit log after a day and `cron.job_run_details` after 7 days.

## Adding a queue job (needs an Edge Function)

1. Enqueue from SQL: `select private.job_enqueue('scheduled_messages', jsonb_build_object('id', m.id), m.send_at, m.id::text);`
2. A dispatcher function plus schedule:

```sql
create function private.dispatch_scheduled_messages() returns bigint
language sql set search_path = '' as
$$ select private.dispatch_due('scheduled_messages', 'process-scheduled-messages') $$;
select cron.schedule('dispatch_scheduled_messages', '* * * * *',
  $$select private.run_job('dispatch_scheduled_messages', 'private.dispatch_scheduled_messages'::regproc)$$);
```

3. The Edge Function (deployed with `--no-verify-jwt`, like `notify-new-habit`) must first check the `x-job-secret` header against its `JOB_RUNNER_SECRET` environment value (see Secrets), then with the service-role client: `rpc('job_claim', { p_job, p_limit: 20 })`, do the work for each row, then `rpc('job_complete', { p_id })` or `rpc('job_fail', { p_id, p_error })`.

## Secrets and configuration (names only, values never in the repo)

| Name | Where | Needed for |
| --- | --- | --- |
| `project_url` | Vault secret (Supabase → Vault, or SQL below). The public project URL, `https://<project-ref>.supabase.co`; not sensitive, kept out of code so a rebuilt project needs no migration edit. | Any queue job (`invoke_edge_function` raises `project_url_not_configured` without it). Not needed by SQL jobs. |
| `job_runner_secret` | Vault secret **and** the Edge Function secret `JOB_RUNNER_SECRET` (same random value). Sent as header `x-job-secret`. | The first Edge Function that is called by a dispatcher. Without it the function is callable by anyone who knows its URL, so add it before the first queue job goes live. |

Set a Vault secret with SQL run by the owner (the value is stored encrypted, not in a migration):

```sql
select vault.create_secret('<value>', 'project_url');
```

Set the function side with `supabase secrets set JOB_RUNNER_SECRET=<value>`. No queue job exists yet, so neither secret is required today.

## Monitoring

Run as `postgres` (SQL editor, `psql` or the Supabase MCP `execute_sql`):

```sql
select * from private.job_health;        -- per job: last_run_at, last_status, last_error, runs_24h, failures_24h
select * from private.job_queue_health;  -- per queue: pending, processing, dead, oldest_open_run_at
select jobname, schedule, active from cron.job order by jobname;
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 20;  -- cron's own log
```

A healthy day: `failures_24h = 0`, `dead = 0`, and `oldest_open_run_at` not far in the past. `cron.job_run_details` grows by one row per run, so a per-minute job adds about 1,440 rows a day; add a cleanup job for it when the first per-minute job ships.

## Tests

`supabase/tests/scheduled_jobs.sql` (run with `execute_sql` or `psql`, ends in `ROLLBACK`, every row must be `ok = true`): success and failure logging, dedupe, claimed-once, backoff, dead letter, stale reclaim, empty-queue dispatch without a call, the cleanup job, cron registration and privileges.
