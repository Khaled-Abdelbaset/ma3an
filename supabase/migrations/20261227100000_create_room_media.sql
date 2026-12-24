-- MA3-11 (X7): photos and voice notes of a Room.
--
-- * Files: private bucket room-media at <space_id>/photo/<id>.jpg, <space_id>/photo/<id>_thumb.jpg
--   and <space_id>/voice/<id>.m4a. No update and no delete policy: a file never changes (phones
--   may cache it by its path), and only the cleanup Edge Function removes one.
-- * Rows: room_media, one per message of kind 'photo' or 'voice' (messages.item_id is its id).
--   Read by the two partners; written only by send_media_message (next migration).
-- * Like the messages, a newcomer sees nothing from before they joined (private.room_since).
-- * The storage budget lives in private.media_budget(), so it is changed in one place.

-- Add the new message kinds to whatever the constraint already allows, so a kind added by a
-- migration that ran before this one is kept.
do $$
declare
  v_kinds text[];
begin
  select array_agg(distinct k.m[1]) into v_kinds
  from pg_constraint c,
    lateral regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') as k(m)
  where c.conrelid = 'public.messages'::regclass and c.conname = 'messages_kind_allowed';

  select array_agg(distinct x) into v_kinds
  from unnest(v_kinds || array['photo', 'voice', 'sound']) as x;

  alter table public.messages drop constraint messages_kind_allowed;
  execute format(
    'alter table public.messages add constraint messages_kind_allowed check (kind = any (%L::text[]))',
    v_kinds);
end $$;

create table public.room_media (
  -- The id the sending phone chose; also the message's client_id and the file's name.
  id          uuid primary key,
  space_id    uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes what it sent.
  created_by  uuid not null references auth.users (id) on delete cascade,
  kind        text not null constraint room_media_kind check (kind in ('photo', 'voice')),
  -- Everything stored for it: a photo counts its thumbnail too.
  bytes       int not null constraint room_media_bytes check (bytes between 1 and 716800),
  duration_ms int constraint room_media_duration check (duration_ms between 1 and 121000),
  width       int constraint room_media_width check (width between 1 and 10000),
  height      int constraint room_media_height check (height between 1 and 10000),
  -- Loudness bars of a voice note, 0 to 100.
  waveform    smallint[] constraint room_media_waveform check (cardinality(waveform) <= 64),
  created_at  timestamptz not null default clock_timestamp()
);

create index room_media_space_idx on public.room_media (space_id, kind, created_at);

alter table public.room_media enable row level security;
revoke all on public.room_media from anon, authenticated;
grant select on public.room_media to authenticated;

create policy room_media_select on public.room_media
  for select to authenticated
  using (created_at >= private.room_since(space_id));

-- Free tier: 1 GB of files for the whole project. One Room may use room_bytes of it; no Room
-- uploads once the project is at project_bytes, which leaves room for avatars and backgrounds.
create function private.media_budget(out room_bytes bigint, out project_bytes bigint)
language sql
immutable
set search_path = ''
as $$
  select 800 * 1024 * 1024::bigint, 950 * 1024 * 1024::bigint;
$$;

-- What a Room holds, by kind. Photo stickers count too: they are its files.
create function private.room_bytes(p_space uuid, p_kind text default null)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce((select sum(bytes) from public.room_media
              where space_id = p_space and (p_kind is null or kind = p_kind)), 0)
    + coalesce((select sum(bytes) from public.space_stickers
                where space_id = p_space and deleted_at is null
                  and (p_kind is null or p_kind = 'sticker')), 0);
$$;

create function private.project_file_bytes()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects;
$$;

revoke all on function private.media_budget(), private.room_bytes(uuid, text),
  private.project_file_bytes() from public, anon, authenticated;

-- May this Room take one more file? Also refuses a pile of uploads that were never sent, so the
-- budget (which counts sent media) cannot be walked around. The nightly cleanup empties the pile.
create function private.media_upload_allowed(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.room_bytes(p_space) < (select room_bytes from private.media_budget())
    and private.project_file_bytes() < (select project_bytes from private.media_budget())
    and (
      select count(*) from storage.objects o
      where o.bucket_id = 'room-media'
        and o.name like p_space::text || '/%'
        and not exists (
          select 1 from public.room_media r
          where r.space_id = p_space and position(r.id::text in o.name) > 0
        )
    ) < 40;
$$;
revoke all on function private.media_upload_allowed(uuid) from public, anon;
grant execute on function private.media_upload_allowed(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-media', 'room-media', false, 716800, array['image/jpeg', 'audio/mp4']);

-- The space of a media path, or null when the path is not one of the three shapes.
create function private.media_file_space(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                || '(photo/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(_thumb)?\.jpg'
                || '|voice/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.m4a)$')
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

-- The media id of a path that media_file_space accepted.
create function private.media_file_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when private.media_file_space(p_name) is not null
    then substr(split_part(p_name, '/', 3), 1, 36)::uuid end;
$$;

revoke all on function private.media_file_space(text), private.media_file_id(text)
  from public, anon;
grant execute on function private.media_file_space(text), private.media_file_id(text)
  to authenticated;

create policy room_media_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-media'
    and private.room_since(private.media_file_space(name)) is not null
    and private.media_upload_allowed(private.media_file_space(name))
  );
-- The uploader may read its own file before it is sent; anyone else needs the row, which its own
-- policy limits to the partners and to media sent since they joined. Unsending removes the row,
-- so the partner loses the file at once, before the cleanup job removes it.
create policy room_media_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'room-media'
    and private.room_since(private.media_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.room_media r
        where r.id = private.media_file_id(name)
          and r.space_id = private.media_file_space(name)
          and r.kind = split_part(name, '/', 2)
      )
    )
  );

-- "Unsend for both" empties the message; its media goes with it.
create function private.drop_unsent_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.room_media
  where id = old.client_id and space_id = old.space_id and created_by = old.sender_id;
  return new;
end;
$$;
revoke all on function private.drop_unsent_media() from public, anon, authenticated;

create trigger on_message_unsent_drop_media
  after update of deleted_at on public.messages
  for each row
  when (old.deleted_at is null and new.deleted_at is not null and old.kind in ('photo', 'voice'))
  execute function private.drop_unsent_media();
