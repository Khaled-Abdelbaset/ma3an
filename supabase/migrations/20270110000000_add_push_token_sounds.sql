-- V6-12: the notification sound each phone chose, as a short tag that names its Android channel
-- (`message_v1__<tag>`), so a push that arrives while the app is closed plays it. '' is the
-- phone's default sound, which is what installed older builds keep. The tag says nothing about
-- the sound itself; the sound stays on the phone. The existing RLS policies already let a person
-- update only their own tokens.
alter table public.push_tokens
  add column app_sound text not null default '' check (app_sound ~ '^(silent|s[0-9a-f]{8})?$'),
  add column room_sound text not null default '' check (room_sound ~ '^(silent|s[0-9a-f]{8})?$');
