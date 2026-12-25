-- MA3-322 (PB12): the sealed writers, beside the readable ones version 4 calls. The guard of the
-- previous migration checks the switch and the epoch for all of them.

create function public.draw_stroke_sealed(
  p_space uuid,
  p_id uuid,
  p_sealed text,
  p_epoch integer,
  p_age_ms integer default 0
)
returns public.board_strokes
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  since timestamptz;
  result public.board_strokes;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_id is null or p_sealed is null or p_epoch is null then
    raise exception 'invalid_input';
  end if;
  since := private.board_since(p_space);
  if since is null then raise exception 'not_couple'; end if;

  -- The same lock as draw_stroke(): one stroke at a time per board.
  perform pg_advisory_xact_lock(hashtextextended('board:' || p_space::text, 0));

  select * into result from public.board_strokes where id = p_id;
  if found then
    if result.space_id <> p_space or result.author_id <> me then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;
  if (select count(*) from public.board_strokes
      where author_id = me and saved_at > clock_timestamp() - interval '1 minute') >= 150 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.board_strokes
      where space_id = p_space and erased_at is null and created_at >= since) >= 2000 then
    raise exception 'board_full';
  end if;

  begin
    -- Colour, tool and size are inside the sealed value; the columns keep their defaults.
    insert into public.board_strokes (id, space_id, author_id, color, sealed, epoch, created_at)
    values (
      p_id, p_space, me, 0, p_sealed, p_epoch,
      greatest(since, clock_timestamp()
        - make_interval(secs => least(greatest(coalesce(p_age_ms, 0), 0), 86400000) / 1000.0))
    )
    returning * into result;
  exception
    when check_violation or unique_violation then raise exception 'invalid_input';
  end;
  return result;
end;
$$;

