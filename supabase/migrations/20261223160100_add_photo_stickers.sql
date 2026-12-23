-- MA3-249: photo stickers. The phone cuts the sticker out, uploads only the result, then records
-- it with add_sticker(). A message stores 'u/<sticker id>', so the picture is uploaded once.
--
-- * Files: private bucket space-stickers at <space_id>/<sticker_id>.webp, at most 100 KB.
--   No update policy: a file never changes, so phones may cache it by its path.
-- * Rows: read by the two partners; written only by add_sticker / remove_sticker.
-- * Like the messages, a newcomer sees nothing from before they joined (private.room_since): a
--   sticker is made from a photo of the people who were there.
-- * Removing hides a sticker from the tray. The file stays while a message shows it; the nightly
--   job (next migration) removes files nothing uses.
create table public.space_stickers (
  id         uuid primary key,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes the stickers made from that person's photos.
  created_by uuid not null references auth.users (id) on delete cascade,
  bytes      int not null constraint space_stickers_bytes check (bytes between 1 and 102400),
  created_at timestamptz not null default clock_timestamp(),
  deleted_at timestamptz
);

create index space_stickers_space_idx on public.space_stickers (space_id, created_at desc);
-- "Is this sticker still shown by a message?"
create index messages_sticker_idx on public.messages (space_id, item_id) where kind = 'sticker';

alter table public.space_stickers enable row level security;
revoke all on public.space_stickers from anon, authenticated;
grant select on public.space_stickers to authenticated;

create policy space_stickers_select on public.space_stickers
  for select to authenticated
  using (created_at >= private.room_since(space_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('space-stickers', 'space-stickers', false, 102400, array['image/webp']);

-- The space of a sticker path, or null when the path is not exactly <uuid>/<uuid>.webp.
create function private.sticker_file_space(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
      then split_part(p_name, '/', 1)::uuid
  end;
$$;
revoke all on function private.sticker_file_space(text) from public, anon;
grant execute on function private.sticker_file_space(text) to authenticated;

create policy space_stickers_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'space-stickers'
    and private.room_since(private.sticker_file_space(name)) is not null
  );
-- The uploader may read its own file before add_sticker() records it; anyone else needs the row,
-- which its own policy limits to the partners and to stickers made since they joined.
create policy space_stickers_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'space-stickers'
    and private.room_since(private.sticker_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.space_stickers s
        where s.space_id = private.sticker_file_space(name)
          and name = s.space_id::text || '/' || s.id::text || '.webp'
      )
    )
  );

-- Records an uploaded file as a sticker of the room. Calling it again with the same id returns
-- the same row, so a lost answer can be retried.
create function public.add_sticker(p_space uuid, p_id uuid)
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
  if size > 102400 then raise exception 'too_large'; end if;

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

-- Either partner may remove a shared sticker (owner decision 2026-12-23).
create function public.remove_sticker(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  update public.space_stickers s
     set deleted_at = coalesce(s.deleted_at, clock_timestamp())
   where s.id = p_id and s.created_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;
end;
$$;

revoke all on function public.add_sticker(uuid, uuid), public.remove_sticker(uuid)
  from public, anon;
grant execute on function public.add_sticker(uuid, uuid), public.remove_sticker(uuid)
  to authenticated;

-- send_message() asks this. Now also: 'u/<id>' of a sticker of THIS room that was not removed.
create or replace function private.sticker_sendable(p_space uuid, p_item text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_item = any (array[
    'noto/2764', 'noto/1f970', 'noto/1f60d', 'noto/1f618', 'noto/1f617', 'noto/1f917',
    'noto/1f602', 'noto/1f923', 'noto/1f60a', 'noto/1f642', 'noto/1f622', 'noto/1f62d',
    'noto/1f621', 'noto/1f97a', 'noto/1f634', 'noto/1f914', 'noto/1f44d', 'noto/1f44f',
    'noto/1f64f', 'noto/1f389', 'noto/1f525', 'noto/1f339', 'noto/1f495', 'noto/1f48b'
  ]), false)
  or exists (
    select 1 from public.space_stickers s
    where s.space_id = p_space
      and 'u/' || s.id::text = p_item
      and s.deleted_at is null
      and s.created_at >= private.room_since(p_space)
  );
$$;
