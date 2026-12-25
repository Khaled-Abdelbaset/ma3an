# The Room on the phone (PB2, PB6, PB9, PB10)

Room messages, photos, voice notes and the couple's own sounds are saved on the phone, and the
chat reads from that copy: it opens at once and can be read offline. This replaces the earlier
rule that Room messages stay off the disk (`DATA_LAYER.md`, question 5).

No server or migration changes belong to this. The database on the phone is not separately
encrypted (`PRIVACY_DESIGN.md` §6.1); what arrives sealed is opened before it is saved.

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

Not saved: reactions and read ticks, which are still asked from the server.

## The interface

`src/features/room/local/types.ts` is the whole surface: `RoomStore` (messages, small records,
files, clearing) over two adapters, `SqlDb` and `FileArea`.

- **Encryption at rest** would be another `SqlDb` and `FileArea` (`device.ts`).
- **End-to-end encryption** opens rows and files where they enter the copy: `sync.ts`,
  `media.ts`, and `keepMessage` in `room.ts`.
- **Backup** reads with `snapshot` and `fileUri`, and restores with `saveMessages`,
  `setValue` and `saveFile`.

## How the chat reads

1. What is on the phone is shown at once.
2. A sync asks the server for what arrived since the last one, for edits and unsends since then,
   for messages I deleted for myself, and for the pins.
3. The chat reads the page from the copy. An older page that is not held yet is fetched once.

The copy is one unbroken run of the chat, so reading offline never skips messages in the middle.
A sync also runs when a message arrives while the chat is closed. Photos and voice notes of the
synced messages are then downloaded, newest first, including the full photo (before, the full
photo was downloaded only when opened).

## The other screens (PB6)

The server cannot search sealed words, so these read the copy:

| Screen | From the phone | Still asked from the server |
| --- | --- | --- |
| Search | All of it (`search`, words folded as `private.search_text` does) | Nothing |
| A result in its place | The messages around it | Only when the copy does not reach far enough |
| Photos | The list, and the pictures already downloaded | A picture not held yet |
| Pinned | The messages | Which ones are pinned |
| Starred | The messages | Which ones are starred |
| Quotes of replies | The quoted message | One the copy does not hold |

Offline, pins and stars are shown as last seen. Pinning, starring, editing and deleting need the
server, as before.

Search and photos need the whole history, so after the chat opens the older messages are fetched
in pages of 100 until all of them are here (`fillHistory`). It resumes where it stopped. Until
it has finished, an empty answer with the server out of reach is shown as a failure, not as
"nothing found". The files of older messages are not downloaded by this.

A build without the database asks the server as before; its search finds only unsealed messages.

A row that arrives without its words or sticker, and is not unsent or unreadable, does not
overwrite what the phone holds: that is what a row looks like once the server has removed its
content (PB9).

## Removing

| Event | What goes |
| --- | --- |
| Unsend | The words; its files and details (the row stays, as "deleted") |
| Edit | The old words |
| Delete for me | The message and its files |
| "Clean old voice notes", on the phone where it is tapped | That phone's voice notes older than 30 days |
| Own sound deleted, on the phone of its maker | That file and its details |
| Leaving the Room, or the server no longer giving it to me | That Room |
| Sign-out, or the session ended by the server | Everything, and the image cache |
| Another account signs in | Everything of other accounts |

**A record missing on the server never removes anything from a phone.** The server will remove
delivered items (PB9), and then the phone's copy is the only one. So the partner of someone who
cleans old voice notes or deletes a sound keeps what their phone has already saved. The dialog
still says the notes are removed for both: the wording, or a marker that tells the partner's
phone to remove them, is to be decided.

The database runs with `secure_delete`, so removed words are overwritten.

The date lock is unchanged: it decides which screens are drawn. The copy is saved while the Room
is locked, and is read by the Room's screens only.

## To know before releasing

- `expo-sqlite` is native: **a new app build is needed**. A build without it runs as before
  (messages from the server, nothing saved).
- A sync downloads more than before (full photos without opening them).
## Removal from the server (PB9)

