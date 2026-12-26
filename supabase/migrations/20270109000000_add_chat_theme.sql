-- The chat's theme, one colour for both partners (V6-6). Null is the app's own rose. It is a
-- setting, not content, so it is kept readable (docs/PRIVACY_DESIGN.md section 14.5). Only adds:
-- the installed version 6 does not read the column.
alter table public.spaces
  add column chat_theme text
  constraint spaces_chat_theme check (chat_theme is null or chat_theme ~ '^#[0-9A-F]{6}$');

-- The only way to set it: the column is not in the update grant of `spaces`. Null clears it.
create function public.set_chat_theme(p_space uuid, p_color text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_color constant text := upper(nullif(p_color, ''));
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;
  if v_color !~ '^#[0-9A-F]{6}$' then raise exception 'invalid_input'; end if;

  update public.spaces set chat_theme = v_color
  where id = p_space and chat_theme is distinct from v_color;
  return v_color;
end;
$$;

revoke all on function public.set_chat_theme(uuid, text) from public, anon;
grant execute on function public.set_chat_theme(uuid, text) to authenticated;
