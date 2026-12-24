-- MA3-10: live reactions. Realtime applies the read policy to inserts and updates; removing a
-- reaction is an update, so nothing relies on delete events.
alter publication supabase_realtime add table public.reactions;