Built and **off**. Applying the migrations deletes nothing, and the nightly job does nothing
until the owner switches a Room on. No Edge Function changed.

**What the app does, switched on or not.** After a sync it downloads what it lacks (messages,
their files, our own sounds, photo stickers, arrived scheduled messages) and calls
`confirm_saved` for what the partner sent, only once it is written and every file is here. When
the whole history is here it calls `confirm_history_saved`, with the number of items it cannot
open. **This downloads all old photos and voice notes once.**

**What the server removes in a switched-on Room**, nightly at 03:40 UTC:

| Item | When | What stays |
| --- | --- | --- |
| Message, arrived scheduled message | The other phone saved this version | The row without words; a photo or voice note loses its record and files |
| The same, never saved | 30 days after it was sent or changed, and not before the switch | The same, marked "not delivered" |
| Own sound, photo sticker file | Saved. Never by age: nothing could send it again | The row |
| Secrets, anything from before the two were together | Never by this job | Unchanged |

The sender's chat shows "Not delivered" with retry, which sends it again from the phone's copy. A
phone that never had a removed message shows "No longer on the server".

**To switch a Room on**, in this order:

1. Apply `20270107000000_add_saved_marks.sql`, then `20270107000100_add_delivered_cleanup.sql`,
   **before** installing a build with this code (it reads the new columns). Version 4 keeps working.
2. Install the build on both phones, open the Room on each on Wi-Fi and leave it a while.
3. Make a backup, restore it on a phone, and check the old chat, photos and voice notes are there.
4. Tell the owner what will be deleted (above), and that it cannot be brought back from the
   server. A phone without a backup that is lost then loses the chat.
5. Only after their yes, in the SQL editor:

```sql
select space_id, user_id, missing, saved_at from private.saved_history;  -- two rows, missing 0
select private.enable_room_cleanup('<room id>');
```

It refuses unless both have a key and have reported their history. `items_missing` means a phone
could not open some items; `enable_room_cleanup('<room id>', true)` goes on without them. To stop:
`select private.disable_room_cleanup('<room id>');` (what is removed stays removed).

Both phones must stay updated: version 4 shows removed messages as empty.

**Not covered:** a scheduled message that expired shows no "not delivered" line in the Received
tab; a secret never opened stays; reactions and the Room's details (PB12) are never removed.

## Speed and size (PB10)

Measured on a computer (Node's SQLite on a file), with 20,000 messages. A phone's disk and
processor are slower, so read these as a comparison, not as phone times.

| Step | Before | After |
| --- | --- | --- |
| Saving one server page of 100 messages | 1,200 ms | 24 ms |
| Saving 20,000 messages | 252 s | 4.8 s |
| Updating the pins, at every sync | 108 ms | 3 ms |
| First page of the chat | 0.3 ms | 0.4 ms |
| Looking up records by name (2,000 held) | 0.8 ms | 0.2 ms |
| Search: a common word / no match | (server) | 0.3 ms / 19 ms |
| A page of photos | (server) | 0.4 ms |
| Database size | 7.9 MB | 9.1 MB |

The gains come from writing each batch in one transaction, reading only the pinned rows, and
using an index to find records. A sync also no longer asks the server whether old voice notes and
sounds are still there.

Drawing the thread takes about 2 ms for 300 loaded messages and 18 ms for 3,000. Photo sizes were
reviewed and left: at most 400 KB, with a 40 KB thumbnail. The storage screen now also shows what
the files on this phone take.

Not measured: anything on a phone, including opening, scrolling and memory with a long chat.

## To test on two phones

- Open the chat, turn on flight mode, close the app, open it: messages, photos and voice notes
  are there.
- With one phone offline: edit, unsend and delete on the other; go online and check, then check
  again offline.
- Unsend a photo, then look offline: no picture.
- Sign out and in with the other account: nothing of the first one is shown.
- Leave the Room: the chat is gone, also after a restart offline.
- With a long chat: after a minute online, search for an old word and open the photos screen,
  then again offline. Note how long the chat takes to open and whether scrolling stays smooth.
- Pinned and starred, offline.
- With the date lock on, after 9:00: offline, the Room still asks.
