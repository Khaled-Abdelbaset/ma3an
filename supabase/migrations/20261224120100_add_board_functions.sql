-- MA3-322: the only ways to change the board. draw_stroke() adds one of mine; erase_strokes()
-- erases any stroke of my current board, the partner's too (owner rule). Drawing sends no push.
-- Errors are plain codes: not_authenticated, invalid_input, not_member, not_couple, no_partner,
-- rate_limited, board_full.
--
-- Limits, far above a person drawing, so they only stop a loop or a modified client from filling
-- the database: 150 strokes a minute per person, 1000 strokes on a board at once.
create function public.draw_stroke(
  p_space uuid,
  p_id uuid,
  p_color smallint,
  p_points smallint[]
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
  if p_space is null or p_id is null or p_color is null or p_points is null then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  since := private.board_since(p_space);
  if since is null then raise exception 'not_couple'; end if;

  -- One stroke at a time per board: keeps both limits and the retry check honest.
  perform pg_advisory_xact_lock(hashtextextended('board:' || p_space::text, 0));

  -- A retry of a stroke that did arrive returns it again, erased or not.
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
      where author_id = me and created_at > clock_timestamp() - interval '1 minute') >= 150 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.board_strokes
      where space_id = p_space and erased_at is null and created_at >= since) >= 1000 then
    raise exception 'board_full';
  end if;

  begin
    insert into public.board_strokes (id, space_id, author_id, color, points)
    values (p_id, p_space, me, p_color, p_points)
    returning * into result;
  exception
    when check_violation or unique_violation then raise exception 'invalid_input';
  end;
  return result;
end;
$$;

revoke all on function public.draw_stroke(uuid, uuid, smallint, smallint[]) from public, anon;
grant execute on function public.draw_stroke(uuid, uuid, smallint, smallint[]) to authenticated;

-- Ids that are unknown, already erased or not on my board are skipped, so a repeat is harmless.
create function public.erase_strokes(p_space uuid, p_ids uuid[])
returns setof public.board_strokes
language plpgsql
security definer
set search_path = ''
as $$
declare
  since timestamptz;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_ids is null or cardinality(p_ids) > 1000 then
    raise exception 'invalid_input';
  end if;
  since := private.board_since(p_space);
  if since is null then raise exception 'not_member'; end if;

  return query
    update public.board_strokes s
    set erased_at = clock_timestamp(), points = null
    where s.space_id = p_space and s.id = any (p_ids) and s.erased_at is null
      and s.created_at >= since
    returning s.*;
end;
$$;

revoke all on function public.erase_strokes(uuid, uuid[]) from public, anon;
grant execute on function public.erase_strokes(uuid, uuid[]) to authenticated;
