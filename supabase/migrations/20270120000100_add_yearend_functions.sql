-- MA3-322 (docs/YEAR_END.md): opening a year, adding, crowning and removing. Every write checks
-- the server's clock against the year's own instants, so nothing is added or changed after 11 PM.
--
-- Errors: not_authenticated, invalid_input, not_couple, no_partner, not_switched, stale_epoch,
-- not_open, closed, taken, answered, not_found, no_file, too_large, storage_full, rate_limited, has_top.

-- Makes this year's year-end once its window has begun, with the caller's time zone if nobody
-- opened it before, and returns every year of the Room with the server's time.
create function public.open_yearend(p_space uuid, p_time_zone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  this_year integer;
  w record;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_time_zone is null
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'invalid_input';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('yearend:' || p_space::text, 0));
  this_year := extract(year from clock_timestamp() at time zone p_time_zone)::integer;
  select * into w from private.yearend_window(this_year, p_time_zone);
  if clock_timestamp() >= w.opens_at and clock_timestamp() < w.reveal_at
     and private.room_has_partner(p_space) then
    insert into public.yearend_years (space_id, year, time_zone, opens_at, reveal_at, midnight_at)
    values (p_space, this_year, p_time_zone, w.opens_at, w.reveal_at, w.midnight_at)
    on conflict (space_id, year) do nothing;
  end if;

  return jsonb_build_object(
    'now', clock_timestamp(),
    'years', coalesce((
      select jsonb_agg(
        (to_jsonb(y) - 'space_id' - 'created_at') || jsonb_build_object(
          -- Who sealed a capsule that year, told only from the reveal: the capsule itself waits.
          'capsules', coalesce((
            select jsonb_agg(i.author_id) from public.yearend_items i
            where i.space_id = p_space and i.year = y.year and i.kind = 'capsule'
              and y.reveal_at <= clock_timestamp()
              and i.created_at >= private.board_since(p_space)
          ), '[]'::jsonb))
        order by y.year desc)
      from public.yearend_years y where y.space_id = p_space
    ), '[]'::jsonb)
  );
end;
$$;

-- The caller's Room and its year, open for changes, with the Room locked.
create function private.lock_yearend(p_space uuid, p_year integer)
returns public.yearend_years
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.yearend_years;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_year is null then raise exception 'invalid_input'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  perform pg_advisory_xact_lock(hashtextextended('yearend:' || p_space::text, 0));
  select * into result from public.yearend_years where space_id = p_space and year = p_year;
  if not found or clock_timestamp() < result.opens_at then raise exception 'not_open'; end if;
  -- clock_timestamp, not now(): a call that waited for the lock past 11 PM is late.
  if clock_timestamp() >= result.reveal_at then raise exception 'closed'; end if;
  return result;
end;
$$;
revoke all on function private.lock_yearend(uuid, integer) from public, anon, authenticated;

