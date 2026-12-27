-- MA3-322 (docs/SIT_DOWN_PLAN.md): adding, changing and removing what a person puts in the month,
-- and the private bucket of its photos and voice notes.
--
-- Errors: not_authenticated, invalid_input, not_couple, no_partner, not_switched, stale_epoch,
-- no_cycle, not_started, already_shown, not_found, no_file, too_large, storage_full, too_many,
-- rate_limited.

-- Photos and voice notes, sealed on the phone, at <space_id>/<file_id>.bin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-sitdown', 'room-sitdown', false, 716933, array['application/octet-stream']);

create function private.sit_file_space(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.bin$')
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

create function private.sit_file_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when private.sit_file_space(p_name) is not null
    then substr(split_part(p_name, '/', 2), 1, 36)::uuid end;
$$;

revoke all on function private.sit_file_space(text), private.sit_file_id(text) from public, anon;
grant execute on function private.sit_file_space(text), private.sit_file_id(text) to authenticated;

-- May the caller upload one more? Counts only the caller's own unsaved files, so the answer
-- says nothing about the other person's.
create function private.sit_upload_allowed(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.project_file_bytes() < (select project_bytes from private.media_budget())
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'room-sitdown'
        and o.name like p_space::text || '/%'
        and o.owner_id = (select auth.uid())::text
        and not exists (
          select 1 from public.sit_items i where i.media_id = private.sit_file_id(o.name)
        )
    ) < 20;
$$;
revoke all on function private.sit_upload_allowed(uuid) from public, anon;
grant execute on function private.sit_upload_allowed(uuid) to authenticated;

create policy sit_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-sitdown'
    and private.room_since(private.sit_file_space(name)) is not null
    and private.sit_upload_allowed(private.sit_file_space(name))
  );
-- The uploader reads its own file. The partner needs an item they may read: the inner select is
-- under sit_items' own policy.
create policy sit_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'room-sitdown'
    and private.room_since(private.sit_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.sit_items i
        where i.media_id = private.sit_file_id(name)
          and i.space_id = private.sit_file_space(name)
      )
    )
  );

-- p_slot: note (a note or a moment; which one is sealed), face, thanks, letter, selfie. The last
-- three belong to a sit-down that has started.
create function public.add_sit_item(
  p_space uuid,
  p_id uuid,
  p_slot text,
  p_day date,
  p_shared boolean,
  p_sealed text,
  p_epoch integer,
  p_media_id uuid default null,
  p_media_kind text default null
)
returns public.sit_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  cycle public.sit_cycles;
  result public.sit_items;
  bytes bigint;
  shown timestamptz;
  is_shared boolean;
