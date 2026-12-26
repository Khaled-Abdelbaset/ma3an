-- MA3-322 (V6-8): the sender may let a secret be opened 2 to 5 times instead of once. The count
-- is kept and enforced here. Each opening is one viewing: the value is handed out, and once it is
-- closed the next one costs another open. The last close removes it, like a view-once secret.

alter table public.room_secrets
  add column max_opens integer not null default 1
    constraint room_secrets_max_opens check (max_opens between 1 and 5),
  add column opens_used integer not null default 0,
  add constraint room_secrets_opens_used check (opens_used between 0 and max_opens),
  -- A timer is one viewing.
  add constraint room_secrets_opens_has_no_timer check (max_opens = 1 or seconds is null);

-- Until when the current viewing may ask again after a lost answer. `deadline`, which the sweep
-- removes by, is set only for the last open, so earlier ones leave the value in place.
alter table private.secret_bodies add column view_until timestamptz;

-- A secret with 2 to 5 opens, sent through the function of its kind and marked in the same
-- transaction, so it can never be opened in between as a view-once one. p_content is the sealed
-- payload when the keys are given, else the words, the voice in base64 or the sticker's id.
-- Errors: those of the function it runs, and invalid_input.
create function public.send_secret_opens(
  p_space uuid,
  p_id uuid,
  p_opens integer,
  p_kind text,
  p_content text,
  p_duration_ms integer default null,
  p_sender_key uuid default null,
  p_recipient_key uuid default null
)
returns public.room_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.room_secrets;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_opens is null or p_opens not between 2 and 5
     or p_kind is null or p_kind not in ('text', 'voice', 'sticker') then
    raise exception 'invalid_input';
  end if;

  if p_sender_key is not null or p_recipient_key is not null then
    result := public.send_sealed_secret(p_space, p_id, p_kind, p_content, p_sender_key,
                                        p_recipient_key);
  elsif p_kind = 'voice' then
    result := public.send_voice_secret(p_space, p_id, p_content, p_duration_ms);
  elsif p_kind = 'sticker' then
    result := public.send_sticker_secret(p_space, p_id, p_content);
  else
    result := public.send_secret(p_space, p_id, p_content);
  end if;

  -- A repeat of an opened one changes nothing.
  update public.room_secrets set max_opens = p_opens
  where id = result.id and opened_at is null and seconds is null;
  select * into result from public.room_secrets where id = p_id;
  return result;
end;
$$;
revoke all on function
  public.send_secret_opens(uuid, uuid, integer, text, text, integer, uuid, uuid)
  from public, anon;
grant execute on function
  public.send_secret_opens(uuid, uuid, integer, text, text, integer, uuid, uuid)
  to authenticated;

-- open_secret() again, now counting. An app that cannot count would remove the value on its first
-- close, so one with more than one open needs p_opens. A new argument and result mean drop and
-- create; both new ones are optional, so the installed app calls it as before.
drop function public.open_secret(uuid, uuid, boolean, boolean);

create function public.open_secret(
  p_secret uuid,
  p_open_id uuid,
  p_stickers boolean default false,
  p_sealed boolean default false,
  p_opens boolean default false
)
returns table (
  status text, body text, seconds integer, remaining_ms integer, audio text, duration_ms integer,
  sealed text, sender_key uuid, recipient_key uuid, opens_left integer
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant uuid := auth.uid();
  envelope public.room_secrets;
  words private.secret_bodies;
  t timestamptz;
  keep_until timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_secret is null or p_open_id is null then raise exception 'invalid_input'; end if;

  select * into envelope from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;
  -- An app that cannot show it must not use it up.
  if envelope.kind = 'sticker' and p_stickers is not true then raise exception 'update_app'; end if;
  if envelope.recipient_key is not null and p_sealed is not true then
    raise exception 'update_app';
  end if;
  if envelope.max_opens > 1 and p_opens is not true then raise exception 'update_app'; end if;

  select * into words from private.secret_bodies b where b.secret_id = p_secret for update;
  if not found then
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer,
      null::text, null::uuid, null::uuid, 0;
    return;
  end if;
  -- Read again now that other openings are waited for.
  select * into envelope from public.room_secrets s where s.id = p_secret;
  t := clock_timestamp();

  if words.open_id = p_open_id and t < least(words.view_until, words.deadline) then
    -- The same viewing asking again: it costs nothing.
    keep_until := least(words.view_until, words.deadline);
  elsif (envelope.max_opens > 1 and envelope.opens_used < envelope.max_opens)
     or (envelope.max_opens = 1 and words.open_id is null) then
    -- A new viewing. Without a timer it has two minutes, however it ends; a timer has its
    -- seconds, plus 30 for the envelope's opening, a slow network or a retry.
    keep_until := t + make_interval(secs => coalesce(envelope.seconds + 30, 120));
    if envelope.max_opens > 1 then envelope.opens_used := envelope.opens_used + 1; end if;
    update private.secret_bodies b
    set open_id = p_open_id,
        view_until = keep_until,
        deadline = case when envelope.max_opens = 1 or envelope.opens_used = envelope.max_opens
                        then keep_until end
    where b.secret_id = p_secret;
    update public.room_secrets s
    set opened_at = coalesce(s.opened_at, t), opens_used = envelope.opens_used
    where s.id = p_secret;
  elsif t >= words.deadline then
    perform private.wipe_secret(p_secret);
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer,
      null::text, null::uuid, null::uuid, 0;
    return;
  else
    return query select 'already_opened'::text, null::text, null::integer, 0, null::text,
      null::integer, null::text, null::uuid, null::uuid, 0;
    return;
  end if;

  return query select 'open'::text, words.body, envelope.seconds,
    greatest(0, floor(extract(epoch from keep_until - t) * 1000))::integer,
    -- encode() breaks base64 into lines.
    translate(encode(words.audio, 'base64'), E'\n', ''), words.duration_ms,
    words.sealed, envelope.sender_key, envelope.recipient_key,
    case when envelope.max_opens > 1 then envelope.max_opens - envelope.opens_used else 0 end;
end;
$$;
revoke all on function public.open_secret(uuid, uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.open_secret(uuid, uuid, boolean, boolean, boolean)
  to authenticated;

-- Closing ends the viewing. The value goes only when no open is left.
create or replace function public.close_secret(p_secret uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  envelope public.room_secrets;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into envelope from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;
  if envelope.opened_at is null then return; end if;

  if envelope.max_opens > 1 then
    perform 1 from private.secret_bodies b where b.secret_id = p_secret for update;
    select * into envelope from public.room_secrets s where s.id = p_secret;
    if envelope.opens_used < envelope.max_opens then
      update private.secret_bodies b set open_id = null, view_until = null
      where b.secret_id = p_secret;
      return;
    end if;
  end if;
  perform private.wipe_secret(p_secret);
end;
$$;
