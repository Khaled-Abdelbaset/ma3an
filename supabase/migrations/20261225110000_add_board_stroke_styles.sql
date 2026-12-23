-- MA3-322: board redesign. A stroke now says which pen drew it, how thick and in which colour.
-- An eraser is a stroke too (tool 'eraser'), painted in the board's own colour over what was
-- drawn before it: it rubs out only what it touches, reaches both phones like any stroke, and
-- undo removes it like any stroke.
--
-- Old rows keep working: tool 'pen', no size (the old width) and no rgb (the old palette index
-- in `color`). `saved_at` is the server's clock at saving, for the rate limit, because
-- `created_at` is now the moment of drawing (see draw_stroke). The board also gets taller, to
-- fill a phone screen.
alter table public.board_strokes
  add column tool text not null default 'pen'
    constraint board_strokes_tool check (tool in ('pen', 'brush', 'marker', 'glow', 'eraser')),
  add column size smallint constraint board_strokes_size check (size between 0 and 4),
  add column rgb integer constraint board_strokes_rgb check (rgb between 0 and 16777215),
  add column saved_at timestamptz;

-- Set apart from adding the column, so old rows stay empty and do not count against the limit.
alter table public.board_strokes alter column saved_at set default clock_timestamp();

create index board_strokes_saved_idx on public.board_strokes (author_id, saved_at);

alter table public.board_strokes
  drop constraint board_strokes_points,
  add constraint board_strokes_points check (
    case
      when erased_at is not null then points is null
      else points is not null
        and array_ndims(points) = 1
        and cardinality(points) between 2 and 1000
        and cardinality(points) % 2 = 0
        and array_position(points, null) is null
        and 0 <= all (points)
        and 1900 >= all (points)
    end
  );
