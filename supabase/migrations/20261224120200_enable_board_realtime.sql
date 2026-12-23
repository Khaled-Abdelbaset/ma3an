-- MA3-322: strokes and erases reach the other phone while both are on the board. Realtime applies
-- the select policy to inserts and updates, so only the two partners receive them. Erasing is an
-- update, never a delete.
alter publication supabase_realtime add table public.board_strokes;
