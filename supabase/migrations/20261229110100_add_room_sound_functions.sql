-- MA3-11 (R3-6): saving, listing, deleting and sending the couple's own sounds.
--
-- Errors: not_authenticated, invalid_input, not_member, not_couple, no_partner, no_file,
-- too_large, wrong_type, sound_limit, storage_full, not_yours, sound_gone.

-- Records an uploaded file as a sound of the Room. Calling it again with the same id returns the
-- same row, so a lost answer can be retried. The length is what the phone measured: the database
-- cannot listen to a file, so the size limit is what truly bounds it.
create function public.add_room_sound(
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
  if size > 512000 then raise exception 'too_large'; end if;
  if mime is distinct from (case p_format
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

-- The sounds both of us can hear, newest first: the picker. Someone whose earlier partner left
-- can still play the old ones in old messages (the table's own policy), but not send them on.
create function public.list_room_sounds(p_space uuid)
returns setof public.room_sounds
language sql
stable
security invoker
set search_path = ''
as $$
  select * from public.room_sounds
  where space_id = p_space and created_at >= private.board_since(p_space)
  order by created_at desc, id desc;
$$;

-- Only the maker deletes a sound. One that is already gone is fine: the answer may have been lost.
create function public.remove_room_sound(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.room_sounds s
             where s.id = p_id and s.created_by <> auth.uid()
               and s.created_at >= private.room_since(s.space_id)) then
    raise exception 'not_yours';
  end if;
  delete from public.room_sounds s
  where s.id = p_id and s.created_by = auth.uid()
    and s.created_at >= private.room_since(s.space_id);
end;
$$;

revoke all on function
  public.add_room_sound(uuid, uuid, text, text, text, int),
  public.list_room_sounds(uuid),
  public.remove_room_sound(uuid)
  from public, anon;
grant execute on function
  public.add_room_sound(uuid, uuid, text, text, text, int),
  public.list_room_sounds(uuid),
  public.remove_room_sound(uuid)
  to authenticated;

-- As in 20261227100100, and now also 'u/<id>' of a sound of THIS Room that both can hear.
create or replace function public.send_sound(p_space uuid, p_client_id uuid, p_sound text)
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
  if p_sound like 'u/%' then
    -- Locked until the message is in, so a sound deleted meanwhile is refused, not sent.
    perform 1 from public.room_sounds s
    where s.space_id = p_space and 'u/' || s.id::text = p_sound
      and s.created_at >= private.board_since(p_space)
    for key share;
    if not found then raise exception 'sound_gone'; end if;
  elsif p_sound is null
     or p_sound <> all (array['heartbeat', 'kiss', 'chime', 'bird', 'knock']) then
    raise exception 'invalid_sound';
  end if;

  insert into public.messages (space_id, sender_id, client_id, kind, item_id)
  values (p_space, auth.uid(), p_client_id, 'sound', p_sound)
  returning * into result;
  return result;
end;
$$;
