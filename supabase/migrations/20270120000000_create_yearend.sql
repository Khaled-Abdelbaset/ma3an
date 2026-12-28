-- MA3-322 (docs/YEAR_END.md): the couple's year-end. Both add during the last two weeks of
-- December; each reads nothing of the other's until 11 PM on 31 December, when adding closes.
-- Words and files are sealed on the phone; the server reads only the kind, the month or question
-- number, sizes and who made it.
--
-- WHOSE CLOCK: the server's. No policy or function ever trusts a time sent by a phone.
-- WHICH TIME ZONE: one per Room and year, so both phones open and close together. It is the zone
-- of whoever opens the year first, and it never changes afterwards.
--
-- Writes go through the functions of the next migration; clients only select.
-- Everything here only adds, so older versions of the app keep working.

create table public.yearend_years (
  space_id    uuid not null references public.spaces (id) on delete cascade,
  year        integer not null check (year between 2024 and 2100),
  time_zone   text not null check (char_length(time_zone) between 1 and 64),
  -- Adding opens: 18 December 00:00, two weeks before the close.
  opens_at    timestamptz not null,
  -- 31 December 23:00: adding closes and each sees the other's.
  reveal_at   timestamptz not null,
  -- 1 January 00:00: the midnight surprise, and each sealed wish.
  midnight_at timestamptz not null,
  created_at  timestamptz not null default clock_timestamp(),
  primary key (space_id, year)
);

create table public.yearend_items (
  -- Chosen by the phone, so the content can be sealed for it and a retry is one item.
  id         uuid primary key,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  year       integer not null,
  author_id  uuid not null references auth.users (id) on delete cascade,
  kind       text not null constraint yearend_items_kind check (kind in (
               'photo', 'top', 'letter', 'chat', 'prediction', 'voice', 'video', 'song', 'word',
               'question', 'answer', 'capsule', 'card', 'goal', 'wish')),
  -- The month of a photo, the place of a separate top-three photo, the number of a question
  -- (and of its answer), else 0.
  slot       smallint not null default 0,
  -- The place of a photo in its author's top three.
  crown      smallint check (crown between 1 and 3),
  -- An answer's question.
  ref_id     uuid references public.yearend_items (id) on delete cascade,
  sealed     text not null check (char_length(sealed) <= 24000),
  epoch      integer not null check (epoch > 0),
  file_id    uuid unique,
  file_bytes integer check (file_bytes between 1 and 8388641),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  foreign key (space_id, year) references public.yearend_years (space_id, year) on delete cascade,
  constraint yearend_items_slot check (case
    when kind = 'photo' then slot between 1 and 12
    when kind in ('top', 'question', 'answer') then slot between 1 and 3
    else slot = 0 end),
  constraint yearend_items_crown check (crown is null or kind = 'photo'),
  constraint yearend_items_ref check ((kind = 'answer') = (ref_id is not null)),
  constraint yearend_items_file check (
    (file_id is null) = (file_bytes is null)
    and (file_id is not null) = (kind in ('photo', 'top', 'chat', 'voice', 'video', 'song'))
  ),
  constraint yearend_items_one_slot unique (space_id, year, author_id, kind, slot),
  -- Deferred so two photos can swap places in one function.
  constraint yearend_items_one_crown unique (space_id, year, author_id, crown)
    deferrable initially immediate
);
create index yearend_items_author_idx on public.yearend_items (author_id);
create index yearend_items_ref_idx on public.yearend_items (ref_id);

alter table public.yearend_years enable row level security;
alter table public.yearend_items enable row level security;
revoke all on public.yearend_years, public.yearend_items from public, anon, authenticated;
grant select on public.yearend_years, public.yearend_items to authenticated;

-- The three instants of a year in a zone. The year-end of p_year ends in January of p_year + 1.
create function private.yearend_window(
  p_year integer,
  p_time_zone text,
  out opens_at timestamptz,
  out reveal_at timestamptz,
  out midnight_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select
    make_timestamptz(p_year, 12, 18, 0, 0, 0, p_time_zone),
    make_timestamptz(p_year, 12, 31, 23, 0, 0, p_time_zone),
    make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, p_time_zone);
$$;
revoke all on function private.yearend_window(integer, text) from public, anon, authenticated;

-- From when the PARTNER may read an item of this kind. The one place this rule is written.
--   a question: at once after the window opens, or it could not be answered before the close
--   a wish:     midnight
--   a capsule:  the reveal of the NEXT year
--   the rest:   the reveal
create function private.yearend_visible_at(p_space uuid, p_year integer, p_kind text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'question' then y.opens_at
    when 'wish' then y.midnight_at
    when 'capsule' then (private.yearend_window(p_year + 1, y.time_zone)).reveal_at
    else y.reveal_at
  end
  from public.yearend_years y
  where y.space_id = p_space and y.year = p_year;
$$;
revoke all on function private.yearend_visible_at(uuid, integer, text) from public, anon;
grant execute on function private.yearend_visible_at(uuid, integer, text) to authenticated;

create policy yearend_years_select on public.yearend_years
  for select to authenticated
  using (private.room_since(space_id) is not null);

-- Mine always; my partner's only from its time. A later partner sees nothing made before they
-- joined (board_since), as with dates and drawings.
create policy yearend_items_select on public.yearend_items
  for select to authenticated
  using (
    created_at >= private.board_since(space_id)
    and (
      author_id = (select auth.uid())
      or private.yearend_visible_at(space_id, year, kind) <= now()
    )
  );

-- Not in the Realtime publication: a hidden row must not travel, not even as a deleted id.

-- Files, sealed on the phone, at <space_id>/<file_id>.bin. A file never changes (a new one gets a
-- new id), and only the cleanup Edge Function removes one. The limit is the video's, 8 MB sealed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-yearend', 'room-yearend', false, 8388641, array['application/octet-stream']);

create function private.yearend_file_space(p_name text)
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

create function private.yearend_file_id(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case when private.yearend_file_space(p_name) is not null
    then substr(split_part(p_name, '/', 2), 1, 36)::uuid end;
$$;

revoke all on function private.yearend_file_space(text), private.yearend_file_id(text)
  from public, anon;
grant execute on function private.yearend_file_space(text), private.yearend_file_id(text)
  to authenticated;

-- May the caller upload one more? Only while a year of the Room is open. Counts only the caller's
-- own unsaved files, so the answer says nothing about the other person's.
create function private.yearend_upload_allowed(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.yearend_years y
      where y.space_id = p_space and y.opens_at <= now() and now() < y.reveal_at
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
revoke all on function private.yearend_upload_allowed(uuid) from public, anon;
grant execute on function private.yearend_upload_allowed(uuid) to authenticated;

create policy yearend_file_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'room-yearend'
    and private.room_since(private.yearend_file_space(name)) is not null
    and private.yearend_upload_allowed(private.yearend_file_space(name))
  );
-- The uploader reads its own file. The partner needs an item they may read: the inner select is
-- under yearend_items' own policy, so a file opens at the same instant as its item.
create policy yearend_file_select on storage.objects for select to authenticated
  using (
    bucket_id = 'room-yearend'
    and private.room_since(private.yearend_file_space(name)) is not null
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.yearend_items i
        where i.file_id = private.yearend_file_id(name)
          and i.space_id = private.yearend_file_space(name)
      )
    )
  );
