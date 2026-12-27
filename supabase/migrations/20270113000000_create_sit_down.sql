-- MA3-322 (docs/SIT_DOWN_PLAN.md): the couple's monthly sit-down. Everything said (title, words,
-- category, face, files' keys, promises, letters) is sealed with the Room key on the phone.
--
-- The rule the whole feature hangs on: the partner reads an item only once it has been SHOWN
-- (shown_at), and only database functions set that. Writes go through functions; clients select.
--
-- Everything here only adds, so older versions of the app keep working.

create table public.sit_settings (
  space_id     uuid primary key references public.spaces (id) on delete cascade,
  day_of_month smallint not null check (day_of_month between 1 and 31),
  -- The couple's own title for it.
  sealed       text not null check (char_length(sealed) <= 2000),
  epoch        integer not null check (epoch > 0),
  updated_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default clock_timestamp(),
  updated_at   timestamptz not null default clock_timestamp()
);

-- One per sit-down. Nothing here says what either person added.
create table public.sit_cycles (
  id          uuid primary key,
  space_id    uuid not null references public.spaces (id) on delete cascade,
  -- The usual day, and the day actually planned (moved for this month only).
  due_day     date not null,
  planned_day date not null,
  moved_by    uuid references auth.users (id) on delete set null,
  moved_at    timestamptz,
  started_at  timestamptz,
  started_by  uuid references auth.users (id) on delete set null,
  ended_at    timestamptz,
  -- The live state: whose turn, the card on the table, who has nothing left to open.
  turn        uuid references auth.users (id) on delete set null,
  card_id     uuid,
  done_users  uuid[] not null default '{}',
  -- Moves only for things both may see, so a private addition cannot be noticed.
  rev         integer not null default 0,
  -- So one move and one start are pushed once.
  pushed_day  date,
  start_pushed_at timestamptz,
  created_at  timestamptz not null default clock_timestamp()
);
create unique index sit_cycles_one_open on public.sit_cycles (space_id) where ended_at is null;
create index sit_cycles_space_idx on public.sit_cycles (space_id, created_at);

create table public.sit_items (
  -- Chosen by the phone, so the content can be sealed for it and a retry is one item.
  id          uuid primary key,
  cycle_id    uuid not null references public.sit_cycles (id) on delete cascade,
  space_id    uuid not null references public.spaces (id) on delete cascade,
  author_id   uuid not null references auth.users (id) on delete cascade,
  slot        text not null check (slot in ('note', 'face', 'thanks', 'letter', 'selfie')),
  -- The writer's local day.
  day         date not null,
  -- "Open this at the sit-down." False is private until its owner shows it.
  shared      boolean not null default false,
  sealed      text not null check (char_length(sealed) <= 24000),
  epoch       integer not null check (epoch > 0),
  media_id    uuid unique,
  media_bytes integer check (media_bytes between 1 and 716933),
  media_kind  text check (media_kind in ('photo', 'voice')),
  shown_at    timestamptz,
  -- "Keep it for a bit": waiting at the end of the sit-down.
  later_at    timestamptz,
  settled_at  timestamptz,
  created_at  timestamptz not null default clock_timestamp(),
  updated_at  timestamptz not null default clock_timestamp(),
  constraint sit_items_media_whole check (
    (media_id is null) = (media_bytes is null) and (media_id is null) = (media_kind is null)
  )
);
create index sit_items_cycle_idx on public.sit_items (cycle_id, author_id);
create index sit_items_author_idx on public.sit_items (author_id, created_at);
create index sit_items_space_idx on public.sit_items (space_id);
create unique index sit_items_one_face on public.sit_items (cycle_id, author_id, day)
  where slot = 'face';
create unique index sit_items_one_line on public.sit_items (cycle_id, author_id, slot)
  where slot in ('thanks', 'letter');
create unique index sit_items_one_selfie on public.sit_items (cycle_id) where slot = 'selfie';

create table public.sit_promises (
  id         uuid primary key,
  cycle_id   uuid not null references public.sit_cycles (id) on delete cascade,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  item_id    uuid references public.sit_items (id) on delete set null,
  -- Who promised: one of the two, or null for both.
  owner_id   uuid references auth.users (id) on delete cascade,
  sealed     text not null check (char_length(sealed) <= 4000),
  epoch      integer not null check (epoch > 0),
  done_at    timestamptz,
  done_by    uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default clock_timestamp()
);
create index sit_promises_space_idx on public.sit_promises (space_id, created_at);
create index sit_promises_cycle_idx on public.sit_promises (cycle_id);
create index sit_promises_owner_idx on public.sit_promises (owner_id);

alter table public.sit_settings enable row level security;
alter table public.sit_cycles enable row level security;
alter table public.sit_items enable row level security;
alter table public.sit_promises enable row level security;
revoke all on public.sit_settings, public.sit_cycles, public.sit_items, public.sit_promises
  from public, anon, authenticated;
grant select on public.sit_settings, public.sit_cycles, public.sit_items, public.sit_promises
  to authenticated;

create policy sit_settings_select on public.sit_settings
  for select to authenticated
  using (private.room_since(space_id) is not null);

-- Like the dates and the board: a later partner sees nothing made before they joined.
create policy sit_cycles_select on public.sit_cycles
  for select to authenticated
  using (created_at >= private.board_since(space_id));

create policy sit_promises_select on public.sit_promises
  for select to authenticated
  using (created_at >= private.board_since(space_id));

create policy sit_items_select on public.sit_items
  for select to authenticated
  using (
    created_at >= private.board_since(space_id)
    and (author_id = (select auth.uid()) or shown_at is not null)
  );

-- Not sit_items: the two phones learn of a shown card from the cycle's rev, so a private row
-- never travels over Realtime, not even as a deleted id.
alter publication supabase_realtime add table
  public.sit_settings, public.sit_cycles, public.sit_promises;
