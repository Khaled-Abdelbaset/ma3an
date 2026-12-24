-- SM1, amended by the owner: secret messages are their own feature, not part of the chat.
--
-- A secret is now a row of `room_secrets` instead of a `messages` row, so the chat, its unread
-- marks, search, pins, replies and reactions cannot see it, with no filter anywhere to forget.
-- The row says who sent it, how it disappears and when it was opened. The words stay in
-- private.secret_bodies, which no client can read, until open_secret() hands them out once.
create table public.room_secrets (
  -- Chosen by the sending phone, so a send repeated after a lost answer is one secret.
  id            uuid primary key,
  space_id      uuid not null references public.spaces (id) on delete cascade,
  sender_id     uuid not null references auth.users (id) on delete cascade,
  -- Null = view once, else the timer's seconds.
  seconds       integer constraint room_secrets_seconds check (seconds between 3 and 10),
  sent_at       timestamptz not null default clock_timestamp(),
  opened_at     timestamptz,
  -- The sender took it back before it was opened.
  taken_back_at timestamptz,
  -- The words are gone from the database. With opened_at null nobody ever read them.
  wiped_at      timestamptz,
  -- Set once by notify-new-message, so a repeated call cannot push twice.
  pushed_at     timestamptz,
  -- Who had deleted it for themselves while it was still a chat message.
  hidden_by     uuid[] not null default '{}',
  constraint room_secrets_one_end check (opened_at is null or taken_back_at is null)
);
create index room_secrets_space_idx on public.room_secrets (space_id, sent_at desc);
-- The rate limit counts a sender's recent ones.
create index room_secrets_sender_idx on public.room_secrets (sender_id, sent_at desc);

-- Both of the Room read the envelope; a newcomer sees nothing from before joining.
-- Every write goes through a function.
alter table public.room_secrets enable row level security;
revoke all on public.room_secrets from anon, authenticated;
grant select on public.room_secrets to authenticated;

create policy room_secrets_select on public.room_secrets
  for select to authenticated
  using (
    sent_at >= private.room_since(space_id)
    and not ((select auth.uid()) = any (hidden_by))
  );

-- Move every secret that is still in the chat, opened or not. An unsent one has nothing to keep.
insert into public.room_secrets
  (id, space_id, sender_id, seconds, sent_at, opened_at, wiped_at, pushed_at, hidden_by)
select m.id, m.space_id, m.sender_id, substring(m.item_id from '^timer-([0-9]+)$')::integer,
       m.created_at, s.opened_at, s.wiped_at, m.created_at,
       array(select h.user_id from public.message_hides h where h.message_id = m.id)
from public.messages m
left join public.message_secrets s on s.message_id = m.id
where m.kind = 'secret' and m.deleted_at is null;

-- The words stay where they are: only what they hang on changes, from the chat row to the new
-- one, before the chat rows go. An unsent secret has no words left; the delete is for safety.
delete from private.secret_bodies b
where not exists (select 1 from public.room_secrets r where r.id = b.message_id);
alter table private.secret_bodies drop constraint secret_bodies_message_id_fkey;
alter table private.secret_bodies rename column message_id to secret_id;
alter table private.secret_bodies
  add constraint secret_bodies_secret_id_fkey
  foreign key (secret_id) references public.room_secrets (id) on delete cascade;
-- room_secrets.seconds says it now.
alter table private.secret_bodies drop column seconds;

drop trigger on_secret_unsent on public.messages;
drop function private.wipe_unsent_secret();
delete from public.messages where kind = 'secret';
drop table public.message_secrets;

-- The chat no longer takes the kind. The list is read, not rewritten, so a kind another
-- migration added stays.
alter table public.messages drop constraint messages_secret_sealed;
do $$
declare
  v_kinds text;
