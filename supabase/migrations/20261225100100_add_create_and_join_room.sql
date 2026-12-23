-- MA3-322 (ROOM_PLAN §9): a Room is made with its question and answer, or not at all, and is
-- joined by its code from the Room card. The Tasks join does not accept a Room's code.
create function public.create_room(p_question text, p_date date, p_time time default null)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  new_room public.spaces;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 200
     or p_date is null then
    raise exception 'invalid_input';
  end if;

  -- The title is never shown: the app names the Room itself.
  insert into public.spaces (title, type, max_members, invite_code, owner_id)
  values ('غرفتنا', 'room', 2, private.generate_invite_code(), me)
  returning * into new_room;

  -- The one-Room trigger refuses here, and the space above is rolled back with it.
  insert into public.space_members (space_id, user_id, role)
  values (new_room.id, me, 'owner');

  insert into public.room_locks (space_id, question, has_time, answer_hash, updated_by)
  values (new_room.id, btrim(p_question), p_time is not null,
          extensions.crypt(private.room_answer(p_date, p_time, p_time is not null),
                           extensions.gen_salt('bf', 10)),
          me);
  return new_room;
end;
$$;

create function public.join_room(p_code text)
returns public.spaces
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  target public.spaces;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  -- Lock the space row so two people can't take the last seat together.
  select * into target
  from public.spaces
  where invite_code = upper(btrim(coalesce(p_code, ''))) and type = 'room'
  for update;

  if not found then raise exception 'invalid_code'; end if;
  if exists (select 1 from public.space_members
             where space_id = target.id and user_id = me) then
    raise exception 'already_member';
  end if;
  if (select count(*) from public.space_members where space_id = target.id)
       >= target.max_members then
    raise exception 'space_full';
  end if;

  insert into public.space_members (space_id, user_id, role)
  values (target.id, me, 'member');
  return target;
end;
$$;

create or replace function public.join_space(p_code text)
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
  where invite_code = upper(btrim(coalesce(p_code, ''))) and type <> 'room'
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

revoke all on function public.create_room(text, date, time) from public, anon;
revoke all on function public.join_room(text) from public, anon;
grant execute on function public.create_room(text, date, time) to authenticated;
grant execute on function public.join_room(text) to authenticated;
