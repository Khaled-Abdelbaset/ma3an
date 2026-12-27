-- MA3-322 (V7-9): "played" for a voice note, in the sender's message info.
--
-- * The first time the partner plays it. Never the sender's own playback.
-- * A read receipt like "seen": set only while the listener allows read receipts, and taken back
--   when they switch them off.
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
     and created_at >= private.room_since(space_id)
     and private.has_consent(me, 'read_receipts');
end;
$$;

revoke all on function public.mark_voice_played(uuid) from public, anon;
grant execute on function public.mark_voice_played(uuid) to authenticated;

-- Its own trigger, so the function that takes back the other read marks is left as it is.
create function private.clear_played_marks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.room_media r set played_at = null
   where r.played_at is not null and r.created_by <> new.user_id
     and r.space_id in (select m.space_id from public.space_members m where m.user_id = new.user_id);
  return new;
end;
$$;

revoke all on function private.clear_played_marks() from public, anon, authenticated;

create trigger profile_consents_clear_played_marks
  after update of read_receipts on public.profile_consents
  for each row when (old.read_receipts and not new.read_receipts)
  execute function private.clear_played_marks();
