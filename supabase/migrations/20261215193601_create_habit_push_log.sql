-- MA3-34: remembers which habits already had their "new habit" push sent. The Edge Function
-- inserts here first and only sends when the insert is new, so a repeated or replayed call for
-- the same habit can never send the push twice. Only the service role (the Edge Function)
-- touches it: RLS is on with no policy, and clients have no privileges.
create table public.habit_push_log (
  habit_id uuid primary key references public.habits (id) on delete cascade,
  sent_at  timestamptz not null default now()
);

alter table public.habit_push_log enable row level security;
revoke all on public.habit_push_log from anon, authenticated;
