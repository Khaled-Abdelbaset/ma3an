-- MA3-322 (ROOM_PLAN §9): a Room never exists without its question. So the partner who joins
-- finds the creator's lock in place, and a reset replaces the lock instead of removing it.
drop trigger space_members_new_partner_lock on public.space_members;
drop function private.drop_lock_for_new_partner();

drop function public.reset_partner_room_lock(uuid);

-- The partner, from their own account, chooses a new question for the one who forgot. It still
-- needs that request: a reset anyone could do for themselves would be no lock at all.
create function public.reset_partner_room_lock(
  p_space uuid,
  p_question text,
  p_date date,
  p_time time default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if p_question is null or char_length(btrim(p_question)) not between 1 and 200
     or p_date is null then
    raise exception 'invalid_input';
  end if;

  perform 1 from public.spaces where id = p_space for update;
  if not exists (
    select 1 from public.room_lock_tries
    where space_id = p_space and user_id <> me
      and reset_requested_at > clock_timestamp() - interval '24 hours'
  ) then
    raise exception 'no_request';
  end if;

  update public.room_locks
  set question = btrim(p_question),
      has_time = p_time is not null,
      answer_hash = extensions.crypt(private.room_answer(p_date, p_time, p_time is not null),
                                     extensions.gen_salt('bf', 10)),
      updated_by = me,
      updated_at = now()
  where space_id = p_space;

  -- A new question: the old tries, waits and requests no longer apply.
  delete from public.room_lock_tries where space_id = p_space;
end;
$$;

revoke all on function public.reset_partner_room_lock(uuid, text, date, time) from public, anon;
grant execute on function public.reset_partner_room_lock(uuid, text, date, time) to authenticated;
