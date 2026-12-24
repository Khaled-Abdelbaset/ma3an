-- MA3-11 (SM5): a message can answer another one. Only the link is stored: the quote the phones
-- show is read from the quoted row, so an unsent or hidden message takes its text with it.
alter table public.messages
  add column reply_to uuid references public.messages (id) on delete set null;

create index messages_reply_to_idx on public.messages (reply_to) where reply_to is not null;

-- send_message() does the sending (who may send, the content rules, the rate limit, the retry),
-- and this adds the link in the same transaction. A new function, not a new parameter, so that
-- send_message() keeps its signature for the apps already installed.
--
-- Errors: those of send_message(), and not_found for a message of another room or from before
-- I joined this one. The exception takes the sent message back with it.
create function public.send_reply(
  p_space uuid,
  p_client_id uuid,
  p_reply_to uuid,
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
  result public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_reply_to is null then raise exception 'invalid_input'; end if;

  -- The lock send_message() takes, taken first so the check below cannot race a retry.
  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  -- A retry of a message that did arrive: it already has its link.
  select * into result from public.messages
  where space_id = p_space and sender_id = me and client_id = p_client_id;
  if found then return result; end if;

  result := public.send_message(p_space, p_client_id, p_body, p_kind, p_item);

  if not exists (
    select 1 from public.messages m
    where m.id = p_reply_to and m.space_id = p_space
      and m.created_at >= private.room_since(p_space)
  ) then
    raise exception 'not_found';
  end if;

  update public.messages set reply_to = p_reply_to
  where id = result.id
  returning * into result;
  return result;
end;
$$;

revoke all on function public.send_reply(uuid, uuid, uuid, text, text, text) from public, anon;
grant execute on function public.send_reply(uuid, uuid, uuid, text, text, text) to authenticated;
