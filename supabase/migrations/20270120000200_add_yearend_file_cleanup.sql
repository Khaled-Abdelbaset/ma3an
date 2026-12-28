-- MA3-322: removes year-end files nothing uses, the way sit-down files are removed: the job asks
-- the Edge Function cleanup-room-media, and only when there is something to remove. Items
-- themselves are never removed by a job: past years stay.
--
-- A file is stale when it is over a day old and no item carries it: never saved, replaced,
-- deleted, or its Room or account was removed.
create function public.stale_yearend_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'room-yearend'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.yearend_items i
      where i.file_id = private.yearend_file_id(o.name)
        and i.space_id = private.yearend_file_space(o.name)
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.stale_yearend_files(integer) from public, anon, authenticated;
grant execute on function public.stale_yearend_files(integer) to service_role;

create function private.cleanup_yearend_files()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_stale bigint;
begin
  select count(*) into v_stale from public.stale_yearend_files(1000);
  if v_stale > 0 then
    perform private.invoke_edge_function('cleanup-room-media');
  end if;
  return v_stale;
end;
$$;
revoke all on function private.cleanup_yearend_files() from public, anon, authenticated;

select cron.schedule('cleanup_yearend_files', '54 3 * * *',
  $$select private.run_job('cleanup_yearend_files', 'private.cleanup_yearend_files'::regproc)$$);