begin
  select string_agg(distinct quote_literal(k.m[1]), ', ') into v_kinds
  from pg_constraint c, regexp_matches(pg_get_constraintdef(c.oid), '''([a-z_]+)''', 'g') as k (m)
  where c.conrelid = 'public.messages'::regclass and c.conname = 'messages_kind_allowed'
    and k.m[1] <> 'secret';
  alter table public.messages drop constraint messages_kind_allowed;
  execute format(
    'alter table public.messages add constraint messages_kind_allowed check (kind in (%s))',
    v_kinds);
end;
$$;

alter publication supabase_realtime add table public.room_secrets;

-- The old functions answered with a chat message. Their arguments change name, so an app from
-- before this gets an error it can show, never a half-made secret.
drop function public.send_secret(uuid, uuid, text, integer);
drop function public.open_secret(uuid, uuid);
drop function public.close_secret(uuid);
drop function private.wipe_secret(uuid);

-- Every function below takes the words' row first and the envelope second, so opening, taking
-- back and the sweep wait for each other instead of deadlocking.

-- Removes the words and records when. Safe to repeat.
create function private.wipe_secret(p_secret uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from private.secret_bodies where secret_id = p_secret;
  update public.room_secrets set wiped_at = clock_timestamp()
  where id = p_secret and wiped_at is null;
end;
$$;
revoke all on function private.wipe_secret(uuid) from public, anon, authenticated;

-- Seals a secret for my partner. p_seconds null = view once, else a timer of 3 to 10 seconds.
-- The same id again returns the first one. Shares send_message()'s lock, and chat messages and
-- secrets count together towards its limits.
-- Errors: not_authenticated, invalid_input, not_member, not_couple, no_partner, rate_limited.
create function public.send_secret(
  p_space uuid,
  p_id uuid,
  p_body text,
  p_seconds integer default null
)
returns public.room_secrets
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean constant text := btrim(p_body, E' \t\n\r');
  result public.room_secrets;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_id is null
     or clean is null or char_length(clean) not between 1 and 1000
     or p_seconds not between 3 and 10 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.room_secrets where id = p_id;
  if found then
    if result.space_id = p_space and result.sender_id = me then return result; end if;
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id <> me) then
    raise exception 'no_partner';
  end if;

  if (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 minute')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 minute') >= 30
     or (select count(*) from public.messages
        where sender_id = me and created_at > clock_timestamp() - interval '1 day')
     + (select count(*) from public.room_secrets
        where sender_id = me and sent_at > clock_timestamp() - interval '1 day') >= 2000 then
    raise exception 'rate_limited';
  end if;

  insert into public.room_secrets (id, space_id, sender_id, seconds)
  values (p_id, p_space, me, p_seconds)
  returning * into result;
  insert into private.secret_bodies (secret_id, body) values (p_id, clean);
  return result;
end;
$$;

-- Opens my partner's secret: returns its words to one phone, once. `status` is
--   'open'           the words are in `body`;
--   'already_opened' it was opened by another request;
--   'gone'           the time ran out, it was taken back, or it was removed.
-- These are results, not errors, so that wiping an expired text is not rolled back.
-- remaining_ms is how long the server still keeps the words for this same request.
-- Errors: not_authenticated, invalid_input, not_found (also my own, and another room's).
create function public.open_secret(p_secret uuid, p_open_id uuid)
returns table (status text, body text, seconds integer, remaining_ms integer)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me constant uuid := auth.uid();
  envelope public.room_secrets;
  words private.secret_bodies;
  t timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_secret is null or p_open_id is null then raise exception 'invalid_input'; end if;

  select * into envelope from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;

  -- Two taps, two phones of one person, or the sender taking it back wait here for each other.
  select * into words from private.secret_bodies b where b.secret_id = p_secret for update;
  t := clock_timestamp();

  if not found then
    return query select 'gone'::text, null::text, null::integer, 0;
    return;
  end if;

  if words.open_id is null then
    -- View once: two minutes to read before the text goes even if the app never closes it.
    -- Timer: the seconds, plus 30 for the envelope's opening (about three seconds, before the
    -- timer starts), a slow network or a retry.
    words.deadline := t + make_interval(secs => coalesce(envelope.seconds + 30, 120));
    update private.secret_bodies b set open_id = p_open_id, deadline = words.deadline
    where b.secret_id = p_secret;
    update public.room_secrets s set opened_at = t where s.id = p_secret;
  elsif t >= words.deadline then
    perform private.wipe_secret(p_secret);
    return query select 'gone'::text, null::text, null::integer, 0;
    return;
  elsif words.open_id <> p_open_id then
    return query select 'already_opened'::text, null::text, null::integer, 0;
    return;
  end if;

  return query select 'open'::text, words.body, envelope.seconds,
    greatest(0, floor(extract(epoch from words.deadline - t) * 1000))::integer;
