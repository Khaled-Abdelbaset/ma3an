-- MA3-322 (PB9, PRIVACY_DESIGN.md §6.4): the server removes what it has delivered.
--
-- OFF. It works only for Rooms listed in private.room_cleanup, this migration lists none, and no
-- app can write that table. The owner switches a Room on in the SQL editor, after a restore has
-- been proven on a phone and both people have been told what will be deleted:
--
--   select private.enable_room_cleanup('<room id>');
--   select private.disable_room_cleanup('<room id>');   -- stops it; removed items stay removed

create table private.room_cleanup (
  space_id   uuid primary key references public.spaces (id) on delete cascade,
  enabled_at timestamptz not null default clock_timestamp()
);

-- Refuses unless both people are there, both phones have a key and both have said they hold the
-- whole Room. p_allow_missing: go on although a phone could not get some items (they are lost
-- to that phone when the server removes them).
create function private.enable_room_cleanup(p_space uuid, p_allow_missing boolean default false)
returns void
language plpgsql
set search_path = ''
as $$
declare
  pair_since timestamptz;
begin
  select max(m.joined_at) into pair_since
  from public.space_members m
  join public.spaces s on s.id = m.space_id and s.type = 'room'
  where m.space_id = p_space
  having count(*) = 2;
  if pair_since is null then raise exception 'not_a_room_of_two'; end if;

  if (select count(*) from public.space_members m
      join public.device_keys k on k.user_id = m.user_id and k.replaced_at is null
      where m.space_id = p_space) <> 2 then
    raise exception 'phone_without_key';
  end if;
  if (select count(*) from public.space_members m
      join private.saved_history h on h.space_id = m.space_id and h.user_id = m.user_id
      where m.space_id = p_space and h.saved_at >= pair_since) <> 2 then
    raise exception 'history_not_saved';
  end if;
  if not p_allow_missing and exists (
    select 1 from private.saved_history where space_id = p_space and missing > 0
  ) then
    raise exception 'items_missing';
  end if;

  insert into private.room_cleanup (space_id) values (p_space)
  on conflict (space_id) do nothing;
end;
$$;

create function private.disable_room_cleanup(p_space uuid)
returns void
language sql
set search_path = ''
as $$
  delete from private.room_cleanup where space_id = p_space;
$$;

revoke all on function private.enable_room_cleanup(uuid, boolean),
  private.disable_room_cleanup(uuid) from public, anon, authenticated;

-- Has the other person's phone saved this version?
create function private.is_saved(p_kind text, p_id uuid, p_rev integer, p_space uuid,
                                 p_sender uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from private.saved_items i
    join public.space_members m on m.space_id = p_space and m.user_id = i.user_id
    where i.kind = p_kind and i.item_id = p_id and i.rev = p_rev and i.user_id <> p_sender
  );
$$;
revoke all on function private.is_saved(text, uuid, integer, uuid, uuid)
  from public, anon, authenticated;

-- One night's removal, for the switched-on Rooms only. Returns how many items.
--
-- A message or arrival goes when the other phone has saved it, or after 30 days without that,
-- marked "not delivered". The 30 days count from the switch at the earliest. What is older than
-- the two being together is left alone. A sound or sticker file goes only once saved: nothing
-- could send it again.
create function private.cleanup_delivered_items()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  room record;
  n bigint;
  total bigint := 0;
  media text[];
  wait constant interval := interval '30 days';
