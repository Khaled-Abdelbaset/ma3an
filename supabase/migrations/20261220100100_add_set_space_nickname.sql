-- MA3-24 (QA #29): the app's upsert failed with "permission denied" on every save. PostgREST turns an
-- upsert into INSERT .. ON CONFLICT DO UPDATE SET owner_id, target_user_id, space_id, nickname, but
-- clients may update only the `nickname` column, so Postgres refused (42501) even for a first save.
-- This function does the upsert touching only `nickname`. It is SECURITY INVOKER, so the same RLS
-- policies as a plain insert/update apply (owner only, both people members of the space).
create function public.set_space_nickname(p_space uuid, p_target uuid, p_nickname text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean constant text := btrim(coalesce(p_nickname, ''));
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  if clean = '' then
    delete from public.nicknames
    where owner_id = me and target_user_id = p_target and space_id = p_space;
    return null;
  end if;
  insert into public.nicknames (owner_id, target_user_id, space_id, nickname)
  values (me, p_target, p_space, clean)
  on conflict (owner_id, target_user_id, space_id) do update set nickname = excluded.nickname;
  return clean;
end;
$$;

revoke all on function public.set_space_nickname(uuid, uuid, text) from public, anon;
grant execute on function public.set_space_nickname(uuid, uuid, text) to authenticated;
