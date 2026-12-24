-- MA3-322: starred messages, as in WhatsApp (owner, 2026-12-24). A star is mine alone: unlike a
-- pin, my partner is never told and cannot read it. Rows are written only by set_message_star()
-- and go with the message, the Room, or my leaving it.
create table public.message_stars (
  user_id    uuid not null,
  message_id uuid not null references public.messages (id) on delete cascade,
  space_id   uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, message_id),
  foreign key (space_id, user_id) references public.space_members (space_id, user_id) on delete cascade
);

create index message_stars_room_idx on public.message_stars (space_id, user_id, created_at desc);
create index message_stars_message_idx on public.message_stars (message_id);

alter table public.message_stars enable row level security;
revoke all on public.message_stars from anon, authenticated;
grant select on public.message_stars to authenticated;

create policy message_stars_select on public.message_stars
  for select to authenticated
  using (user_id = (select auth.uid()));

create function public.set_message_star(p_message uuid, p_starred boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  found_ public.messages;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_message is null or p_starred is null then raise exception 'invalid_input'; end if;

  if not p_starred then
    delete from public.message_stars where user_id = me and message_id = p_message;
    return;
  end if;

  select * into found_ from public.messages m
  where m.id = p_message and m.created_at >= private.room_since(m.space_id)
    and not exists (
      select 1 from public.message_hides h where h.message_id = m.id and h.user_id = me
    );
  if not found then raise exception 'not_found'; end if;
  if found_.deleted_at is not null or found_.kind in ('ping', 'status') then
    raise exception 'not_starrable';
  end if;

  -- One change at a time per person: keeps the limit honest.
  perform pg_advisory_xact_lock(hashtextextended('set_message_star:' || me::text, 0));
  if (select count(*) from public.message_stars
        where user_id = me and space_id = found_.space_id and message_id <> p_message) >= 500 then
    raise exception 'star_limit';
  end if;

  insert into public.message_stars (user_id, message_id, space_id)
  values (me, p_message, found_.space_id)
  on conflict (user_id, message_id) do nothing;
end;
$$;

revoke all on function public.set_message_star(uuid, boolean) from public, anon;
grant execute on function public.set_message_star(uuid, boolean) to authenticated;

-- My starred messages of one Room, latest star first. Security invoker: the read policies of
-- messages and message_stars decide what comes back.
create function public.starred_messages(p_space uuid)
returns setof public.messages
language sql
stable
security invoker
set search_path = ''
as $$
  select m.*
  from public.message_stars s
  join public.messages m on m.id = s.message_id
  where s.space_id = p_space and s.user_id = (select auth.uid())
    and m.deleted_at is null and m.kind not in ('ping', 'status')
  order by s.created_at desc
  limit 500;
$$;

revoke all on function public.starred_messages(uuid) from public, anon;
grant execute on function public.starred_messages(uuid) to authenticated;
