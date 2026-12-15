-- MA3-8: base tables for profiles, spaces, members, sections, habits,
-- check-ins, nicknames and push tokens.
-- RLS is enabled in the next migrations; nothing is exposed until then
-- because the tables are only readable through the policies added there.

create schema if not exists private;

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '' check (char_length(name) <= 60),
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create table public.spaces (
  id                uuid primary key default gen_random_uuid(),
  title             text not null check (char_length(btrim(title)) between 1 and 60),
  type              text not null check (type in ('personal', 'couple', 'group')),
  max_members       smallint not null,
  -- null for personal spaces: nobody else can join them
  invite_code       text unique check (invite_code ~ '^[A-Z0-9]{6}$'),
  owner_id          uuid not null references auth.users (id) on delete cascade,
  background_color  text check (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  background_path   text,
  created_at        timestamptz not null default now(),
  constraint spaces_type_max_members check (
    (type = 'personal' and max_members = 1) or
    (type = 'couple'   and max_members = 2) or
    (type = 'group'    and max_members = 10)
  )
);
create index spaces_owner_id_idx on public.spaces (owner_id);

create table public.space_members (
  space_id   uuid not null references public.spaces (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (space_id, user_id)
);
create index space_members_user_id_idx on public.space_members (user_id);
-- exactly one owner per space
create unique index space_members_one_owner_idx
  on public.space_members (space_id) where role = 'owner';

create table public.sections (
  id        uuid primary key default gen_random_uuid(),
  space_id  uuid not null references public.spaces (id) on delete cascade,
  title     text not null check (char_length(btrim(title)) between 1 and 60),
  position  integer not null default 0,
  -- lets habits reference (space_id, id) so a habit can't sit in another space's section
  unique (space_id, id)
);
create index sections_space_position_idx on public.sections (space_id, position);

create table public.habits (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces (id) on delete cascade,
  section_id  uuid not null,
  title       text not null check (char_length(btrim(title)) between 1 and 100),
  kind        text not null check (kind in ('check', 'counter')),
  target      integer not null default 1,
  remind_at   time,
  position    integer not null default 0,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint habits_kind_target check (
    (kind = 'check' and target = 1) or
    (kind = 'counter' and target between 2 and 100000)
  ),
  constraint habits_section_in_space
    foreign key (space_id, section_id) references public.sections (space_id, id)
);
create index habits_space_id_idx on public.habits (space_id);
create index habits_section_id_idx on public.habits (section_id);
create index habits_created_by_idx on public.habits (created_by);

create table public.checkins (
  habit_id      uuid not null references public.habits (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  day           date not null,
  count         integer not null default 0 check (count >= 0),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (habit_id, user_id, day)
);
create index checkins_user_id_idx on public.checkins (user_id);
create index checkins_habit_day_idx on public.checkins (habit_id, day);

create table public.nicknames (
  owner_id        uuid not null references auth.users (id) on delete cascade,
  target_user_id  uuid not null references auth.users (id) on delete cascade,
  nickname        text not null check (char_length(btrim(nickname)) between 1 and 40),
  primary key (owner_id, target_user_id),
  check (owner_id <> target_user_id)
);
create index nicknames_target_user_id_idx on public.nicknames (target_user_id);

create table public.push_tokens (
  user_id     uuid not null references auth.users (id) on delete cascade,
  token       text not null,
  updated_at  timestamptz not null default now(),
  primary key (user_id, token)
);
create index push_tokens_token_idx on public.push_tokens (token);
