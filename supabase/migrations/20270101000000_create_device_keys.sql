-- MA3-322 (PB3, PRIVACY_DESIGN.md §3.2): the public half of each person's phone key, so that the
-- two people of a Room can encrypt for each other. The private half never reaches the server.
--
-- One row per key ever published. A new phone or a fresh start adds a row and marks the earlier
-- one replaced; old rows stay, so that items made for them can still be read. Rows are written
-- only by publish_device_key().
create table public.device_keys (
  key_id      uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  -- base64 of the 32 bytes of an X25519 public key.
  public_key  text not null check (public_key ~ '^[A-Za-z0-9+/]{43}=$'),
  created_at  timestamptz not null default clock_timestamp(),
  replaced_at timestamptz
);

create index device_keys_user_idx on public.device_keys (user_id, created_at desc);
-- One current key per person: one phone at a time, as in WhatsApp.
create unique index device_keys_current_idx on public.device_keys (user_id)
  where replaced_at is null;

-- Am I in a Room with this person? Security definer so the policy below does not depend on what
-- the caller may read of space_members.
create function private.is_room_partner(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members mine
    join public.spaces s on s.id = mine.space_id and s.type = 'room'
    join public.space_members theirs on theirs.space_id = mine.space_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user
      and theirs.user_id <> mine.user_id
  );
$$;

revoke all on function private.is_room_partner(uuid) from public, anon;
grant execute on function private.is_room_partner(uuid) to authenticated;

alter table public.device_keys enable row level security;
revoke all on public.device_keys from anon, authenticated;
grant select on public.device_keys to authenticated;

create policy device_keys_select on public.device_keys
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_room_partner(user_id));
