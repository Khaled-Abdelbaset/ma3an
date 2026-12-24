-- MA3-10 (CP1): one table of reactions for everything that can be reacted to. `target_type` names
-- the kind of thing and `target_id` its row, so a later kind (a photo, a pinned message) is one
-- more value in the check, not a new table. Today: a Room message and a partner's status.
--
-- One reaction per person per target. Removing keeps the row with a null emoji: Realtime applies
-- the read policy to updates but not to deletes, and the row remembers that a push was sent.
create table public.reactions (
  id          uuid primary key default gen_random_uuid(),
  space_id    uuid not null references public.spaces (id) on delete cascade,
  -- Deleting an account removes its reactions.
  user_id     uuid not null references auth.users (id) on delete cascade,
  target_type text not null
              constraint reactions_target_type_allowed check (target_type in ('message', 'status')),
  -- No foreign key: it points at different tables. The triggers below clean up after them.
  target_id   uuid not null,
  emoji       text constraint reactions_emoji_length
              check (emoji is null or char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default clock_timestamp(),
  updated_at  timestamptz not null default clock_timestamp(),
  -- Set by the notify-reaction Edge Function: one push per person and target, ever.
  pushed_at   timestamptz,
  constraint reactions_one_per_person unique (target_type, target_id, user_id)
);

create index reactions_space_updated_idx on public.reactions (space_id, updated_at desc);
create index reactions_user_idx on public.reactions (user_id);

alter table public.reactions enable row level security;
revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to authenticated;

-- The same rule as messages and statuses: a Room, from the time I joined it. Read-only for
-- clients; every write goes through set_reaction().
create policy reactions_select on public.reactions
  for select to authenticated
  using (created_at >= private.room_since(space_id));

-- A target that is gone takes its reactions with it; an unsent message loses them.
create function private.drop_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reactions where target_type = tg_argv[0] and target_id = old.id;
  return old;
end;
$$;

create function private.clear_unsent_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reactions set emoji = null, updated_at = clock_timestamp()
  where target_type = 'message' and target_id = new.id and emoji is not null;
  return new;
end;
$$;

revoke all on function private.drop_reactions() from public, anon, authenticated;
revoke all on function private.clear_unsent_reactions() from public, anon, authenticated;

create trigger on_message_deleted_drop_reactions
  after delete on public.messages
  for each row execute function private.drop_reactions('message');
create trigger on_status_deleted_drop_reactions
  after delete on public.statuses
  for each row execute function private.drop_reactions('status');
create trigger on_message_unsent_clear_reactions
  after update of deleted_at on public.messages
  for each row when (new.deleted_at is not null and old.deleted_at is null)
  execute function private.clear_unsent_reactions();