end;
$$;

-- "I closed it, or the timer ended": remove the words now. Only the person it was sent to, and
-- only after opening. Repeating it is harmless.
-- Errors: not_authenticated, not_found.
create function public.close_secret(p_secret uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  opened timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select s.opened_at into opened from public.room_secrets s
  where s.id = p_secret and s.sender_id <> me and s.sent_at >= private.room_since(s.space_id);
  if not found then raise exception 'not_found'; end if;
  if opened is not null then perform private.wipe_secret(p_secret); end if;
end;
$$;

-- The sender takes it back, any time before it is opened. The words go; the row stays, so the
-- other phone hears of it through Realtime. Repeating it is harmless.
-- Errors: not_authenticated, not_found (not mine), already_opened.
create function public.take_back_secret(p_secret uuid)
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
    select 1 from public.room_secrets s
    where s.id = p_secret and s.sender_id = me and s.sent_at >= private.room_since(s.space_id)
  ) then
    raise exception 'not_found';
  end if;

  -- An opening in progress finishes first, and then this sees it.
  perform 1 from private.secret_bodies b where b.secret_id = p_secret for update;
  if exists (select 1 from public.room_secrets where id = p_secret and opened_at is not null) then
    raise exception 'already_opened';
  end if;

  perform private.wipe_secret(p_secret);
  update public.room_secrets set taken_back_at = clock_timestamp()
  where id = p_secret and taken_back_at is null;
end;
$$;

revoke all on function
  public.send_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid),
  public.close_secret(uuid),
  public.take_back_secret(uuid)
  from public, anon;
grant execute on function
  public.send_secret(uuid, uuid, text, integer),
  public.open_secret(uuid, uuid),
  public.close_secret(uuid),
  public.take_back_secret(uuid)
  to authenticated;

-- The person it was sent to left the Room: a later partner must never get it.
create or replace function private.wipe_secrets_of_leaver()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.wipe_secret(b.secret_id)
  from private.secret_bodies b
  join public.room_secrets s on s.id = b.secret_id
  where s.space_id = old.space_id and s.sender_id <> old.user_id;
  return old;
end;
$$;

-- The sweep for an app that was closed or lost its network after opening (cron job
-- wipe_due_secrets, unchanged).
create or replace function private.wipe_due_secrets()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_rows bigint := 0;
  v_id uuid;
begin
  for v_id in
    select secret_id from private.secret_bodies
    where deadline <= clock_timestamp()
    for update skip locked
  loop
    perform private.wipe_secret(v_id);
    v_rows := v_rows + 1;
  end loop;
  return v_rows;
end;
$$;

-- The push, through the same Edge Function as a message, with the id only. Created after the
-- move above, so the old ones are not announced again.
create function private.notify_room_secret()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-new-message',
      body := jsonb_build_object('secret_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    -- Sending matters more than the push.
    raise warning 'notify_room_secret failed: %', sqlerrm;
  end;
  return new;
end;
$$;
revoke all on function private.notify_room_secret() from public, anon, authenticated;

create trigger on_room_secret_notify
  after insert on public.room_secrets
  for each row execute function private.notify_room_secret();
