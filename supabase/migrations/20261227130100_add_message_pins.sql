-- MA3-11 (SM5): pinned messages. A pin is the couple's, not one person's: either of the two may
-- set or remove it. It is two columns of the message, not a table of its own, so the read policy
-- (including "deleted for me") and the live updates of messages cover it with nothing new.
alter table public.messages
  add column pinned_at timestamptz,
  add column pinned_by uuid references auth.users (id) on delete set null;

create index messages_pinned_idx on public.messages (space_id, pinned_at desc)
  where pinned_at is not null;

-- An unsent message has nothing left to keep at hand.
create function private.unpin_unsent_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.pinned_at := null;
  new.pinned_by := null;
  return new;
end;
$$;

revoke all on function private.unpin_unsent_message() from public, anon, authenticated;

create trigger on_message_unsent_unpin
  before update of deleted_at on public.messages
  for each row when (new.deleted_at is not null)
  execute function private.unpin_unsent_message();

-- The only way to pin or unpin. Repeating it changes nothing.
--
-- Errors: not_authenticated, invalid_input, not_found (also for a message I may not read),
-- not_pinnable (unsent, a ping, or a secret message), pin_limit (20 in a room).
create function public.set_message_pin(p_message uuid, p_pinned boolean)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  room uuid;
  result public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or p_pinned is null then raise exception 'invalid_input'; end if;

  select m.space_id into room from public.messages m
  where m.id = p_message and m.created_at >= private.room_since(m.space_id)
    and not exists (
      select 1 from public.message_hides h where h.message_id = m.id and h.user_id = me
    );
  if not found then raise exception 'not_found'; end if;

  -- One pin change at a time in a room, before the row is read: keeps the limit honest.
  perform pg_advisory_xact_lock(hashtextextended('set_message_pin:' || room::text, 0));
  select * into result from public.messages where id = p_message for update;

  if (result.pinned_at is not null) = p_pinned then return result; end if;

  if p_pinned then
    if result.deleted_at is not null or result.kind in ('ping', 'secret') then
      raise exception 'not_pinnable';
    end if;
    if (select count(*) from public.messages
          where space_id = room and pinned_at is not null) >= 20 then
      raise exception 'pin_limit';
    end if;
  end if;

  update public.messages
  set pinned_at = case when p_pinned then clock_timestamp() end,
      pinned_by = case when p_pinned then me end
  where id = p_message
  returning * into result;
  return result;
end;
$$;

revoke all on function public.set_message_pin(uuid, boolean) from public, anon;
grant execute on function public.set_message_pin(uuid, boolean) to authenticated;
