-- MA3-11 (R3-6): the little sounds a couple makes for its own Room, next to the built-in ones.
--
-- * Files: private bucket room-sounds at <space_id>/<sound_id>.<m4a|mp3|ogg|wav>. Its own bucket,
--   so Storage itself refuses more than 500 KB or another type. No update and no delete policy: a
--   file never changes, and only the cleanup Edge Function removes one.
-- * Rows: room_sounds, read by the two partners, written only by the functions of the next
--   migration. A message of kind 'sound' stores 'u/<sound id>', so a sound is uploaded once.
-- * Like the messages, a newcomer sees nothing from before they joined (private.room_since).
-- * Deleting a sound deletes its row: both lose it at once and messages say it was removed.

create table public.room_sounds (
  id          uuid primary key,
  space_id    uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes the sounds that person made.
  created_by  uuid not null references auth.users (id) on delete cascade,
  name        text not null constraint room_sounds_name
              check (char_length(name) between 1 and 30 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  -- A short id; the app knows the picture, and shows a music note for one it does not know.
  icon        text not null constraint room_sounds_icon check (icon ~ '^[a-z][a-z-]{0,19}$'),
  format      text not null constraint room_sounds_format check (format in ('m4a', 'mp3', 'ogg', 'wav')),
  bytes       int not null constraint room_sounds_bytes check (bytes between 1 and 512000),
  -- 30 seconds, and half a second for the padding encoders add.
  duration_ms int not null constraint room_sounds_duration check (duration_ms between 1 and 30500),
  created_at  timestamptz not null default clock_timestamp()
);

create index room_sounds_space_idx on public.room_sounds (space_id, created_at desc);

alter table public.room_sounds enable row level security;
revoke all on public.room_sounds from anon, authenticated;
grant select on public.room_sounds to authenticated;

create policy room_sounds_select on public.room_sounds
  for select to authenticated
  using (created_at >= private.room_since(space_id));

-- As in 20261227100000, plus the couple's sounds: they share the Room's budget.
create or replace function private.room_bytes(p_space uuid, p_kind text default null)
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
                  and (p_kind is null or p_kind = 'sticker')), 0)
    + coalesce((select sum(bytes) from public.room_sounds
                where space_id = p_space and (p_kind is null or p_kind = 'sound')), 0);
$$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-sounds', 'room-sounds', false, 512000,
  array['audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav']);

-- The space of a sound's path, or null when the path is not exactly <uuid>/<uuid>.<format>.
create function private.sound_file_space(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name ~ ('^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/'
                || '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(m4a|mp3|ogg|wav)$')
      then split_part(p_name, '/', 1)::uuid
  end;
$$;

-- May this Room take one more sound file? The budget, and no pile of uploads that were never
-- saved (the nightly cleanup empties it).
create function private.sound_upload_allowed(p_space uuid)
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
      where o.bucket_id = 'room-sounds'
        and o.name like p_space::text || '/%'
        and not exists (
          select 1 from public.room_sounds r
          where o.name = r.space_id::text || '/' || r.id::text || '.' || r.format
        )
    ) < 40;
$$;

revoke all on function private.sound_file_space(text), private.sound_upload_allowed(uuid)
  from public, anon;
grant execute on function private.sound_file_space(text), private.sound_upload_allowed(uuid)
  to authenticated;

create policy room_sounds_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-sounds'
    and private.room_since(private.sound_file_space(name)) is not null
    and private.sound_upload_allowed(private.sound_file_space(name))
  );
-- The uploader may read its own file before it is saved; anyone else needs the row, which its own
-- policy limits to the partners and to sounds made since they joined.
create policy room_sounds_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'room-sounds'
    and private.room_since(private.sound_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.room_sounds r
        where objects.name = r.space_id::text || '/' || r.id::text || '.' || r.format
      )
    )
  );
