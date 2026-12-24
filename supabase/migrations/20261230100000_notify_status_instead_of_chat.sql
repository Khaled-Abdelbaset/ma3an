-- MA3-322: a status change is a notification, not a chat message (owner, 2026-12-24).
--
-- set_status() writes the statuses row and nothing else, and a new row asks the notify-status
-- Edge Function to push to the partner. p_send stays in the signature so installed apps keep
-- working: it no longer does anything. Status messages that older versions wrote stay where they
-- are; the app hides them and they no longer count as unread.
create or replace function public.set_status(
  p_space uuid,
  p_client_id uuid,
  p_day date,
  p_preset text default null,
  p_emoji text default null,
  p_label text default null,
  p_minutes integer default null,
  p_send boolean default false
)
returns public.statuses
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  clean_emoji constant text := nullif(btrim(p_emoji, E' \t\n\r'), '');
  clean_label constant text := nullif(btrim(p_label, E' \t\n\r'), '');
  now_ constant timestamptz := clock_timestamp();
  result public.statuses;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_client_id is null or p_day is null then
    raise exception 'invalid_input';
  end if;
  -- Time zones put a phone's day at most one day away from the server's (UTC) day.
  if abs(p_day - (now_ at time zone 'utc')::date) > 1 then raise exception 'invalid_day'; end if;
  if p_minutes is not null and p_minutes not between 1 and 10080 then
    raise exception 'invalid_input';
  end if;
  -- Either a preset id, or an emoji with words.
  if p_preset is not null then
    if p_preset !~ '^[a-z0-9_-]{1,32}$' or clean_emoji is not null or clean_label is not null then
      raise exception 'invalid_input';
    end if;
  elsif clean_emoji is null or clean_label is null
     or char_length(clean_emoji) > 16 or char_length(clean_label) > 80 then
    raise exception 'invalid_input';
  end if;

  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  if private.room_since(p_space) is null then raise exception 'not_couple'; end if;

  -- The same lock as send_message(): one write at a time per person.
  perform pg_advisory_xact_lock(hashtextextended('send_message:' || me::text, 0));

  select * into result from public.statuses
  where space_id = p_space and user_id = me and client_id = p_client_id;
  if found then return result; end if;

  if not private.has_consent(me, 'mood_sharing') then raise exception 'mood_sharing_off'; end if;

  if (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 minute') >= 10
     or (select count(*) from public.statuses
        where user_id = me and created_at > now_ - interval '1 day') >= 200 then
    raise exception 'rate_limited';
  end if;

  insert into public.statuses
    (space_id, user_id, client_id, day, preset_id, emoji, label, expires_at, created_at)
  values
    (p_space, me, p_client_id, p_day, p_preset, clean_emoji, clean_label,
     now_ + make_interval(mins => p_minutes), now_)
  returning * into result;

  return result;
end;
$$;

-- Claimed by the Edge Function, so one status is pushed once.
alter table public.statuses add column pushed_at timestamptz;

-- pg_net is asynchronous: setting a status never waits for the push or fails because of it.
create function private.notify_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-status',
      body := jsonb_build_object('status_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'notify_status failed: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function private.notify_status() from public, anon, authenticated;

create trigger on_status_created_notify
  after insert on public.statuses
  for each row execute function private.notify_status();

-- As before, but an old status message is no longer shown, so it is not something new.
create or replace function public.room_unread(p_space uuid)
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
        and m.kind not in ('ping', 'status') and m.deleted_at is null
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
    ),
    'secret', exists (
      select 1 from public.room_secrets s
      where s.space_id = p_space and s.sender_id <> (select auth.uid())
        and s.opened_at is null and s.wiped_at is null
    )
  );
$$;
