-- MA3-322 (docs/MEMORIES.md): adding, changing and removing a memory. Only sealed content: the
-- Room must have switched to the Room key, which needs both phones on a version that has it.
--
-- Errors: not_authenticated, invalid_input, not_couple, no_partner, not_switched, stale_epoch,
-- not_found, no_file, too_large, storage_full, too_many, rate_limited.

-- What the two writers share. p_new_photo is false when the memory keeps the photo it has. Returns
-- that file's size, or null.
create function private.check_memory(
  p_space uuid,
  p_kind text,
  p_day date,
  p_opens_at timestamptz,
  p_sealed text,
  p_epoch integer,
  p_photo_id uuid,
  p_new_photo boolean
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.spaces;
  bytes bigint;
  midnight timestamptz;
begin
  if p_kind is null or p_kind not in ('moment', 'date', 'trip', 'visit', 'anniversary', 'letter')
     or p_day is null or p_day not between '1900-01-01' and '2100-12-31'
     or p_sealed is null or char_length(p_sealed) not between 1 and 24000 or p_epoch is null then
    raise exception 'invalid_input';
  end if;
  if p_kind = 'letter' then
    midnight := p_day::timestamp at time zone 'UTC';
    -- Local midnight of that day is somewhere between these, wherever the phone is.
    if p_opens_at is null
       or p_opens_at not between midnight - interval '14 hours' and midnight + interval '12 hours' then
      raise exception 'invalid_input';
    end if;
  elsif p_opens_at is not null then
    raise exception 'invalid_input';
  end if;

  select * into room from public.spaces where id = p_space;
  if room.sealed_from is null then raise exception 'not_switched'; end if;
  if p_epoch <> room.key_epoch then raise exception 'stale_epoch'; end if;

  if p_photo_id is null or not p_new_photo then return null; end if;
  select (metadata ->> 'size')::bigint into bytes from storage.objects
  where bucket_id = 'room-memories' and name = p_space::text || '/' || p_photo_id::text || '.bin'
    and owner_id = (select auth.uid())::text;
  if bytes is null or bytes < 1 then raise exception 'no_file'; end if;
  if bytes > 409633 then raise exception 'too_large'; end if;

  -- One at a time per Room, so the budget holds when both add together.
  perform pg_advisory_xact_lock(hashtextextended('room_media:' || p_space::text, 0));
  if private.room_bytes(p_space) + bytes > (select room_bytes from private.media_budget())
     or private.project_file_bytes() > (select project_bytes from private.media_budget()) then
    raise exception 'storage_full';
  end if;
  return bytes::integer;
end;
$$;
revoke all on function
  private.check_memory(uuid, text, date, timestamptz, text, integer, uuid, boolean)
  from public, anon, authenticated;

create function public.add_memory(
  p_space uuid,
  p_id uuid,
  p_kind text,
  p_day date,
  p_sealed text,
  p_epoch integer,
  p_opens_at timestamptz default null,
  p_photo_id uuid default null
)
returns public.memories
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.memories;
  bytes integer;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_id is null then raise exception 'invalid_input'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('memories:' || p_space::text, 0));

  -- A retry of a call that did arrive.
  select * into result from public.memories where id = p_id;
  if found then
    if result.space_id <> p_space or result.author_id <> me then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;
  if (select count(*) from public.memories
      where author_id = me and created_at > clock_timestamp() - interval '1 day') >= 100 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.memories where space_id = p_space) >= 3000 then
    raise exception 'too_many';
  end if;
  bytes := private.check_memory(
    p_space, p_kind, p_day, p_opens_at, p_sealed, p_epoch, p_photo_id, true);

  begin
    insert into public.memories
      (id, space_id, author_id, kind, day, opens_at, photo_id, photo_bytes)
    values (p_id, p_space, me, p_kind, p_day, p_opens_at, p_photo_id, bytes)
    returning * into result;
  exception
    -- The photo already belongs to another memory.
    when unique_violation then raise exception 'invalid_input';
  end;
  insert into public.memory_bodies (memory_id, sealed, epoch) values (p_id, p_sealed, p_epoch);
  return result;
end;
$$;

-- The maker replaces the whole memory. p_photo_id is the one it has to keep, a new upload's id, or
-- null for none.
create function public.update_memory(
  p_id uuid,
  p_kind text,
  p_day date,
  p_sealed text,
  p_epoch integer,
  p_opens_at timestamptz default null,
  p_photo_id uuid default null
)
returns public.memories
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.memories;
  bytes integer;
  is_new boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into result from public.memories where id = p_id and author_id = me for update;
  if not found or private.room_since(result.space_id) is null
     or result.created_at < private.board_since(result.space_id) then
    raise exception 'not_found';
  end if;

  is_new := p_photo_id is distinct from result.photo_id;
  bytes := private.check_memory(
    result.space_id, p_kind, p_day, p_opens_at, p_sealed, p_epoch, p_photo_id, is_new);
  if not is_new then bytes := result.photo_bytes; end if;

  begin
    update public.memories
    set kind = p_kind, day = p_day, opens_at = p_opens_at, photo_id = p_photo_id,
        photo_bytes = bytes, updated_at = clock_timestamp()
    where id = p_id
    returning * into result;
  exception
    when unique_violation then raise exception 'invalid_input';
  end;
  update public.memory_bodies set sealed = p_sealed, epoch = p_epoch where memory_id = p_id;
  return result;
end;
$$;

-- Harmless when it is already gone, so a retry is not an error. The nightly job removes the file.
create function public.delete_memory(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  found_ public.memories;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into found_ from public.memories where id = p_id;
  if not found then return; end if;
  if found_.author_id <> me or private.room_since(found_.space_id) is null
     or found_.created_at < private.board_since(found_.space_id) then
    raise exception 'not_found';
  end if;
  delete from public.memories where id = p_id;
end;
$$;

revoke all on function
  public.add_memory(uuid, uuid, text, date, text, integer, timestamptz, uuid),
  public.update_memory(uuid, text, date, text, integer, timestamptz, uuid),
  public.delete_memory(uuid)
  from public, anon;
grant execute on function
  public.add_memory(uuid, uuid, text, date, text, integer, timestamptz, uuid),
  public.update_memory(uuid, text, date, text, integer, timestamptz, uuid),
  public.delete_memory(uuid)
  to authenticated;
