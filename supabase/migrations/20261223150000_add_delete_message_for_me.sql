-- MA3-180 (MS3): "delete for me". The message stays for the partner, so nothing is removed:
-- a row here hides it from one person. The read policy of messages leaves hidden rows out, so
-- every page of history and every live event skips them without the app filtering, and they
-- stay gone on a new phone.
create table public.message_hides (
  user_id    uuid not null references auth.users (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  hidden_at  timestamptz not null default now(),
  -- Leads with message_id: the policy below and the cascade from messages both look up by it.
  primary key (message_id, user_id)
);

create index message_hides_user_idx on public.message_hides (user_id);

alter table public.message_hides enable row level security;
revoke all on public.message_hides from anon, authenticated;
grant select on public.message_hides to authenticated;

create policy message_hides_select on public.message_hides
  for select to authenticated
  using (user_id = (select auth.uid()));

alter policy messages_select on public.messages
  using (
    created_at >= private.room_since(space_id)
    and not exists (
      select 1 from public.message_hides h
      where h.message_id = messages.id and h.user_id = (select auth.uid())
    )
  );

-- Any message of my room, mine or my partner's, sent or already unsent. Repeating it is harmless.
-- Errors: not_authenticated, not_found (also for a message I may not read, so it tells nothing).
create function public.delete_message_for_me(p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;

  if not exists (
    select 1 from public.messages m
    where m.id = p_message and m.created_at >= private.room_since(m.space_id)
  ) then
    raise exception 'not_found';
  end if;

  insert into public.message_hides (user_id, message_id)
  values (me, p_message)
  on conflict do nothing;
end;
$$;

revoke all on function public.delete_message_for_me(uuid) from public, anon;
grant execute on function public.delete_message_for_me(uuid) to authenticated;
