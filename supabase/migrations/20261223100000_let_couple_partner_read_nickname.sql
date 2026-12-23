-- MA3-24 (QA #45, owner decision of 2026-12-23): in a COUPLE space the partner a nickname is for
-- can read it too ("we both set a name for each other and it appears to each other"), and sees
-- when it was last changed. In group and personal spaces nothing changes: anyone can nickname any
-- other member and the nickname stays private to the person who set it.
-- Writing is unchanged everywhere: only the setter can set, change or clear their nickname (the
-- insert, update and delete policies stay owner-only).
--
-- No Realtime on nicknames on purpose: Realtime does not apply RLS to DELETE events, so every
-- subscriber would learn who nicknamed whom in which space. The app refetches instead.

-- The caller is the target of a nickname from p_owner in p_space: the space is a couple space and
-- both of them are still its members. Security definer so it can read spaces and member rows.
create function private.can_read_couple_nickname(p_space uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.spaces s where s.id = p_space and s.type = 'couple')
     and private.nickname_pair_in_space(p_space, p_owner);
$$;

revoke all on function private.can_read_couple_nickname(uuid, uuid) from public, anon;
grant execute on function private.can_read_couple_nickname(uuid, uuid) to authenticated;

drop policy nicknames_select on public.nicknames;

create policy nicknames_select on public.nicknames for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (
      target_user_id = (select auth.uid())
      and private.can_read_couple_nickname(space_id, owner_id)
    )
  );

-- When a nickname was last set, so the partner can see "updated just now". A trigger keeps it
-- right for every write path (set_space_nickname or a plain update of `nickname`); clients get no
-- update grant on it.
alter table public.nicknames add column updated_at timestamptz not null default now();

create function private.touch_nickname()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.touch_nickname() from public, anon, authenticated;

create trigger nicknames_touch
  before insert or update of nickname on public.nicknames
  for each row execute function private.touch_nickname();
