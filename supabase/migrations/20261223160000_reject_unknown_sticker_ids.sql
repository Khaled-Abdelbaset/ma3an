-- MA3-181: a sticker message must name a sticker that exists. Until now any well-formed id was
-- accepted, so a typo or a hand-made call stored a message that shows a placeholder on every phone.
--
-- private.sticker_sendable is the one place that answers "may this id be sent in this room?".
-- The built-in list is the art bundled in the app (src/features/room/stickers/catalog.ts; a Jest
-- test compares the two). A new pack needs one migration replacing this function. Photo stickers
-- add their ids in the next migration. The id format itself is still the column constraint of
-- 20261223140000: 'pack/name' (the spec wrote 'noto:1f970'; a colon is not allowed there).
create function private.sticker_sendable(p_space uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_item = any (array[
    'noto/2764', 'noto/1f970', 'noto/1f60d', 'noto/1f618', 'noto/1f617', 'noto/1f917',
    'noto/1f602', 'noto/1f923', 'noto/1f60a', 'noto/1f642', 'noto/1f622', 'noto/1f62d',
    'noto/1f621', 'noto/1f97a', 'noto/1f634', 'noto/1f914', 'noto/1f44d', 'noto/1f44f',
    'noto/1f64f', 'noto/1f389', 'noto/1f525', 'noto/1f339', 'noto/1f495', 'noto/1f48b'
  ]), false);
$$;
revoke all on function private.sticker_sendable(uuid, text) from public, anon, authenticated;

-- Same as 20261223140100 plus one check: an unknown sticker raises 'invalid_sticker'. It runs
-- after the retry check, so a retry of a sticker that arrived is still answered with it.
create or replace function public.send_message(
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

  if p_kind = 'sticker' and not private.sticker_sendable(p_space, p_item) then
    raise exception 'invalid_sticker';
  end if;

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
