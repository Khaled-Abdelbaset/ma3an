-- MA3-178: send_message takes a sticker too (kind 'sticker', p_item the sticker id, no text), so
-- the sticker story needs no database change. Status and ping messages are still refused; their
-- stories add their rules. Everything else is as before: see 20261223120400. The function is
-- dropped and created again because it gains a parameter (a second overload would make the call
-- with three arguments ambiguous).
drop function public.send_message(uuid, uuid, text, text);

create function public.send_message(
  p_space uuid,
  p_client_id uuid,
  p_body text default null,
  p_kind text default 'text',
  p_item text default null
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
  if p_space is null or p_client_id is null then raise exception 'invalid_input'; end if;
  if p_kind = 'text' then
    clean := btrim(p_body, E' \t\n\r');
    if p_item is not null or clean is null or char_length(clean) not between 1 and 4000 then
      raise exception 'invalid_input';
    end if;
  elsif p_kind = 'sticker' then
    if p_body is not null or p_item is null or char_length(p_item) > 64
       or p_item !~ '^[a-z0-9_-]+(/[a-z0-9_-]+)?$' then
      raise exception 'invalid_input';
    end if;
  else
    raise exception 'invalid_kind';
  end if;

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

  insert into public.messages (space_id, sender_id, client_id, kind, body, item_id)
  values (p_space, me, p_client_id, p_kind, clean, p_item)
  returning * into result;
  return result;
end;
$$;

revoke all on function public.send_message(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.send_message(uuid, uuid, text, text, text) to authenticated;
