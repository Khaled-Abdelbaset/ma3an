-- MA3-322 (PB12, §14.2): the date lock without the server seeing the date. The phone sends a
-- proof, HMAC of the date with a lock secret that travels sealed beside the question. The same
-- try limits apply.

-- The counting of wrong tries, now for any answer text.
create function private.try_room_secret(p_space uuid, p_user uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  lock_row public.room_locks;
  tries public.room_lock_tries;
  wait interval;
begin
  select * into lock_row from public.room_locks where space_id = p_space;
  if not found then raise exception 'no_lock'; end if;

  insert into public.room_lock_tries (space_id, user_id)
  values (p_space, p_user)
  on conflict do nothing;
  select * into tries from public.room_lock_tries
  where space_id = p_space and user_id = p_user
  for update;

  if tries.locked_until > clock_timestamp() then
    return jsonb_build_object('ok', false, 'tries_left', 0,
      'wait_seconds', ceil(extract(epoch from tries.locked_until - clock_timestamp())));
  end if;

  if extensions.crypt(p_answer, lock_row.answer_hash) = lock_row.answer_hash then
    update public.room_lock_tries
    set failed = 0, strikes = 0, locked_until = null, reset_requested_at = null
    where space_id = p_space and user_id = p_user;
    return jsonb_build_object('ok', true, 'tries_left', 5, 'wait_seconds', 0);
  end if;

  if tries.failed + 1 >= 5 then
    wait := least(interval '15 minutes' * power(2, least(tries.strikes, 10)), interval '24 hours');
    update public.room_lock_tries
    set failed = 0, strikes = strikes + 1, locked_until = clock_timestamp() + wait
    where space_id = p_space and user_id = p_user;
    return jsonb_build_object('ok', false, 'tries_left', 0,
      'wait_seconds', ceil(extract(epoch from wait)));
  end if;

  update public.room_lock_tries
  set failed = failed + 1, locked_until = null
  where space_id = p_space and user_id = p_user;
  return jsonb_build_object('ok', false, 'tries_left', 4 - tries.failed, 'wait_seconds', 0);
end;
$$;
revoke all on function private.try_room_secret(uuid, uuid, text) from public, anon, authenticated;

-- The date form, for version 4. It cannot answer a lock that holds a proof.
create or replace function private.try_room_answer(
  p_space uuid, p_user uuid, p_date date, p_time time
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  lock_row public.room_locks;
begin
  select * into lock_row from public.room_locks where space_id = p_space;
  if not found then raise exception 'no_lock'; end if;
  if lock_row.proof then raise exception 'update_app'; end if;
  if p_date is null or (lock_row.has_time and p_time is null) then
    raise exception 'invalid_input';
  end if;
  return private.try_room_secret(p_space, p_user,
                                 private.room_answer(p_date, p_time, lock_row.has_time));
end;
$$;

create function private.check_proof_input(p_proof text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_proof is null or p_proof !~ '^[0-9a-f]{64}$' then raise exception 'invalid_input'; end if;
end;
$$;
revoke all on function private.check_proof_input(text) from public, anon, authenticated;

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
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  select * into lock_row from public.room_locks where space_id = p_space;
  select * into mine from public.room_lock_tries where space_id = p_space and user_id = me;

  return jsonb_build_object(
    'has_lock', lock_row.space_id is not null,
    'question', lock_row.question,
    'sealed', lock_row.sealed,
    'epoch', lock_row.epoch,
    'uses_proof', coalesce(lock_row.proof, false),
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
end;
$$;

-- A Room that is sealed from the start. The phone chooses the id, so the question can be sealed
-- before the Room exists; a retry returns the Room it made.
create function public.create_room_sealed(
  p_space uuid,
  p_sealed text,
  p_has_time boolean,
  p_proof text
)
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
  if p_space is null or p_sealed is null or p_has_time is null then
    raise exception 'invalid_input';
  end if;
  perform private.check_proof_input(p_proof);
  if not exists (select 1 from public.device_keys where user_id = me and replaced_at is null) then
    raise exception 'not_ready';
  end if;

  select * into new_room from public.spaces
  where id = p_space and owner_id = me and type = 'room';
  if found then return new_room; end if;

  insert into public.spaces
    (id, title, type, max_members, invite_code, owner_id, sealed_from, key_epoch)
  values (p_space, 'غرفتنا', 'room', 2, private.generate_invite_code(), me, now(), 1)
  returning * into new_room;
  insert into public.space_members (space_id, user_id, role) values (p_space, me, 'owner');
  insert into public.room_locks
    (space_id, sealed, epoch, proof, has_time, answer_hash, updated_by)
  values (p_space, p_sealed, 1, true, p_has_time,
          extensions.crypt(p_proof, extensions.gen_salt('bf', 10)), me);
  return new_room;
end;
$$;

create function public.check_room_lock_sealed(p_space uuid, p_proof text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  perform private.check_proof_input(p_proof);
  if exists (select 1 from public.room_locks where space_id = p_space and not proof) then
    raise exception 'not_upgraded';
  end if;
  return private.try_room_secret(p_space, me, p_proof);
end;
$$;

-- The next right answer turns an old lock into a proof lock: the date is checked one last time,
-- against the old hash, with the usual counting.
create function public.upgrade_room_lock(
  p_space uuid,
  p_date date,
  p_time time,
  p_sealed text,
  p_epoch integer,
  p_proof text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  checked jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  perform private.check_proof_input(p_proof);
  if p_sealed is null or p_epoch is null then raise exception 'invalid_input'; end if;
  perform 1 from public.spaces where id = p_space for update;
  -- Already done (by my partner, or a call that did arrive): the proof is the way in now.
  if exists (select 1 from public.room_locks where space_id = p_space and proof) then
    return private.try_room_secret(p_space, me, p_proof);
  end if;

  checked := private.try_room_answer(p_space, me, p_date, p_time);
  if (checked ->> 'ok')::boolean then
    update public.room_locks
    set question = null, sealed = p_sealed, epoch = p_epoch, proof = true,
        answer_hash = extensions.crypt(p_proof, extensions.gen_salt('bf', 10))
    where space_id = p_space;
  end if;
  return checked;
end;
$$;

-- As set_room_lock: the first lock by the creator, later ones prove the current answer (a proof,
-- or the date while the lock is an old one).
create function public.set_room_lock_sealed(
  p_space uuid,
  p_sealed text,
  p_epoch integer,
  p_has_time boolean,
  p_proof text,
  p_current_proof text default null,
  p_current_date date default null,
  p_current_time time default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  lock_row public.room_locks;
  checked jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  perform private.check_proof_input(p_proof);
  if p_sealed is null or p_epoch is null or p_has_time is null then
    raise exception 'invalid_input';
  end if;
  perform 1 from public.spaces where id = p_space for update;

  select * into lock_row from public.room_locks where space_id = p_space;
  if found then
    if lock_row.proof then
      perform private.check_proof_input(p_current_proof);
      checked := private.try_room_secret(p_space, me, p_current_proof);
    else
      checked := private.try_room_answer(p_space, me, p_current_date, p_current_time);
    end if;
    if not (checked ->> 'ok')::boolean then return checked; end if;
  elsif not exists (select 1 from public.spaces where id = p_space and owner_id = me) then
    raise exception 'not_creator';
  end if;

  insert into public.room_locks
    (space_id, sealed, epoch, proof, has_time, answer_hash, updated_by)
  values (p_space, p_sealed, p_epoch, true, p_has_time,
          extensions.crypt(p_proof, extensions.gen_salt('bf', 10)), me)
  on conflict (space_id) do update
    set question = null, sealed = excluded.sealed, epoch = excluded.epoch, proof = true,
        has_time = excluded.has_time, answer_hash = excluded.answer_hash,
        updated_by = excluded.updated_by, updated_at = now();
  update public.room_lock_tries set reset_requested_at = null where space_id = p_space;
  return jsonb_build_object('ok', true, 'tries_left', 5, 'wait_seconds', 0);
end;
$$;

create function public.reset_partner_room_lock_sealed(
  p_space uuid,
  p_sealed text,
  p_epoch integer,
  p_has_time boolean,
  p_proof text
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
  perform private.check_proof_input(p_proof);
  if p_sealed is null or p_epoch is null or p_has_time is null then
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
  set question = null, sealed = p_sealed, epoch = p_epoch, proof = true, has_time = p_has_time,
      answer_hash = extensions.crypt(p_proof, extensions.gen_salt('bf', 10)),
      updated_by = me, updated_at = now()
  where space_id = p_space;
  delete from public.room_lock_tries where space_id = p_space;
end;
$$;

-- The same question under a new Room key; the answer and its secret stay.
create function public.reseal_room_lock(p_space uuid, p_sealed text, p_epoch integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;
  if p_sealed is null or p_epoch is null then raise exception 'invalid_input'; end if;
  update public.room_locks set sealed = p_sealed, epoch = p_epoch
  where space_id = p_space and proof;
end;
$$;

revoke all on function public.create_room_sealed(uuid, text, boolean, text) from public, anon;
revoke all on function public.check_room_lock_sealed(uuid, text) from public, anon;
revoke all on function public.upgrade_room_lock(uuid, date, time, text, integer, text)
  from public, anon;
revoke all on function
  public.set_room_lock_sealed(uuid, text, integer, boolean, text, text, date, time)
  from public, anon;
revoke all on function public.reset_partner_room_lock_sealed(uuid, text, integer, boolean, text)
  from public, anon;
revoke all on function public.reseal_room_lock(uuid, text, integer) from public, anon;
grant execute on function public.create_room_sealed(uuid, text, boolean, text) to authenticated;
grant execute on function public.check_room_lock_sealed(uuid, text) to authenticated;
grant execute on function public.upgrade_room_lock(uuid, date, time, text, integer, text)
  to authenticated;
grant execute on function
  public.set_room_lock_sealed(uuid, text, integer, boolean, text, text, date, time)
  to authenticated;
grant execute on function
  public.reset_partner_room_lock_sealed(uuid, text, integer, boolean, text) to authenticated;
grant execute on function public.reseal_room_lock(uuid, text, integer) to authenticated;