create function public.set_status_sealed(
  p_space uuid,
  p_client_id uuid,
  p_day date,
  p_sealed text,
  p_epoch integer,
  p_minutes integer default null
)
returns public.statuses
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  now_ constant timestamptz := clock_timestamp();
  result public.statuses;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null or p_day is null or p_sealed is null then
    raise exception 'invalid_input';
  end if;
  if abs(p_day - (now_ at time zone 'utc')::date) > 1 then raise exception 'invalid_day'; end if;
  if p_minutes is not null and p_minutes not between 1 and 10080 then
    raise exception 'invalid_input';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.statuses
  where space_id = p_space and user_id = me and client_id = p_client_id;
  if found then return result; end if;

  if not private.has_consent(me, 'mood_sharing') then raise exception 'mood_sharing_off'; end if;
  if (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 minute') >= 10
     or (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 day') >= 200 then
    raise exception 'rate_limited';
  end if;

  insert into public.statuses
    (space_id, user_id, client_id, day, sealed, epoch, expires_at, created_at)
  values (p_space, me, p_client_id, p_day, p_sealed, p_epoch,
          now_ + make_interval(mins => p_minutes), now_)
  returning * into result;
  return result;
end;
$$;

-- `p_sealed` null removes my reaction. The server no longer knows which emoji it is.
create function public.set_reaction_sealed(
  p_space uuid,
  p_target_type text,
  p_target uuid,
  p_sealed text default null,
  p_epoch integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  now_ constant timestamptz := clock_timestamp();
  since timestamptz;
  current_ public.reactions;
  usage_ private.reaction_usage;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_target is null or p_target_type is null
     or p_target_type not in ('message', 'status') then
    raise exception 'invalid_input';
  end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('set_reaction:' || me::text, 0));

  select * into current_ from public.reactions
  where target_type = p_target_type and target_id = p_target and user_id = me;
  if p_sealed is null and current_.sealed is null and current_.emoji is null then return; end if;

  if p_sealed is not null and not (
    case p_target_type
      when 'message' then exists (
        select 1 from public.messages
        where id = p_target and space_id = p_space
          and deleted_at is null and created_at >= since)
      else exists (
        select 1 from public.statuses s
        join public.space_members m on m.space_id = s.space_id and m.user_id = s.user_id
        where s.id = p_target and s.space_id = p_space and s.user_id <> me
          and s.created_at >= since)
    end
  ) then
    raise exception 'not_found';
  end if;

  insert into private.reaction_usage as u
    (user_id, minute_start, minute_count, day_start, day_count)
  values (me, now_, 1, now_, 1)
  on conflict (user_id) do update set
    minute_start = case when u.minute_start <= now_ - interval '1 minute'
                        then now_ else u.minute_start end,
    minute_count = case when u.minute_start <= now_ - interval '1 minute'
                        then 1 else u.minute_count + 1 end,
    day_start = case when u.day_start <= now_ - interval '1 day' then now_ else u.day_start end,
    day_count = case when u.day_start <= now_ - interval '1 day' then 1 else u.day_count + 1 end
  returning * into usage_;
  if usage_.minute_count > 20 or usage_.day_count > 300 then
    raise exception 'rate_limited';
  end if;

  insert into public.reactions (space_id, user_id, target_type, target_id, sealed, epoch)
  values (p_space, me, p_target_type, p_target, p_sealed, p_epoch)
  on conflict (target_type, target_id, user_id) do update
    set emoji = null, sealed = excluded.sealed, epoch = excluded.epoch, updated_at = now_;
end;
$$;

create function public.set_room_name_sealed(p_space uuid, p_sealed text, p_epoch integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;
  update public.spaces
  set room_name = null,
      room_name_sealed = p_sealed,
      room_name_epoch = case when p_sealed is null then null else p_epoch end
  where id = p_space;
end;
$$;

-- The caller's own nickname for the other person, as row level security already allows.
create function public.set_room_nickname_sealed(
  p_space uuid,
  p_target uuid,
  p_sealed text,
  p_epoch integer
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_sealed is null then
    delete from public.nicknames
    where owner_id = me and target_user_id = p_target and space_id = p_space;
    return;
  end if;
  insert into public.nicknames (owner_id, target_user_id, space_id, nickname, sealed, epoch)
  values (me, p_target, p_space, null, p_sealed, p_epoch)
  on conflict (owner_id, target_user_id, space_id) do update
    set nickname = null, sealed = excluded.sealed, epoch = excluded.epoch;
end;
$$;

-- Replaces one readable row by its sealed form, after the owner's yes (spaces.seal_old_ok).
-- Safe to repeat: a row that is already sealed is left alone. `p_id` is the row's id, the writer
-- for a nickname, and the space for the Room name.
create function public.seal_existing(
  p_space uuid,
  p_table text,
  p_id uuid,
  p_sealed text,
  p_epoch integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.spaces;
  since timestamptz;
  done integer;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_couple'; end if;
  if p_id is null or p_sealed is null or p_epoch is null then raise exception 'invalid_input'; end if;
  select * into room from public.spaces where id = p_space;
  if room.sealed_from is null or not room.seal_old_ok then raise exception 'not_allowed'; end if;

  case p_table
    when 'special_dates' then
      update public.special_dates set sealed = p_sealed, epoch = p_epoch, title = null, date = null
      where id = p_id and space_id = p_space and sealed is null and created_at >= since;
    when 'board_strokes' then
      update public.board_strokes
      set sealed = p_sealed, epoch = p_epoch, points = null, rgb = null, color = 0,
          tool = 'pen', size = null
      where id = p_id and space_id = p_space and sealed is null and erased_at is null
        and created_at >= since;
    when 'statuses' then
      update public.statuses
      set sealed = p_sealed, epoch = p_epoch, preset_id = null, emoji = null, label = null
      where id = p_id and space_id = p_space and sealed is null and created_at >= since;
    when 'reactions' then
      update public.reactions set sealed = p_sealed, epoch = p_epoch, emoji = null
      where id = p_id and space_id = p_space and emoji is not null and created_at >= since;
    when 'nicknames' then
      update public.nicknames set sealed = p_sealed, epoch = p_epoch, nickname = null
      where owner_id = p_id and space_id = p_space and sealed is null;
    when 'spaces' then
      update public.spaces
      set room_name_sealed = p_sealed, room_name_epoch = p_epoch, room_name = null
      where id = p_space and p_id = p_space and room_name is not null;
    else
      raise exception 'invalid_input';
  end case;
  get diagnostics done = row_count;
  return done > 0;
end;
$$;

revoke all on function public.draw_stroke_sealed(uuid, uuid, text, integer, integer)
  from public, anon;
revoke all on function public.set_status_sealed(uuid, uuid, date, text, integer, integer)
  from public, anon;
revoke all on function public.set_reaction_sealed(uuid, text, uuid, text, integer)
  from public, anon;
revoke all on function public.set_room_name_sealed(uuid, text, integer) from public, anon;
revoke all on function public.set_room_nickname_sealed(uuid, uuid, text, integer)
  from public, anon;
revoke all on function public.seal_existing(uuid, text, uuid, text, integer) from public, anon;
grant execute on function public.draw_stroke_sealed(uuid, uuid, text, integer, integer)
  to authenticated;
grant execute on function public.set_status_sealed(uuid, uuid, date, text, integer, integer)
  to authenticated;
grant execute on function public.set_reaction_sealed(uuid, text, uuid, text, integer)
  to authenticated;
grant execute on function public.set_room_name_sealed(uuid, text, integer) to authenticated;
grant execute on function public.set_room_nickname_sealed(uuid, uuid, text, integer)
  to authenticated;
grant execute on function public.seal_existing(uuid, text, uuid, text, integer) to authenticated;
