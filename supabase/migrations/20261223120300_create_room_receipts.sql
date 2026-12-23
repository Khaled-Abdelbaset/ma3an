-- MA3-178/179: delivered and read ticks. One watermark per person and room ("I have everything
-- up to this time", "I have read up to this time") instead of a flag on every message: two rows
-- per room, one small update per batch, and messages are never updated just to draw a tick.
-- Both partners may read both rows. `read_at` is filled only while its owner allows read receipts
-- (mark_room_read and the consent trigger enforce that), so the row holds nothing to hide.
create table public.room_receipts (
  space_id     uuid not null,
  user_id      uuid not null,
  delivered_at timestamptz,
  read_at      timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (space_id, user_id),
  -- Leaving the space removes the row.
  foreign key (space_id, user_id) references public.space_members (space_id, user_id) on delete cascade
);

alter table public.room_receipts enable row level security;
revoke all on public.room_receipts from anon, authenticated;
grant select on public.room_receipts to authenticated;

create policy room_receipts_select on public.room_receipts
  for select to authenticated
  using (private.room_since(space_id) is not null);
