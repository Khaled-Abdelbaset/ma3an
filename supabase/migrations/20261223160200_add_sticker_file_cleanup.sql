-- MA3-249: removes sticker files nothing uses. Files must go through the Storage API (deleting
-- the storage.objects row by SQL leaves the file behind), so the job only asks the Edge Function
-- cleanup-sticker-files to do it, and only when there is something to remove.
--
-- A file is stale when it is over a day old (an upload in progress is never touched) and no
-- sticker row keeps it: the row is gone (space or account deleted, or add_sticker() never ran),
-- or it was removed and no message shows it any more.
create function public.stale_sticker_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'space-stickers'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.space_stickers s
      where o.name = s.space_id::text || '/' || s.id::text || '.webp'
        and (
          s.deleted_at is null
          or exists (
            select 1 from public.messages m
            where m.space_id = s.space_id and m.kind = 'sticker' and m.item_id = 'u/' || s.id::text
          )
        )
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.stale_sticker_files(integer) from public, anon, authenticated;
grant execute on function public.stale_sticker_files(integer) to service_role;

create function private.cleanup_sticker_files()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_stale bigint;
begin
  select count(*) into v_stale from public.stale_sticker_files(1000);
  if v_stale > 0 then
    perform private.invoke_edge_function('cleanup-sticker-files');
  end if;
  return v_stale;
end;
$$;
revoke all on function private.cleanup_sticker_files() from public, anon, authenticated;

select cron.schedule('cleanup_sticker_files', '45 3 * * *',
  $$select private.run_job('cleanup_sticker_files', 'private.cleanup_sticker_files'::regproc)$$);
