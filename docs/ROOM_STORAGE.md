# The Room on the phone (PB2)

Room messages, photos, voice notes and the couple's own sounds are saved on the phone, and the
chat reads from that copy: it opens at once and can be read offline. This replaces the earlier
rule that Room messages stay off the disk (`DATA_LAYER.md`, question 5).

No server, migration or deletion rule changed. Nothing here is encrypted yet.

## What is kept

| Data | Where |
| --- | --- |
| Chat messages (text, sticker, photo, voice, sound rows) | SQLite `room-copy.db` |
| Photo and thumbnail, voice note, own sound | Files in the app's documents folder, `room-copy/<user>/<space>/` |
| Their details, my Room, how far the sync got | The same database |
| Sticker pictures | The image cache, as before |

Words are kept for text messages only. Secret messages have their own tables, which the copy
never reads; a `secret` row in the chat is refused as well. Both the database and the files are
private to the app, and Android backup is off.

Not saved: reactions, stars, read ticks, the pinned list, search and the photos screen. They are
still asked from the server (story PB6).

## The interface

`src/features/room/local/types.ts` is the whole surface: `RoomStore` (messages, small records,
files, clearing) over two adapters, `SqlDb` and `FileArea`.

- **Encryption at rest** would be another `SqlDb` and `FileArea` (`device.ts`).
- **End-to-end encryption** opens rows and files where they enter the copy: `sync.ts`,
  `media.ts`, and `keepMessage` in `room.ts`.
- **Backup** reads with `page`, `values` and `fileUri`, and restores with `saveMessages`,
  `setValue` and `saveFile`. It will need a way to list a Room's files (from the records).

## How the chat reads

1. What is on the phone is shown at once.
2. A sync asks the server for what arrived since the last one, for edits and unsends since then,
   for messages I deleted for myself, and for the pins.
3. The chat reads the page from the copy. An older page that is not held yet is fetched once.

The copy is one unbroken run of the chat, so reading offline never skips messages in the middle.
A sync also runs when a message arrives while the chat is closed. Photos and voice notes of the
synced messages are then downloaded, newest first, including the full photo (before, the full
photo was downloaded only when opened).

## Removing

| Event | What goes |
| --- | --- |
| Unsend | The words; its files and details (the row stays, as "deleted") |
| Edit | The old words |
| Delete for me | The message and its files |
| Old voice notes cleared, own sound deleted | Those files and details |
| Leaving the Room, or the server no longer giving it to me | That Room |
| Sign-out, or the session ended by the server | Everything, and the image cache |
| Another account signs in | Everything of other accounts |

The database runs with `secure_delete`, so removed words are overwritten.

The date lock is unchanged: it decides which screens are drawn. The copy is saved while the Room
is locked, and is read by the Room's screens only.

## To know before releasing

- `expo-sqlite` is native: **a new app build is needed**. A build without it runs as before
  (messages from the server, nothing saved).
- A sync downloads more than before (full photos without opening them).
- **For PB9 (server removes delivered items):** `dropRemovedFiles` in `sync.ts` treats a missing
  voice or sound record as "delete it". That has to change before the server removes anything on
  its own. The "delivered" mark is also sent before the phone has finished saving.
- A live change to the pins of an old message reaches the copy at the next sync.

## To test on two phones

- Open the chat, turn on flight mode, close the app, open it: messages, photos and voice notes
  are there.
- With one phone offline: edit, unsend and delete on the other; go online and check, then check
  again offline.
- Unsend a photo, then look offline: no picture.
- Sign out and in with the other account: nothing of the first one is shown.
- Leave the Room: the chat is gone, also after a restart offline.
- With the date lock on, after 9:00: offline, the Room still asks.
