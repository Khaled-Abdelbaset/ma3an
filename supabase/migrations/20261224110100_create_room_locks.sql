-- MA3-322: the Room's date lock. A question whose answer is a date (with an optional time).
--
-- Neither table has a policy or a grant: the app cannot read the hash or the try counters, and
-- reaches them only through the security definer functions of the next migration.
create extension if not exists pgcrypto with schema extensions;

create table public.room_locks (
  space_id     uuid primary key references public.spaces (id) on delete cascade,
  question     text not null check (char_length(btrim(question)) between 1 and 200),
  has_time     boolean not null,
  -- bcrypt (salted and slow): a date is one of very few thousand guesses
  answer_hash  text not null,
  updated_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now()
);

-- Per person, so one partner's wrong tries never lock the other out.
create table public.room_lock_tries (
  space_id            uuid not null references public.room_locks (space_id) on delete cascade,
  user_id             uuid not null references auth.users (id) on delete cascade,
  failed              integer not null default 0,
  -- waits already served since the last right answer; each one doubles the next
  strikes             integer not null default 0,
  locked_until        timestamptz,
  -- "I forgot": only the partner can act on it
  reset_requested_at  timestamptz,
  primary key (space_id, user_id)
);
create index room_lock_tries_user_id_idx on public.room_lock_tries (user_id);
create index room_locks_updated_by_idx on public.room_locks (updated_by);

alter table public.room_locks enable row level security;
alter table public.room_lock_tries enable row level security;
revoke all on public.room_locks, public.room_lock_tries from public, anon, authenticated;

-- The question belongs to the two people who set it up: someone new in the seat starts without
-- it. (While one partner is alone the lock stays, so removing a partner does not open the Room.)
create function private.drop_lock_for_new_partner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.space_members where space_id = new.space_id) > 1 then
    delete from public.room_locks where space_id = new.space_id;
  end if;
  return new;
end;
$$;

revoke all on function private.drop_lock_for_new_partner() from public, anon, authenticated;

create trigger space_members_new_partner_lock
  after insert on public.space_members
  for each row execute function private.drop_lock_for_new_partner();
