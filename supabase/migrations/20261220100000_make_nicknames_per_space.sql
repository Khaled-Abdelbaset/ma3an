-- MA3-24 (QA #30): a nickname belongs to a SPACE, not to the whole app. The same person can have a
-- different nickname in each of my spaces. Key: (owner_id, target_user_id, space_id).
--
-- Existing global rows are copied once for every space that the owner and the target still share.
-- A row whose two people share no space any more has nowhere to live, so it is dropped; the counts
-- are raised as NOTICEs so nothing disappears unseen.

-- Both people must be members of the space (security definer, so it can read every member row).
create function private.nickname_pair_in_space(p_space uuid, p_target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_space_member(p_space)
     and exists (
       select 1 from public.space_members m
       where m.space_id = p_space and m.user_id = p_target
     );
$$;

revoke all on function private.nickname_pair_in_space(uuid, uuid) from public, anon;
grant execute on function private.nickname_pair_in_space(uuid, uuid) to authenticated;

alter table public.nicknames add column space_id uuid references public.spaces (id) on delete cascade;
alter table public.nicknames drop constraint nicknames_pkey;

do $$
declare
  old_rows integer;
  copied integer;
  dropped integer;
begin
  select count(*) into old_rows from public.nicknames;

  insert into public.nicknames (owner_id, target_user_id, nickname, space_id)
  select n.owner_id, n.target_user_id, n.nickname, a.space_id
  from public.nicknames n
  join public.space_members a on a.user_id = n.owner_id
  join public.space_members b on b.space_id = a.space_id and b.user_id = n.target_user_id
  where n.space_id is null;
  get diagnostics copied = row_count;

  select count(*) into dropped from public.nicknames where space_id is null;
  delete from public.nicknames where space_id is null;

  raise notice 'nicknames backfill: % old rows, % per-space rows created, % old rows dropped (no shared space)',
    old_rows, copied, dropped;
end $$;

alter table public.nicknames alter column space_id set not null;
alter table public.nicknames add primary key (owner_id, target_user_id, space_id);
create index nicknames_space_id_idx on public.nicknames (space_id);

drop policy nicknames_insert on public.nicknames;
drop policy nicknames_update on public.nicknames;

-- select and delete stay "owner only": nobody else, not even the target, ever reads a nickname.
create policy nicknames_insert on public.nicknames for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.nickname_pair_in_space(space_id, target_user_id));
create policy nicknames_update on public.nicknames for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and private.nickname_pair_in_space(space_id, target_user_id));
