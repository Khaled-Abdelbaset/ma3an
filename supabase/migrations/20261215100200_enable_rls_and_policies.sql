-- MA3-8: Row Level Security on every table.
-- Principle: clients may only READ what belongs to spaces they are in, and
-- may write only plain content (titles, habits, sections, own profile).
-- Membership, ownership and check-ins change only through the functions in
-- the next migrations, so those tables get no client write policies at all.

-- Helpers live in the private schema (not exposed through the API). They are
-- security definer so policies on space_members can ask "am I a member?"
-- without recursing into their own RLS.
create function private.is_space_member(p_space uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.space_members m
    where m.space_id = p_space and m.user_id = (select auth.uid())
  );
$$;

create function private.shares_space_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.space_members a
    join public.space_members b on b.space_id = a.space_id
    where a.user_id = (select auth.uid()) and b.user_id = p_user
  );
$$;

revoke all on function private.is_space_member(uuid) from public, anon;
revoke all on function private.shares_space_with(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_space_member(uuid) to authenticated;
grant execute on function private.shares_space_with(uuid) to authenticated;

alter table public.profiles      enable row level security;
alter table public.spaces        enable row level security;
alter table public.space_members enable row level security;
alter table public.sections      enable row level security;
alter table public.habits        enable row level security;
alter table public.checkins      enable row level security;
alter table public.nicknames     enable row level security;
alter table public.push_tokens   enable row level security;

-- Start from zero privileges, then grant exactly what each table needs.
revoke all on public.profiles, public.spaces, public.space_members,
  public.sections, public.habits, public.checkins, public.nicknames,
  public.push_tokens from anon, authenticated;

-- profiles: your own and those of people you share a space with.
grant select on public.profiles to authenticated;
grant update (name, avatar_url) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_space_with(id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- spaces: read if member; any member edits title/background only (column
-- grant); only the owner deletes; creation is create_space().
grant select on public.spaces to authenticated;
grant update (title, background_color, background_path) on public.spaces to authenticated;
grant delete on public.spaces to authenticated;
create policy spaces_select on public.spaces for select to authenticated
  using (private.is_space_member(id));
create policy spaces_update on public.spaces for update to authenticated
  using (private.is_space_member(id)) with check (private.is_space_member(id));
create policy spaces_delete_owner on public.spaces for delete to authenticated
  using (owner_id = (select auth.uid()));

-- space_members: read-only for clients; changes go through the functions.
grant select on public.space_members to authenticated;
create policy space_members_select on public.space_members for select to authenticated
  using (private.is_space_member(space_id));

-- sections: every member manages them.
grant select, insert, delete on public.sections to authenticated;
grant update (title, position) on public.sections to authenticated;
create policy sections_select on public.sections for select to authenticated
  using (private.is_space_member(space_id));
create policy sections_insert on public.sections for insert to authenticated
  with check (private.is_space_member(space_id));
create policy sections_update on public.sections for update to authenticated
  using (private.is_space_member(space_id)) with check (private.is_space_member(space_id));
create policy sections_delete on public.sections for delete to authenticated
  using (private.is_space_member(space_id));

-- habits: every member manages them; space_id and created_by never change.
grant select, insert, delete on public.habits to authenticated;
grant update (section_id, title, kind, target, remind_at, position) on public.habits to authenticated;
create policy habits_select on public.habits for select to authenticated
  using (private.is_space_member(space_id));
create policy habits_insert on public.habits for insert to authenticated
  with check (private.is_space_member(space_id) and created_by = (select auth.uid()));
create policy habits_update on public.habits for update to authenticated
  using (private.is_space_member(space_id)) with check (private.is_space_member(space_id));
create policy habits_delete on public.habits for delete to authenticated
  using (private.is_space_member(space_id));

-- checkins: SELECT only. No insert/update/delete privilege and no policy, so
-- a modified client cannot write them; bump_checkin() is the only write path.
grant select on public.checkins to authenticated;
create policy checkins_select on public.checkins for select to authenticated
  using (exists (
    select 1 from public.habits h
    where h.id = checkins.habit_id and private.is_space_member(h.space_id)
  ));

-- nicknames: private to the owner; the target must share a space with them.
grant select, insert, delete on public.nicknames to authenticated;
grant update (nickname) on public.nicknames to authenticated;
create policy nicknames_select on public.nicknames for select to authenticated
  using (owner_id = (select auth.uid()));
create policy nicknames_insert on public.nicknames for insert to authenticated
  with check (owner_id = (select auth.uid()) and private.shares_space_with(target_user_id));
create policy nicknames_update on public.nicknames for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and private.shares_space_with(target_user_id));
create policy nicknames_delete on public.nicknames for delete to authenticated
  using (owner_id = (select auth.uid()));

-- push_tokens: each user manages only their own device tokens.
grant select, insert, update, delete on public.push_tokens to authenticated;
create policy push_tokens_select on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy push_tokens_insert on public.push_tokens for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy push_tokens_update on public.push_tokens for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy push_tokens_delete on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));
