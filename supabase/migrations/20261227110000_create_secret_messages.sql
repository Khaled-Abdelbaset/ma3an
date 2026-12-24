-- MA3-11 (SM1): secret messages. The chat row carries no text: it is a sealed envelope whose
-- item_id says how it opens ('once', or 'timer-3' to 'timer-10'). The text sits in the private
-- schema, which the API does not expose, and leaves it only through open_secret(). A second,
-- small public table says whether each envelope was opened or emptied, so the messages table
-- and its type stay as they were.

-- Adds 'secret' to the allowed kinds, keeping whatever other migrations already allowed
-- (photos and voice notes are built in parallel, so the list is read, not rewritten). The kinds
-- are the only lower-case words of the definition besides the column and its type, in whichever
-- form Postgres prints the list.
do $$
declare
  v_kinds text;
begin
  select string_agg(distinct quote_literal(k.m[1]), ', ') into v_kinds
  from (
    select regexp_matches(pg_get_constraintdef(oid), '[a-z_]+', 'g') as m
    from pg_constraint
    where conrelid = 'public.messages'::regclass and conname = 'messages_kind_allowed'
  ) k
  where k.m[1] not in ('kind', 'text');
  execute 'alter table public.messages drop constraint messages_kind_allowed';
  execute format(
    'alter table public.messages add constraint messages_kind_allowed check (kind in (%s))',
    v_kinds || ', ''text'', ''secret''');
end;
$$;

-- A secret message can never carry its text in the chat row, so no page of history, push,
-- search, copy or quoted reply can show it.
alter table public.messages
  add constraint messages_secret_sealed check (
    kind <> 'secret'
    or (body is null and (item_id is null or item_id ~ '^(once|timer-([3-9]|10))$'))
  );

create table private.secret_bodies (
  message_id uuid primary key references public.messages (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  -- Null = view once.
  seconds    integer check (seconds between 3 and 10),
  -- Chosen by the opening phone and kept only in its memory: the same phone may ask again
  -- after a lost answer, nobody else and no restarted app.
  open_id    uuid,
  -- Set on opening. From then on the text cannot be read, and the sweep removes it.
  deadline   timestamptz
);
create index secret_bodies_deadline_idx on private.secret_bodies (deadline)
  where deadline is not null;
alter table private.secret_bodies enable row level security;
revoke all on private.secret_bodies from public, anon, authenticated;

create table public.message_secrets (
  message_id uuid primary key references public.messages (id) on delete cascade,
  space_id   uuid not null references public.spaces (id) on delete cascade,
  sent_at    timestamptz not null,
  opened_at  timestamptz,
  -- The text is gone from the database. With opened_at null it was never opened.
  wiped_at   timestamptz
);
create index message_secrets_space_idx on public.message_secrets (space_id, sent_at desc);

alter table public.message_secrets enable row level security;
revoke all on public.message_secrets from anon, authenticated;
grant select on public.message_secrets to authenticated;

create policy message_secrets_select on public.message_secrets
  for select to authenticated
  using (sent_at >= private.room_since(space_id));

alter publication supabase_realtime add table public.message_secrets;
