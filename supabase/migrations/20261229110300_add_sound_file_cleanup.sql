-- MA3-11 (R3-6): removes sound files nothing uses, with the photos and voice notes
-- (20261227100200): the same nightly job, and the same Edge Function cleanup-room-media.
--
-- A file is stale when it is over a day old and no room_sounds row keeps it: never saved, deleted
-- by its maker, or the space or account was deleted.
create function public.stale_sound_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'room-sounds'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.room_sounds r
      where o.name = r.space_id::text || '/' || r.id::text || '.' || r.format
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
revoke all on function public.stale_sound_files(integer) from public, anon, authenticated;
grant execute on function public.stale_sound_files(integer) to service_role;

create or replace function private.cleanup_media_files()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_stale bigint;
begin
  select (select count(*) from public.stale_media_files(1000))
       + (select count(*) from public.stale_sound_files(1000)) into v_stale;
  if v_stale > 0 then
    perform private.invoke_edge_function('cleanup-room-media');
  end if;
  return v_stale;
end;
$$;
