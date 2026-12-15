-- MA3-8: space lifecycle functions. All are security definer with an empty
-- search_path (every reference is schema-qualified) and callable only by
-- signed-in users. Errors are plain codes in the message so the app can map
-- each one to its own Arabic text: not_authenticated, invalid_name,
-- invalid_type, invalid_code, personal_space, already_member, space_full,
-- not_member, not_owner, cannot_remove_self.

-- Unambiguous alphabet (no 0/O, 1/I) so codes are easy to read aloud.
create function private.generate_invite_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.spaces where invite_code = code);
  end loop;
  return code;
end;
$$;
revoke all on function private.generate_invite_code() from public, anon, authenticated;

create function public.create_space(p_name text, p_type text)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_space public.spaces;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then
    raise exception 'invalid_name';
  end if;
  if p_type is null or p_type not in ('personal', 'couple', 'group') then
    raise exception 'invalid_type';
  end if;

  insert into public.spaces (title, type, max_members, invite_code, owner_id)
  values (
    btrim(p_name),
    p_type,
    case p_type when 'personal' then 1 when 'couple' then 2 else 10 end,
    case when p_type = 'personal' then null else private.generate_invite_code() end,
    uid
  )
  returning * into new_space;

  insert into public.space_members (space_id, user_id, role)
  values (new_space.id, uid, 'owner');

  return new_space;
end;
$$;

create function public.join_space(p_code text)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  target public.spaces;
begin
  if uid is null then raise exception 'not_authenticated'; end if;

  -- Lock the space row so two people can't take the last seat together.
  select * into target
  from public.spaces
  where invite_code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'invalid_code'; end if;
  if target.type = 'personal' then raise exception 'personal_space'; end if;
  if exists (select 1 from public.space_members
             where space_id = target.id and user_id = uid) then
    raise exception 'already_member';
  end if;
  if (select count(*) from public.space_members where space_id = target.id)
       >= target.max_members then
    raise exception 'space_full';
  end if;

  insert into public.space_members (space_id, user_id, role)
  values (target.id, uid, 'member');

  return target;
end;
$$;

create function public.renew_invite_code(p_space uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  sp public.spaces;
  new_code text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into sp from public.spaces where id = p_space for update;
  if not found or sp.owner_id <> uid then raise exception 'not_owner'; end if;
  if sp.type = 'personal' then raise exception 'personal_space'; end if;

  new_code := private.generate_invite_code();
  update public.spaces set invite_code = new_code where id = p_space;
  return new_code;
end;
$$;

-- Shared by leave_space and remove_member. Removes the row; if the owner is
-- the one leaving, the earliest joiner inherits the space; if nobody is
-- left the space is deleted (check-ins of a space nobody uses have no reader).
create function private.remove_member_row(p_space uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  was_owner boolean;
  successor uuid;
begin
  delete from public.space_members
  where space_id = p_space and user_id = p_user
  returning role = 'owner' into was_owner;

  if not found then raise exception 'not_member'; end if;

  select user_id into successor
  from public.space_members
  where space_id = p_space
  order by joined_at, user_id
  limit 1;

  if successor is null then
    delete from public.spaces where id = p_space;
  elsif was_owner then
    update public.space_members set role = 'owner'
      where space_id = p_space and user_id = successor;
    update public.spaces set owner_id = successor where id = p_space;
  end if;
end;
$$;
revoke all on function private.remove_member_row(uuid, uuid) from public, anon, authenticated;

create function public.leave_space(p_space uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  -- lock the space so concurrent leaves don't both pick the same successor
  perform 1 from public.spaces where id = p_space for update;
  perform private.remove_member_row(p_space, auth.uid());
end;
$$;

create function public.remove_member(p_space uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  perform 1 from public.spaces where id = p_space and owner_id = uid for update;
  if not found then raise exception 'not_owner'; end if;
  if p_user = uid then raise exception 'cannot_remove_self'; end if;
  perform private.remove_member_row(p_space, p_user);
end;
$$;

revoke all on function public.create_space(text, text) from public, anon;
revoke all on function public.join_space(text) from public, anon;
revoke all on function public.renew_invite_code(uuid) from public, anon;
revoke all on function public.leave_space(uuid) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.create_space(text, text) to authenticated;
grant execute on function public.join_space(text) to authenticated;
grant execute on function public.renew_invite_code(uuid) to authenticated;
grant execute on function public.leave_space(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
