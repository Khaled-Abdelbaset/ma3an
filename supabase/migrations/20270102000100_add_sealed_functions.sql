-- MA3-322 (PB4): the sealed twins of the send functions. The old ones stay for version 4.
--
-- The server cannot read what is sealed, so it checks what it can see: who sends, to which Room,
-- how often, how big, and that the keys named are the current ones. `stale_key` means a phone
-- changed: the app asks for the new key and seals again.
--
-- Errors: those of the old functions, and stale_key, stale_rev.

create function private.check_sealed(
  p_space uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_max integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if p_sealed is null or char_length(p_sealed) not between 100 and p_max
     or p_sealed !~ '^[A-Za-z0-9+/]+={0,2}$' then
    raise exception 'invalid_input';
  end if;
  if p_sender_key is null or p_sender_key is distinct from (
       select k.key_id from public.device_keys k
       where k.user_id = me and k.replaced_at is null)
     or p_recipient_key is null or p_recipient_key is distinct from (
       select k.key_id from public.space_members m
       join public.device_keys k on k.user_id = m.user_id and k.replaced_at is null
       where m.space_id = p_space and m.user_id <> me) then
    raise exception 'stale_key';
  end if;
end;
$$;
revoke all on function private.check_sealed(uuid, text, uuid, uuid, integer)
  from public, anon, authenticated;

-- A text, a sticker or a sound.
create function public.send_sealed(
  p_space uuid,
  p_client_id uuid,
  p_kind text,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_reply_to uuid default null
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.messages;
begin
  -- Member, Room, partner, rate limit; a retry of a message that did arrive returns it.
  result := private.check_room_send(p_space, p_client_id);
  if result.id is not null then return result; end if;
  if p_kind is null or p_kind not in ('text', 'sticker', 'sound') then
    raise exception 'invalid_kind';
  end if;
  perform private.check_sealed(p_space, p_sealed, p_sender_key, p_recipient_key, 110000);
  if p_reply_to is not null and not exists (
    select 1 from public.messages m
    where m.id = p_reply_to and m.space_id = p_space
      and m.created_at >= private.room_since(p_space)
  ) then
    raise exception 'not_found';
  end if;

  insert into public.messages
    (space_id, sender_id, client_id, kind, sealed, sender_key, recipient_key, reply_to)
  values (p_space, auth.uid(), p_client_id, p_kind, p_sealed, p_sender_key, p_recipient_key,
          p_reply_to)
  returning * into result;
  return result;
end;
$$;

-- A photo or voice note whose encrypted files are uploaded. Its size, length and shape are in the
-- sealed value, so room_media keeps only what the storage budget needs.
create function public.send_sealed_media(
  p_space uuid,
  p_id uuid,
  p_kind text,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.messages;
  main bigint;
  thumb bigint := 0;
  base text;
begin
  result := private.check_room_send(p_space, p_id);
  if result.id is not null then return result; end if;
  if p_kind is null or p_kind not in ('photo', 'voice') then raise exception 'invalid_kind'; end if;
  perform private.check_sealed(p_space, p_sealed, p_sender_key, p_recipient_key, 24000);

  base := p_space::text || '/' || p_kind || '/' || p_id::text;
  if p_kind = 'photo' then
    main := private.my_media_file_size(base || '.jpg');
    thumb := private.my_media_file_size(base || '_thumb.jpg');
    if main is null or thumb is null then raise exception 'no_file'; end if;
    if main > 409633 or thumb > 40993 then raise exception 'too_large'; end if;
  else
    main := private.my_media_file_size(base || '.m4a');
    if main is null then raise exception 'no_file'; end if;
    if main > 716833 then raise exception 'too_large'; end if;
  end if;
  if main < 1 then raise exception 'no_file'; end if;

  perform pg_advisory_xact_lock(hashtextextended('room_media:' || p_space::text, 0));
  if private.room_bytes(p_space) + main + thumb
       > (select room_bytes from private.media_budget())
     or private.project_file_bytes() > (select project_bytes from private.media_budget()) then
    raise exception 'storage_full';
  end if;

  insert into public.room_media (id, space_id, created_by, kind, bytes)
  values (p_id, p_space, me, p_kind, (main + thumb)::int);

  insert into public.messages
    (space_id, sender_id, client_id, kind, item_id, sealed, sender_key, recipient_key)
  values (p_space, me, p_id, p_kind, p_id::text, p_sealed, p_sender_key, p_recipient_key)
  returning * into result;
  return result;
end;
$$;

-- edit_message() for sealed words: p_rev is the version this one becomes, so repeating a call
-- whose answer was lost changes nothing. A plain message may be edited into a sealed one.
create function public.edit_sealed_message(
  p_message uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_rev integer
)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  now_ constant timestamptz := clock_timestamp();
  result public.messages;
  usage_ private.message_edit_usage;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or p_rev is null then raise exception 'invalid_input'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.messages m
  where m.id = p_message and m.sender_id = me and m.created_at >= private.room_since(m.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;
  if result.deleted_at is not null or result.kind <> 'text' then
    raise exception 'not_editable';
  end if;
  if result.rev = p_rev and result.sealed = p_sealed then return result; end if;
  if result.rev <> p_rev - 1 then raise exception 'stale_rev'; end if;
  if result.created_at < now_ - interval '15 minutes' then raise exception 'too_late'; end if;
  if not exists (
    select 1 from public.space_members where space_id = result.space_id and user_id <> me
  ) then
    raise exception 'no_partner';
  end if;
  perform private.check_sealed(result.space_id, p_sealed, p_sender_key, p_recipient_key, 110000);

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
  if usage_.minute_count > 30 or usage_.day_count > 2000 then
    raise exception 'rate_limited';
  end if;

  update public.messages
  set body = null, sealed = p_sealed, sender_key = p_sender_key, recipient_key = p_recipient_key,
      rev = p_rev, edited_at = now_, link_preview = null, link_preview_at = null
  where id = result.id
  returning * into result;
  return result;
end;
$$;

-- set_link_preview() for a sealed message: the sender seals the words again with the card inside.
-- Once per version of the words; link_preview_at is what makes the other phone ask again.
create function public.add_sealed_preview(
  p_message uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_rev integer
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
  if p_message is null or p_rev is null then raise exception 'invalid_input'; end if;

  select * into result from public.messages m
  where m.id = p_message and m.sender_id = me and m.created_at >= private.room_since(m.space_id)
  for update;
  if not found then raise exception 'not_found'; end if;
  if result.deleted_at is not null or result.link_preview_at is not null then return result; end if;
  if result.kind <> 'text' or result.sealed is null then raise exception 'invalid_input'; end if;
  if result.rev <> p_rev - 1 then raise exception 'stale_rev'; end if;
  perform private.check_sealed(result.space_id, p_sealed, p_sender_key, p_recipient_key, 110000);

  update public.messages
  set sealed = p_sealed, sender_key = p_sender_key, recipient_key = p_recipient_key,
      rev = p_rev, link_preview_at = clock_timestamp()
  where id = result.id
  returning * into result;
  return result;
end;
$$;

-- My partner has a new key: the same item of mine, encrypted for it. Files are not touched.
create function public.reseal_item(
  p_table text,
  p_id uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_rev integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  owner_column text;
  space uuid;
  current_rev integer;
  current_sealed text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_table is null or p_table not in
       ('messages', 'scheduled_messages', 'scheduled_arrivals', 'room_sounds', 'space_stickers')
     or p_id is null or p_rev is null then
    raise exception 'invalid_input';
  end if;
  owner_column := case when p_table in ('room_sounds', 'space_stickers')
                       then 'created_by' else 'sender_id' end;

  execute format(
    'select space_id, rev, sealed from public.%I where id = $1 and %I = $2 for update',
    p_table, owner_column)
  into space, current_rev, current_sealed using p_id, me;
  if space is null or current_sealed is null or private.room_since(space) is null then
    raise exception 'not_found';
  end if;
  if current_rev = p_rev and current_sealed = p_sealed then return; end if;
  if current_rev <> p_rev - 1 then raise exception 'stale_rev'; end if;
  perform private.check_sealed(space, p_sealed, p_sender_key, p_recipient_key, 110000);

  execute format(
    'update public.%I set sealed = $1, sender_key = $2, recipient_key = $3, rev = $4 %s where id = $5',
    p_table, case when p_table = 'messages' then ', resealed_at = clock_timestamp()' else '' end)
  using p_sealed, p_sender_key, p_recipient_key, p_rev, p_id;
end;
$$;

-- Words, a voice note or a sticker, sealed. Same rules, lock and limits as send_secret().
create function public.send_sealed_secret(
  p_space uuid,
  p_id uuid,
  p_kind text,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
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
  if p_space is null or p_id is null or p_kind is null
     or p_kind not in ('text', 'voice', 'sticker')
     or p_seconds not between 3 and 10 or (p_kind = 'voice' and p_seconds is not null) then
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
  perform private.check_sealed(p_space, p_sealed, p_sender_key, p_recipient_key, 200000);

  insert into public.room_secrets
    (id, space_id, sender_id, kind, seconds, sender_key, recipient_key)
  values (p_id, p_space, me, p_kind, p_seconds, p_sender_key, p_recipient_key)
  returning * into result;
  insert into private.secret_bodies (secret_id, sealed) values (p_id, p_sealed);
  return result;
end;
$$;

-- open_secret() once more: a sealed one is handed out as it is, with the keys that open it.
drop function public.open_secret(uuid, uuid, boolean);

create function public.open_secret(
  p_secret uuid,
  p_open_id uuid,
  p_stickers boolean default false,
  p_sealed boolean default false
)
returns table (
  status text, body text, seconds integer, remaining_ms integer, audio text, duration_ms integer,
  sealed text, sender_key uuid, recipient_key uuid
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
  -- An app that cannot show it must not use it up.
  if envelope.kind = 'sticker' and p_stickers is not true then raise exception 'update_app'; end if;
  if envelope.recipient_key is not null and p_sealed is not true then
    raise exception 'update_app';
  end if;

  select * into words from private.secret_bodies b where b.secret_id = p_secret for update;
  t := clock_timestamp();

  if not found then
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer,
      null::text, null::uuid, null::uuid;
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
    return query select 'gone'::text, null::text, null::integer, 0, null::text, null::integer,
      null::text, null::uuid, null::uuid;
    return;
  elsif words.open_id <> p_open_id then
    return query select 'already_opened'::text, null::text, null::integer, 0, null::text,
      null::integer, null::text, null::uuid, null::uuid;
    return;
  end if;

  return query select 'open'::text, words.body, envelope.seconds,
    greatest(0, floor(extract(epoch from words.deadline - t) * 1000))::integer,
    -- encode() breaks base64 into lines.
    translate(encode(words.audio, 'base64'), E'\n', ''), words.duration_ms,
    words.sealed, envelope.sender_key, envelope.recipient_key;
end;
$$;

-- A scheduled message, new or edited. The schedule's own rules are those of the plain functions,
-- which run with a stand-in for the words that is replaced in the same transaction.
create function public.save_sealed_scheduled(
  p_id uuid,
  p_space uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_date date,
  p_time time,
  p_timezone text,
  p_repeat text,
  p_weekdays smallint[],
  p_until date,
  p_edit boolean,
  p_rev integer
)
returns public.scheduled_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.scheduled_messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_id is null or p_edit is null or p_rev is null then raise exception 'invalid_input'; end if;
  perform pg_advisory_xact_lock(hashtextextended('scheduled_message:' || me::text, 0));

  select * into result from public.scheduled_messages where id = p_id and sender_id = me
  for update;
  if found and result.sealed = p_sealed then return result; end if;

  if p_edit then
    if result.id is null then raise exception 'not_found'; end if;
    if result.rev <> p_rev - 1 then raise exception 'stale_rev'; end if;
    update public.scheduled_messages set sealed = null, body = '-' where id = p_id;
    result := public.update_scheduled_message(p_id, '-', p_date, p_time, p_timezone, p_repeat,
                                              p_weekdays, p_until);
  else
    result := public.create_scheduled_message(p_id, p_space, '-', p_date, p_time, p_timezone,
                                              p_repeat, p_weekdays, p_until);
  end if;
  perform private.check_sealed(result.space_id, p_sealed, p_sender_key, p_recipient_key, 110000);

  update public.scheduled_messages
  set body = null, sealed = p_sealed, sender_key = p_sender_key,
      recipient_key = p_recipient_key, rev = p_rev
  where id = p_id
  returning * into result;
  return result;
end;
$$;

-- The plain two again, with room for an encrypted file.
create or replace function public.add_sticker(p_space uuid, p_id uuid)
returns public.space_stickers
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  size bigint;
  result public.space_stickers;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_id is null then raise exception 'invalid_input'; end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  -- One add at a time per room, so the limit holds when both add together.
  perform pg_advisory_xact_lock(hashtextextended('add_sticker:' || p_space::text, 0));

  select * into result from public.space_stickers where id = p_id;
  if found then
    if result.space_id <> p_space or result.created_by <> me then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  select (metadata ->> 'size')::bigint into size from storage.objects
  where bucket_id = 'space-stickers'
    and name = p_space::text || '/' || p_id::text || '.webp'
    and owner_id = me::text;
  if not found or size is null or size < 1 then raise exception 'no_file'; end if;
  if size > 102433 then raise exception 'too_large'; end if;

  if (select count(*) from public.space_stickers
      where space_id = p_space and deleted_at is null) >= 200 then
    raise exception 'sticker_limit';
  end if;

  insert into public.space_stickers (id, space_id, created_by, bytes)
  values (p_id, p_space, me, size)
  returning * into result;
  return result;
end;
$$;

create or replace function public.add_room_sound(
  p_space uuid,
  p_id uuid,
  p_name text,
  p_icon text,
  p_format text,
  p_duration_ms int
)
returns public.room_sounds
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean text := btrim(regexp_replace(coalesce(p_name, ''), '[[:space:][:cntrl:]]+', ' ', 'g'));
  size bigint;
  mime text;
  result public.room_sounds;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_id is null then raise exception 'invalid_input'; end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  -- One at a time per room, with the photos and voice notes: they share the budget.
  perform pg_advisory_xact_lock(hashtextextended('room_media:' || p_space::text, 0));

  select * into result from public.room_sounds where id = p_id;
  if found then
    if result.space_id <> p_space or result.created_by <> me then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  if char_length(clean) not between 1 and 30
     or p_icon is null or p_icon !~ '^[a-z][a-z-]{0,19}$'
     or p_format is null or p_format not in ('m4a', 'mp3', 'ogg', 'wav')
     or p_duration_ms is null or p_duration_ms not between 1 and 30500 then
    raise exception 'invalid_input';
  end if;
  -- A sound belongs to two: one made alone would be hidden from whoever joins later.
  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  select (metadata ->> 'size')::bigint, metadata ->> 'mimetype' into size, mime
  from storage.objects
  where bucket_id = 'room-sounds'
    and name = p_space::text || '/' || p_id::text || '.' || p_format
    and owner_id = me::text;
  if not found or size is null or size < 1 then raise exception 'no_file'; end if;
  if size > 512033 then raise exception 'too_large'; end if;
  -- An encrypted file says nothing of what it holds.
  if mime is distinct from 'application/octet-stream' and mime is distinct from (case p_format
      when 'm4a' then 'audio/mp4' when 'mp3' then 'audio/mpeg'
      when 'ogg' then 'audio/ogg' when 'wav' then 'audio/wav' end) then
    raise exception 'wrong_type';
  end if;

  -- Counted since the two are together: what an earlier couple left takes none of the 20 places.
  if (select count(*) from public.room_sounds
      where space_id = p_space and created_at >= private.board_since(p_space)) >= 20 then
    raise exception 'sound_limit';
  end if;
  if private.room_bytes(p_space) + size > (select room_bytes from private.media_budget())
     or private.project_file_bytes() > (select project_bytes from private.media_budget()) then
    raise exception 'storage_full';
  end if;

  insert into public.room_sounds (id, space_id, created_by, name, icon, format, bytes, duration_ms)
  values (p_id, p_space, me, clean, p_icon, p_format, size::int, p_duration_ms)
  returning * into result;
  return result;
end;
$$;

create function public.add_sealed_sticker(
  p_space uuid,
  p_id uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid
)
returns public.space_stickers
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.space_stickers;
begin
  result := public.add_sticker(p_space, p_id);
  if result.sealed is not null then return result; end if;
  perform private.check_sealed(p_space, p_sealed, p_sender_key, p_recipient_key, 2000);
  update public.space_stickers
  set sealed = p_sealed, sender_key = p_sender_key, recipient_key = p_recipient_key
  where id = p_id
  returning * into result;
  return result;
end;
$$;

-- The sound's name is inside the sealed value; the column holds a stand-in.
create function public.add_sealed_room_sound(
  p_space uuid,
  p_id uuid,
  p_sealed text,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_icon text,
  p_format text,
  p_duration_ms int
)
returns public.room_sounds
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.room_sounds;
begin
  result := public.add_room_sound(p_space, p_id, '-', p_icon, p_format, p_duration_ms);
  if result.sealed is not null then return result; end if;
  perform private.check_sealed(p_space, p_sealed, p_sender_key, p_recipient_key, 2000);
  update public.room_sounds
  set sealed = p_sealed, sender_key = p_sender_key, recipient_key = p_recipient_key
  where id = p_id
  returning * into result;
  return result;
end;
$$;

revoke all on function
  public.send_sealed(uuid, uuid, text, text, uuid, uuid, uuid),
  public.send_sealed_media(uuid, uuid, text, text, uuid, uuid),
  public.edit_sealed_message(uuid, text, uuid, uuid, integer),
  public.add_sealed_preview(uuid, text, uuid, uuid, integer),
  public.reseal_item(text, uuid, text, uuid, uuid, integer),
  public.send_sealed_secret(uuid, uuid, text, text, uuid, uuid, integer),
  public.open_secret(uuid, uuid, boolean, boolean),
  public.save_sealed_scheduled(uuid, uuid, text, uuid, uuid, date, time, text, text, smallint[], date, boolean, integer),
  public.add_sealed_sticker(uuid, uuid, text, uuid, uuid),
  public.add_sealed_room_sound(uuid, uuid, text, uuid, uuid, text, text, int)
  from public, anon;
grant execute on function
  public.send_sealed(uuid, uuid, text, text, uuid, uuid, uuid),
  public.send_sealed_media(uuid, uuid, text, text, uuid, uuid),
  public.edit_sealed_message(uuid, text, uuid, uuid, integer),
  public.add_sealed_preview(uuid, text, uuid, uuid, integer),
  public.reseal_item(text, uuid, text, uuid, uuid, integer),
  public.send_sealed_secret(uuid, uuid, text, text, uuid, uuid, integer),
  public.open_secret(uuid, uuid, boolean, boolean),
  public.save_sealed_scheduled(uuid, uuid, text, uuid, uuid, date, time, text, text, smallint[], date, boolean, integer),
  public.add_sealed_sticker(uuid, uuid, text, uuid, uuid),
  public.add_sealed_room_sound(uuid, uuid, text, uuid, uuid, text, text, int)
  to authenticated;
