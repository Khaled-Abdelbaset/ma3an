-- MA3-322: draw_stroke() takes the pen, size and colour. The new arguments have defaults, so the
-- earlier app's call still works.
--
-- p_age_ms is how long ago the stroke was drawn. A stroke saved late (no network) keeps its place
-- in the drawing order, so a late eraser does not rub out what was drawn after it. An age is used,
-- not a time, so a phone with a wrong clock changes nothing; it cannot reach back further than one
-- day or than the start of the board.
--
-- Limits: 150 strokes a minute per person, 2000 strokes on a board at once (erasing is a stroke).
drop function public.draw_stroke(uuid, uuid, smallint, smallint[]);

create function public.draw_stroke(
  p_space uuid,
  p_id uuid,
  p_color smallint,
  p_points smallint[],
  p_tool text default 'pen',
  p_size smallint default null,
  p_rgb integer default null,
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
  if p_space is null or p_id is null or p_color is null or p_points is null or p_tool is null then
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
      where author_id = me and saved_at > clock_timestamp() - interval '1 minute') >= 150 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.board_strokes
      where space_id = p_space and erased_at is null and created_at >= since) >= 2000 then
    raise exception 'board_full';
  end if;

  begin
    insert into public.board_strokes
      (id, space_id, author_id, color, points, tool, size, rgb, created_at)
    values (
      p_id, p_space, me, p_color, p_points, p_tool, p_size, p_rgb,
      greatest(
        since,
        clock_timestamp()
          - make_interval(secs => least(greatest(coalesce(p_age_ms, 0), 0), 86400000) / 1000.0)
      )
    )
    returning * into result;
  exception
    when check_violation or unique_violation then raise exception 'invalid_input';
  end;
  return result;
end;
$$;

revoke all on function
  public.draw_stroke(uuid, uuid, smallint, smallint[], text, smallint, integer, integer)
  from public, anon;
grant execute on function
  public.draw_stroke(uuid, uuid, smallint, smallint[], text, smallint, integer, integer)
  to authenticated;
