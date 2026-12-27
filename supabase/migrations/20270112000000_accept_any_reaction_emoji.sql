-- MA3-322 (V7-11): a reaction may be any one emoji, not one of a fixed list, so the app's picker
-- can grow without a migration. set_reaction() keeps its signature, and every emoji that older
-- app versions offer is still accepted.
--
-- Sealed reactions (set_reaction_sealed) are ciphertext: the server cannot check them, so the app
-- checks each one with the same rule after it opens it (src/features/reactions/emoji.ts).

-- True for exactly one emoji: a pictograph with its optional variation selector and skin tone,
-- up to four of them joined (a family), a flag, a keycap, or a subdivision flag. The ranges are
-- Unicode's Extended_Pictographic, without the flag letters and the skin tones.
create function private.is_single_emoji(p_text text)
returns boolean
language sql
immutable
strict
set search_path = ''
as $$
  select char_length(p_text) <= 16 and p_text ~ (
    '^(' ||
      one || '(\u200D' || one || '){0,3}' ||
      '|[\U0001F1E6-\U0001F1FF]{2}' ||
      '|[0-9#*]\uFE0F?\u20E3' ||
      '|\U0001F3F4[\U000E0020-\U000E007E]{1,6}\U000E007F' ||
    ')$')
  from (select
    '[\u00A9\u00AE\u203C\u2049\u2122\u2139\u2194-\u2199\u21A9-\u21AA\u231A-\u231B\u2328\u23CF\u23E9-\u23F3\u23F8-\u23FA\u24C2\u25AA-\u25AB\u25B6\u25C0\u25FB-\u25FE\u2600-\u2604\u260E\u2611\u2614-\u2615\u2618\u261D\u2620\u2622-\u2623\u2626\u262A\u262E-\u262F\u2638-\u263A\u2640\u2642\u2648-\u2653\u265F-\u2660\u2663\u2665-\u2666\u2668\u267B\u267E-\u267F\u2692-\u2697\u2699\u269B-\u269C\u26A0-\u26A1\u26A7\u26AA-\u26AB\u26B0-\u26B1\u26BD-\u26BE\u26C4-\u26C5\u26C8\u26CE-\u26CF\u26D1\u26D3-\u26D4\u26E9-\u26EA\u26F0-\u26F5\u26F7-\u26FA\u26FD\u2702\u2705\u2708-\u270D\u270F\u2712\u2714\u2716\u271D\u2721\u2728\u2733-\u2734\u2744\u2747\u274C\u274E\u2753-\u2755\u2757\u2763-\u2764\u2795-\u2797\u27A1\u27B0\u27BF\u2934-\u2935\u2B05-\u2B07\u2B1B-\u2B1C\u2B50\u2B55\u3030\u303D\u3297\u3299\U0001F004\U0001F02C-\U0001F02F\U0001F094-\U0001F09F\U0001F0AF-\U0001F0B0\U0001F0C0\U0001F0CF-\U0001F0D0\U0001F0F6-\U0001F0FF\U0001F170-\U0001F171\U0001F17E-\U0001F17F\U0001F18E\U0001F191-\U0001F19A\U0001F1AE-\U0001F1E5\U0001F201-\U0001F20F\U0001F21A\U0001F22F\U0001F232-\U0001F23A\U0001F23C-\U0001F23F\U0001F249-\U0001F25F\U0001F266-\U0001F321\U0001F324-\U0001F393\U0001F396-\U0001F397\U0001F399-\U0001F39B\U0001F39E-\U0001F3F0\U0001F3F3-\U0001F3F5\U0001F3F7-\U0001F3FA\U0001F400-\U0001F4FD\U0001F4FF-\U0001F53D\U0001F549-\U0001F54E\U0001F550-\U0001F567\U0001F56F-\U0001F570\U0001F573-\U0001F57A\U0001F587\U0001F58A-\U0001F58D\U0001F590\U0001F595-\U0001F596\U0001F5A4-\U0001F5A5\U0001F5A8\U0001F5B1-\U0001F5B2\U0001F5BC\U0001F5C2-\U0001F5C4\U0001F5D1-\U0001F5D3\U0001F5DC-\U0001F5DE\U0001F5E1\U0001F5E3\U0001F5E8\U0001F5EF\U0001F5F3\U0001F5FA-\U0001F64F\U0001F680-\U0001F6C5\U0001F6CB-\U0001F6D2\U0001F6D5-\U0001F6E5\U0001F6E9\U0001F6EB-\U0001F6F0\U0001F6F3-\U0001F6FF\U0001F7DA-\U0001F7FF\U0001F80C-\U0001F80F\U0001F848-\U0001F84F\U0001F85A-\U0001F85F\U0001F888-\U0001F88F\U0001F8AE-\U0001F8AF\U0001F8BC-\U0001F8BF\U0001F8C2-\U0001F8CF\U0001F8D9-\U0001F8FF\U0001F90C-\U0001F93A\U0001F93C-\U0001F945\U0001F947-\U0001F9FF\U0001FA58-\U0001FA5F\U0001FA6E-\U0001FAFF\U0001FC00-\U0001FFFD]'
    || '\uFE0F?[\U0001F3FB-\U0001F3FF]?' as one) as parts;
$$;
revoke all on function private.is_single_emoji(text) from public, anon, authenticated;

-- As in 20261230100100 except for the check on p_emoji.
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
  -- One emoji and nothing else: no text can be smuggled in through this.
  if p_emoji is not null and not private.is_single_emoji(p_emoji) then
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
