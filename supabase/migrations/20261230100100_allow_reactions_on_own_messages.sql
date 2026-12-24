-- MA3-322: I can react to my own messages too, as in WhatsApp (owner, 2026-12-24). set_reaction()
-- is as in 20261229120100 except that a message target no longer has to be my partner's; a status
-- still does. A reaction to my own message sends no push: it would tell my partner "to your
-- message" about a message that is not theirs.
create or replace function public.set_reaction(
  p_space uuid,
  p_target_type text,
  p_target uuid,
  p_emoji text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
  now_ constant timestamptz := clock_timestamp();
  since timestamptz;
  current_ public.reactions;
  usage_ private.reaction_usage;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_space is null or p_target is null or p_target_type is null
     or p_target_type not in ('message', 'status') then
    raise exception 'invalid_input';
  end if;
  -- A fixed set, the one the app offers (src/features/reactions/logic.ts): no text can be
  -- smuggled into a push through this.
  if p_emoji is not null and p_emoji not in (
    '❤️', '🧡', '💛', '💚', '💙', '💜', '🤍', '🖤', '💕', '💞',
    '💓', '💗', '💖', '💘', '💝', '😍', '🥰', '😘', '😚', '💋',
    '💑', '🌹', '😀', '😄', '😁', '😊', '☺️', '🙂', '😉', '😌',
    '🤩', '😎', '🥳', '😇', '😮', '🤗', '😢', '😭', '🥺', '😔',
    '😞', '😥', '💔', '😴', '🤒', '😂', '🤣', '😆', '😅', '😜',
    '😝', '🤪', '😏', '🙃', '🤭', '🙈', '😬', '👍', '👎', '👏',
    '🙌', '🙏', '🤝', '💪', '👌', '✌️', '🤞', '👋', '🤲', '🎉',
    '🎊', '🎂', '🎁', '🎈', '✨', '🌟', '🔥', '💯', '🏆', '🍫',
    '☕'
  ) then
    raise exception 'invalid_input';
  end if;
  if not exists (select 1 from public.space_members where space_id = p_space and user_id = me) then
    raise exception 'not_member';
  end if;
  since := private.room_since(p_space);
  if since is null then raise exception 'not_couple'; end if;

  -- One change at a time per person: keeps the limit honest.
  perform pg_advisory_xact_lock(hashtextextended('set_reaction:' || me::text, 0));

  select * into current_ from public.reactions
  where target_type = p_target_type and target_id = p_target and user_id = me;

  if current_.id is null and p_emoji is null then return; end if;
  if current_.id is not null and current_.emoji is not distinct from p_emoji then return; end if;

  -- Removing is allowed whatever happened to the target; adding needs a target I can see.
  if p_emoji is not null and not (
    case p_target_type
      when 'message' then exists (
        select 1 from public.messages
        where id = p_target and space_id = p_space
          and deleted_at is null and created_at >= since)
      else exists (
        select 1 from public.statuses s
        join public.space_members m on m.space_id = s.space_id and m.user_id = s.user_id
        where s.id = p_target and s.space_id = p_space and s.user_id <> me
          and s.created_at >= since)
    end
  ) then
    raise exception 'not_found';
  end if;

  insert into private.reaction_usage as u
    (user_id, minute_start, minute_count, day_start, day_count)
  values (me, now_, 1, now_, 1)
  on conflict (user_id) do update set
    minute_start = case when u.minute_start <= now_ - interval '1 minute'
                        then now_ else u.minute_start end,
    minute_count = case when u.minute_start <= now_ - interval '1 minute'
                        then 1 else u.minute_count + 1 end,
    day_start = case when u.day_start <= now_ - interval '1 day' then now_ else u.day_start end,
    day_count = case when u.day_start <= now_ - interval '1 day' then 1 else u.day_count + 1 end
  returning * into usage_;
  -- The exception takes the count back with it, so a refused call is not counted.
  if usage_.minute_count > 20 or usage_.day_count > 300 then
    raise exception 'rate_limited';
  end if;

  insert into public.reactions (space_id, user_id, target_type, target_id, emoji)
  values (p_space, me, p_target_type, p_target, p_emoji)
  on conflict (target_type, target_id, user_id) do update
    set emoji = excluded.emoji, updated_at = now_;
end;
$$;

-- As before (20261226120300), and silent for a reaction to my own message.
create or replace function private.notify_reaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.target_type = 'message' and exists (
    select 1 from public.messages m where m.id = new.target_id and m.sender_id = new.user_id
  ) then
    return new;
  end if;
  begin
    perform net.http_post(
      url := 'https://ezbkgecmtqirulkgacak.supabase.co/functions/v1/notify-reaction',
      body := jsonb_build_object('reaction_id', new.id),
      headers := jsonb_build_object('Content-Type', 'application/json'),
      timeout_milliseconds := 5000
    );
  exception when others then
    raise warning 'notify_reaction failed: %', sqlerrm;
  end;
  return new;
end;
$$;
