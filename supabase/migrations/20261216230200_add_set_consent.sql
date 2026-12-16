-- MA3-172 (X9): the only way to change a consent flag. Checks the flag name against a fixed list
-- (the column name is used in dynamic SQL, so it must never come from the caller unchecked), writes
-- the new value and one consent_log row. Setting a flag to the value it already has changes nothing
-- and logs nothing. Returns the person's consents row.
create function public.set_consent(p_flag text, p_value boolean)
returns public.profile_consents
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  current_value boolean;
  result public.profile_consents;
begin
  if me is null then
    raise exception 'not_authenticated';
  end if;
  if p_flag is null or p_value is null
     or p_flag <> all (array['presence_visible', 'read_receipts', 'push_previews', 'mood_sharing', 'photo_sharing']) then
    raise exception 'invalid_input';
  end if;

  insert into public.profile_consents (user_id) values (me) on conflict (user_id) do nothing;

  execute format('select %I from public.profile_consents where user_id = $1', p_flag)
    into current_value using me;

  if current_value is distinct from p_value then
    execute format('update public.profile_consents set %I = $1, updated_at = now() where user_id = $2', p_flag)
      using p_value, me;
    insert into public.consent_log (user_id, flag, value) values (me, p_flag, p_value);
  end if;

  select * into result from public.profile_consents where user_id = me;
  return result;
end;
$$;

revoke all on function public.set_consent(text, boolean) from public, anon;
grant execute on function public.set_consent(text, boolean) to authenticated;
