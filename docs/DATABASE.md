# Database

Supabase Postgres, project `ezbkgecmtqirulkgacak` (eu-central-1). The schema is defined only by the files in `supabase/migrations`. Rules that must hold are enforced here, not in the app (see `CLAUDE.md`).

## Tables

| Table | Purpose | Notes |
| --- | --- | --- |
| `profiles` | name and avatar of each user | Created by a trigger on `auth.users` (Google `full_name`/`picture`, the sign-up `name`, else the email prefix). Users update only their own name and avatar. |
| `spaces` | personal, couple or group space | `type` fixes `max_members` (1, 2, 10). `invite_code` is unique, 6 characters, null for personal. Members may change only `title`, `background_color`, `background_path`. |
| `space_members` | who is in which space | PK `(space_id, user_id)`; `role` owner or member; exactly one owner per space (partial unique index). |
| `sections` | ordered groups of habits | Each new space gets a default section through a trigger, flagged `is_default` (the app shows it as «عام» / "General" by meaning; renaming it clears the flag). |
| `habits` | check or counter habit | `check` has target 1, `counter` 2 to 100,000. The section must belong to the same space (composite foreign key). `remind_at` is a `time`. `days` is a weekday bitmask (bit 0 Sunday to bit 6 Saturday, 1..127, default 127 = every day); `days_from` is the first local day the schedule counts from (null = always). |
| `checkins` | one row per habit, user and day | PK `(habit_id, user_id, day)`; `completed_at` is set when the count first reaches the target and cleared if it drops. |
| `nicknames` | nickname for another user, **per space** (key `owner_id, target_user_id, space_id`), with `updated_at` (set by trigger) | Writable only by `owner_id`; owner and target must both be members of `space_id`. Readable by `owner_id`; in a **couple** space also by the target while both are members (migration `20261223100000`, QA #45). Not in Realtime: DELETE events skip RLS. Clients save through `set_space_nickname()` (a plain upsert is denied: only the `nickname` column is updatable). |
| `push_tokens` | Expo push token per device | PK `(user_id, token)`; `language` (`ar`/`en`) is the phone's app language. Each user manages only their own rows; the app saves a token through `register_push_token()`, which also removes the same token from any other account. |
| `notification_preferences` | which push categories a person wants (MA3-168) | One row per user, category and scope: `space_id` null is "all my spaces", otherwise that space. The most specific row wins and no row means on. Own rows only; a space switch needs membership. Categories are the ids of `supabase/functions/_shared/channels.ts`. |
| `notification_quiet_hours` | quiet hours per person (MA3-168) | Minutes after local midnight (22:00 to 07:00 by default, off) plus the phone's IANA time zone, so the server can tell whether it is quiet where the receiver is. A push inside the window is not sent; the data stays. Own row only. |
| `profile_consents` | what a person lets others see (MA3-172) | One row per person, one boolean per planned feature: `presence_visible`, `read_receipts`, `push_previews`, `mood_sharing`, `photo_sharing`. Every default is off (most private) except `read_receipts`, on for new accounts (MA3-322), whose row a trigger on `auth.users` creates and no row means the defaults. Clients only read their own row; `set_consent()` is the only write path. Kept apart from `profiles` because that table is readable by everyone who shares a space. |
| `board_strokes` | the couple's shared board (MA3-322) | One row per stroke: author, `tool` (pen, brush, marker, glow, eraser), `size` (0..4), colour (`rgb`; old rows a palette index in `color`), `points` (x,y pairs on a 1000 x 1900 board), `created_at` (when drawn) and `saved_at`. An eraser is a stroke painted in the board colour; `erased_at` removes a stroke (undo, clear), keeping its row without points. Both partners read everything drawn since the couple was formed; written by `draw_stroke()` / `erase_strokes()`. Removed with the space or the author's account. |
| `consent_log` | who changed which consent flag, and when (MA3-172) | Append-only: one row per real change (setting the same value logs nothing), written by `set_consent()`. Read your own rows only. Removed with the account. |
| `habit_push_log` | habits whose new-habit push was already sent | Service role only (RLS on, no policy). Makes the push once per habit. |
| `message_hides` | messages a person deleted for themselves (MA3-180) | One row per person and message; the read policy of `messages` leaves them out, so the partner still has the message. Read your own only; written by `delete_message_for_me()`. Removed with the message, the space or the account. |
| `device_keys` | the public half of each phone key (MA3-322, PB3) | One row per key ever published; one current per person (`replaced_at is null`). Read by its owner and their Room partner. Written only by `publish_device_key()` (20 a day). The private half stays in the phone's secure store. Removed with the account. |
| `message_stars` | messages a person starred (MA3-322) | One row per person and message, mine alone: the read policy returns only my own rows, so the partner never learns of a star. Written by `set_message_star()` (500 a Room), read as messages by `starred_messages()`. Removed with the message, my membership, the space or the account. |
| `message_push_log` | messages whose push was already sent | Service role only. `notify-new-message` sends to the other partner when a message is inserted (trigger through `pg_net`); the text is in the push only with the receiver's `push_previews` consent. |
| `messages` | the couple Room (MA3-178) | `kind` text/sticker/status/ping (text and sticker are sent today; `ping` and `status` rows are left from before MA3-183 and MA3-322 stopped writing them, and the app hides them; `item_id` is a short id, never an image or a link), `body`, `item_id`, `client_id` (retry safety), `deleted_at` (unsend, MS3), `edited_at` (MA3-322). Read-only for clients; written by `send_message()` and `edit_message()`. Removed with the space or the sender's account. |
| `statuses` | statuses set in a couple space, kept as a log | Read-only for clients; written by `set_status()` / `clear_status()` (MA3-182), which require the `mood_sharing` consent to set. Each person's newest row is their status, if not expired; `room_statuses()` returns those rows. `day` (the sender's local day) makes the log the daily mood check-in, `client_id` makes a retry safe. Switching `mood_sharing` off ends the current status. A new row is a notification only (MA3-322): it writes no `messages` row, and `notify-status` pushes it to the partner under the "mood" settings, once (`pushed_at`). |
| `pings` | thinking of you, nudges and habit reminders (MA3-183) | `kind` thinking/nudge_soft/nudge_long/habit, sender, receiver, `pushed_at`. Clients read only their own; written by `send_ping()`. Removed with the space or either account. A ping is a notification only: it writes no `messages` row. `notify-ping` pushes it on the channel of its kind. |
| `room_sounds` | the couple's own little sounds (MA3-11) | file in the private `room-sounds` bucket at `<space_id>/<id>.<format>` (500 KB; m4a, mp3, ogg, wav). Read by the partners (not from before they joined); written only by `add_room_sound` / `remove_room_sound`, 20 for a Room |
| `memories`, `memory_bodies` | the Memory Tree (MA3-322, [MEMORIES.md](MEMORIES.md)) | kind, day, maker and photo size in `memories`; the sealed title, note and photo key in `memory_bodies`, withheld for a locked letter. Files in the private `room-memories` bucket. Written only by `add_memory` / `update_memory` / `delete_memory`; only `memories` is in Realtime |
| `space_stickers` | photo stickers of a couple room (MA3-249) | file in the private `space-stickers` bucket at `<space_id>/<id>.webp` (100 KB, WebP). Read by the partners (not stickers from before they joined); written only by `add_sticker()` (limit 200 per space) and `remove_sticker()` (either partner, hides it). Nightly job `cleanup_sticker_files` removes files nothing shows. |
| `sticker_packs`, `pack_stickers` | the catalog of downloadable sticker packs | files in the private `sticker-packs` bucket at `<pack>/<name>.<webp or png>` (100 KB). Signed-in users read both; no client writes or uploads (docs/STICKERS.md, "Add a server pack"). |
| `reactions` | emoji reactions in the Room (MA3-10) | One row per person and target: `target_type` (message or status; a later kind is one more value), `target_id`, `emoji` (null = removed), `pushed_at`. Read by the two partners from when they joined; written by `set_reaction()`. Unsending a message clears its reactions; deleting a target, the space or the account removes them. `notify-reaction` pushes the first reaction on a target, under the message notification settings; a reaction to my own message pushes nothing. |
| `room_receipts` | delivered and read marks, one row per person and room | `delivered_at`, `read_at` (filled only while the owner allows `read_receipts`; cleared when switched off). Removed when the person leaves. |

