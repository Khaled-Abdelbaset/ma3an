-- MA3-322 (PB3): the only way a key reaches device_keys. It becomes my current key and the
-- earlier one is marked replaced.
--
-- Safe to repeat: the same id and key returns the row as it is now. A repeat never makes a
-- replaced key current again, so a late retry from an old phone cannot take the account back.
-- Errors are plain codes: not_authenticated, invalid_input, rate_limited.
create function public.publish_device_key(p_key_id uuid, p_public text)
returns public.device_keys
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.device_keys;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key_id is null or p_public is null or p_public !~ '^[A-Za-z0-9+/]{43}=$' then
    raise exception 'invalid_input';
  end if;

  -- One change at a time per person, so there is never a moment with two current keys.
  perform pg_advisory_xact_lock(hashtextextended('publish_device_key:' || me::text, 0));

  select * into result from public.device_keys where key_id = p_key_id;
  if found then
    if result.user_id <> me or result.public_key <> p_public then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  -- Far above real use: only stops a loop from filling the table.
  if (select count(*) from public.device_keys
      where user_id = me and created_at > clock_timestamp() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;

  update public.device_keys set replaced_at = clock_timestamp()
  where user_id = me and replaced_at is null;

  insert into public.device_keys (key_id, user_id, public_key)
  values (p_key_id, me, p_public)
  returning * into result;
  return result;
end;
$$;

revoke all on function public.publish_device_key(uuid, text) from public, anon;
grant execute on function public.publish_device_key(uuid, text) to authenticated;
