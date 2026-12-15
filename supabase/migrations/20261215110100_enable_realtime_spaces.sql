-- MA3-23 (F17): members see a title or background change on their phone without refreshing.
-- Realtime applies the spaces SELECT policy, so only members receive the event.
alter publication supabase_realtime add table public.spaces;
