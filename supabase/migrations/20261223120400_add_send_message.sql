-- MA3-178 (MS1): the only way to send. The sender is always the signed-in user. Errors are plain
-- codes: not_authenticated, invalid_input, invalid_kind, not_member, not_couple, no_partner,
-- rate_limited.
--
-- Only 'text' is accepted today. A later story (stickers, status, pings) replaces this function
-- with one that accepts its kind and checks its rules.
--
-- Rate limit: 30 a minute and 2000 a day per person, far above human typing, so it only stops a
-- loop or a modified client from filling the database. Unsent messages keep their row and count.
create function public.send_message(
  p_space uuid,
  p_client_id uuid,
  p_body text,
  p_kind text default 'text'
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean text;
  result public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null or p_body is null then raise exception 'invalid_input'; end if;
  if p_kind is distinct from 'text' then raise exception 'invalid_kind'; end if;
  clean := btrim(p_body, E' \t\n\r');
  if char_length(clean) not between 1 and 4000 then raise exception 'invalid_input'; end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  -- One send at a time per person: keeps the rate limit and the retry check honest.
  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  -- A retry of a message that did arrive returns it again.
  select * into result from public.messages
  where space_id = p_space and sender_id = me and client_id = p_client_id;
  if found then return result; end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  if (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 minute') >= 30
     or (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 day') >= 2000 then
    raise exception 'rate_limited';
  end if;

  insert into public.messages (space_id, sender_id, client_id, kind, body)
  values (p_space, me, p_client_id, 'text', clean)
  returning * into result;
  return result;
end;
$$;

revoke all on function public.send_message(uuid, uuid, text, text) from public, anon;
grant execute on function public.send_message(uuid, uuid, text, text) to authenticated;
