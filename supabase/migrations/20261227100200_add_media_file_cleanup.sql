-- MA3-11 (X7): removes Room media files nothing uses, the same way as the sticker files
-- (20261223160200): only the Storage API removes a file, so the job asks the Edge Function
-- cleanup-room-media, and only when there is something to remove.
--
-- A file is stale when it is over a day old (an upload in progress, or one waiting for a retry,
-- is not touched) and no room_media row keeps it: never sent, unsent, cleared to free space, or
-- the space or account was deleted.
create function public.stale_media_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'room-media'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.room_media r
      where r.id = private.media_file_id(o.name)
        and r.space_id = private.media_file_space(o.name)
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.stale_media_files(integer) from public, anon, authenticated;
grant execute on function public.stale_media_files(integer) to service_role;

create function private.cleanup_media_files()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_stale bigint;
begin
  select count(*) into v_stale from public.stale_media_files(1000);
  if v_stale > 0 then
    perform private.invoke_edge_function('cleanup-room-media');
  end if;
  return v_stale;
end;
$$;
revoke all on function private.cleanup_media_files() from public, anon, authenticated;

select cron.schedule('cleanup_media_files', '55 3 * * *',
  $$select private.run_job('cleanup_media_files', 'private.cleanup_media_files'::regproc)$$);
