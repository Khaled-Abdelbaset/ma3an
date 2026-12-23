-- MA3-24 (QA #45, owner decision of 2026-12-23, option a): the person a nickname is FOR can now
-- read it too ("we both set a name for each other and it appears to each other"). Nobody else in
-- the space can. Writing is unchanged: only the person who set a nickname can change or clear it
-- (the insert, update and delete policies stay owner-only).
--
-- The target reads a row only while BOTH people are still members of that space:
-- nickname_pair_in_space(space, owner) checks that the caller (the target) is a member and that
-- the owner is a member too. Once either one leaves, the row is the owner's alone again.
--
-- No Realtime on nicknames on purpose: Realtime does not apply RLS to DELETE events, so every
-- subscriber would learn who nicknamed whom in which space. The app refetches instead.

drop policy nicknames_select on public.nicknames;

create policy nicknames_select on public.nicknames for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (
      target_user_id = (select auth.uid())
      and private.nickname_pair_in_space(space_id, owner_id)
    )
  );

-- The target's reads filter on target_user_id; the primary key starts with owner_id.
create index nicknames_target_user_id_idx on public.nicknames (target_user_id);
