-- MA3-322 (V7-9): "played" for a voice note, in the sender's message info.
--
-- * The first time the partner plays it. Never the sender's own playback.
-- * Not tied to read receipts (owner, 2026-12-27): like other chat apps, a voice note always
--   says it was played, so switching receipts off takes nothing back.
-- * Written only by mark_voice_played: nobody may update room_media. The column is read through
--   the existing room_media_select policy, so only the two partners see it.
-- * Older apps do not ask for it and are not affected.
alter table public.room_media add column played_at timestamptz;

create function public.mark_voice_played(p_media uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;

  -- Anything that does not qualify changes nothing, silently: it says nothing about what exists.
  -- room_since is null for someone who is not in the Room.
  update public.room_media
     set played_at = clock_timestamp()
   where id = p_media and kind = 'voice' and played_at is null
     and created_by <> me
     and created_at >= private.room_since(space_id);
end;
$$;

revoke all on function public.mark_voice_played(uuid) from public, anon;
grant execute on function public.mark_voice_played(uuid) to authenticated;
