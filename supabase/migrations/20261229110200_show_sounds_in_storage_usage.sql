-- MA3-11 (R3-6): the storage screen shows the couple's sounds too. As in 20261227100100 with one
-- column more, at the end: an older app reads the others by name. A new column in the result needs
-- a drop, and both statements run in one transaction, so no call finds the function missing.
drop function public.room_storage_usage(uuid);

create function public.room_storage_usage(p_space uuid)
returns table (
  photo_bytes   bigint,
  voice_bytes   bigint,
  sticker_bytes bigint,
  budget_bytes  bigint,
  old_voice_bytes bigint,
  percent       int,
  sound_bytes   bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;

  return query
  select
    private.room_bytes(p_space, 'photo'),
    private.room_bytes(p_space, 'voice'),
    private.room_bytes(p_space, 'sticker'),
    b.room_bytes,
    coalesce((select sum(m.bytes) from public.room_media m
              where m.space_id = p_space and m.kind = 'voice'
                and m.created_at < now() - interval '30 days'
                and m.created_at >= private.room_since(p_space)), 0)::bigint,
    floor(100 * greatest(
      private.room_bytes(p_space)::numeric / b.room_bytes,
      private.project_file_bytes()::numeric / b.project_bytes
    ))::int,
    private.room_bytes(p_space, 'sound')
  from private.media_budget() b;
end;
$$;

revoke all on function public.room_storage_usage(uuid) from public, anon;
grant execute on function public.room_storage_usage(uuid) to authenticated;
