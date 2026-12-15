-- MA3-8: Realtime on the tables other members need to see live.
-- Replica identity full makes DELETE events carry the old row, so the app
-- can tell which space (and member) a removed row belonged to.
alter table public.checkins      replica identity full;
alter table public.habits        replica identity full;
alter table public.space_members replica identity full;

alter publication supabase_realtime add table
  public.checkins, public.habits, public.space_members;
