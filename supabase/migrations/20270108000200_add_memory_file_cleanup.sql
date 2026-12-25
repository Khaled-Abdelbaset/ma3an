-- MA3-322: removes memory photo files nothing uses, as the other Room files are removed
-- (20261227100200): only the Storage API removes a file, so the job asks the Edge Function
-- cleanup-room-media, and only when there is something to remove. Memories themselves are never
-- removed by a job.
--
-- A file is stale when it is over a day old (an upload in progress is not touched) and no memory
-- keeps it: never saved, replaced, or its memory, Room or account was deleted.
create function public.stale_memory_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'room-memories'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.memories m
      where m.photo_id = private.memory_file_id(o.name)
        and m.space_id = private.memory_file_space(o.name)
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.stale_memory_files(integer) from public, anon, authenticated;
grant execute on function public.stale_memory_files(integer) to service_role;

create function private.cleanup_memory_files()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_stale bigint;
begin
  select count(*) into v_stale from public.stale_memory_files(1000);
  if v_stale > 0 then
    perform private.invoke_edge_function('cleanup-room-media');
  end if;
  return v_stale;
end;
$$;
revoke all on function private.cleanup_memory_files() from public, anon, authenticated;

select cron.schedule('cleanup_memory_files', '50 3 * * *',
  $$select private.run_job('cleanup_memory_files', 'private.cleanup_memory_files'::regproc)$$);
