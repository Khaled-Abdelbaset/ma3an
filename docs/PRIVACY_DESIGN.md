# Private Room: phone storage, encryption and backup (PB1)

**Status: design, waiting for the owner's approval.** Nothing here is built. Stories are in
[PRIVACY_BACKUP_SPRINT.md](PRIVACY_BACKUP_SPRINT.md). Where this text says "recommended", it is a
default for an open question ([§14](#14-questions-for-the-owner)).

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

### 9.1 The Backup screen

Opened from Profile, next to Privacy. It is an app setting, so it is outside the Room's date lock and
shows no Room content (only dates and sizes).

| Row | Behaviour |
| --- | --- |
| Google Drive | **Connect**; then the account's email, **Change account**, **Disconnect** (asks: keep or delete the backup in Drive) |
| Password | Asked when backup is first switched on; **Change password** |
| Automatic backup | **Off / Daily / Weekly / Monthly**. Off until Drive is connected and a password is set; then *recommended* Daily |
| Wi-Fi only | Switch, on by default. Applies to automatic backup; **Back up now** on mobile data asks first |
| Back up now | Starts at once |
| Last backup | Date, time and size, or "Never". After two missed periods it turns into a warning |
| Restore | Shown when a backup exists. Replaces the Room data on this phone, after a confirmation (a new phone is asked at first start, §3.4) |
| Delete backup | Removes the files from Drive, after a confirmation |

States, the same for a manual and an automatic run:

| State | Shows |
| --- | --- |
| Never backed up / idle | Last backup, **Back up now** |
| In progress | Step (preparing, uploading photos 12 of 40, finishing), a progress bar, **Cancel**. The button cannot start a second run |
| Waiting | "Waiting for Wi-Fi" or "Waiting for internet" |
| Success | New date and size. No notification for automatic runs |
| Failed | The last good backup stays and its date is still shown, plus one reason and one action: no internet (retry), Google access expired or removed (connect again), Drive full (free space), password or keys missing (set the password), anything else (try again) |
| Interrupted | "Will continue next time"; files already uploaded are not sent again |

Restore states: looking; backup found (date, size); none found; wrong password (try again);
downloading with progress (continues after an interruption); done; done with some files missing
(says how many); backup made by a newer app version (update the app first).

### 9.2 When automatic backup can really run

It uses [expo-background-task](https://docs.expo.dev/versions/v58.0.0/sdk/background-task/)
(Android WorkManager). What Android allows (read on 2026-12-25):

- The period is a minimum, not a clock time, and never under 15 minutes. The app cannot promise
  "every night at 2".
- It needs network and enough battery. Expo's API offers no Wi-Fi or charging condition, so the task
  checks the network itself (`expo-network`) and gives up until next time.
- It normally resumes after a reboot. A force-stopped app does not run until it is opened again.
- Android delays jobs of [rarely used apps](https://developer.android.com/topic/performance/appstandby),
  and [Samsung puts unused apps to sleep](https://dontkillmyapp.com/samsung) (by default after about
  3 days without opening).

So: the task wakes about every 12 hours and backs up only when the chosen period has passed; the app
also checks when it is opened, and runs an overdue backup then. The screen says "Automatic backup
runs when your phone allows it", never a fixed time. Each file is committed on its own, so a run
that Android cuts off continues later.

**To prove in PB7 on a real phone:** that the task can get a Google token and reach the secure store
while the app is closed. If it cannot, automatic backup runs only when the app is opened, and the
screen and the privacy text must say that.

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
| **PB5** notifications | Push texts per kind; remove the message preview switch and its onboarding step; privacy text (§13) | `functions/notify-new-message/`, privacy and permissions screens, i18n, policy | None (function deploy) | nothing |
| **PB6** features | Search, stars, pins, replies, edit, delete from the local copy; catch-up by `seq` | `room/search`, `stars`, `reply`, `selection`, `chat-store` | `20270104…`: `seq` if PB2 did not | PB2, PB4 |
| **PB7** backup | Backup screen and states (§9.1), password, snapshot, incremental upload, Off/Daily/Weekly/Monthly (§9.2), privacy text | `src/features/backup/`, settings screen | None | PB2, PB3, Drive |
| **PB8** restore | Restore flow at first start and in settings | `src/features/backup/`, key check screen | None | PB7 |
| **PB9** server cleanup | `confirm_saved`, `confirm_history_saved`, per-Room switch, 30-day limit, nightly job, "not delivered" | `chat-store`, `room/api.ts`, `functions/cleanup-room-media` | `20270105…` | PB4, PB6; switched on only after PB8 is proven |
| **PB10** performance | Measure a long chat before and after; paging from the database, image sizes, storage screen | `chat-store`, `media/`, storage screen | Index only if needed | PB6 |
| **PB11** text | Review of all privacy text (§13), in-app explanations and warnings, Arabic and English; Play data safety | `docs/PRIVACY_POLICY.md`, `docs/PLAY_STORE.md`, `privacy/`, i18n | None | final behaviour |

**Parallel:** PB3 and PB5 now, beside PB2 and Drive. PB4 starts when PB3's `crypto` interface is
merged. Then PB6 and PB7 together, then PB8. PB9, PB10 and PB11 can run together after that. PB4 and
PB6 both touch `room/api.ts` and `outbox.ts`, so not at the same time.

**Tests for each:** pure logic with Jest (envelope round trip, tampered AAD, wrong key, wrong
password, padding), SQL tests for every function and policy, and two phones for delivery, key change,
restore and deletion. A test that reads the database and storage must show no readable chat content.

## 13. Privacy text

### 13.1 Every place to change

| Place | What |
| --- | --- |
| `docs/PRIVACY_POLICY.md`, English and Arabic | "What we collect", "Who can see it" (the "not end-to-end encrypted" sentence), "Where it is stored" (Google Drive), "Your choices" (sign-out, retention, backup, deletion), the date |
| `src/features/privacy/policy.ts`, English and Arabic | The same sentences, word for word |
| `src/i18n/en.ts` and `ar.ts` | `privacy.data.roomBody` (and a new backup line), `privacy.delete.dialogMessage` (the Drive backup), `privacy.flag.push_previews` and `setup.push_previews.*` (§7), the new Backup screen and warnings |
| Onboarding permissions (`src/features/permissions/`) | The message preview step goes (§7) |
| `docs/PLAY_STORE.md` | Data safety: messages encrypted end to end, optional backup to the user's own Drive |
| `docs/REQUIREMENTS.md` | Remove "proposed" and "until released" as each part ships |
| Google sign-in consent screen | Its privacy policy link must lead to the current text |

`policy.test.ts` checks one way only: every line in the app is in the document. A line added only to
the document, or an Arabic sentence that says something else than the English one, passes. Reviewers
check both; PB11 may add the reverse check.

### 13.2 What may be said, and when

The text changes **in the same release as the behaviour, never earlier**. So PB2, PB4, PB5, PB7, PB8
and PB9 each change the document and `policy.ts` in their own PR, and PB11 reviews the whole.
While one phone runs the old app, the old statements still hold for that Room.

| Once shipped | May say | May not yet say |
| --- | --- | --- |
| Now | Servers can read messages (as written today) | Anything below |
| PB2 | A copy of the chat and media is kept on your phone and removed when you sign out | That the server no longer keeps them, or cannot read them |
| PB3 + PB4 on both phones | **New** messages, photos, voice notes and sounds are end-to-end encrypted | "All your chats": old ones stay readable until deleted. That reactions, mood, drawing or Tasks are encrypted |
| PB5 | Message notifications never contain the text | |
| PB7 | You can back up to your own Google Drive, locked with your password | That it can be restored; that it runs at a fixed time |
| PB8 | You can restore on a new phone with your password | |
| PB9, switched on and old data deleted | The server removes items after your partner's phone saves them, or after 30 days | That nothing is kept: who sent what, when and its size stay, and copies may linger in the provider's logs or backups |

Never claimed: that nobody can ever read your messages (a phone, a screenshot, a weak backup
password or a bad app update can expose them), that the app has forward secrecy, or that a lost
password can be recovered.

### 13.3 Sentences to start from

| When | English | Arabic |
| --- | --- | --- |
| PB4 | New messages, photos, voice notes and sounds in your Room are end-to-end encrypted: our servers cannot read them. We can still see who sent them, when, and how big they are. | الرسائل والصور والملاحظات الصوتية والأصوات الجديدة في غرفتكما مشفّرة من طرف إلى طرف، فلا تستطيع خوادمنا قراءتها. لكننا نرى من أرسلها ومتى وحجمها. |
| PB4, until old data is deleted | Messages sent before this version can still be read by our servers. | الرسائل المرسلة قبل هذا الإصدار ما زالت خوادمنا تستطيع قراءتها. |
| PB7 | You can back up your Room to a hidden folder in your own Google Drive, locked with a password you choose. We never receive the password. If you forget it, the backup cannot be opened by anyone. | يمكنك حفظ نسخة احتياطية من غرفتكما في مجلد مخفي في حسابك على Google Drive، مقفلة بكلمة مرور تختارها. لا تصلنا كلمة المرور أبدًا، وإذا نسيتها فلن يستطيع أحد فتح النسخة. |
| PB9 | Our servers delete a message or file after your partner's phone has saved it, or after 30 days. | تحذف خوادمنا الرسالة أو الملف بعد أن يحفظه هاتف شريكك، أو بعد ٣٠ يومًا. |

## 14. Questions for the owner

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
9. **Automatic backup:** how often, once it is set up? *Recommended: Daily*, Wi-Fi only. Android
   decides the exact time.
