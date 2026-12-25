-- MA3-322 (PB4, PRIVACY_DESIGN.md §5): room for end-to-end encrypted items. Everything here only
-- adds or widens, so version 4 of the app keeps working: its rows stay readable ones, with no
-- `sealed` value.
--
-- A sealed row keeps what the server needs (who, when, kind, size) and holds the rest in `sealed`,
-- encrypted for `recipient_key` by `sender_key` (device_keys). `rev` counts the versions of the
-- value, so a phone can ignore an older one played back.

alter table public.messages
  add column sealed text,
  add column sender_key uuid,
  add column recipient_key uuid,
  add column rev integer not null default 1,
  -- Set when the value was encrypted again for a new key, so the sync asks for the row again.
  add column resealed_at timestamptz,
  -- Words, or a sealed value of at most 110,000 characters (a link preview travels inside it).
  add constraint messages_sealed_length check (sealed is null or char_length(sealed) <= 110000);

alter table public.messages drop constraint messages_content;
alter table public.messages add constraint messages_content check (
  case
    when deleted_at is not null then body is null and item_id is null and sealed is null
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

-- Unsending empties the sealed value too. A trigger, so unsend_message() needs no change.
create function private.drop_unsent_sealed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.deleted_at is not null then new.sealed := null; end if;
  return new;
end;
$$;
revoke all on function private.drop_unsent_sealed() from public, anon, authenticated;

create trigger messages_drop_unsent_sealed
  before update on public.messages
  for each row execute function private.drop_unsent_sealed();

-- Scheduled messages: sealed when scheduled, delivered as they are. A repeat sends the same
-- value, so the arrival remembers which schedule it was sealed for.
alter table public.scheduled_messages
  alter column body drop not null,
  add column sealed text constraint scheduled_sealed_length check (char_length(sealed) <= 110000),
  add column sender_key uuid,
  add column recipient_key uuid,
  add column rev integer not null default 1,
  add constraint scheduled_body_or_sealed check ((body is null) <> (sealed is null));

alter table public.scheduled_arrivals
  alter column body drop not null,
  add column sealed text,
  add column sender_key uuid,
  add column recipient_key uuid,
  add column rev integer not null default 1,
  add column schedule_id uuid,
  add constraint scheduled_arrival_body_or_sealed check ((body is null) <> (sealed is null));

-- Secrets: the envelope says which keys, the sealed words stay where the words are.
alter table public.room_secrets
  add column sender_key uuid,
  add column recipient_key uuid;

alter table private.secret_bodies
  add column sealed text constraint secret_bodies_sealed_size
    check (char_length(sealed) <= 200000),
  drop constraint secret_bodies_one_kind,
  add constraint secret_bodies_one_kind check (
    num_nonnulls(body, audio, sealed) = 1 and (audio is null) = (duration_ms is null)
  );

-- Our own sounds and photo stickers: the name and the file's key are sealed. The files are too.
alter table public.room_sounds
  add column sealed text constraint room_sounds_sealed_length check (char_length(sealed) <= 2000),
  add column sender_key uuid,
  add column recipient_key uuid,
  add column rev integer not null default 1;

alter table public.space_stickers
  add column sealed text constraint space_stickers_sealed_length check (char_length(sealed) <= 2000),
  add column sender_key uuid,
  add column recipient_key uuid,
  add column rev integer not null default 1;

-- An encrypted file is 33 bytes longer than what it holds (header, nonce and tag).
alter table public.room_media drop constraint room_media_bytes;
alter table public.room_media
  add constraint room_media_bytes check (bytes between 1 and 716900);
alter table public.room_sounds drop constraint room_sounds_bytes;
alter table public.room_sounds
  add constraint room_sounds_bytes check (bytes between 1 and 512033);
alter table public.space_stickers drop constraint space_stickers_bytes;
alter table public.space_stickers
  add constraint space_stickers_bytes check (bytes between 1 and 102433);

update storage.buckets
set file_size_limit = file_size_limit + 33,
    allowed_mime_types = array_append(allowed_mime_types, 'application/octet-stream')
where id in ('room-media', 'room-sounds', 'space-stickers');

-- What my phone had heard of when a new key of mine replaced an earlier one: the other phone
-- encrypts again only what came after it.
alter table public.device_keys add column delivered_before timestamptz;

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
  end if;

  insert into public.device_keys (key_id, user_id, public_key, delivered_before)
  values (p_key_id, me, p_public, heard)
  returning * into result;
  return result;
end;
$$;

-- Delivery of scheduled messages, now carrying a sealed one as it is.
create or replace function private.deliver_scheduled_messages()
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  s public.scheduled_messages;
  v_next timestamptz;
  v_sent bigint := 0;
begin
  for s in
    select * from public.scheduled_messages
    where status = 'active' and next_at <= clock_timestamp()
    order by next_at
    limit 200
    for update skip locked
  loop
    begin
      if not exists (
        select 1 from public.space_members m
        join public.spaces r on r.id = m.space_id and r.type = 'room'
        where m.space_id = s.space_id and m.user_id = s.sender_id
      ) then
        delete from public.scheduled_messages where id = s.id;
      elsif not exists (select 1 from public.space_members
                        where space_id = s.space_id and user_id <> s.sender_id) then
        update public.scheduled_messages
           set status = 'paused', pause_reason = 'partner_left', updated_at = clock_timestamp()
         where id = s.id;
      else
        insert into public.scheduled_arrivals
          (space_id, sender_id, body, sealed, sender_key, recipient_key, rev, schedule_id)
        values (s.space_id, s.sender_id, s.body, s.sealed, s.sender_key, s.recipient_key, s.rev,
                case when s.sealed is not null then s.id end);
        v_sent := v_sent + 1;

        v_next := null;
        if s.repeat <> 'none' then
          -- From the day after this one; occurrences missed by an outage are not sent in a burst.
          v_next := private.next_occurrence(
            (s.next_at at time zone s.timezone)::date + 1, s.send_time, s.timezone, s.repeat,
            s.weekdays, s.until_date, clock_timestamp());
        end if;
        if v_next is null then
          delete from public.scheduled_messages where id = s.id;
        else
          update public.scheduled_messages
             set next_at = v_next, last_sent_at = clock_timestamp()
           where id = s.id;
        end if;
      end if;
    exception when others then
      update public.scheduled_messages
         set status = 'paused', pause_reason = 'failed', updated_at = clock_timestamp()
       where id = s.id;
      raise warning 'scheduled message % failed: %', s.id, sqlerrm;
    end;
  end loop;
  return v_sent;
end;
$$;

-- The nightly sticker cleanup cannot see which sticker a sealed message or secret shows, so it
-- keeps a removed sticker's file when the Room has a sealed one that could be showing it.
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
    -- A sticker sealed in a secret that is not opened yet keeps its file too.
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
