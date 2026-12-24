-- MA3-322: `room_lock_state` also says when the lock last changed. A phone stays unlocked until
-- the next 9:00, and without this a partner's new date under the same question went unnoticed.
-- A timestamp only: the answer and its hash still never leave the database. Same signature, so
-- the grants stay, and an app without this change ignores the new key.
create or replace function public.room_lock_state(p_space uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  lock_row public.room_locks;
  mine public.room_lock_tries;
  result jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  select * into lock_row from public.room_locks where space_id = p_space;
  select * into mine from public.room_lock_tries where space_id = p_space and user_id = me;

  result := jsonb_build_object(
    'has_lock', lock_row.space_id is not null,
    'question', lock_row.question,
    'has_time', coalesce(lock_row.has_time, false),
    'changed_at', lock_row.updated_at,
    'is_creator', exists (select 1 from public.spaces where id = p_space and owner_id = me),
    'has_partner', exists (select 1 from public.space_members
                           where space_id = p_space and user_id <> me),
    'tries_left', 5 - coalesce(mine.failed, 0),
    'wait_seconds', greatest(0, coalesce(
      ceil(extract(epoch from mine.locked_until - clock_timestamp())), 0)),
    'i_asked_reset', coalesce(mine.reset_requested_at > clock_timestamp() - interval '24 hours',
                              false),
    'partner_asked_reset', exists (
      select 1 from public.room_lock_tries
      where space_id = p_space and user_id <> me
        and reset_requested_at > clock_timestamp() - interval '24 hours'));
  return result;
end;
$$;
