-- MA3-168 (X5): which kinds of push a person wants. One row per category, either for all of the
-- person's spaces (space_id null) or for one space; the most specific row wins (see
-- supabase/functions/_shared/prefs.ts). No row means "on". Own rows only.
--
-- The category list repeats supabase/functions/_shared/channels.ts; a new category is a new
-- migration that replaces the check.
create table public.notification_preferences (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  category   text not null check (category in (
    'habit_added', 'habit_finished', 'reminders', 'message', 'ping', 'special_date', 'mood'
  )),
  space_id   uuid references public.spaces (id) on delete cascade,
  enabled    boolean not null,
  updated_at timestamptz not null default now(),
  -- one switch per person, category and scope; a null space counts as one scope
  constraint notification_preferences_scope_key unique nulls not distinct (user_id, category, space_id)
);

create index notification_preferences_space_idx on public.notification_preferences (space_id)
  where space_id is not null;

alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from anon, authenticated;
grant select, insert, update, delete on public.notification_preferences to authenticated;

create policy notification_preferences_select on public.notification_preferences
  for select to authenticated using (user_id = (select auth.uid()));
-- A space-scoped switch is allowed only for a space the person belongs to.
create policy notification_preferences_insert on public.notification_preferences
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (space_id is null or private.is_space_member(space_id)));
create policy notification_preferences_update on public.notification_preferences
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (space_id is null or private.is_space_member(space_id)));
create policy notification_preferences_delete on public.notification_preferences
  for delete to authenticated using (user_id = (select auth.uid()));
