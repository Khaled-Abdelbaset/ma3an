-- MA3-11 (SM1): the only ways to seal, open and close a secret message. Every time limit is
-- checked here with the server's clock, so a phone with a wrong time or a modified app cannot
-- stretch it.

-- Removes the text and records when. Safe to repeat.
create function private.wipe_secret(p_message uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from private.secret_bodies where message_id = p_message;
  update public.message_secrets set wiped_at = clock_timestamp()
  where message_id = p_message and wiped_at is null;
end;
$$;
revoke all on function private.wipe_secret(uuid) from public, anon, authenticated;

-- Seals a secret for my partner. p_seconds null = view once, else a timer of 3 to 10 seconds.
-- The same client id again returns the first message. Shares send_message()'s lock and limits.
-- Errors: not_authenticated, invalid_input, not_member, not_couple, no_partner, rate_limited.
create function public.send_secret(
  p_space uuid,
  p_client_id uuid,
  p_body text,
  p_seconds integer default null
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean constant text := btrim(p_body, E' \t\n\r');
  result public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null
     or clean is null or char_length(clean) not between 1 and 1000
     or p_seconds not between 3 and 10 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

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

  insert into public.messages (space_id, sender_id, client_id, kind, item_id)
  values (p_space, me, p_client_id, 'secret', coalesce('timer-' || p_seconds, 'once'))
  returning * into result;
  insert into private.secret_bodies (message_id, body, seconds)
  values (result.id, clean, p_seconds);
  insert into public.message_secrets (message_id, space_id, sent_at)
  values (result.id, p_space, result.created_at);
  return result;
end;
$$;

-- Opens my partner's secret: returns its text to one phone, once. `status` is
--   'open'           the text is in `body`;
--   'already_opened' it was opened by another request;
--   'gone'           the time ran out, it was unsent, or it was removed.
-- These are results, not errors, so that wiping an expired text is not rolled back.
-- remaining_ms is how long the server still keeps the text for this same request.
-- Errors: not_authenticated, invalid_input, not_found (also my own, and another room's).
create function public.open_secret(p_message uuid, p_open_id uuid)
returns table (status text, body text, seconds integer, remaining_ms integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant uuid := auth.uid();
  secret private.secret_bodies;
  t timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or p_open_id is null then raise exception 'invalid_input'; end if;

  if not exists (
    select 1 from public.messages m
    where m.id = p_message and m.kind = 'secret' and m.sender_id <> me
      and m.created_at >= private.room_since(m.space_id)
  ) then
    raise exception 'not_found';
  end if;

  -- Two taps, or two phones of one person, wait here for each other.
  select * into secret from private.secret_bodies b where b.message_id = p_message for update;
  t := clock_timestamp();

  if not found then
    return query select 'gone'::text, null::text, null::integer, 0;
    return;
  end if;

  if secret.open_id is null then
    -- View once: two minutes to read before the text goes even if the app never closes it.
    -- Timer: the seconds, plus 15 for a slow network or a retry.
    secret.deadline := t + make_interval(secs => coalesce(secret.seconds + 15, 120));
    update private.secret_bodies b set open_id = p_open_id, deadline = secret.deadline
    where b.message_id = p_message;
    update public.message_secrets s set opened_at = t where s.message_id = p_message;
  elsif t >= secret.deadline then
    perform private.wipe_secret(p_message);
    return query select 'gone'::text, null::text, null::integer, 0;
    return;
  elsif secret.open_id <> p_open_id then
    return query select 'already_opened'::text, null::text, null::integer, 0;
    return;
  end if;

  return query select 'open'::text, secret.body, secret.seconds,
    greatest(0, floor(extract(epoch from secret.deadline - t) * 1000))::integer;
end;
$$;

-- "I closed it, or the timer ended": remove the text now. Only the person it was sent to, and
-- only after opening. Repeating it is harmless.
-- Errors: not_authenticated, not_found.
create function public.close_secret(p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (
    select 1 from public.messages m
    where m.id = p_message and m.kind = 'secret' and m.sender_id <> me
      and m.created_at >= private.room_since(m.space_id)
  ) then
    raise exception 'not_found';
  end if;
  if exists (
    select 1 from public.message_secrets
    where message_id = p_message and opened_at is not null
  ) then
    perform private.wipe_secret(p_message);
  end if;
end;
$$;

revoke all on function
  public.send_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid),
  public.close_secret(uuid)
  from public, anon;
grant execute on function
  public.send_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid),
  public.close_secret(uuid)
  to authenticated;
