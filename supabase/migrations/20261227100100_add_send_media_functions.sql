-- MA3-11 (SM3, SM4, X8): sending a photo, a voice note or a built-in sound, and the storage
-- budget. send_message() is left as it is; these follow the same rules (member, Room, partner,
-- rate limit, retry with the same client id).
--
-- Errors: not_authenticated, invalid_input, invalid_kind, invalid_sound, not_member, not_couple,
-- no_partner, rate_limited, no_file, too_large, storage_full.

-- The checks every send shares. Takes the same per-person lock as send_message().
create function private.check_room_send(p_space uuid, p_client_id uuid)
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
  if p_space is null or p_client_id is null then raise exception 'invalid_input'; end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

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
  return null;
end;
$$;
revoke all on function private.check_room_send(uuid, uuid) from public, anon, authenticated;

-- The size of a file I uploaded, or null.
create function private.my_media_file_size(p_path text)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select (metadata ->> 'size')::bigint from storage.objects
  where bucket_id = 'room-media' and name = p_path and owner_id = (select auth.uid())::text;
$$;
revoke all on function private.my_media_file_size(text) from public, anon, authenticated;

-- Records the uploaded file(s) <p_id> and sends the message, in one step. p_id is also the
-- message's client id.
create function public.send_media_message(
  p_space uuid,
  p_id uuid,
  p_kind text,
  p_duration_ms int default null,
  p_width int default null,
  p_height int default null,
  p_waveform smallint[] default null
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

  base := p_space::text || '/' || p_kind || '/' || p_id::text;
  if p_kind = 'photo' then
    if p_width is null or p_height is null then raise exception 'invalid_input'; end if;
    main := private.my_media_file_size(base || '.jpg');
    thumb := private.my_media_file_size(base || '_thumb.jpg');
    if main is null or thumb is null then raise exception 'no_file'; end if;
    if main > 409600 or thumb > 40960 then raise exception 'too_large'; end if;
  else
    if p_duration_ms is null or p_duration_ms not between 1 and 121000 then
      raise exception 'invalid_input';
    end if;
    main := private.my_media_file_size(base || '.m4a');
    if main is null then raise exception 'no_file'; end if;
    if main > 716800 then raise exception 'too_large'; end if;
  end if;
  if main < 1 then raise exception 'no_file'; end if;

  -- One at a time per room, so the budget holds when both send together.
  perform pg_advisory_xact_lock(hashtextextended('room_media:' || p_space::text, 0));
  if private.room_bytes(p_space) + main + thumb
       > (select room_bytes from private.media_budget())
     or private.project_file_bytes() > (select project_bytes from private.media_budget()) then
    raise exception 'storage_full';
  end if;

  insert into public.room_media
    (id, space_id, created_by, kind, bytes, duration_ms, width, height, waveform)
  values (
    p_id, p_space, me, p_kind, (main + thumb)::int,
    case when p_kind = 'voice' then p_duration_ms end,
    case when p_kind = 'photo' then p_width end,
    case when p_kind = 'photo' then p_height end,
    case when p_kind = 'voice' then p_waveform[1:64] end
  );

  insert into public.messages (space_id, sender_id, client_id, kind, item_id)
  values (p_space, me, p_id, p_kind, p_id::text)
  returning * into result;
  return result;
end;
$$;

-- A built-in sound: the app ships the audio, so the message carries its name only.
create function public.send_sound(p_space uuid, p_client_id uuid, p_sound text)
returns public.messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.messages;
begin
  result := private.check_room_send(p_space, p_client_id);
  if result.id is not null then return result; end if;
  if p_sound is null or p_sound <> all (array['heartbeat', 'kiss', 'chime', 'bird', 'knock']) then
    raise exception 'invalid_sound';
  end if;

  insert into public.messages (space_id, sender_id, client_id, kind, item_id)
  values (p_space, auth.uid(), p_client_id, 'sound', p_sound)
  returning * into result;
  return result;
end;
$$;

-- X8: what this Room uses, and whether it may still upload. percent is the fuller of the Room's
-- own budget and the whole project's, so it reaches 100 exactly when uploads are refused.
create function public.room_storage_usage(p_space uuid)
returns table (
  photo_bytes   bigint,
  voice_bytes   bigint,
  sticker_bytes bigint,
  budget_bytes  bigint,
  old_voice_bytes bigint,
  percent       int
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;

  return query
  select
    private.room_bytes(p_space, 'photo'),
    private.room_bytes(p_space, 'voice'),
    private.room_bytes(p_space, 'sticker'),
    b.room_bytes,
    coalesce((select sum(m.bytes) from public.room_media m
              where m.space_id = p_space and m.kind = 'voice'
                and m.created_at < now() - interval '30 days'
                and m.created_at >= private.room_since(p_space)), 0)::bigint,
    floor(100 * greatest(
      private.room_bytes(p_space)::numeric / b.room_bytes,
      private.project_file_bytes()::numeric / b.project_bytes
    ))::int
  from private.media_budget() b;
end;
$$;

-- X8: one tap removes voice notes older than 30 days, for both partners. The messages stay and
-- show that the note was cleared; the nightly job removes the files. Returns how many.
create function public.clean_old_voice_notes(p_space uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed int;
  since timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_member'; end if;

  delete from public.room_media
  where space_id = p_space and kind = 'voice'
    and created_at < now() - interval '30 days'
    and created_at >= since;
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function
  public.send_media_message(uuid, uuid, text, int, int, int, smallint[]),
  public.send_sound(uuid, uuid, text),
  public.room_storage_usage(uuid),
  public.clean_old_voice_notes(uuid)
  from public, anon;
grant execute on function
  public.send_media_message(uuid, uuid, text, int, int, int, smallint[]),
  public.send_sound(uuid, uuid, text),
  public.room_storage_usage(uuid),
  public.clean_old_voice_notes(uuid)
  to authenticated;
