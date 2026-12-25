-- MA3-322 (PB9, PRIVACY_DESIGN.md §6): what the server needs to know before it may remove an
-- item it has delivered. Nothing here removes anything, and every change only adds or widens, so
-- version 4 of the app keeps working.
--
-- "My phone has saved this" is kept in its own table and not on the item's row: an update of the
-- row would reach both phones as a change of the message.

create table private.saved_items (
  kind     text not null constraint saved_items_kind
           check (kind in ('message', 'arrival', 'sound', 'sticker')),
  item_id  uuid not null,
  user_id  uuid not null references auth.users (id) on delete cascade,
  -- The version that was saved: an edit or a re-seal afterwards is not covered.
  rev      integer not null,
  saved_at timestamptz not null default clock_timestamp(),
  primary key (kind, item_id, user_id)
);

-- "My phone has the whole Room": asked for before removal is switched on.
create table private.saved_history (
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  -- Items it could not get (it cannot open them, or the file is gone).
  missing  integer not null,
  saved_at timestamptz not null default clock_timestamp(),
  primary key (space_id, user_id)
);

-- What a removed item looks like: the row stays (ticks, reactions, pins and stars hang on it)
-- without what it said.
alter table public.messages
  add column removed_at timestamptz,
  -- Removed without ever being saved: "not delivered".
  add column expired_at timestamptz;
alter table public.scheduled_arrivals
  add column removed_at timestamptz,
  add column expired_at timestamptz;
alter table public.room_sounds add column file_removed_at timestamptz;
alter table public.space_stickers add column file_removed_at timestamptz;

alter table public.messages drop constraint messages_content;
alter table public.messages add constraint messages_content check (
  case
    when deleted_at is not null then body is null and item_id is null and sealed is null
    when removed_at is not null then body is null and sealed is null
    when sealed is not null then
      body is null and sender_key is not null and recipient_key is not null
      -- A photo or voice note keeps its media id: the server's file rules hang on it.
      and case
        when kind in ('photo', 'voice') then item_id is not null
        else kind in ('text', 'sticker', 'sound') and item_id is null
      end
    when kind = 'text' then body is not null and item_id is null
    when kind = 'status' then body is not null or item_id is not null
    else item_id is not null
  end
);

alter table public.scheduled_arrivals drop constraint scheduled_arrival_body_or_sealed;
alter table public.scheduled_arrivals add constraint scheduled_arrival_body_or_sealed check (
  case
    when removed_at is not null then body is null and sealed is null
    else (body is null) <> (sealed is null)
  end
);

-- A plain message edited, or given a link preview, becomes a new version, as a sealed one does,
-- so an earlier "saved" no longer covers it. And new words put a removed message back.
create function private.track_message_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.body is not null or new.sealed is not null then
    new.removed_at := null;
    new.expired_at := null;
  end if;
  if new.deleted_at is null and new.removed_at is null and new.rev = old.rev
     and old.sealed is null and new.sealed is null
     and (new.body is distinct from old.body
          or new.link_preview is distinct from old.link_preview) then
    new.rev := old.rev + 1;
  end if;
  return new;
end;
$$;
revoke all on function private.track_message_version() from public, anon, authenticated;

create trigger messages_track_version
  before update on public.messages
  for each row execute function private.track_message_version();

-- "These are saved on my phone, files and all." Only for what my partner sent me; a version that
-- has moved on since is skipped. Returns how many were marked.
create function public.confirm_saved(p_kind text, p_ids uuid[], p_revs integer[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  marked integer;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_kind is null or p_kind not in ('message', 'arrival', 'sound', 'sticker')
     or coalesce(cardinality(p_ids), 0) not between 1 and 200
     or cardinality(p_ids) is distinct from cardinality(p_revs) then
    raise exception 'invalid_input';
  end if;

  insert into private.saved_items (kind, item_id, user_id, rev)
  select p_kind, wanted.id, me, wanted.rev
  from unnest(p_ids, p_revs) as wanted (id, rev)
  join (
    select id, rev, space_id, sender_id, created_at from public.messages
      where p_kind = 'message' and deleted_at is null and removed_at is null
    union all
    select id, rev, space_id, sender_id, delivered_at from public.scheduled_arrivals
      where p_kind = 'arrival' and removed_at is null
    union all
    select id, rev, space_id, created_by, created_at from public.room_sounds
      where p_kind = 'sound' and file_removed_at is null
    union all
    select id, rev, space_id, created_by, created_at from public.space_stickers
      where p_kind = 'sticker' and file_removed_at is null
  ) as item on item.id = wanted.id and item.rev = wanted.rev
  where item.sender_id <> me and item.created_at >= private.room_since(item.space_id)
  on conflict (kind, item_id, user_id) do update
    set rev = excluded.rev, saved_at = clock_timestamp();
  get diagnostics marked = row_count;
  return marked;
end;
$$;

create function public.confirm_history_saved(p_space uuid, p_missing integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_missing is null or p_missing < 0 then
    raise exception 'invalid_input';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_member'; end if;

  insert into private.saved_history (space_id, user_id, missing)
  values (p_space, me, p_missing)
  on conflict (space_id, user_id) do update
    set missing = excluded.missing, saved_at = clock_timestamp();
end;
$$;

revoke all on function public.confirm_saved(text, uuid[], integer[]),
  public.confirm_history_saved(uuid, integer) from public, anon;
grant execute on function public.confirm_saved(text, uuid[], integer[]),
  public.confirm_history_saved(uuid, integer) to authenticated;

-- A new phone of mine: my partner encrypts again what my old one had not saved. The delivered
-- mark alone is sent before saving, so the oldest unsaved item counts too.
create or replace function public.publish_device_key(p_key_id uuid, p_public text)
returns public.device_keys
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  result public.device_keys;
  heard timestamptz;
  unsaved timestamptz;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key_id is null or p_public is null or p_public !~ '^[A-Za-z0-9+/]{43}=$' then
    raise exception 'invalid_input';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('publish_device_key:' || me::text, 0));

  select * into result from public.device_keys where key_id = p_key_id;
  if found then
    if result.user_id <> me or result.public_key <> p_public then
      raise exception 'invalid_input';
    end if;
    return result;
  end if;

  if (select count(*) from public.device_keys
      where user_id = me and created_at > clock_timestamp() - interval '1 day') >= 20 then
    raise exception 'rate_limited';
  end if;

  update public.device_keys set replaced_at = clock_timestamp()
  where user_id = me and replaced_at is null;
  if found then
    select max(delivered_at) into heard from public.room_receipts where user_id = me;
    -- Only for a phone that has ever confirmed: for others the mark is all there is.
    if exists (select 1 from private.saved_items where user_id = me) then
      select min(m.created_at) - interval '1 microsecond' into unsaved
      from public.messages m
      join public.space_members s on s.space_id = m.space_id and s.user_id = me
      where m.sender_id <> me and m.sealed is not null and m.created_at >= s.joined_at
        and not exists (select 1 from private.saved_items i
                        where i.kind = 'message' and i.item_id = m.id and i.user_id = me
                          and i.rev = m.rev);
      heard := least(heard, unsaved);
    end if;
  end if;

  insert into public.device_keys (key_id, user_id, public_key, delivered_before)
  values (p_key_id, me, p_public, heard)
  returning * into result;
  return result;
end;
$$;
