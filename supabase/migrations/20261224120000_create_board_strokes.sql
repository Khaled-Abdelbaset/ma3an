-- MA3-322: the shared board of the couple Room. One row per stroke, drawn by one partner and
-- visible to both. An erased stroke stays as a small tombstone without its points: the other
-- phone learns of the erase through Realtime (delete events skip RLS), and a late retry of the
-- same stroke cannot bring it back.
--
-- Points are a flat list x,y,x,y... on a fixed 1000 x 1400 board, so the drawing looks the same
-- on two screens of different sizes. `color` is an index into the app's palette.

-- From when the caller may see the board: since the couple as it is now was formed (the later of
-- the two joins), so both partners always see the same board, and someone who takes a freed seat
-- sees nothing of what was drawn before. Null when not a couple space or not a member.
create function private.board_since(p_space uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(m.joined_at)
  from public.space_members m
  join public.spaces s on s.id = m.space_id
  where m.space_id = p_space and s.type = 'couple'
  having bool_or(m.user_id = (select auth.uid()));
$$;

revoke all on function private.board_since(uuid) from public, anon;
grant execute on function private.board_since(uuid) to authenticated;

create table public.board_strokes (
  -- Chosen by the drawing phone, so a stroke can be shown and erased before the server answers.
  id         uuid primary key,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  author_id  uuid not null references auth.users (id) on delete cascade,
  color      smallint not null constraint board_strokes_color check (color between 0 and 5),
  points     smallint[],
  created_at timestamptz not null default clock_timestamp(),
  erased_at  timestamptz,
  constraint board_strokes_points check (
    case
      when erased_at is not null then points is null
      else points is not null
        and array_ndims(points) = 1
        and cardinality(points) between 2 and 1000
        and cardinality(points) % 2 = 0
        and array_position(points, null) is null
        and 0 <= all (points)
        and 1400 >= all (points)
    end
  )
);

-- Loading a board and counting its strokes; the rate limit; account deletion.
create index board_strokes_space_idx on public.board_strokes (space_id, created_at);
create index board_strokes_author_idx on public.board_strokes (author_id, created_at);

alter table public.board_strokes enable row level security;
revoke all on public.board_strokes from anon, authenticated;
grant select on public.board_strokes to authenticated;

create policy board_strokes_select on public.board_strokes
  for select to authenticated
  using (created_at >= private.board_since(space_id));
