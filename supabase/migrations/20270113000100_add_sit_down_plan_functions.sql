-- MA3-322 (docs/SIT_DOWN_PLAN.md): the title and day, the open cycle, and moving its day.
--
-- Errors: not_authenticated, invalid_input, not_couple, no_partner, not_switched, stale_epoch,
-- not_set_up, not_found, already_started.

-- The Room takes sealed values only, under its current key.
create function private.check_sit_sealed(p_space uuid, p_sealed text, p_epoch integer, p_max integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.spaces;
begin
  if p_sealed is null or p_epoch is null or char_length(p_sealed) not between 1 and p_max then
    raise exception 'invalid_input';
  end if;
  select * into room from public.spaces where id = p_space;
  if room.sealed_from is null then raise exception 'not_switched'; end if;
  if p_epoch <> room.key_epoch then raise exception 'stale_epoch'; end if;
end;
$$;
revoke all on function private.check_sit_sealed(uuid, text, integer, integer)
  from public, anon, authenticated;

-- The caller's Room with both in it, locked so two phones cannot change its sit-down at once.
create function private.lock_sit(p_space uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_space is null then raise exception 'invalid_input'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if not private.room_has_partner(p_space) then raise exception 'no_partner'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sit:' || p_space::text, 0));
end;
$$;
revoke all on function private.lock_sit(uuid) from public, anon, authenticated;

-- The cycle of p_cycle, if the caller may act on it, with the Room locked.
create function private.lock_sit_cycle(p_cycle uuid)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  room uuid;
  result public.sit_cycles;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  select space_id into room from public.sit_cycles where id = p_cycle;
  if room is null or private.room_since(room) is null then raise exception 'not_found'; end if;
  perform private.lock_sit(room);
  select * into result from public.sit_cycles where id = p_cycle for update;
  if not found or result.created_at < private.board_since(room) then
    raise exception 'not_found';
  end if;
  return result;
end;
$$;
revoke all on function private.lock_sit_cycle(uuid) from public, anon, authenticated;

-- p_due is the next usual day on the caller's phone. It moves an open cycle that nobody has
-- started, so changing the day of the month takes effect at once.
create function public.save_sit_settings(
  p_space uuid,
  p_day_of_month integer,
  p_sealed text,
  p_epoch integer,
  p_due date default null
)
returns public.sit_settings
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.sit_settings;
  old_day smallint;
begin
  perform private.lock_sit(p_space);
  if p_day_of_month is null or p_day_of_month not between 1 and 31
     or (p_due is not null and p_due not between current_date - 1 and current_date + 62) then
    raise exception 'invalid_input';
  end if;
  perform private.check_sit_sealed(p_space, p_sealed, p_epoch, 2000);
  select day_of_month into old_day from public.sit_settings where space_id = p_space;

  insert into public.sit_settings (space_id, day_of_month, sealed, epoch, updated_by)
  values (p_space, p_day_of_month, p_sealed, p_epoch, me)
  on conflict (space_id) do update
    set day_of_month = excluded.day_of_month, sealed = excluded.sealed, epoch = excluded.epoch,
        updated_by = me, updated_at = clock_timestamp()
  returning * into result;

  if p_due is not null and old_day is distinct from p_day_of_month then
    update public.sit_cycles
    set due_day = p_due, planned_day = p_due, rev = rev + 1
    where space_id = p_space and ended_at is null and started_at is null;
  end if;
  return result;
end;
$$;

-- The one open cycle, made with p_id if there is none.
create function public.open_sit_cycle(p_space uuid, p_id uuid, p_due date)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  result public.sit_cycles;
  since timestamptz;
begin
  perform private.lock_sit(p_space);
  if p_id is null or p_due is null
     or p_due not between current_date - 1 and current_date + 62 then
    raise exception 'invalid_input';
  end if;
  since := private.board_since(p_space);
  -- One left open by an earlier pair: closed without showing anything.
  update public.sit_cycles set ended_at = clock_timestamp(), turn = null, card_id = null
  where space_id = p_space and ended_at is null and created_at < since;

  select * into result from public.sit_cycles where space_id = p_space and ended_at is null;
  if found then return result; end if;
  if not exists (select 1 from public.sit_settings where space_id = p_space) then
    raise exception 'not_set_up';
  end if;
  insert into public.sit_cycles (id, space_id, due_day, planned_day)
  values (p_id, p_space, p_due, p_due)
  returning * into result;
  return result;
end;
$$;

-- "Pick another day": no agreement needed, the other is told, and only this month moves.
create function public.move_sit_day(p_cycle uuid, p_day date)
returns public.sit_cycles
language plpgsql
security definer
set search_path = ''
as $$
declare
  cycle public.sit_cycles := private.lock_sit_cycle(p_cycle);
begin
  if cycle.started_at is not null or cycle.ended_at is not null then
    raise exception 'already_started';
  end if;
  if p_day is null or p_day not between current_date - 1 and current_date + 62 then
    raise exception 'invalid_input';
  end if;
  if p_day = cycle.planned_day then return cycle; end if;
  update public.sit_cycles
  set planned_day = p_day, moved_by = (select auth.uid()), moved_at = clock_timestamp(),
      pushed_day = null, rev = rev + 1
  where id = p_cycle
  returning * into cycle;
  return cycle;
end;
$$;

revoke all on function
  public.save_sit_settings(uuid, integer, text, integer, date),
  public.open_sit_cycle(uuid, uuid, date),
  public.move_sit_day(uuid, date)
  from public, anon;
grant execute on function
  public.save_sit_settings(uuid, integer, text, integer, date),
  public.open_sit_cycle(uuid, uuid, date),
  public.move_sit_day(uuid, date)
  to authenticated;
