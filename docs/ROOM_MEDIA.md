# Room media: photos, voice notes, sounds and storage (MA3-11: X7, SM3, SM4, X8)

Everything here belongs to the Room. Tasks is not changed.

## How it works

| Part | Choice |
| --- | --- |
| Files | Private bucket `room-media`: `<space>/photo/<id>.jpg`, `<id>_thumb.jpg`, `<space>/voice/<id>.m4a` |
| Messages | New kinds `photo`, `voice`, `sound`; `item_id` is the media id or the sound's name |
| Details | Table `room_media` (bytes, length, size, waveform), written only by `send_media_message()` |
| Limits | Photo 400 KB (longest side up to 2048 px), thumbnail 40 KB, voice 700 KB and 2 minutes; bucket 700 KB |
| Budget | 800 MB a Room, and no uploads once the whole project holds 950 MB (`private.media_budget()`) |
| Clean-up | Unsend drops the media row at once; the nightly job `cleanup_media_files` removes files nothing uses |
| Sounds | Five built-in sounds made by `scripts/make-sounds.js`; only their name is sent |
| Offline | A failed send stays in the chat, retries on tap and when the connection returns. It does not survive closing the app, like text |

`send_message()` is not changed: media has its own functions with the same checks and rate limit.

Native modules: none new. `expo-audio`, `expo-image-manipulator` and `expo-image-picker` are already
in the development build batch (`docs/NATIVE_BATCH.md`). A build made before that batch needs a new one.

Photos, voice notes and own sounds are saved on the phone once fetched (`ROOM_STORAGE.md`).

## The couple's own sounds (R3-6)

| Part | Choice |
| --- | --- |
| Limits | 30 seconds, 500 KB, 20 for a Room; m4a, mp3, ogg and wav. The phone reads the type from the file's first bytes and measures the length before uploading |
| Files | Private bucket `room-sounds`: `<space>/<id>.<format>`. A bucket of its own, so Storage itself refuses a bigger file or another type |
| Details | Table `room_sounds` (name, icon, format, bytes, length), written only by `add_room_sound()` and `remove_room_sound()` |
| Length | Measured on the phone and checked against 30 seconds in the database, which cannot listen to a file. The size limit is what truly bounds it |
| Messages | Kind `sound` with `item_id` = `u/<sound id>`, sent by `send_sound()`; the file is uploaded once |
| Deleting | Only the maker. The row goes, so both lose the sound at once; the nightly job removes the file. Messages stay and say "A little sound that was deleted" |
| Leaving | As with photos: who left loses everything, a newcomer sees nothing from before, and who stayed can still play old messages. The picker starts empty for a new couple |
| Budget | Counted in the Room's 800 MB and shown on the storage screen |
| Push | Still only "A sound"; the function never reads the sound's name |
| Older app | Shows "Update the app to see this message", as for any sound id it does not know |

To release, in this order:

1. Apply migrations `20261229110000`, `110100`, `110200`, `110300`. An installed app keeps working.
2. Run `supabase/tests/room_sounds.sql` and `room_media.sql` (both roll back), then `get_advisors`.
3. `supabase functions deploy cleanup-room-media --no-verify-jwt` (now also empties `room-sounds`; until then deleted files only wait).
4. New app build (`expo-document-picker` is native).

## To release

1. Apply migrations `20261227100000`, `100100`, `100200` (after the other `20261226`/`20261227` ones).
2. Run `supabase/tests/room_media.sql` (rolls back), then `get_advisors`.
3. `supabase functions deploy cleanup-room-media --no-verify-jwt`
4. `supabase functions deploy notify-new-message --no-verify-jwt` (push says "Photo", "Voice note", "A sound").
5. New app build. An older app shows these messages as "update the app".

## Recording a voice note

The message bar records by itself, with no sheet. `media/hold-gesture.ts` holds the decisions
(slide, release, limits), `media/voice-note.ts` the life of one recording, and
`media/use-voice-note.ts` connects it to `expo-audio`.

| Do | Result |
|---|---|
| Press and hold the mic | Records at once (first time: asks, then "hold again") |
| Let go | Sends. Under one second is thrown away with a hint |
| Tap (under 0.35 s) | "Hold to record" |
| Slide left 96 dp | Thrown away. The mic is on the right in both languages |
| Slide up 72 dp | Locked: delete, pause and resume, live waveform, time, send |
| Pause, then listen | Closes the file to play it, so it can only be sent or deleted afterwards: Android cannot play a file that is still being written |
| Two minutes, or near 700 KB | Stops and waits; never sent without being asked |
| App to the background, a call | Paused and kept. It does not start again by itself |
| Screen reader on | A tap starts a locked recording |

Leaving the chat (back) throws a recording away, and so does the Room lock if it locks meanwhile.

## To test on two phones

- Plus button, photo: pick, watch the upload, open it, pinch, drag, double tap, close.
- Send a photo in flight mode: it fails; turn the network on: it goes.
- Voice note: hold the mic and let go to send; play on the other phone, change speed. The
  microphone is asked on the first recording only, and the Room does not lock. Deny it once and
  check the message.
- Slide left to throw it away; slide up to lock, then pause, resume, listen, delete, send.
- At two minutes it stops and waits for send or delete. Leaving the app or taking a call pauses it.
- Each built-in sound: hear it in the sheet, send it, play it on the other phone.
- Unsend a photo: gone on both phones.
- Plus button, "space used": the numbers grow after sending; the date lock covers the screen.
- Arabic and English, light and dark.
