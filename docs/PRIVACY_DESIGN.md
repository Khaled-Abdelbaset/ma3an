# Private Room: phone storage, encryption and backup (PB1)

**Status: design, waiting for the owner's approval.** Nothing here is built. Stories are in
[PRIVACY_BACKUP_SPRINT.md](PRIVACY_BACKUP_SPRINT.md). Where this text says "recommended", it is a
default for an open question ([§13](#13-questions-for-the-owner)).

## 1. What changes

- Room chat, photos, voice notes, stickers made from photos and the couple's own sounds are stored
  on the two phones. The server holds them only encrypted, and only until the other phone has saved
  them (at most 30 days).
- The server cannot read them. It still sees who sent something, to whom, when, how big it is and
  what kind it is.
- Each person can back up to their own Google Drive, protected by a password they choose.
- Tasks does not change.

**Not encrypted in this sprint** (say so in the privacy text): reactions, mood and status (also the
custom mood text), drawing board, nicknames, Room name, special dates, the lock question, pings.

## 2. Crypto library

| Option | Verdict |
| --- | --- |
| [react-native-quick-crypto](https://github.com/margelo/react-native-quick-crypto) (RNQC), 1.1.12 | **Chosen.** Native (OpenSSL), Node-style API with X25519, HKDF, AES-256-GCM and Argon2id. Its README covers React Native 0.88: needs `react-native-nitro-modules` 0.36 or newer (and `react-native-quick-base64`) |
| [react-native-libsodium](https://github.com/serenity-kit/react-native-libsodium) 1.7.0 | Fallback. Smaller API, targets React Native 0.83, its password hashing on phones is not clearly documented |
| [expo-crypto](https://docs.expo.dev/versions/v58.0.0/sdk/crypto/) | Has AES-GCM, but no key exchange and no password hashing |

Checked on 2026-12-25 from the npm registry, READMEs and Expo docs. **Not proven:** neither library
says it supports Expo SDK 58. So PB3 starts with a spike: add the library, make one development
build, and on a real phone run X25519, AES-GCM and Argon2id, and record the time Argon2id takes.
Nothing else in PB3 or PB4 starts until the spike passes. All calls go through one file
(`src/features/crypto/primitives.ts`), so changing library touches one place.

XChaCha is not used: in RNQC it needs an extra build flag, and AES-256-GCM with a new key for every
item is enough here.

## 3. Keys

### 3.1 What exists

| Key | Made | Lives |
| --- | --- | --- |
| Identity key pair (X25519) | On the phone, once per account | Private half: `expo-secure-store` (Android Keystore) and inside the encrypted backup. Public half: server |
| Pair secret | X25519(my private, partner's public) | Derived when needed |
| Item key | HKDF from the pair secret and a random salt | Never stored |
| File key | Random, one per file | Inside the encrypted message that sends the file, and in the local database |
| Backup master key | Random, when backup is switched on | Secure store; in Drive only wrapped by the password |

The private key is **never** sent to our server, also not wrapped by the password: a copy in the
database could be attacked by guessing passwords.

One phone per person, as in WhatsApp. Signing in on a second phone takes the Room over, and the
first phone says so.

This design has no forward secrecy (no Signal-style ratchet): whoever steals a phone's key could
read old encrypted items they also captured. The server deletes delivered items, which limits this,
and a ratchet would make restore and resend far harder.

### 3.2 Server

```
device_keys (key_id uuid pk, user_id, public_key text, created_at, replaced_at)
```

Read: my own rows and my Room partner's. Write only through `publish_device_key(p_key_id,
p_public)`, which marks my earlier key replaced. Old rows stay, so earlier items can still be read.

### 3.3 Exchange and checking

Both phones publish their public key on first start after the update; the other phone reads it. If
the partner has no key yet, messages wait in the outbox with "Waiting for your partner to update".

The server hands out the public keys, so a hostile server could hand out a false one. Against that:
Room settings shows a **safety code** (30 digits from both public keys) that must be the same on both
phones, and a key change is shown in the chat ("Your partner is on a new phone"). We do not force
the comparison.

### 3.4 Reinstall and new phone

At start, after sign-in, the app compares the server's current key for me with the secure store.

| Phone | Server | What happens |
| --- | --- | --- |
| No key | No key | Make and publish one |
| Has the current key | Same | Normal |
| No key (reinstall, new phone) | Has a key | Ask: **Restore from Google Drive** or **Start fresh**. Nothing is published until the person chooses |
| Restored key | Same | Old chats are back; the partner notices nothing |
| Start fresh | Replaced | Old history is gone on this phone. Partner sees the notice |
| Old key | Newer key | "This account is now used on another phone". No sending from this one |

No silent failure after "start fresh":

- The send functions refuse an item made for a replaced key (`stale_key`). The phone fetches the new
  key and encrypts again.
- Items already sent and not yet received: the sender's phone still has the plain copy. It encrypts
  again and calls `reseal_item` (only my own, only not received). Files are not uploaded again,
  because only the envelope holding the file key changes.
- Scheduled messages: the sender's phone re-seals them the same way. It reads them with the pair
  secret of the old key, which it still has.
- An unopened secret cannot be re-sealed (the sender keeps no copy). It shows "Can no longer be
  opened" to both, and the sender may send it again.
- An item that cannot be decrypted shows "Could not open this message", never an empty bubble.

## 4. Backup password

- At least 8 characters, entered twice, with a clear warning: **if it is forgotten, the backup
  cannot be opened by anyone.** It is never stored or sent.
- `KEK = Argon2id(password, random 16-byte salt)`, starting values 64 MiB, 3 passes, 1 lane. The
  values are written in the backup header, so they can be raised later.
- The KEK wraps a random backup master key (AES-256-GCM). Automatic backups use the master key from
  the secure store and never ask for the password.
- Changing the password (needs the phone's master key, not the old password) rewraps the master key
  only.
- A wrong password fails the authentication tag, so the app can say "wrong password" without storing
  anything to compare with.
- A weak password can be guessed by someone who gets into the person's Google Drive. The screen says
  to choose a long one.

## 5. Encrypted formats

### 5.1 Message envelope

New columns on `messages`, `scheduled_messages`, `scheduled_arrivals`, `room_secrets`, `room_sounds` and
`space_stickers` (the last two so the file key and the sound name reach the partner sealed):
`sealed text`, `sender_key uuid`, `recipient_key uuid`, `rev int default 1`. The old `body` stays
null.

```
item key = HKDF-SHA256(pair secret, salt = 32 random bytes, info = "ma3an/item/v1")
sealed   = base64( 0x01 | salt(32) | nonce(12) | AES-256-GCM(payload) | tag(16) )
AAD      = "ma3an|1|<table>|<space>|<sender>|<item id>|<sender_key>|<recipient_key>|<rev>"
item id  = client_id (messages), schedule id (scheduled), row id (secrets, sounds, stickers)
```

The AAD stops the server moving a ciphertext to another row, sender or Room. A phone ignores a `rev`
lower than the one it already has, so an old edit cannot be replayed.

Payload is UTF-8 JSON, padded to a multiple of 256 bytes so the length says less:

```json
{ "v": 1, "text": "...", "sticker": "id", "sound": "id",
  "file": { "id": "uuid", "key": "base64", "sha256": "hex", "bytes": 0,
            "ms": 0, "w": 0, "h": 0, "wave": [] } }
```

`kind` stays readable (the push and the media rules use it). Sticker and sound ids move inside the
payload, so the server check on sticker ids goes; the app validates them.

The server keeps its rules on what it can see: membership, partner, rate limits, size
(`char_length(sealed) <= 24000`), 15-minute edit and unsend windows.

### 5.2 File

```
"MA3F" | 0x01 | nonce(12) | AES-256-GCM(bytes) | tag(16)        AAD = "ma3an|file|<space>|<file id>|<main|thumb>"
```

Every file has its own random key. Files are small (700 KB at most), so one piece is enough, no
streaming. Buckets must accept `application/octet-stream`, and the size limits grow by 33 bytes.
After decrypting, the phone checks `sha256`.

### 5.3 Secrets

Words, voice (the base64 audio) and sticker id are sealed the same way and kept in
`private.secret_bodies`. `open_secret` still hands the value out once; the phone decrypts in memory,
never writes it to the database, the backup or a file that outlives playback.

### 5.4 Sending offline

The outbox keeps plain text on the phone and encrypts at the moment of sending, so it always uses
the current keys.

## 6. Delivery, deletion and sync

### 6.1 The phone's copy

PB2's local database is what the screens read. The server is only the way items travel.
It is kept in app-private storage, not separately encrypted (`allowBackup` is already false, and
WhatsApp's local store is protected the same way). The date lock still guards the screens.

### 6.2 Catching up

Every Room row that can change gets `seq bigint` from a per-Room counter
(`room_seq(space_id, last)`), taken with a row lock so that numbers appear in commit order. A phone
asks for "everything after seq N": new messages, edits, unsends, pins and re-seals made while it was
off. Realtime only says "look now". If PB2 has built an equivalent, keep that one.

### 6.3 Delivery confirmation

The existing delivered tick is a time watermark set when the app hears of a message. **It is not
proof of saving and must never trigger deletion.**

New: `confirm_saved(p_kind, p_ids uuid[])`, callable only by the recipient. The phone calls it only
after (1) the item decrypted, (2) its files downloaded and passed the hash check, and (3) the local
database transaction committed. It sets `saved_at`; an edit or re-seal clears it.

### 6.4 What the server removes

A nightly job, only for Rooms where removal is switched on:

| Item | Removed | What stays |
| --- | --- | --- |
| Message or scheduled arrival, `saved_at` set | `sealed`, its `room_media` row (the existing cleanup job then deletes the files) | A stub: id, sender, kind, times, reply link. Ticks, reactions, pins and stars still hang on it |
| Own sounds, photo stickers, saved by the partner | The file | The row (name stays sealed) |
| Not saved after **30 days** | Same, and `expired_at` is set | The sender sees "Not delivered" and can send again from their copy |
| Secrets | As today: after opening. Never-opened ones stay | As today |

The person who sent an item already has it, so only the recipient's confirmation is needed.

**Unsend and delete for me** remove the local copy and files. An unsent stub stays, so a phone that
was off still learns of it.

**Edit** puts a new sealed body on the row (`rev + 1`), clears `saved_at`, and is removed again after
the recipient saves it. `edit_message` takes the expected `rev`, so repeating a call whose answer was
lost does nothing (today's "same text" check cannot work with encryption).

### 6.5 What can be lost

Say this plainly to users: once the server has removed an item, it exists only on the two phones and
in their backups. A lost phone without a backup loses everything; with a backup it loses what is
newer than the last backup.

### 6.6 Signing out, leaving, deleting

- **Sign out** removes the Room's local data, as it removes caches today, after a warning that
  offers "Back up now".
- **Leaving the Room** removes the leaver's local Room data. The partner keeps theirs. A new partner
  sees nothing from before (new keys, new Room history).
- **Account deletion** also offers to delete the Drive backup.

## 7. Notifications

**Recommended: keep the text out of the push.** The notification shows the partner's nickname and
"New message", "Photo", "Voice note" or "A sound", as `notify-new-message` already does when previews
are off. It is reliable also when the app is closed, and needs no native code. The "show message text"
switch goes away for messages (it stays for moods).

The alternative, decrypting on the phone, needs data-only pushes and a background task
(`expo-task-manager`). Expo's docs warn that Android may delay or drop them (Doze, stopped apps),
and they need the keys and the crypto library in a headless task, which is unproven. It can be a
later story on top of this design without changing the format.

## 8. How the existing features keep working

| Feature | With the phone's copy |
| --- | --- |
| Search | Runs on the local database. The Arabic folding of `private.search_text` is ported to TypeScript and stored in a folded column. `search_messages` is dropped later |
| Stars | The server keeps ids only (no content), as today; the starred list is read locally |
| Pins | Ids as today; the pinned bar and list are read locally |
| Replies | Only the link travels; the quote comes from the local copy. A quoted item that is gone shows "Message not available" |
| Edit, delete, unsend | §6.4. Server windows stay |
| Reactions | Unchanged (not encrypted) |
| Scheduled | Sealed when scheduled; delivered by the same job as a sealed row. A repeat sends the same ciphertext, which is why its AAD uses the schedule id. The sender can read and edit their own |
| Secrets | §5.3 |
| Photos screen, storage screen | Read the local files. Storage shows phone use, backup size, and the small server use |
| Clean old voice notes | Becomes "free space on this phone" |
| Home card marks, ticks | Unchanged: stubs keep sender and time |

## 9. Google Drive backup

- Scope `drive.appdata` only, a [non-sensitive scope](https://developers.google.com/workspace/drive/api/guides/appdata):
  the app sees only its own hidden folder, never the person's files. It uses the person's Drive
  space. The folder is deleted if they remove the app from their Drive, and they can delete it by
  hand.
- The Google account for backup is chosen separately from the app login, so email sign-in users can
  back up too. App sign-out must not forget it by accident (today's sign-out calls
  `GoogleSignin.signOut`).
- One setting for the whole app. **Today only Room data needs it**: Tasks lives on the server.
- Options: back up now, daily automatically (`expo-background-task`), Wi-Fi only (`expo-network`,
  on by default), last backup time and size.

Files in the app folder:

| File | Content |
| --- | --- |
| `ma3an-<user>-header.json` | Format version, Argon2id settings and salt, wrapped master key, name of the current snapshot and its hash, date, app version |
| `ma3an-<user>-db-<id>.bin` | Encrypted snapshot: messages, keyring (current and earlier private keys), file list, settings |
| `ma3an-<user>-f-<file id>.bin` | One encrypted media file; uploaded once, never changed |

Snapshot and files are encrypted with AES-256-GCM keys derived from the master key (HKDF, a random
salt per file). The snapshot is cut into 1 MiB chunks whose AAD holds the chunk number and a
"last chunk" flag, so a cut-off file is refused.

Order of a backup: new media files, then the new snapshot, then the header (the moment it counts),
then delete the old snapshot and files nothing refers to. An interrupted backup leaves the previous
one whole.

Secret messages are never in a backup. Unsent and deleted items leave it at the next backup.

**Restore (PB8):** sign in, choose the Google account, type the password, download header and
snapshot, restore the keyring and database, then download media (newest first, resumable). The key
is the same as before, so waiting items still open and the partner sees no change.

## 10. Existing data and rollout

**Recommended: move it to the phones.**

1. One new APK for both phones. Database changes are additive; old send functions keep working.
2. PB2 downloads the whole existing history and files into each phone.
3. Phones publish keys. From then on, everything new is encrypted.
4. Each phone confirms its import is complete (`confirm_history_saved`).
5. The owner is told exactly what will be deleted, and only after their yes, and after a restore has
   worked on a real phone, removal is switched on for that Room: old readable text and files are
   deleted from the server.
6. A later migration removes the old plain-text send functions.

Old data is not re-encrypted on the server: it is readable until deleted, and copies may remain for a
while in the provider's logs or backups.

## 11. One native build

All native pieces go into **one** APK: `react-native-quick-crypto`, `react-native-nitro-modules`,
`react-native-quick-base64`, `expo-secure-store`, PB2's database library, `expo-background-task` and
`expo-network`. Google Drive needs no new native code (the Google sign-in library already asks for
extra scopes; the rest is HTTPS). Check the build passes before merging: a past build ran out of
memory on a large native library.

## 12. Stories

Paths for PB2 and Drive are proposals; what those two branches actually build wins. Migration names
start at `202701NN...`, one block per story, so parallel branches do not collide.

| Story | Build | Files | DB migrations | Needs |
| --- | --- | --- | --- | --- |
| **PB2** (in progress) | Local database, media on the phone, import of history | `src/features/chat-store/`, `room/use-room.ts`, `room/media/` | None, or the `seq` cursor (§6.2) | nothing |
| **Drive** (in progress) | Connect and disconnect, upload, list, download, delete in the app folder | `src/features/backup/drive.ts` | None | nothing |
| **PB3** keys | Spike build; `crypto/primitives.ts`, `crypto/keys.ts`; publish and fetch; start-up check (§3.4); safety code; notices | `src/features/crypto/`, `room/components/room-settings.tsx`, `app/_layout.tsx` | `20270101…`: `device_keys`, `publish_device_key`, RLS, SQL test | nothing |
| **PB4** encrypt | `crypto/envelope.ts`, `crypto/file.ts`; seal on send, open on receive; re-seal; stickers from photos and sounds; secrets and scheduled | `room/api.ts`, `outbox.ts`, `media/`, `sounds/`, `stickers/photo-api.ts`, `scheduled/`, `secret/` | `20270102…`: sealed columns, relaxed content checks, `send_sealed*`, `reseal_item`, `edit_message` with `rev`, scheduled and secret variants, bucket types | PB3 |
| **PB5** notifications | Push texts per kind; remove the message preview switch | `functions/notify-new-message/`, privacy settings screen, i18n | None (function deploy) | nothing |
| **PB6** features | Search, stars, pins, replies, edit, delete from the local copy; catch-up by `seq` | `room/search`, `stars`, `reply`, `selection`, `chat-store` | `20270104…`: `seq` if PB2 did not | PB2, PB4 |
| **PB7** backup | Password screens, snapshot, incremental upload, automatic, Wi-Fi only, size | `src/features/backup/`, settings screen | None | PB2, PB3, Drive |
| **PB8** restore | Restore flow at first start and in settings | `src/features/backup/`, key check screen | None | PB7 |
| **PB9** server cleanup | `confirm_saved`, `confirm_history_saved`, per-Room switch, 30-day limit, nightly job, "not delivered" | `chat-store`, `room/api.ts`, `functions/cleanup-room-media` | `20270105…` | PB4, PB6; switched on only after PB8 is proven |
| **PB10** performance | Measure a long chat before and after; paging from the database, image sizes, storage screen | `chat-store`, `media/`, storage screen | Index only if needed | PB6 |
| **PB11** text | Policy, in-app explanations and warnings, Arabic and English; Play data safety | `docs/PRIVACY_POLICY.md`, `docs/PLAY_STORE.md`, `privacy/`, i18n | None | final behaviour |

**Parallel:** PB3 and PB5 now, beside PB2 and Drive. PB4 starts when PB3's `crypto` interface is
merged. Then PB6 and PB7 together, then PB8. PB9, PB10 and PB11 can run together after that. PB4 and
PB6 both touch `room/api.ts` and `outbox.ts`, so not at the same time.

**Tests for each:** pure logic with Jest (envelope round trip, tampered AAD, wrong key, wrong
password, padding), SQL tests for every function and policy, and two phones for delivery, key change,
restore and deletion. A test that reads the database and storage must show no readable chat content.

## 13. Questions for the owner

Each has a recommended answer. "Yes to all" is enough.

1. **Notifications:** show only "New message" (or "Photo", "Voice note"), not the text?
   *Recommended: yes.* It always works; showing text can come later.
2. **Recovery:** a password you choose (already decided). At least 8 characters. Forget it and the
   backup is lost for good. *Recommended: keep, no second recovery key.*
3. **Server copy after delivery:** keep nothing, not even a small photo preview?
   *Recommended: nothing.*
4. **A phone that stays off:** how long does the server hold things? *Recommended: 30 days*, then
   the sender sees "not delivered" and can send again.
5. **Old chat:** move it to both phones, or start empty? *Recommended: move it*, and delete from the
   server only after you say yes.
6. **Drawing board, mood text and special dates:** encrypt them too?
   *Recommended: yes, later, not in this sprint.*
7. **One phone per person,** like WhatsApp? *Recommended: yes.*
8. **Signing out removes the chat from that phone** (the app warns and offers a backup first)?
   *Recommended: yes.*
