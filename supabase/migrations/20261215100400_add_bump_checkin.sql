-- MA3-8: bump_checkin() is the ONLY way to write a check-in.
-- It checks that the caller is a member of the habit's space, adds delta to
-- the caller's own count for that day, clamps the result to 0..target, and
-- sets completed_at when the count first reaches the target (cleared when it
-- drops below). Taps are atomic: the upsert adds on the server row, so two
-- fast taps from a flaky connection can't overwrite each other.
create function public.bump_checkin(p_habit uuid, p_day date, p_delta integer)
returns public.checkins
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  h_target integer;
  h_space uuid;
  result public.checkins;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_day is null or p_delta is null then raise exception 'invalid_input'; end if;
  -- a phone's local day can be at most one day ahead of UTC
  if p_day > (now() at time zone 'utc')::date + 1 then raise exception 'invalid_day'; end if;

  select target, space_id into h_target, h_space
  from public.habits where id = p_habit;

  if h_space is null or not exists (
    select 1 from public.space_members where space_id = h_space and user_id = uid
  ) then
    raise exception 'not_member';
  end if;

  insert into public.checkins as c (habit_id, user_id, day, count, completed_at, updated_at)
  values (
    p_habit, uid, p_day,
    least(greatest(p_delta, 0), h_target),
    case when least(greatest(p_delta, 0), h_target) >= h_target then now() end,
    now()
  )
  on conflict (habit_id, user_id, day) do update
    set count = least(greatest(c.count + p_delta, 0), h_target),
        completed_at = case
          when least(greatest(c.count + p_delta, 0), h_target) >= h_target
            then coalesce(c.completed_at, now())
          else null
        end,
        updated_at = now()
  returning * into result;

  return result;
end;
$$;

revoke all on function public.bump_checkin(uuid, date, integer) from public, anon;
grant execute on function public.bump_checkin(uuid, date, integer) to authenticated;
