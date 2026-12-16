-- MA3-169: pg_cron runs timed SQL inside the database (free plan, verified available on this
-- project). pg_net is already installed (new-habit push). Supabase keeps pg_cron in pg_catalog.
-- Limits to remember: at most 32 concurrent jobs here, keep every job short (seconds), and
-- cron.timezone is GMT, so schedules are written in UTC.
create extension if not exists pg_cron;
