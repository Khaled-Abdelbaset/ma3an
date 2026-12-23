-- MA3-178/179: live messages, statuses and ticks. Realtime applies the select policies to every
-- insert and update, so only the two partners receive them. Replica identity stays the default
-- (primary key only): DELETE events skip RLS, and this way they carry no content.
alter publication supabase_realtime add table
  public.messages, public.statuses, public.room_receipts;
