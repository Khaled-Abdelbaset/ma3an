-- MA3-183 (MS6): pings, the tiny signals one member sends another: "thinking of you" and two
-- nudges between the partners of a couple, and a habit reminder in a couple or a group (P3).
-- One row per ping: it is what the rate limits and the daily count read, and what the push
-- function reads. Clients may only read their own; every write goes through send_ping().
create table public.pings (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes what it sent and what it was sent.
  sender_id   uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  -- Chosen by the sending phone, so a retry after a lost answer cannot ping twice.
  client_id   uuid not null,
  kind        text not null
              constraint pings_kind_allowed check (kind in ('thinking', 'nudge_soft', 'nudge_long', 'habit')),
  created_at  timestamptz not null default clock_timestamp(),
  -- Set by the notify-ping Edge Function, so one ping is never pushed twice.
  pushed_at   timestamptz,
  constraint pings_not_to_self check (sender_id <> receiver_id),
  constraint pings_client_key unique (sender_id, client_id)
);

-- The rate limits count one sender's recent rows.
create index pings_sender_created_idx on public.pings (sender_id, created_at);
create index pings_receiver_idx on public.pings (receiver_id);
create index pings_space_idx on public.pings (space_id);

alter table public.pings enable row level security;
revoke all on public.pings from anon, authenticated;
grant select on public.pings to authenticated;

create policy pings_select on public.pings
  for select to authenticated
  using (
    (select auth.uid()) in (sender_id, receiver_id) and private.is_space_member(space_id)
  );
