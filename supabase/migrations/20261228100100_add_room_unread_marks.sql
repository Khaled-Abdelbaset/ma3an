-- The Room home shows what is new in the chat and in scheduled messages. That needs "when did I
-- last open it", which the read receipts cannot say: they stay empty without that consent. So it
-- is kept apart, and only its owner can read it.
create table public.room_opened (
  space_id     uuid not null,
  user_id      uuid not null,
  chat_at      timestamptz,
  scheduled_at timestamptz,
  primary key (space_id, user_id),
  foreign key (space_id, user_id) references public.space_members (space_id, user_id) on delete cascade
);

alter table public.room_opened enable row level security;
revoke all on public.room_opened from anon, authenticated;
grant select on public.room_opened to authenticated;

create policy room_opened_select on public.room_opened
  for select to authenticated
  using (user_id = (select auth.uid()));

-- What is already there is not news.
insert into public.room_opened (space_id, user_id, chat_at, scheduled_at)
select m.space_id, m.user_id, now(), now()
from public.space_members m
join public.spaces s on s.id = m.space_id and s.type = 'room';

-- As before, plus my own "opened" mark, whatever my consent.
create or replace function public.mark_room_read(p_space uuid, p_message uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  since timestamptz;
  seen timestamptz;
  shown timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_member'; end if;

  select created_at into seen from public.messages
  where id = p_message and space_id = p_space and sender_id <> me and created_at >= since;
  if seen is null then raise exception 'invalid_input'; end if;

  insert into public.room_opened as o (space_id, user_id, chat_at)
  values (p_space, me, seen)
  on conflict (space_id, user_id) do update
    set chat_at = greatest(o.chat_at, excluded.chat_at)
    where o.chat_at is distinct from greatest(o.chat_at, excluded.chat_at);

  if private.has_consent(me, 'read_receipts') then shown := seen; end if;

  insert into public.room_receipts as r (space_id, user_id, delivered_at, read_at)
  values (p_space, me, seen, shown)
  on conflict (space_id, user_id) do update
    set delivered_at = greatest(r.delivered_at, excluded.delivered_at),
        read_at = greatest(r.read_at, excluded.read_at),
        updated_at = now()
    where r.delivered_at is distinct from greatest(r.delivered_at, excluded.delivered_at)
       or r.read_at is distinct from greatest(r.read_at, excluded.read_at);
end;
$$;

-- "I opened the Received tab and saw everything up to p_upto." The sender is told only when I
-- allow read receipts.
create function public.mark_scheduled_seen(p_space uuid, p_upto timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  since timestamptz;
  upto timestamptz;
  shares boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_upto is null then raise exception 'invalid_input'; end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_member'; end if;
  upto := least(p_upto, clock_timestamp());
  shares := private.has_consent(me, 'read_receipts');

  insert into public.room_opened as o (space_id, user_id, scheduled_at)
  values (p_space, me, upto)
  on conflict (space_id, user_id) do update
    set scheduled_at = greatest(o.scheduled_at, excluded.scheduled_at)
    where o.scheduled_at is distinct from greatest(o.scheduled_at, excluded.scheduled_at);

  update public.scheduled_arrivals
     set received_at = coalesce(received_at, now()),
         seen_at = case when shares then coalesce(seen_at, now()) else seen_at end,
         seen_by = case when shares and seen_at is null then me else seen_by end
   where space_id = p_space and sender_id <> me
     and delivered_at >= since and delivered_at <= upto
     and (received_at is null or (shares and seen_at is null));
end;
$$;

revoke all on function public.mark_scheduled_seen(uuid, timestamptz) from public, anon;
grant execute on function public.mark_scheduled_seen(uuid, timestamptz) to authenticated;

-- Is there something of my partner's I have not opened? Security invoker: the read policies
-- decide what counts (my join date, what I deleted for me, only my own "opened" row).
create function public.room_unread(p_space uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'chat', exists (
      select 1 from public.messages m
      where m.space_id = p_space and m.sender_id <> (select auth.uid())
        and m.kind <> 'ping' and m.deleted_at is null
        and m.created_at > coalesce(
          (select o.chat_at from public.room_opened o
            where o.space_id = p_space and o.user_id = (select auth.uid())), '-infinity')
    ),
    'scheduled', exists (
      select 1 from public.scheduled_arrivals a
      where a.space_id = p_space and a.sender_id <> (select auth.uid())
        and a.delivered_at > coalesce(
          (select o.scheduled_at from public.room_opened o
            where o.space_id = p_space and o.user_id = (select auth.uid())), '-infinity')
    )
  );
$$;

revoke all on function public.room_unread(uuid) from public, anon;
grant execute on function public.room_unread(uuid) to authenticated;

-- Switching read receipts off takes back the "seen" already shared, here too.
create or replace function private.clear_read_marks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.room_receipts set read_at = null, updated_at = now()
  where user_id = new.user_id and read_at is not null;
  update public.scheduled_arrivals set seen_at = null, seen_by = null
  where seen_by = new.user_id;
  return new;
end;
$$;
