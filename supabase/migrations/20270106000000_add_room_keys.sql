-- MA3-322 (PB12, PRIVACY_DESIGN.md §14): the Room key. It encrypts what stays on the server
-- (dates, drawing, moods, reactions, names, the lock question). The server holds it only wrapped
-- for a member, with their two phones' pair secret. Everything here only adds, so version 4 keeps
-- working.

alter table public.spaces
  -- Set once both phones can read sealed values: from then on the Room takes no readable ones.
  add column sealed_from timestamptz,
  -- Which Room key is current; 0 means none was ever made.
  add column key_epoch integer not null default 0,
  -- A member left: the one who stays makes a new key before writing again.
  add column key_stale boolean not null default false,
  -- The owner's yes to replacing the old readable rows (§14.3). Set by hand, never by the app.
  add column seal_old_ok boolean not null default false,
  add column room_name_sealed text
    constraint spaces_room_name_sealed check (char_length(room_name_sealed) <= 1000),
  add column room_name_epoch integer;

-- create_space() and friends never write these, and the owner's direct update of the space row
-- must not either.
create function private.guard_room_key_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon')
     and (new.sealed_from is distinct from old.sealed_from
          or new.key_epoch is distinct from old.key_epoch
          or new.key_stale is distinct from old.key_stale
          or new.seal_old_ok is distinct from old.seal_old_ok) then
    raise exception 'not_allowed';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_room_key_columns() from public, anon;
grant execute on function private.guard_room_key_columns() to authenticated;

create trigger spaces_guard_room_key
  before update on public.spaces
  for each row execute function private.guard_room_key_columns();

create table public.room_key_wraps (
  space_id      uuid not null references public.spaces (id) on delete cascade,
  epoch         integer not null check (epoch > 0),
  -- Who can open this one.
  user_id       uuid not null references auth.users (id) on delete cascade,
  sender_id     uuid not null references auth.users (id) on delete cascade,
  sender_key    uuid not null,
  recipient_key uuid not null,
  wrapped       text not null check (char_length(wrapped) <= 1000),
  created_at    timestamptz not null default now(),
  primary key (space_id, epoch, user_id)
);
create index room_key_wraps_user_idx on public.room_key_wraps (user_id);
create index room_key_wraps_sender_idx on public.room_key_wraps (sender_id);

alter table public.room_key_wraps enable row level security;
revoke all on public.room_key_wraps from public, anon, authenticated;
grant select on public.room_key_wraps to authenticated;

create policy room_key_wraps_select on public.room_key_wraps
  for select to authenticated
  using (private.room_since(space_id) is not null);

-- A leaver keeps nothing here; a newcomer is given a key of their own.
create function private.drop_leaver_wraps()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.room_key_wraps
  where space_id = old.space_id and (user_id = old.user_id or sender_id = old.user_id);
  update public.spaces set key_stale = true where id = old.space_id and key_epoch > 0;
  return old;
end;
$$;
revoke all on function private.drop_leaver_wraps() from public, anon, authenticated;

create trigger space_members_drop_wraps
  after delete on public.space_members
  for each row execute function private.drop_leaver_wraps();

-- The other member is given the current key (or the first one). Both keys must be the current
-- ones of the two phones: stale_key means "read them again".
create function public.put_room_key_wrap(
  p_space uuid,
  p_epoch integer,
  p_sender_key uuid,
  p_recipient_key uuid,
  p_wrapped text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  partner uuid;
  current_epoch integer;
  stale boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if p_wrapped is null or p_epoch is null or char_length(p_wrapped) not between 1 and 1000 then
    raise exception 'invalid_input';
  end if;
  select key_epoch, key_stale into current_epoch, stale
  from public.spaces where id = p_space for update;
  if stale or p_epoch <> greatest(current_epoch, 1) then raise exception 'stale_epoch'; end if;

  select user_id into partner from public.space_members where space_id = p_space and user_id <> me;
  if partner is null then raise exception 'no_partner'; end if;
  if not exists (select 1 from public.device_keys
                 where key_id = p_sender_key and user_id = me and replaced_at is null)
     or not exists (select 1 from public.device_keys
                    where key_id = p_recipient_key and user_id = partner
                      and replaced_at is null) then
    raise exception 'stale_key';
  end if;

  insert into public.room_key_wraps
    (space_id, epoch, user_id, sender_id, sender_key, recipient_key, wrapped)
  values (p_space, p_epoch, partner, me, p_sender_key, p_recipient_key, p_wrapped)
  on conflict (space_id, epoch, user_id) do update
    set sender_id = excluded.sender_id,
        sender_key = excluded.sender_key,
        recipient_key = excluded.recipient_key,
        wrapped = excluded.wrapped,
        created_at = now();
  update public.spaces set key_epoch = p_epoch where id = p_space and key_epoch <> p_epoch;
end;
$$;

-- Turns the Room to sealed values: two members, two published phone keys, and the current Room
-- key already wrapped for the other one. Version 4 never publishes a key.
create function public.switch_room(p_space uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  room public.spaces;
  partner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  select * into room from public.spaces where id = p_space for update;
  if room.sealed_from is not null then return room.sealed_from; end if;

  select user_id into partner from public.space_members where space_id = p_space and user_id <> me;
  if partner is null then raise exception 'no_partner'; end if;
  if (select count(*) from public.device_keys
      where user_id in (me, partner) and replaced_at is null) < 2
     or not exists (
       select 1 from public.room_key_wraps w
       join public.device_keys d on d.key_id = w.recipient_key and d.replaced_at is null
       where w.space_id = p_space and w.epoch = room.key_epoch and w.user_id = partner
     ) then
    raise exception 'not_ready';
  end if;

  update public.spaces set sealed_from = now() where id = p_space returning * into room;
  return room.sealed_from;
end;
$$;

-- Whoever stays after the other left makes a new key, so a newcomer never gets the old one. A
-- newcomer who is already there changes nothing: the old key was never wrapped for them.
create function public.next_room_epoch(p_space uuid, p_from integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_epoch integer;
  stale boolean;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  select key_epoch, key_stale into current_epoch, stale
  from public.spaces where id = p_space for update;
  -- A retry of a call that did arrive.
  if current_epoch = p_from + 1 and not stale then return current_epoch; end if;
  if current_epoch <> p_from then raise exception 'stale_epoch'; end if;
  if not stale then raise exception 'not_needed'; end if;
  update public.spaces set key_epoch = current_epoch + 1, key_stale = false where id = p_space;
  return current_epoch + 1;
end;
$$;

revoke all on function public.put_room_key_wrap(uuid, integer, uuid, uuid, text) from public, anon;
revoke all on function public.switch_room(uuid) from public, anon;
revoke all on function public.next_room_epoch(uuid, integer) from public, anon;
grant execute on function public.put_room_key_wrap(uuid, integer, uuid, uuid, text)
  to authenticated;
grant execute on function public.switch_room(uuid) to authenticated;
grant execute on function public.next_room_epoch(uuid, integer) to authenticated;

-- The other phone hears about its key without asking again and again.
alter publication supabase_realtime add table public.room_key_wraps;
