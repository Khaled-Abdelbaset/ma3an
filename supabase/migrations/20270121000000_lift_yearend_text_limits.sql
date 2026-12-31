-- MA3-322: letters, captions and every other text of the year-end may be as long as they like.
-- The app sets no length any more. What is left here only keeps one call from filling the
-- database: a million sealed characters is a letter of more than a hundred pages.
alter table public.yearend_items drop constraint yearend_items_sealed_check;
alter table public.yearend_items
  add constraint yearend_items_sealed_check check (char_length(sealed) <= 1000000);

-- The same function as in 20270120000100, with that number.
create or replace function public.save_yearend_item(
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
     or p_sealed is null or char_length(p_sealed) not between 1 and 1000000 or p_epoch is null then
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
