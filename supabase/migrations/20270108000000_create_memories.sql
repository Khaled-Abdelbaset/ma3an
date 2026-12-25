-- MA3-322 (docs/MEMORIES.md): the Memory Tree of a Room. Everything said in a memory (title,
-- note, the photo and its key) is sealed with the Room key on the phone. The server reads only the
-- kind, the day, sizes and who made it.
--
-- Two tables, because row level security hides rows and not columns: a locked letter's row is seen
-- (the sealed envelope hangs on the tree), its content is not.
--
-- Everything here only adds, so version 5 of the app keeps working.

create table public.memories (
  -- Chosen by the phone, so the content can be sealed for it and a retry is one memory.
  id          uuid primary key,
  space_id    uuid not null references public.spaces (id) on delete cascade,
  author_id   uuid not null references auth.users (id) on delete cascade,
  kind        text not null constraint memories_kind
              check (kind in ('moment', 'date', 'trip', 'visit', 'anniversary', 'letter')),
  day         date not null constraint memories_day check (day between '1900-01-01' and '2100-12-31'),
  -- A letter only: midnight of `day` on its writer's phone. The server's clock opens it.
  opens_at    timestamptz,
  photo_id    uuid unique,
  photo_bytes integer constraint memories_photo_bytes check (photo_bytes between 1 and 409633),
  created_at  timestamptz not null default clock_timestamp(),
  updated_at  timestamptz not null default clock_timestamp(),
  constraint memories_letter_opens check ((kind = 'letter') = (opens_at is not null)),
  constraint memories_photo_whole check ((photo_id is null) = (photo_bytes is null))
);
create index memories_space_idx on public.memories (space_id, day);
create index memories_author_idx on public.memories (author_id, created_at);

create table public.memory_bodies (
  memory_id uuid primary key references public.memories (id) on delete cascade,
  sealed    text not null constraint memory_bodies_sealed check (char_length(sealed) <= 16000),
  epoch     integer not null check (epoch > 0)
);

alter table public.memories enable row level security;
alter table public.memory_bodies enable row level security;
revoke all on public.memories, public.memory_bodies from public, anon, authenticated;
-- Written only through the functions of the next migration.
grant select on public.memories, public.memory_bodies to authenticated;

-- Like the dates and the board: a later partner sees nothing made before they joined.
create policy memories_select on public.memories
  for select to authenticated
  using (created_at >= private.board_since(space_id));

-- The inner select is under the policy above. A letter's content is its writer's until its day.
create policy memory_bodies_select on public.memory_bodies
  for select to authenticated
  using (
    exists (
      select 1 from public.memories m
      where m.id = memory_id
        and (m.author_id = (select auth.uid()) or m.opens_at is null or m.opens_at <= now())
    )
  );

alter publication supabase_realtime add table public.memories;

-- Memory photos count toward the Room's storage budget, as photos.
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
                where space_id = p_space and (p_kind is null or p_kind = 'sound')), 0)
    + coalesce((select sum(photo_bytes) from public.memories
                where space_id = p_space and (p_kind is null or p_kind = 'photo')), 0);
$$;

-- Photos: a private bucket at <space_id>/<photo_id>.bin, encrypted on the phone. A file never
-- changes (a new picture gets a new id), and only the cleanup Edge Function removes one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-memories', 'room-memories', false, 409633, array['application/octet-stream']);

create function private.memory_file_space(p_name text)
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

-- The photo id of a path that memory_file_space accepted.
create function private.memory_file_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when private.memory_file_space(p_name) is not null
    then substr(split_part(p_name, '/', 2), 1, 36)::uuid end;
$$;

revoke all on function private.memory_file_space(text), private.memory_file_id(text)
  from public, anon;
grant execute on function private.memory_file_space(text), private.memory_file_id(text)
  to authenticated;

-- May this Room take one more file? Also refuses a pile of uploads never saved to a memory, which
-- the budget would not count.
create function private.memory_upload_allowed(p_space uuid)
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
      where o.bucket_id = 'room-memories'
        and o.name like p_space::text || '/%'
        and not exists (
          select 1 from public.memories m where m.photo_id = private.memory_file_id(o.name)
        )
    ) < 20;
$$;
revoke all on function private.memory_upload_allowed(uuid) from public, anon;
grant execute on function private.memory_upload_allowed(uuid) to authenticated;

create policy memory_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-memories'
    and private.room_since(private.memory_file_space(name)) is not null
    and private.memory_upload_allowed(private.memory_file_space(name))
  );
-- The uploader reads its own file. The partner needs a memory whose content they may read, so the
-- photo of a locked letter stays closed too.
create policy memory_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'room-memories'
    and private.room_since(private.memory_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.memories m
        join public.memory_bodies b on b.memory_id = m.id
        where m.photo_id = private.memory_file_id(name)
          and m.space_id = private.memory_file_space(name)
      )
    )
  );
