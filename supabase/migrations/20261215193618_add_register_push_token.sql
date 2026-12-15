-- MA3-34: registers this phone's Expo push token for the signed-in user.
-- A token belongs to a phone, not to an account. If the previous user of the phone did not sign
-- out cleanly, their row would still point at this phone and they would receive the new user's
-- pushes. Clients can only delete their own rows, so this function (which runs with owner
-- rights) first removes the same token from every other account, then saves it for the caller.
create function public.register_push_token(p_token text, p_language text default 'ar')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'invalid_token';
  end if;
  if p_language is null or p_language not in ('ar', 'en') then
    raise exception 'invalid_language';
  end if;

  delete from public.push_tokens where token = p_token and user_id <> uid;

  insert into public.push_tokens (user_id, token, language, updated_at)
  values (uid, p_token, p_language, now())
  on conflict (user_id, token)
  do update set language = excluded.language, updated_at = now();
end;
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
