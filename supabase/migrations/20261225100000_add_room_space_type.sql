-- MA3-322 (ROOM_PLAN §9): the Room is its own kind of space, apart from the couple spaces of
-- Tasks. It keeps using spaces and space_members, so chat, stickers, statuses, pings and the
-- board still hang on a space_id; only the rule "which space is a Room" changes.
--
-- No data is touched. What couple spaces already hold of the old Room stays in the tables and is
-- reachable by nobody, because every Room policy now asks for a space of type 'room'.
alter table public.spaces drop constraint spaces_type_check;
alter table public.spaces add constraint spaces_type_check
  check (type in ('personal', 'couple', 'group', 'room'));

alter table public.spaces drop constraint spaces_type_max_members;
alter table public.spaces add constraint spaces_type_max_members check (
  (type = 'personal' and max_members = 1) or
  (type in ('couple', 'room') and max_members = 2) or
  (type = 'group' and max_members = 10)
);

create or replace function private.room_since(p_space uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select m.joined_at
  from public.space_members m
  join public.spaces s on s.id = m.space_id
  where m.space_id = p_space
    and m.user_id = (select auth.uid())
    and s.type = 'room';
$$;

create or replace function private.board_since(p_space uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(m.joined_at)
  from public.space_members m
  join public.spaces s on s.id = m.space_id
  where m.space_id = p_space and s.type = 'room'
  having bool_or(m.user_id = (select auth.uid()));
$$;

create or replace function public.mark_rooms_delivered()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;

  insert into public.room_receipts as r (space_id, user_id, delivered_at)
  select m.space_id, me, max(msg.created_at)
  from public.space_members m
  join public.spaces s on s.id = m.space_id and s.type = 'room'
  join public.messages msg
    on msg.space_id = m.space_id and msg.sender_id <> me and msg.created_at >= m.joined_at
  where m.user_id = me
  group by m.space_id
  on conflict (space_id, user_id) do update
    set delivered_at = excluded.delivered_at, updated_at = now()
    where r.delivered_at is null or r.delivered_at < excluded.delivered_at;
end;
$$;

-- The two people of a Room see the name the other one gave them, as a couple space does.
create or replace function private.can_read_couple_nickname(p_space uuid, p_owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.spaces s
                 where s.id = p_space and s.type in ('couple', 'room'))
     and private.nickname_pair_in_space(p_space, p_owner);
$$;

-- One Room per person. Couple spaces are no longer limited: they are only Tasks.
create or replace function private.refuse_second_room()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.spaces where id = new.space_id and type = 'room') then
    return new;
  end if;

  -- Two joins of the same person at the same moment would both see "no Room yet" without this.
  perform pg_advisory_xact_lock(hashtextextended('one_room:' || new.user_id::text, 0));

  if exists (
    select 1
    from public.space_members m
    join public.spaces s on s.id = m.space_id
    where m.user_id = new.user_id and s.type = 'room' and m.space_id <> new.space_id
  ) then
    raise exception 'already_has_room';
  end if;
  return new;
end;
$$;