## Scheduled jobs

`pg_cron` and `pg_net` run timed work; the runner, queue, retry and dead-letter rules, monitoring queries and the Vault secrets are in [JOBS.md](JOBS.md). Job tables live in the `private` schema (`job_runs`, `job_queue`); the Edge Function calls `job_claim`, `job_complete` and `job_fail` (service role only).

"Done together" is never stored; it is derived from each member's own `checkins` row.

## Free-tier thresholds

Warn at **80 %** of any free-plan limit (database 500 MB, storage 1 GB, egress 5 GB a month), critical at 95 %. Numbers come from `scripts/free-tier-report.sql`; the weekly routine, keep-alive against the one-week pause, backup and restore rehearsal are in [FREE_TIER_HEALTH.md](FREE_TIER_HEALTH.md).

## The couple Room

Every Room policy uses `private.room_since(space)`: the moment the caller joined, or null unless the space is a `couple` space and they are a member. A person therefore reads only what was written since they joined, so a new partner never sees the previous couple's conversation. Nothing can be sent while a partner is missing.

## Security model

- Row Level Security is on for every table, and `anon` has no table privileges.
- A user reads a space, its members, sections, habits and check-ins only if they are a member (`private.is_space_member`). Profiles are visible to people who share a space.
- Clients have **no** insert/update/delete privilege on `checkins`, `space_members`, and cannot insert into `spaces`. Everything goes through the functions below.
- Column-level grants stop clients editing `spaces.owner_id`, `type`, `invite_code`, and `habits.space_id`/`created_by`.
- Helper functions live in the `private` schema, which the API does not expose. `private.has_consent(user, flag)` is what a function calls before it shows something about a person to someone else (MA3-172).
- Every function uses `security definer` with `set search_path = ''`.

