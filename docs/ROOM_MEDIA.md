# Room media: photos, voice notes, sounds and storage (MA3-11: X7, SM3, SM4, X8)

Everything here belongs to the Room. Tasks is not changed.

## How it works

| Part | Choice |
| --- | --- |
| Files | Private bucket `room-media`: `<space>/photo/<id>.jpg`, `<id>_thumb.jpg`, `<space>/voice/<id>.m4a` |
| Messages | New kinds `photo`, `voice`, `sound`; `item_id` is the media id or the sound's name |
| Details | Table `room_media` (bytes, length, size, waveform), written only by `send_media_message()` |
| Limits | Photo 400 KB, thumbnail 40 KB, voice 700 KB and 2 minutes; bucket 700 KB |
| Budget | 800 MB a Room, and no uploads once the whole project holds 950 MB (`private.media_budget()`) |
| Clean-up | Unsend drops the media row at once; the nightly job `cleanup_media_files` removes files nothing uses |
| Sounds | Five built-in sounds made by `scripts/make-sounds.js`; only their name is sent |
| Offline | A failed send stays in the chat, retries on tap and when the connection returns. It does not survive closing the app, like text |

`send_message()` is not changed: media has its own functions with the same checks and rate limit.

Native modules: none new. `expo-audio`, `expo-image-manipulator` and `expo-image-picker` are already
in the development build batch (`docs/NATIVE_BATCH.md`). A build made before that batch needs a new one.

## To release

1. Apply migrations `20261227100000`, `100100`, `100200` (after the other `20261226`/`20261227` ones).
2. Run `supabase/tests/room_media.sql` (rolls back), then `get_advisors`.
3. `supabase functions deploy cleanup-room-media --no-verify-jwt`
4. `supabase functions deploy notify-new-message --no-verify-jwt` (push says "Photo", "Voice note", "A sound").
5. New app build. An older app shows these messages as "update the app".

## To test on two phones

- Plus button, photo: pick, watch the upload, open it, pinch, drag, double tap, close.
- Send a photo in flight mode: it fails; turn the network on: it goes.
- Voice note: the microphone is asked on the first recording only, and the Room does not lock.
  Deny it once and check the message. Record, listen, send; play on the other phone, change speed.
- A recording stops by itself at two minutes; leaving the app while recording drops it.
- Each built-in sound: hear it in the sheet, send it, play it on the other phone.
- Unsend a photo: gone on both phones.
- Plus button, "space used": the numbers grow after sending; the date lock covers the screen.
- Arabic and English, light and dark.
