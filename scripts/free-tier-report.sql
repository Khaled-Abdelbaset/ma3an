-- MA3-177: free-tier report. READ ONLY: only SELECTs, changes nothing, needs no credentials.
-- Run it as postgres: Supabase MCP `execute_sql` (paste the file), the dashboard SQL editor,
-- or `psql "$DATABASE_URL" -f scripts/free-tier-report.sql`. See docs/FREE_TIER_HEALTH.md.
--
-- One result set. section 'limits' = the free-plan limits we can measure from SQL, with
-- status OK / WARN (80 % or more) / CRIT (95 % or more). section 'rows' = rows per table.
-- section 'tables' = largest relations. Egress cannot be read from SQL: see the doc.
with limits as (
  select 1 as ord, 'database size' as metric,
         pg_database_size(current_database())::numeric as used_bytes,
         500 * 1024 * 1024::numeric as limit_bytes
  union all
  select 2, 'file storage (storage.objects)',
         coalesce(sum((metadata ->> 'size')::numeric), 0),
         1024 * 1024 * 1024::numeric
    from storage.objects
)
select 'limits' as section,
       metric as name,
       pg_size_pretty(used_bytes::bigint) as used,
       pg_size_pretty(limit_bytes::bigint) as limit_or_size,
       round(100 * used_bytes / limit_bytes, 1) as pct,
       case when used_bytes / limit_bytes >= 0.95 then 'CRIT'
            when used_bytes / limit_bytes >= 0.80 then 'WARN'
            else 'OK' end as status,
       ord::bigint as sort_key
  from limits
union all
select 'limits', 'auth users (MAU limit 50,000)',
       count(*)::text, '50000', round(100 * count(*) / 50000.0, 2),
       case when count(*) >= 40000 then 'WARN' else 'OK' end, 3
  from auth.users
union all
select 'rows', n.nspname || '.' || c.relname,
       (xpath('/row/c/text()',
              query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text,
       pg_size_pretty(pg_total_relation_size(c.oid)), null, null,
       row_number() over (order by pg_total_relation_size(c.oid) desc) + 1000
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where c.relkind = 'r'
   and n.nspname in ('public', 'private')
union all
select 'tables', n.nspname || '.' || c.relname,
       pg_size_pretty(pg_total_relation_size(c.oid)), null, null, null,
       row_number() over (order by pg_total_relation_size(c.oid) desc) + 2000
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
 where c.relkind in ('r', 'i')
   and n.nspname in ('public', 'private', 'auth', 'storage', 'realtime')
   and pg_total_relation_size(c.oid) > 1024 * 1024
order by sort_key
limit 80;