begin
  perform private.lock_sit(p_space);
  if p_id is null or p_slot is null or p_slot not in ('note', 'face', 'thanks', 'letter', 'selfie')
     or p_day is null or p_day not between current_date - 62 and current_date + 1
     or p_shared is null
     or (p_media_id is null) <> (p_media_kind is null)
     or (p_media_id is not null and p_slot not in ('note', 'selfie'))
     or (p_media_kind is not null and p_media_kind not in ('photo', 'voice'))
     or (p_slot = 'selfie' and p_media_kind is distinct from 'photo') then
    raise exception 'invalid_input';
  end if;

  -- A retry of a call that did arrive.
  select * into result from public.sit_items where id = p_id;
  if found then
    if result.space_id <> p_space or result.author_id <> me then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  select * into cycle from public.sit_cycles
  where space_id = p_space and ended_at is null
    and created_at >= private.board_since(p_space)
  for update;
  if not found then raise exception 'no_cycle'; end if;
  if p_slot in ('thanks', 'letter', 'selfie') and cycle.started_at is null then
    raise exception 'not_started';
  end if;
  perform private.check_sit_sealed(p_space, p_sealed, p_epoch, 24000);

  if (select count(*) from public.sit_items
      where author_id = me and created_at > clock_timestamp() - interval '1 day') >= 100 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.sit_items where cycle_id = cycle.id and author_id = me) >= 300
     or (p_media_id is not null and (
       select count(*) from public.sit_items
       where cycle_id = cycle.id and author_id = me and media_id is not null) >= 60) then
    raise exception 'too_many';
  end if;

  if p_media_id is not null then
    select (metadata ->> 'size')::bigint into bytes from storage.objects
    where bucket_id = 'room-sitdown' and name = p_space::text || '/' || p_media_id::text || '.bin'
      and owner_id = me::text;
    if bytes is null or bytes < 1 then raise exception 'no_file'; end if;
    if bytes > (case p_media_kind when 'photo' then 409633 else 716933 end) then
      raise exception 'too_large';
    end if;
    if private.project_file_bytes() > (select project_bytes from private.media_budget()) then
      raise exception 'storage_full';
    end if;
  end if;

  is_shared := p_slot in ('thanks', 'selfie') or (p_shared and p_slot <> 'letter');
  -- Thanks and the picture are said out loud; a letter waits for the next sit-down.
  shown := case when p_slot in ('thanks', 'selfie') then clock_timestamp() end;

  if p_slot = 'face' then
    select * into result from public.sit_items
    where cycle_id = cycle.id and author_id = me and day = p_day and slot = 'face';
    if found then
      -- A face already on the table is not rewritten.
      if result.shown_at is not null then raise exception 'already_shown'; end if;
      delete from public.sit_items where id = result.id;
    end if;
  elsif p_slot = 'selfie' then
    delete from public.sit_items where cycle_id = cycle.id and slot = 'selfie';
  end if;

  begin
    insert into public.sit_items
      (id, cycle_id, space_id, author_id, slot, day, shared, sealed, epoch,
       media_id, media_bytes, media_kind, shown_at)
    values
      (p_id, cycle.id, p_space, me, p_slot, p_day, is_shared, p_sealed, p_epoch,
       p_media_id, bytes::integer, p_media_kind, shown)
    returning * into result;
  exception
    -- A second thank-you or letter, or a file that belongs to another item.
    when unique_violation then raise exception 'invalid_input';
  end;

  -- Only what the other may see moves the number both watch.
  if shown is not null then
    update public.sit_cycles set rev = rev + 1 where id = cycle.id;
  end if;
  return result;
end;
$$;

-- Words and sharing of one's own item, while it is still unseen. Its file stays; a new picture or
-- recording is a new item.
create function public.edit_sit_item(p_id uuid, p_shared boolean, p_sealed text, p_epoch integer)
returns public.sit_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.sit_items;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into result from public.sit_items where id = p_id and author_id = me;
  if not found then raise exception 'not_found'; end if;
  perform private.lock_sit(result.space_id);
  select * into result from public.sit_items where id = p_id for update;
  if not found or result.created_at < private.board_since(result.space_id)
     or exists (select 1 from public.sit_cycles c
                where c.id = result.cycle_id and c.ended_at is not null) then
    raise exception 'not_found';
  end if;
  if result.shown_at is not null then raise exception 'already_shown'; end if;
  if p_shared is null then raise exception 'invalid_input'; end if;
  perform private.check_sit_sealed(result.space_id, p_sealed, p_epoch, 24000);

  update public.sit_items
  set shared = p_shared and slot <> 'letter', sealed = p_sealed, epoch = p_epoch,
      updated_at = clock_timestamp()
  where id = p_id
  returning * into result;
  return result;
end;
$$;

-- Harmless when it is already gone. The nightly job removes its file.
create function public.delete_sit_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  item public.sit_items;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into item from public.sit_items where id = p_id and author_id = me;
  if not found then return; end if;
  perform private.lock_sit(item.space_id);
  select * into item from public.sit_items where id = p_id for update;
  if not found then return; end if;
  if item.shown_at is not null then raise exception 'already_shown'; end if;
  if item.created_at < private.board_since(item.space_id)
     or exists (select 1 from public.sit_cycles c
                where c.id = item.cycle_id and c.ended_at is not null) then
    raise exception 'not_found';
  end if;
  delete from public.sit_items where id = p_id;
end;
$$;

revoke all on function
  public.add_sit_item(uuid, uuid, text, date, boolean, text, integer, uuid, text),
  public.edit_sit_item(uuid, boolean, text, integer),
  public.delete_sit_item(uuid)
  from public, anon;
grant execute on function
  public.add_sit_item(uuid, uuid, text, date, boolean, text, integer, uuid, text),
  public.edit_sit_item(uuid, boolean, text, integer),
  public.delete_sit_item(uuid)
  to authenticated;