## Functions

Call them with `supabase.rpc(name, args)` (argument names start with `p_`). Errors arrive as the message text.

| Function | What it does | Errors |
| --- | --- | --- |
| `create_space(p_name, p_type)` | Creates the space, makes the caller owner, issues an invite code (none for personal). Returns the space row. | `invalid_name`, `invalid_type` |
| `join_space(p_code)` | Joins by code (case and spaces ignored). Couple max 2, group max 10. | `invalid_code`, `personal_space`, `already_member`, `space_full` |
| `renew_invite_code(p_space)` | Owner only. Returns a new code; the old one stops working. | `not_owner`, `personal_space` |
| `bump_checkin(p_habit, p_day, p_delta)` | The only write path for check-ins. Adds `p_delta` to the caller's count, clamps to 0..target, sets or clears `completed_at`. Returns the row. | `not_member`, `invalid_day`, `invalid_input` |
| `set_consent(p_flag, p_value)` | The only way to change a consent flag: checks the flag name, saves it and writes the `consent_log` row. Returns the person's `profile_consents` row. | `invalid_input` |
| `unsend_message(p_message)` | Unsends my own message for both within 15 minutes of sending (server clock): content cleared, `deleted_at` set, row kept. A repeat succeeds. No message kind stores a file today; a media kind must delete its file here. | `not_found`, `too_late` |
| `delete_message_for_me(p_message)` | Hides any message of my room from me only. | `not_found` |
| `search_messages(p_space, p_query, p_before_at, p_before_id)` | One page (30) of text messages matching the words, newest first (MA3-11, SM7). Arabic spellings and digits are folded. Security invoker, so the read policy of `messages` applies. Only kind `text` is searched, so unsent messages and any later kind (secret messages) never appear. | none; an outsider gets no rows |
| `send_message(p_space, p_client_id, p_body, p_kind, p_item)` | The only way to send in a Room. Text of 1..4000 characters, or a sticker (`p_kind` sticker, `p_item` an id like `pack/name`, no text); needs both partners, 30 a minute and 2000 a day. The same `p_client_id` returns the first message again. | `not_member`, `not_couple`, `no_partner`, `invalid_input`, `invalid_kind`, `rate_limited` |
| `send_ping(p_space, p_client_id, p_kind, p_target)` | The only way to ping. `thinking`/`nudge_soft`/`nudge_long` go to the couple partner and show in the Room; `habit` goes to `p_target` in a couple or group. Per sender: 3 to the partner in 5 minutes, and 200 in 24 hours for all kinds together; 3 habit reminders in 24 hours to one person in a space. | `not_member`, `not_couple`, `not_shared`, `no_partner`, `no_target`, `invalid_input`, `invalid_kind`, `rate_limited`, `reminder_limit` |
| `set_message_star(p_message, p_starred)` | Stars a message I can see, or takes my star back. | `not_found`, `not_starrable`, `star_limit` |
| `starred_messages(p_space)` | My starred messages of a Room, latest star first. | |
| `set_reaction(p_space, p_target_type, p_target, p_emoji)` | Adds, changes or (null emoji) removes my reaction to a message (mine or the partner's) or the partner's status. Six emojis; 20 changes a minute and 300 a day (counts in `private.reaction_usage`). | `not_member`, `not_couple`, `not_found`, `invalid_input`, `rate_limited` |
| `send_ping(p_space, p_client_id, p_kind, p_target)` | The only way to ping. `thinking`/`nudge_soft`/`nudge_long` go to the couple partner (notification only, nothing in the Room chat); `habit` goes to `p_target` in a couple or group. Per sender: 3 to the partner in 5 minutes, and 200 in 24 hours for all kinds together; 3 habit reminders in 24 hours to one person in a space. | `not_member`, `not_couple`, `not_shared`, `no_partner`, `no_target`, `invalid_input`, `invalid_kind`, `rate_limited`, `reminder_limit` |
| `send_reply(p_space, p_client_id, p_reply_to, p_body, p_kind, p_item)` | `send_message()` plus `messages.reply_to`, in one transaction (MA3-11). The quote is read from the quoted row, never copied. | those of `send_message`, `not_found` |
| `edit_message(p_message, p_body)` | Replaces the text of my own text message within 15 minutes of sending (server clock), sets `edited_at`, keeps no old text, sends no push. Same text again changes nothing. 30 a minute and 2000 a day, counted in `private.message_edit_usage`. | `not_found`, `not_editable`, `too_late`, `no_partner`, `rate_limited`, `invalid_input` |
| `set_message_pin(p_message, p_pinned)` | Pins or unpins for both partners (`messages.pinned_at`, `pinned_by`), 20 a room. Unsending unpins. | `not_found`, `not_pinnable`, `pin_limit`, `invalid_input` |
| `ping_usage()` | My pings of the last 24 hours and the limit (`{used, limit}`). | |
| `draw_stroke(p_space, p_id, p_color, p_points, p_tool, p_size, p_rgb, p_age_ms)` | Adds one stroke; needs both partners, 150 a minute, 2000 strokes on a board. `p_age_ms` keeps a late save in its place in the drawing order. The same `p_id` returns the first one again. The last four arguments have defaults. | `not_member`, `not_couple`, `no_partner`, `invalid_input`, `rate_limited`, `board_full` |
| `erase_strokes(p_space, p_ids)` | Erases strokes of either partner; unknown or already erased ids are skipped. | `not_member`, `invalid_input` |
| `mark_rooms_delivered()` | Moves my delivered mark in every couple room to my partner's newest message. | |
| `mark_room_read(p_space, p_message)` | Moves my delivered mark, and my read mark only with the `read_receipts` consent. | `not_member`, `invalid_input` |
| `leave_space(p_space)` | Caller leaves. If the owner leaves, the member with the earliest `joined_at` becomes owner. The last member leaving deletes the space. | `not_member` |
| `remove_member(p_space, p_user)` | Owner only; cannot remove self. | `not_owner`, `cannot_remove_self`, `not_member` |

All also raise `not_authenticated` without a signed-in user. Past check-ins of a member who leaves stay in the table.

Deleting a space is a plain `delete` on `spaces`; the policy allows only the owner and foreign keys cascade.

## Realtime

`checkins`, `habits` and `space_members` are in the `supabase_realtime` publication with replica identity full; `messages`, `statuses` and `room_receipts` (MA3-178) too, with the default replica identity so a delete carries no content, and `board_strokes` (MA3-322), where erasing is an update, and `reactions` (MA3-10), where removing is an update. Note: `checkins` has no `space_id` column, so a Realtime filter by space is not possible on it. Subscribe without a filter (RLS already limits events to your spaces) or filter on `habit_id`.

Typing and "here now" (MA3-11, SM6) are not tables: they are Broadcast and Presence on a **private** channel `presence:<space id>`. Policies on `realtime.messages` let a member of the Room receive, and only a member with `presence_visible` on send (off by default).

## Known advisor notes

`get_advisors` reports `authenticated_security_definer_function_executable` for the public functions. That is intended: they are the API and each checks `auth.uid()` itself; `anon` and `public` cannot execute them. Unused-index notices on a fresh database are expected.

## Adding a migration

1. Never change the live database by hand. Create `supabase/migrations/<YYYYMMDDHHMMSS>_<snake_case_name>.sql` with one logical change.
2. Make it safe to run once, in order, on top of the previous files. Enable RLS on any new table in the same file.
3. Apply it: `npx supabase db push`, or the Supabase MCP `apply_migration` (use the same timestamp as the file name; the MCP stamps its own version, so check `supabase_migrations.schema_migrations` matches the file names).
4. Run the tests and `get_advisors` (security and performance).
5. Regenerate types into `src/types/database.ts` (`npx supabase gen types typescript --project-id ezbkgecmtqirulkgacak > src/types/database.ts`, or the MCP `generate_typescript_types`).
6. Commit as `MA3-<n>: <summary>`.

## Running the tests

`supabase/tests/*.sql` each run in one transaction that ends in `ROLLBACK`, so nothing is saved. They use three test users (plus extras), `set role authenticated` and `request.jwt.claims` the way the API does.

- With the Supabase MCP: pass the whole file's text to `execute_sql`. The result lists one row per check; every `ok` must be `true`. A setup error aborts with an error message.
- With psql as the `postgres` user: `psql "$DATABASE_URL" -f supabase/tests/rls_and_checkins.sql`.

| File | Covers |
| --- | --- |
| `nicknames.sql` | per-space nicknames: a couple partner reads theirs, a group target and a third person read nothing, the target never writes, membership rules, `updated_at`, clear, cascade, grants |
| `rls_and_checkins.sql` | profile trigger, nobody reads a space they are not in, direct check-in writes denied, `bump_checkin` clamping and `completed_at`, habit constraints, nicknames, push tokens, RLS and Realtime present |
| `scheduled_messages.sql` | only the sender reads a schedule, next send time across daylight saving, delivery once, repeat moves on, limits, leaving stops or pauses |
| `scheduled_jobs.sql` | job runner logging, queue claim once, backoff and dead letter, cleanup job, cron registration, privileges |
| `habit_days.sql` | `habits.days` default, range check and client updates of the schedule columns |
| `notification_preferences.sql` | own-rows-only RLS, one switch per scope, space switch needs membership, quiet-hour ranges |
| `consents.sql` | defaults off, `set_consent` logging and validation, no direct writes, private `has_consent` helper, own rows only, removal with the account |
| `sit_down.sql` | the monthly sit-down: the partner reads nothing private or not yet shown (rows and files), turns, moved day, letters, promises, a newcomer sees nothing |
| `space_functions.sql` | `create_space`, every `join_space` error, code renewal, `remove_member`, `leave_space` and owner transfer |
| `room_delete.sql` | unsend (own message only, 15 minutes, content removed), delete for me (hidden from one side only), no direct writes |
| `pings.sql` | who may send which ping, both rate limits and the reminder limit, retry, read and write rules, no Room chat message, account deletion |
| `board.sql` | couple-only board, no direct writes, either partner erases, a late retry after an erase, point checks, both limits, a new partner sees an empty board, account deletion |
| `voice_played.sql` | `room_media.played_at`: the partner's first play only, not the sender or an outsider, no direct write, not tied to read receipts |
| `reactions.sql` | add, change and remove, one per target, only the partner's targets, outsiders, no direct writes, unsend, rate limit, target and account deletion |
| `device_keys.sql` | phone keys: owner and Room partner only, no direct writes, one current key, a late retry cannot take over |
| `sealed_room.sql` | the Room key: wraps, the switch, what an old app may still do after it, sealed dates, board, moods, reactions and names, the date lock by proof |
| `sealed.sql` | encrypted items: keys checked (`stale_key`), edit revisions, secrets, scheduled, stickers and sounds, re-encrypting after a key change, what an old app may still do |
| `message_stars.sql` | stars: private to their owner, no direct writes, unsent and hidden not listed, gone on leaving |
| `room_edit.sql` | edit: own text only, 15 minutes, length, not unsent, search finds the new text, reactions and pins stay, no direct writes, rate limit, partner gone |
| `reply_pin.sql` | replies and retries, no quoting another room, pin and unpin by either partner, unsend and delete-for-me, the 20-pin limit, outsiders and anon |
| `room.sql` | couple-only reading (outsider, group member), no direct writes, `send_message` rules and rate limit, ticks and read-receipt consent, a new partner sees no old messages, account deletion |
| `stickers.sql` | photo stickers: a third user reads no row and no file, functions only, size and 200 limit, sending only a live sticker of the room, what cleanup removes |
| `sticker_packs.sql` | server packs: read by signed-in users only, no client writes or uploads, only a visible pack sticker can be sent |

## Encrypted items (MA3-322, PB4)

The design is `docs/PRIVACY_DESIGN.md` §5. New messages, secrets, scheduled messages, Room sounds and photo stickers are sealed on the phone (`src/features/crypto/envelope.ts`, `src/features/room/sealed/`). The server keeps who, when, kind and size, and holds the rest in `sealed` with `sender_key`, `recipient_key` (`device_keys`) and `rev`. Files are encrypted before upload, each with its own key inside the sealed value.

- Columns are on `messages` (also `resealed_at`), `scheduled_messages`, `scheduled_arrivals`, `room_secrets` (the value itself in `private.secret_bodies`), `room_sounds` and `space_stickers`. Rows without `sealed` are the readable ones of older apps and keep working.
- `private.check_sealed` accepts only my current key and my partner's (`stale_key` otherwise; the phone reads the keys again and seals once more).
- Writers: `send_sealed`, `send_sealed_media`, `edit_sealed_message` (`stale_rev`), `add_sealed_preview`, `send_sealed_secret`, `save_sealed_scheduled`, `add_sealed_sticker`, `add_sealed_room_sound`. `open_secret(..., p_sealed)` hands a sealed secret only to an app that can open it.
- `reseal_item`: after my partner's new phone, I encrypt again what their old one had not received (`device_keys.delivered_before`).
- Server search does not find sealed messages; search moves to the phone's copy in PB6.

## The Room key (MA3-322, PB12)

The design is `docs/PRIVACY_DESIGN.md` §14. What stays on the server (special dates, drawing, moods, reactions, Room nicknames, Room name, lock question) is sealed with a 32-byte Room key in `sealed` and `epoch` columns beside the old readable ones. The phone keeps the key in the same secure-store ring as its own keys, so the backup carries it.

- `room_key_wraps`: the key wrapped for the other member (`put_room_key_wrap`, only for the two current phone keys). Read by members; no direct writes; a leaver’s wraps are deleted.
- `spaces`: `sealed_from` (set by `switch_room` once both have a key, or by `create_room_sealed`), `key_epoch`, `key_stale` (a member left; `next_room_epoch` makes the next one) and `seal_old_ok`.
- After the switch a trigger refuses readable values, also from the functions version 4 calls, and accepts sealed ones only with the current epoch.
- Writers: `draw_stroke_sealed`, `set_status_sealed`, `set_reaction_sealed`, `set_room_name_sealed`, `set_room_nickname_sealed`, `reseal_room_lock`; special dates are written directly.
- The date lock: the phone sends `HMAC(lock secret, date)`, so the server never sees a date (`check_room_lock_sealed`, `set_room_lock_sealed`, `reset_partner_room_lock_sealed`). An old lock is converted at the next right answer (`upgrade_room_lock`).
- Old readable rows are replaced only after the owner’s yes, by hand: `update public.spaces set seal_old_ok = true where id = ...;`. One phone then calls `seal_existing` for each row.

## Secret messages (MA3-11)

A secret is a `room_secrets` row, not a chat message (since `20261229100000`), so the chat, its search, pins, replies and unread mark cannot see it. The row holds who sent it, `seconds` (null = view once, else 3 to 10) and when it was opened, taken back or wiped; both partners read it, and it is in Realtime. The words (at most 1000 characters) are in `private.secret_bodies`, which no client can read.

- `send_secret(p_space, p_id, p_body, p_seconds)`: the phone chooses the id, so a repeated send is one secret. Same checks as `send_message`; chat messages and secrets count together towards the limit.
- `send_voice_secret(p_space, p_id, p_audio, p_duration_ms)` (since `20261229100200`): a voice note instead of words. `p_audio` is the m4a file in base64, at most 100 KB decoded and checked for the file type; `p_duration_ms` 1000 to 10500. No timer. `room_secrets.kind` is `text` or `voice`; the bytes sit in `private.secret_bodies.audio`, so every wipe removes them.
- `send_sticker_secret(p_space, p_id, p_item, p_seconds)` (since `20261231300000`): a sticker instead of words, any one `send_message` would accept. `kind` is `sticker`; only the id is kept, in `private.secret_bodies.body`, and it is wiped like words. The nightly sticker cleanup keeps the file of a photo sticker still sealed in one.
- `open_secret(p_secret, p_open_id, p_stickers)`: the receiver only. For a sticker secret `p_stickers` must be true, else `update_app` and it stays sealed (an app from before could not draw it). Returns the words or the sticker id (or `audio` in base64 and `duration_ms`) to one `p_open_id`; that same id may ask again until the deadline (two minutes for view once, the seconds plus 30 for a timer: the envelope's opening plays before the countdown starts).
- `close_secret(p_secret)`: the receiver removes the words after opening.
- `take_back_secret(p_secret)`: the sender, any time before it is opened (`already_opened` after).
- The words are also removed when the receiver leaves the Room, and by the `wipe_due_secrets` job (every minute, runs only when something is due).
- A secret nobody opens stays until it is opened, taken back or the space is deleted.
- `room_unread().secret` is true while one of my partner's is sealed. A new row calls `notify-new-message` with `{ secret_id }`.
- Tests: `supabase/tests/secret_messages.sql`, `secret_voice.sql` and `secret_stickers.sql`.
