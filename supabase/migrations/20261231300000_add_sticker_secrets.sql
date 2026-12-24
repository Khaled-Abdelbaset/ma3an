-- MA3-11: a secret can also be a sticker. Only its id is kept, where the words would be, so it
-- is handed out once and wiped by the same close, deadline, take back and leaving as words.
alter table public.room_secrets
  drop constraint room_secrets_kind,
  drop constraint room_secrets_voice_has_no_timer;
alter table public.room_secrets
  add constraint room_secrets_kind check (kind in ('text', 'voice', 'sticker')),
  -- A timer is for words and stickers; a voice note plays once.
  add constraint room_secrets_voice_has_no_timer check (kind <> 'voice' or seconds is null);

-- Seals a sticker for my partner: any sticker I could send in the chat. Same rules, lock and
-- limits as send_secret().
-- Errors: not_authenticated, invalid_input, not_member, not_couple, invalid_sticker, no_partner,
-- rate_limited.
create function public.send_sticker_secret(
  p_space uuid,
  p_id uuid,
  p_item text,
  p_seconds integer default null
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
  if p_space is null or p_id is null or p_item is null or char_length(p_item) not between 1 and 64
     or p_seconds not between 3 and 10 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.room_secrets where id = p_id;
  if found then
    if result.space_id = p_space and result.sender_id = me then return result; end if;
    raise exception 'invalid_input';
  end if;

  -- After the retry check: a sticker removed since the first send does not fail the retry.
  if not private.sticker_sendable(p_space, p_item) then raise exception 'invalid_sticker'; end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  if (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 minute')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 minute') >= 30
     or (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 day')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 day') >= 2000 then
    raise exception 'rate_limited';
  end if;

  insert into public.room_secrets (id, space_id, sender_id, kind, seconds)
  values (p_id, p_space, me, 'sticker', p_seconds)
  returning * into result;
  insert into private.secret_bodies (secret_id, body) values (p_id, p_item);
  return result;
end;
$$;

-- open_secret() again with one more argument, so drop and create. It has a default, so an app
-- from before still calls it for words and voice; for a sticker it gets 'update_app' and the
-- secret stays sealed.
drop function public.open_secret(uuid, uuid);

create function public.open_secret(p_secret uuid, p_open_id uuid, p_stickers boolean default false)
returns table (
  status text, body text, seconds integer, remaining_ms integer, audio text, duration_ms integer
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
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_secret is null or p_open_id is null then raise exception 'invalid_input'; end if;

  select * into envelope from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;
  -- An app from before sticker secrets would show the id as words and use the secret up.
  if envelope.kind = 'sticker' and p_stickers is not true then raise exception 'update_app'; end if;

  -- Two taps, two phones of one person, or the sender taking it back wait here for each other.
  select * into words from private.secret_bodies b where b.secret_id = p_secret for update;
  t := clock_timestamp();

  if not found then
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  end if;

  if words.open_id is null then
    -- View once: two minutes to read before it goes even if the app never closes it.
    -- Timer: the seconds, plus 30 for the envelope's opening, a slow network or a retry.
    words.deadline := t + make_interval(secs => coalesce(envelope.seconds + 30, 120));
    update private.secret_bodies b set open_id = p_open_id, deadline = words.deadline
    where b.secret_id = p_secret;
    update public.room_secrets s set opened_at = t where s.id = p_secret;
  elsif t >= words.deadline then
    perform private.wipe_secret(p_secret);
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  elsif words.open_id <> p_open_id then
    return query
      select 'already_opened'::text, null::text, null::integer, 0, null::text, null::integer;
    return;
  end if;

  return query select 'open'::text, words.body, envelope.seconds,
    greatest(0, floor(extract(epoch from words.deadline - t) * 1000))::integer,
    -- encode() breaks base64 into lines.
    translate(encode(words.audio, 'base64'), E'\n', ''), words.duration_ms;
end;
$$;

revoke all on function
  public.send_sticker_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid, boolean)
  from public, anon;
grant execute on function
  public.send_sticker_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid, boolean)
  to authenticated;

-- The nightly sticker cleanup must not delete a file a sealed secret will still show.
create or replace function public.stale_sticker_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'space-stickers'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.space_stickers s
      where o.name = s.space_id::text || '/' || s.id::text || '.webp'
        and (
          s.deleted_at is null
          or exists (
            select 1 from public.messages m
            where m.space_id = s.space_id and m.kind = 'sticker' and m.item_id = 'u/' || s.id::text
          )
        )
    )
    -- A sticker sealed in a secret that is not opened yet keeps its file too.
    and not exists (
      select 1 from private.secret_bodies b
      join public.room_secrets r on r.id = b.secret_id
      where r.kind = 'sticker'
        and o.name = r.space_id::text || '/' || substring(b.body from 3) || '.webp'
        and b.body like 'u/%'
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
