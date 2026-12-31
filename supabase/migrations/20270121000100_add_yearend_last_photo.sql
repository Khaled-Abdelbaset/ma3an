-- MA3-322: the last photo of the year. The report ends by asking the two of them to take one
-- together, so this is the one kind that is added AFTER the reveal: from 11 PM until a week after
-- midnight, for whoever watches the report later. Both see it at once. Everything else still
-- closes at 11 PM.
alter table public.yearend_items drop constraint yearend_items_kind;
alter table public.yearend_items add constraint yearend_items_kind check (kind in (
  'photo', 'top', 'letter', 'chat', 'prediction', 'voice', 'video', 'song', 'word',
  'question', 'answer', 'capsule', 'card', 'goal', 'wish', 'last'));
alter table public.yearend_items drop constraint yearend_items_file;
alter table public.yearend_items add constraint yearend_items_file check (
  (file_id is null) = (file_bytes is null)
  and (file_id is not null) = (kind in ('photo', 'top', 'chat', 'voice', 'video', 'song', 'last')));

-- As lock_yearend, for the last photo's own time.
create function private.lock_yearend_last(p_space uuid, p_year integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.yearend_years;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_year is null then raise exception 'invalid_input'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  perform pg_advisory_xact_lock(hashtextextended('yearend:' || p_space::text, 0));
  select * into w from public.yearend_years where space_id = p_space and year = p_year;
  if not found or clock_timestamp() < w.reveal_at then raise exception 'not_open'; end if;
  if clock_timestamp() >= w.midnight_at + interval '7 days' then raise exception 'closed'; end if;
end;
$$;
revoke all on function private.lock_yearend_last(uuid, integer) from public, anon, authenticated;

-- An upload is allowed for as long as the last photo is. A file no item keeps is deleted after a
-- day, so this opens nothing else.
create or replace function private.yearend_upload_allowed(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.yearend_years y
      where y.space_id = p_space and y.opens_at <= now() and now() < y.midnight_at + interval '7 days'
    )
    and private.project_file_bytes() < (select project_bytes from private.media_budget())
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'room-yearend'
        and o.name like p_space::text || '/%'
        and o.owner_id = (select auth.uid())::text
        and not exists (
          select 1 from public.yearend_items i where i.file_id = private.yearend_file_id(o.name)
        )
    ) < 4;
$$;

create or replace function private.yearend_file_limit(p_kind text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_kind
    when 'photo' then 225280 + 33
    when 'top' then 225280 + 33
    when 'last' then 225280 + 33
    when 'chat' then 409600 + 33
    when 'voice' then 409600 + 33
    when 'song' then 4194304 + 33
    when 'video' then 8388608 + 33
  end;
$$;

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
  if p_kind = 'last' then perform private.lock_yearend_last(p_space, p_year);
  else perform private.lock_yearend(p_space, p_year);
  end if;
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

create or replace function public.delete_yearend_item(p_id uuid)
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
  if item.kind = 'last' then perform private.lock_yearend_last(item.space_id, item.year);
  else perform private.lock_yearend(item.space_id, item.year);
  end if;
  if item.kind = 'question' and exists (select 1 from public.yearend_items where ref_id = p_id) then
    raise exception 'answered';
  end if;
  delete from public.yearend_items where id = p_id;
end;
$$;
