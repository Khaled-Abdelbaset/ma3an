-- MA3-8: the composite foreign key habits (space_id, section_id) ->
-- sections had no covering index (Supabase performance advisor). One
-- composite index serves it, lookups by space_id (its leading column) and
-- section deletes, so it replaces the two single-column indexes.
create index habits_space_section_idx on public.habits (space_id, section_id);
drop index public.habits_space_id_idx;
drop index public.habits_section_id_idx;
