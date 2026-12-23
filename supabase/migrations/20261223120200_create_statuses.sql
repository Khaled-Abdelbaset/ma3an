-- MA3-178 (MS1): the log of statuses set in a couple space (read by MS5, which adds the function
-- that writes it). A log, not one row per person: the newest unexpired row is the current status
-- and the older ones are the mood history. Read-only for clients.
create table public.statuses (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references public.spaces (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  preset_id  text constraint statuses_preset_length check (preset_id is null or char_length(preset_id) between 1 and 64),
  emoji      text constraint statuses_emoji_length check (emoji is null or char_length(emoji) between 1 and 16),
  label      text constraint statuses_label_length check (label is null or char_length(btrim(label)) between 1 and 80),
  -- null: stays until it is replaced.
  expires_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  constraint statuses_content check (preset_id is not null or emoji is not null or label is not null)
);

create index statuses_space_created_idx on public.statuses (space_id, created_at desc);
create index statuses_user_idx on public.statuses (user_id);

alter table public.statuses enable row level security;
revoke all on public.statuses from anon, authenticated;
grant select on public.statuses to authenticated;

create policy statuses_select on public.statuses
  for select to authenticated
  using (created_at >= private.room_since(space_id));
