# Free-tier health and backup routine (MA3-177, X14)

Ma3an runs on Supabase Free. This page is the routine that keeps the project from filling up, pausing, or losing data by surprise. Everything here is read-only except the backup (which only reads the database and writes files on your computer). No credentials are stored in the repo.

## Limits to watch

| Resource | Free limit | Warn at (80 %) | How to read it |
| --- | --- | --- | --- |
| Database size | 500 MB | 400 MB | `scripts/free-tier-report.sql` |
| File storage | 1 GB | 800 MB | same script (sums `storage.objects`) |
| Egress (data sent out) | 5 GB a month | 4 GB | dashboard only, see below |
| Monthly active users | 50,000 | 40,000 | same script (counts `auth.users`) |
| Edge Function calls | 500,000 a month | 400,000 | dashboard → Edge Functions |
| Realtime messages | 2 million a month | 1.6 million | dashboard → Reports |

The limits are the published free-plan numbers at the time of writing; the dashboard (**Settings → Usage**) is the source of truth, so compare once a month. Thresholds: **WARN at 80 %, CRIT at 95 %**. Past 80 % act the same week: delete or compress, or decide to upgrade. Uploads must be refused at 100 % (the storage budget screen, story X8).

## The weekly check (5 minutes)

1. **Numbers.** Run `scripts/free-tier-report.sql`: with the Supabase MCP paste it into `execute_sql`, or open it in the dashboard SQL editor, or `psql "$DATABASE_URL" -f scripts/free-tier-report.sql`. It is only `SELECT`s. Rows with `status` WARN or CRIT need action. The `rows` section shows rows and size per table, the `tables` section the biggest relations.
2. **Egress.** SQL cannot see it. Open **Settings → Usage → Egress** in the dashboard. Photos and voice notes are the future cost: cache by storage path, never by signed URL, and upload thumbnails.
3. **Advisors.** Supabase MCP `get_advisors` (security and performance). Known notes are listed in `DATABASE.md`.
4. **Jobs.** `select * from private.job_health; select * from private.job_queue_health;` (see `JOBS.md`): `failures_24h` and `dead` should be 0.
5. **Backup age.** If the last dump is older than 7 days, take one (below).

## Project pause (about one week idle)

A free project that has no activity for about 7 days is paused (restorable from the dashboard for a limited time, then only through a downloaded backup). Daily use of the app prevents it. Holidays or a lost phone are the risk. Protection, strongest first:

1. **Use the app or open the dashboard at least weekly.** Always counts.
2. **Weekly keep-alive job** (migration `add_weekly_keep_alive`): `pg_cron` job `weekly_keep_alive`, Mondays 06:00 UTC, sends one request to the project's own public URL through `pg_net`. **To switch it on:** apply the migration (`npx supabase db push`) and create the Vault secret. It needs the Vault secret `project_url` (public project URL, see `JOBS.md`) and does nothing without it. Check it: `select jobname, schedule, active from cron.job;` and `select status_code, created from net._http_response order by created desc limit 5;` (a 405 answer from the function URL is the expected, healthy result).
3. **Be honest about the unknown.** Supabase does not publish exactly what counts as activity, so job-originated traffic is a best effort. If you will be away for more than a week, also take a backup before leaving and check the project status in the dashboard when back.
4. If the project is paused: restore it in the dashboard (**Restore project**). If the window has passed, create a new project, run the migrations, restore the latest dump (below) and update the three `EXPO_PUBLIC_*` values (`SETUP.md`, "Rebuilding from scratch").

## Backups

The free plan has **no automatic downloadable backup and no point-in-time recovery** (verify in dashboard → Database → Backups; plans change). A deleted project or a bad migration cannot be undone without your own dump. Take one **weekly**, and before every risky migration.

### What to export

| What | Why | How |
| --- | --- | --- |
| Schema | Rebuild structure, functions, policies | Already in `supabase/migrations`; the dump double-checks it |
| Data of `public` | Habits, check-ins, spaces, push tokens | `db dump --data-only` |
| Data of `auth` (users, identities) | People can sign in again after a restore | dump with `--schema auth` |
| Files in Storage | Photos, voice notes, backgrounds, avatars (not in the dump) | `supabase storage cp` (below) |
| Edge Function code | Already in `supabase/functions` | nothing to export |
| Secrets and Vault | Not exportable; keep your own record of the **names** (`JOBS.md`, `SETUP.md`) and re-enter values from your password manager | n/a |

### How (logical dump with the Supabase CLI)

Needs Docker running (the CLI uses a container for `pg_dump`) and the database connection string from **Project Settings → Database → Connection string** (use the *session pooler* string; it contains the database password). Put it in an environment variable for the session only; never write it into a file or the repo:

```powershell
$env:DATABASE_URL = "<paste the connection string>"
New-Item -ItemType Directory -Force backups | Out-Null    # backups/ is git-ignored
npx supabase db dump --db-url $env:DATABASE_URL -f backups/schema.sql
npx supabase db dump --db-url $env:DATABASE_URL --data-only --use-copy -f backups/data-public.sql
npx supabase db dump --db-url $env:DATABASE_URL --data-only --use-copy --schema auth -f backups/data-auth.sql
npx supabase db dump --db-url $env:DATABASE_URL --role-only -f backups/roles.sql
```

Without Docker, plain `pg_dump` does the same: `pg_dump "$env:DATABASE_URL" --schema public --schema auth -Fc -f backups/ma3an.dump`.

Files in Storage (skip while the buckets are empty; today they hold avatars and space backgrounds):

```powershell
npx supabase storage ls ss:/// --experimental --linked
npx supabase storage cp -r ss:///avatars backups/storage/avatars --experimental --linked
```

Then **move the dump out of the repo folder** to somewhere private (encrypted drive, password-manager attachment). Dumps contain personal data (emails, nicknames, push tokens): treat them like secrets and delete old ones. Keep the last 4 weekly dumps.

### Restore rehearsal (do it once, then every few months)

A backup you never restored is a hope, not a backup. Rehearse on a **throwaway target, never on the live project**:

- Option A, local: `npx supabase start` (Docker), then `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f backups/schema.sql -f backups/data-auth.sql -f backups/data-public.sql`.
- Option B, a second free project (the free plan allows two active ones): apply the migrations with `npx supabase db push --db-url <that project's string>` instead of `schema.sql`, then load the two data files with `psql`.

After loading, run `scripts/free-tier-report.sql` and compare the row counts of `public.spaces`, `public.habits`, `public.checkins` with the live project; then sign in with the dev build pointed at the rehearsal project. Write the date and result at the bottom of this file. Delete the throwaway project or local volume afterwards (`npx supabase stop --no-backup`).

Real restore after a loss: new project, run the migrations, load `data-auth.sql` then `data-public.sql`, re-create Vault secrets and Edge Function secrets, redeploy functions, upload the storage files, update the app's three `EXPO_PUBLIC_*` values and the Google redirect URI (`SETUP.md`).

## Rehearsal log

| Date | Target | Result |
| --- | --- | --- |
| _not yet done_ | | |
