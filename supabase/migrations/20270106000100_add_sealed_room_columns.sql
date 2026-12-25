-- MA3-322 (PB12): `sealed` and `epoch` beside the readable columns, which become optional. A
-- sealed row has no readable value. After a Room is switched, readable values are refused, also
-- from the functions version 4 calls.

alter table public.special_dates
  add column sealed text constraint special_dates_sealed_length check (char_length(sealed) <= 2000),
  add column epoch integer,
  alter column title drop not null,
  alter column date drop not null,
  add constraint special_dates_content check (
    case when sealed is null then title is not null and date is not null
    else title is null and date is null and epoch is not null end);
grant insert (id, sealed, epoch) on public.special_dates to authenticated;
grant update (title, date, sealed, epoch) on public.special_dates to authenticated;

alter table public.board_strokes
  add column sealed text constraint board_strokes_sealed_length check (char_length(sealed) <= 14000),
  add column epoch integer,
  drop constraint board_strokes_points,
  add constraint board_strokes_points check (
    case
      when erased_at is not null then points is null and sealed is null
      when sealed is not null then points is null and epoch is not null
      else points is not null
        and array_ndims(points) = 1
        and cardinality(points) between 2 and 1000
        and cardinality(points) % 2 = 0
        and array_position(points, null) is null
        and 0 <= all (points)
        and 1900 >= all (points)
    end
  );

-- Erasing empties the sealed value too, so erase_strokes() needs no change.
create function private.drop_erased_sealed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.sealed := null;
  return new;
end;
$$;
revoke all on function private.drop_erased_sealed() from public, anon, authenticated;

create trigger board_strokes_drop_erased_sealed
  before update of erased_at on public.board_strokes
  for each row when (new.erased_at is not null)
  execute function private.drop_erased_sealed();

alter table public.statuses
  add column sealed text constraint statuses_sealed_length check (char_length(sealed) <= 2000),
  add column epoch integer,
  drop constraint statuses_content,
  add constraint statuses_content check (
    case when sealed is null then preset_id is not null or emoji is not null or label is not null
    else preset_id is null and emoji is null and label is null and epoch is not null end);

alter table public.reactions
  add column sealed text constraint reactions_sealed_length check (char_length(sealed) <= 1000),
  add column epoch integer,
  add constraint reactions_one_value check (emoji is null or sealed is null);

-- Unsending also removes a sealed reaction.
create or replace function private.clear_unsent_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reactions set emoji = null, sealed = null, updated_at = clock_timestamp()
  where target_type = 'message' and target_id = new.id
    and (emoji is not null or sealed is not null);
  return new;
end;
$$;

alter table public.nicknames
  add column sealed text constraint nicknames_sealed_length check (char_length(sealed) <= 1000),
  add column epoch integer,
  alter column nickname drop not null,
  add constraint nicknames_one_value check (
    case when sealed is null then nickname is not null
    else nickname is null and epoch is not null end);
grant update (sealed, epoch) on public.nicknames to authenticated;

alter table public.room_locks
  add column sealed text constraint room_locks_sealed_length check (char_length(sealed) <= 4000),
  add column epoch integer,
  -- True when answer_hash is of a proof made on the phone, not of the date itself.
  add column proof boolean not null default false,
  alter column question drop not null,
  add constraint room_locks_one_question check ((question is null) <> (sealed is null));

-- One guard for every table with a Room value. The arguments are: the sealed column, its epoch
-- column, then the readable columns.
create function private.guard_room_values()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  after_ constant jsonb := to_jsonb(new);
  before_ constant jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  room public.spaces;
  plain boolean := false;
  i integer;
begin
  select * into room from public.spaces
  where id = coalesce(after_ ->> 'space_id', after_ ->> 'id')::uuid;

  for i in 2 .. tg_nargs - 1 loop
    if after_ ->> tg_argv[i] is not null
       and (after_ -> tg_argv[i]) is distinct from (before_ -> tg_argv[i]) then
      plain := true;
    end if;
  end loop;
  if plain and room.sealed_from is not null then raise exception 'sealed_room'; end if;

  if after_ ->> tg_argv[0] is not null
     and (after_ -> tg_argv[0]) is distinct from (before_ -> tg_argv[0]) then
    if room.sealed_from is null then raise exception 'not_switched'; end if;
    if (after_ ->> tg_argv[1])::integer is distinct from room.key_epoch then
      raise exception 'stale_epoch';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_room_values() from public, anon, authenticated;

create trigger special_dates_guard_sealed
  before insert or update on public.special_dates
  for each row execute function private.guard_room_values('sealed', 'epoch', 'title', 'date');
create trigger board_strokes_guard_sealed
  before insert or update on public.board_strokes
  for each row execute function private.guard_room_values('sealed', 'epoch', 'points');
create trigger statuses_guard_sealed
  before insert or update on public.statuses
  for each row execute function
    private.guard_room_values('sealed', 'epoch', 'preset_id', 'emoji', 'label');
create trigger reactions_guard_sealed
  before insert or update on public.reactions
  for each row execute function private.guard_room_values('sealed', 'epoch', 'emoji');
create trigger nicknames_guard_sealed
  before insert or update on public.nicknames
  for each row execute function private.guard_room_values('sealed', 'epoch', 'nickname');
create trigger spaces_guard_sealed
  before update on public.spaces
  for each row execute function
    private.guard_room_values('room_name_sealed', 'room_name_epoch', 'room_name');
-- The lock also refuses a new readable answer under an unchanged question.
create trigger room_locks_guard_sealed
  before insert or update on public.room_locks
  for each row execute function private.guard_room_values('sealed', 'epoch', 'question');

create function private.guard_room_lock_answer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.proof
     and (tg_op = 'INSERT' or new.answer_hash is distinct from old.answer_hash)
     and exists (select 1 from public.spaces
                 where id = new.space_id and sealed_from is not null) then
    raise exception 'sealed_room';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_room_lock_answer() from public, anon, authenticated;

create trigger room_locks_guard_answer
  before insert or update on public.room_locks
  for each row execute function private.guard_room_lock_answer();
