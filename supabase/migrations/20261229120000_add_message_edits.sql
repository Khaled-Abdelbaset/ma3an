-- MA3-322: editing my own text message, within 15 minutes of sending (the same window as unsend).
-- Only the new text is kept, with when it changed. Older apps ignore the column and simply show
-- the new text. An edit is an UPDATE, so Realtime carries it to both phones and the push trigger
-- (AFTER INSERT) stays silent.
alter table public.messages add column edited_at timestamptz;

-- Edits add no rows, so their rate limit cannot be counted from messages: one counter a person,
-- with the limits of sending (30 a minute, 2000 a day).
create table private.message_edit_usage (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  minute_start timestamptz not null,
  minute_count integer not null,
  day_start    timestamptz not null,
  day_count    integer not null
);

-- The only way to change the text of a sent message. Saving the text it already has changes
-- nothing, so a repeat after a lost answer succeeds even once the time has passed.
--
-- Errors: not_authenticated, invalid_input, not_found (not mine, or not in a room I can read),
-- not_editable (unsent, or not a text message), too_late, no_partner, rate_limited.
create function public.edit_message(p_message uuid, p_body text)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  now_ constant timestamptz := clock_timestamp();
  clean constant text := btrim(p_body, E' \t\n\r');
  result public.messages;
  usage_ private.message_edit_usage;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or clean is null or char_length(clean) not between 1 and 4000 then
    raise exception 'invalid_input';
  end if;

  -- The lock of send_message(): one write of mine at a time, which keeps the limit honest. Taken
  -- before the row lock; unsend_message() takes only the row lock, so the two cannot deadlock.
  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  -- room_since() is null without membership, so a room I left has nothing to find.
  select * into result from public.messages m
  where m.id = p_message and m.sender_id = me and m.created_at >= private.room_since(m.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;

  if result.deleted_at is not null or result.kind <> 'text' then
    raise exception 'not_editable';
  end if;
  if result.body = clean then return result; end if;
  if result.created_at < now_ - interval '15 minutes' then raise exception 'too_late'; end if;
  if not exists (
    select 1 from public.space_members where space_id = result.space_id and user_id <> me
  ) then
    raise exception 'no_partner';
  end if;

  insert into private.message_edit_usage as u
    (user_id, minute_start, minute_count, day_start, day_count)
  values (me, now_, 1, now_, 1)
  on conflict (user_id) do update set
    minute_start = case when u.minute_start <= now_ - interval '1 minute'
                        then now_ else u.minute_start end,
    minute_count = case when u.minute_start <= now_ - interval '1 minute'
                        then 1 else u.minute_count + 1 end,
    day_start = case when u.day_start <= now_ - interval '1 day' then now_ else u.day_start end,
    day_count = case when u.day_start <= now_ - interval '1 day' then 1 else u.day_count + 1 end
  returning * into usage_;
  -- The exception takes the count back with it, so a refused call is not counted.
  if usage_.minute_count > 30 or usage_.day_count > 2000 then
    raise exception 'rate_limited';
  end if;

  update public.messages set body = clean, edited_at = now_
  where id = result.id
  returning * into result;
  return result;
end;
$$;

revoke all on private.message_edit_usage from public, anon, authenticated;
revoke all on function public.edit_message(uuid, text) from public, anon;
grant execute on function public.edit_message(uuid, text) to authenticated;
