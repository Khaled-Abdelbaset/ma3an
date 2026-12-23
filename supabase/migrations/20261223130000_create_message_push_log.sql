-- MA3-179: remembers which messages already had their push sent, so a repeated or replayed call
-- for the same message never pushes twice. Only the Edge Function (service role) touches it.
create table public.message_push_log (
  message_id uuid primary key references public.messages (id) on delete cascade,
  sent_at    timestamptz not null default now()
);

alter table public.message_push_log enable row level security;
revoke all on public.message_push_log from anon, authenticated;