begin
  for room in
    select c.space_id, c.enabled_at, max(m.joined_at) as pair_since
    from private.room_cleanup c
    join public.spaces s on s.id = c.space_id and s.type = 'room'
    join public.space_members m on m.space_id = c.space_id
    group by c.space_id, c.enabled_at
    having count(*) = 2
  loop
    with due as (
      select m.id, m.kind, m.item_id,
             private.is_saved('message', m.id, m.rev, m.space_id, m.sender_id) as saved
      from public.messages m
      where m.space_id = room.space_id and m.removed_at is null and m.deleted_at is null
        and m.kind in ('text', 'sticker', 'sound', 'photo', 'voice')
        and m.created_at >= room.pair_since
        and (private.is_saved('message', m.id, m.rev, m.space_id, m.sender_id)
             or greatest(m.created_at, m.edited_at, m.resealed_at, room.enabled_at)
                < now() - wait)
      for update of m
    ), gone as (
      update public.messages m
      set body = null, sealed = null, link_preview = null, removed_at = clock_timestamp(),
          expired_at = case when due.saved then null else clock_timestamp() end
      from due where m.id = due.id
      returning m.kind, m.item_id
    )
    select count(*), array_agg(item_id) filter (where kind in ('photo', 'voice'))
    into n, media from gone;
    total := total + n;
    -- The nightly file cleanup removes the files of a row that is gone.
    delete from public.room_media
    where space_id = room.space_id and id::text = any (media);

    update public.scheduled_arrivals a
    set body = null, sealed = null, removed_at = clock_timestamp(),
        expired_at = case
          when private.is_saved('arrival', a.id, a.rev, a.space_id, a.sender_id) then null
          else clock_timestamp() end
    where a.space_id = room.space_id and a.removed_at is null
      and a.delivered_at >= room.pair_since
      and (private.is_saved('arrival', a.id, a.rev, a.space_id, a.sender_id)
           or greatest(a.delivered_at, room.enabled_at) < now() - wait);
    get diagnostics n = row_count;
    total := total + n;

    update public.room_sounds r set file_removed_at = clock_timestamp()
    where r.space_id = room.space_id and r.file_removed_at is null
      and r.created_at >= room.pair_since
      and private.is_saved('sound', r.id, r.rev, r.space_id, r.created_by);
    get diagnostics n = row_count;
    total := total + n;

    update public.space_stickers r set file_removed_at = clock_timestamp()
    where r.space_id = room.space_id and r.file_removed_at is null
      and r.created_at >= room.pair_since
      and private.is_saved('sticker', r.id, r.rev, r.space_id, r.created_by);
    get diagnostics n = row_count;
    total := total + n;
  end loop;
  return total;
end;
$$;
revoke all on function private.cleanup_delivered_items() from public, anon, authenticated;

-- Before the file cleanups (03:45 and 03:55), so the files go the same night.
select cron.schedule('cleanup_delivered_items', '40 3 * * *',
  $$select private.run_job('cleanup_delivered_items', 'private.cleanup_delivered_items'::regproc)$$);

-- A file whose row says it was removed is stale, like one with no row.
create or replace function public.stale_sound_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'room-sounds'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.room_sounds r
      where o.name = r.space_id::text || '/' || r.id::text || '.' || r.format
        and r.file_removed_at is null
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;

create or replace function public.stale_sticker_files(p_limit integer default 100)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'space-stickers'
    and o.created_at < now() - interval '1 day'
    and not exists (
      select 1 from public.space_stickers s
      where o.name = s.space_id::text || '/' || s.id::text || '.webp'
        and s.file_removed_at is null
        and (
          s.deleted_at is null
          or exists (
            select 1 from public.messages m
            where m.space_id = s.space_id and m.kind = 'sticker'
              and (m.item_id = 'u/' || s.id::text
                   or (m.sealed is not null and m.created_at >= s.created_at))
          )
          or exists (
            select 1 from private.secret_bodies b
            join public.room_secrets r on r.id = b.secret_id
            where r.space_id = s.space_id and r.kind = 'sticker' and b.sealed is not null
          )
        )
    )
    -- A sticker in a secret that is not opened yet keeps its file, saved or not: the secret's
    -- reader may not have the picture.
    and not exists (
      select 1 from private.secret_bodies b
      join public.room_secrets r on r.id = b.secret_id
      where r.kind = 'sticker'
        and o.name = r.space_id::text || '/' || substring(b.body from 3) || '.webp'
        and b.body like 'u/%'
    )
  order by o.created_at
  limit least(greatest(p_limit, 1), 1000);
$$;
