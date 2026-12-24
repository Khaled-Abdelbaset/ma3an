-- The Room can be given a name by either of the two. Null means none: the app then shows the two
-- names. It is apart from `title`, which every Room got when it was made.
alter table public.spaces
  add column room_name text
  constraint spaces_room_name check (room_name is null or char_length(room_name) between 1 and 40);

-- The only way to set it: the column is not in the update grant of `spaces`. Empty clears it.
create function public.set_room_name(p_space uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name constant text := nullif(btrim(p_name, E' \t\n\r'), '');
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;
  if char_length(v_name) > 40 then raise exception 'invalid_input'; end if;

  update public.spaces set room_name = v_name
  where id = p_space and room_name is distinct from v_name;
  return v_name;
end;
$$;

revoke all on function public.set_room_name(uuid, text) from public, anon;
grant execute on function public.set_room_name(uuid, text) to authenticated;