-- The largest sealed file of each kind, in bytes (the 33 are the sealing's own).
create function private.yearend_file_limit(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'photo' then 225280 + 33
    when 'top' then 225280 + 33
    when 'chat' then 409600 + 33
    when 'voice' then 409600 + 33
    when 'song' then 4194304 + 33
    when 'video' then 8388608 + 33
  end;
$$;
revoke all on function private.yearend_file_limit(text) from public, anon, authenticated;

-- Adds one item, or replaces the caller's own item p_id. p_file_id is the file it keeps or a new
-- upload's id.
create function public.save_yearend_item(
  p_space uuid,
  p_year integer,
  p_id uuid,
  p_kind text,
  p_slot integer,
  p_sealed text,
  p_epoch integer,
  p_ref uuid default null,
  p_file_id uuid default null
)
returns public.yearend_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  room public.spaces;
  old public.yearend_items;
  result public.yearend_items;
  question public.yearend_items;
  bytes bigint;
  had boolean;
begin
  perform private.lock_yearend(p_space, p_year);
  if not private.room_has_partner(p_space) then raise exception 'no_partner'; end if;
  if p_id is null or p_kind is null or p_slot is null
     or p_sealed is null or char_length(p_sealed) not between 1 and 24000 or p_epoch is null then
    raise exception 'invalid_input';
  end if;
  select * into room from public.spaces where id = p_space;
  if room.sealed_from is null then raise exception 'not_switched'; end if;
  if p_epoch <> room.key_epoch then raise exception 'stale_epoch'; end if;

  select * into old from public.yearend_items where id = p_id;
  had := found;
  if had and (old.author_id <> me or old.space_id <> p_space or old.year <> p_year
              or old.kind <> p_kind or old.slot <> p_slot or old.ref_id is distinct from p_ref) then
    raise exception 'invalid_input';
  end if;
  if had and p_kind = 'question'
     and exists (select 1 from public.yearend_items where ref_id = p_id) then
    -- A retry of the same words is harmless; new words would change what was answered.
    if old.sealed = p_sealed then return old; end if;
    raise exception 'answered';
  end if;

  if p_kind = 'answer' then
    select * into question from public.yearend_items
    where id = p_ref and space_id = p_space and year = p_year and kind = 'question'
      and author_id <> me and created_at >= private.board_since(p_space);
    if not found or question.slot <> p_slot then raise exception 'not_found'; end if;
  elsif p_ref is not null then
    raise exception 'invalid_input';
  end if;

  if (p_file_id is not null) <> (private.yearend_file_limit(p_kind) is not null) then
    raise exception 'invalid_input';
  end if;
  if p_file_id is not null and had and old.file_id = p_file_id then
    bytes := old.file_bytes;
  elsif p_file_id is not null then
    select (metadata ->> 'size')::bigint into bytes from storage.objects
    where bucket_id = 'room-yearend' and name = p_space::text || '/' || p_file_id::text || '.bin'
      and owner_id = me::text;
    if bytes is null or bytes < 1 then raise exception 'no_file'; end if;
    if bytes > private.yearend_file_limit(p_kind) then raise exception 'too_large'; end if;
    -- One person's year: 17 MB of files at the very most.
    if bytes + coalesce((select sum(file_bytes) from public.yearend_items
                         where space_id = p_space and year = p_year and author_id = me
                           and id <> p_id), 0) > 17825792
       or private.project_file_bytes() > (select project_bytes from private.media_budget()) then
      raise exception 'storage_full';
    end if;
  end if;

  if not had and (select count(*) from public.yearend_items
                  where author_id = me and created_at > clock_timestamp() - interval '1 day') >= 200
  then
    raise exception 'rate_limited';
  end if;

  begin
    if had then
      update public.yearend_items
      set sealed = p_sealed, epoch = p_epoch, file_id = p_file_id, file_bytes = bytes,
          updated_at = clock_timestamp()
      where id = p_id
      returning * into result;
    else
      insert into public.yearend_items
        (id, space_id, year, author_id, kind, slot, ref_id, sealed, epoch, file_id, file_bytes)
      values
        (p_id, p_space, p_year, me, p_kind, p_slot, p_ref, p_sealed, p_epoch, p_file_id, bytes)
      returning * into result;
    end if;
  exception
    -- The slot is filled already, or the file belongs to another item.
    when unique_violation then raise exception 'taken';
    when check_violation then raise exception 'invalid_input';
  end;
  -- A top three is one of two things: photos of its own, or crowns on the months.
  if p_kind = 'top' then
    update public.yearend_items set crown = null
    where space_id = p_space and year = p_year and author_id = me and crown is not null;
  end if;
  return result;
end;
$$;

-- Puts one of my photos in my top three (1 to 3), taking the place from the one that had it; null
-- takes it out. Refused (has_top) while the caller has a separate top three.
create function public.set_yearend_crown(p_id uuid, p_crown integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  item public.yearend_items;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_crown is not null and p_crown not between 1 and 3 then raise exception 'invalid_input'; end if;
  select * into item from public.yearend_items where id = p_id and author_id = me and kind = 'photo';
  if not found then raise exception 'not_found'; end if;
  perform private.lock_yearend(item.space_id, item.year);
  if p_crown is not null and exists (
    select 1 from public.yearend_items
    where space_id = item.space_id and year = item.year and author_id = me and kind = 'top'
  ) then
    raise exception 'has_top';
  end if;
  update public.yearend_items set crown = null
  where space_id = item.space_id and year = item.year and author_id = me and crown = p_crown
    and id <> p_id;
  update public.yearend_items set crown = p_crown, updated_at = clock_timestamp() where id = p_id;
end;
$$;

-- Harmless when already gone. The nightly job removes the file.
create function public.delete_yearend_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  item public.yearend_items;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into item from public.yearend_items where id = p_id;
  if not found then return; end if;
  if item.author_id <> me then raise exception 'not_found'; end if;
  perform private.lock_yearend(item.space_id, item.year);
  if item.kind = 'question' and exists (select 1 from public.yearend_items where ref_id = p_id) then
    raise exception 'answered';
  end if;
  delete from public.yearend_items where id = p_id;
end;
$$;

revoke all on function
  public.open_yearend(uuid, text),
  public.save_yearend_item(uuid, integer, uuid, text, integer, text, integer, uuid, uuid),
  public.set_yearend_crown(uuid, integer),
  public.delete_yearend_item(uuid)
  from public, anon;
grant execute on function
  public.open_yearend(uuid, text),
  public.save_yearend_item(uuid, integer, uuid, text, integer, text, integer, uuid, uuid),
  public.set_yearend_crown(uuid, integer),
  public.delete_yearend_item(uuid)
  to authenticated;
