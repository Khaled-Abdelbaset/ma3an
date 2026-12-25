# Sprint draft: private chat, phone storage and backup (2026-12-25)

**Status: started 2026-12-25 on the owner's word. Not in Jira.** Jira is updated later, when the owner
asks. `docs/REQUIREMENTS.md` is updated with the design.

Decided by the owner (voice, 2026-12-25): backups are recovered with **a password the user chooses**;
Part A and Part B are built as soon as possible and **work together**.

Backup lives in the app settings: automatic Off, Daily, Weekly or Monthly, "Back up now", and a
visible "backup in progress" state. The privacy policy and in-app notes change with it (PB11).

Build waves (parallel inside a wave):

1. Design (PB1) · phone storage for chat and media (PB2) · Drive connection (first piece of PB7).
2. Keys and encryption (PB3, PB4) · notifications (PB5).
3. Features from the phone's copy (PB6) · backup and restore (PB7, PB8).
4. Server cleanup (PB9) · performance (PB10) · privacy text (PB11).

## Goal

- Room chats, photos and voice notes live on the two phones, not on our server.
- The server cannot read them (end-to-end encryption).
- Each person can back them up to their own Google Drive and restore them on a new phone.
- The app stays fast and inside the free server limits as it grows.

It comes before Room 4: Memories, so Memories is built on top of it. Room 3: Plans waits.

## Asked by the owner

- Behave like WhatsApp: data on the phone, backup to the user's own Drive.
- Backup is one setting for the whole app, not only for the Room or Memories.
- Handle image sizes, voice notes, encryption and performance.

## What is covered

| Data | Server | Phone | Drive backup | End-to-end encrypted |
|---|---|---|---|---|
| Room chat text | Until delivered | Yes | Yes | Yes |
| Photos, voice notes, the couple's own sounds | Until delivered; a small encrypted preview may stay | Yes | Yes | Yes |
| Secret messages | Until opened | Until opened | No | Yes |
| Tasks: spaces, habits, check-ins | Yes (needed for live progress) | Cached | Not needed | No |
| Account, names, who sent what and when, file sizes | Yes | Cached | No | No |

"Delivered" means the partner's phone confirmed it saved the item.

## Today

- Messages are readable by whoever owns the database. The privacy policy says so.
- Photos are already shrunk to 400 KB at most, previews to 40 KB, voice notes to 700 KB (2 minutes).
- Room budget 800 MB; uploads stop when the whole project holds 950 MB.
- Room messages are not saved on the phone (only unsent ones), and Android auto backup is off.
- Google sign-in is already in the app, so Drive can build on it.

## Stories

Points are first estimates. Order matters: the server deletes nothing until the phone storage and
the restore are proven on two phones.

| ID | Story | Points | Done when |
|---|---|---|---|
| PB1 | Design: keys, lost phone, new phone, notifications, moving old data | 5 | The owner approves a short written design |
| PB2 | Chat and media saved on the phone (local database) | 8 | The chat opens at once and works offline for reading |
| PB3 | Each phone has its own key; partners exchange public keys | 8 | A new phone or reinstall is handled without silent failure |
| PB4 | Encrypt text, photos, voice notes and sounds | 8 | The database and storage show only scrambled data |
| PB5 | Notifications still work (decrypt on the phone, or show no text) | 5 | No message text passes through the server |
| PB6 | Search, stars, pins, replies, edit, delete, reactions from the phone's copy | 8 | Each works as before |
| PB7 | Backup to Google Drive: connect, back up now, automatic, Wi-Fi only, size | 8 | A backup appears, protected by a recovery password |
| PB8 | Restore on a new phone | 5 | Chats and media come back on a clean install |
| PB9 | Server removes delivered items; limit for a phone that stays off | 5 | Storage stays low; nothing is lost in two-phone tests |
| PB10 | Sizes and performance: review compression, previews, paging, storage screen | 5 | Measured before and after on a phone with a long chat |
| PB12 | Encrypt everything else private in the Room: special dates, drawing board, mood, reactions, nicknames, Room name, lock question | 13 | The database shows only scrambled data for them; version 4 keeps working while migrations are applied |
| PB11 | Privacy policy, in-app explanations and warnings (Arabic and English) | 3 | The text matches what the app really does |

Total: 81 points with PB12. Earlier sprints were 29 to 57, so two parts are suggested:

- **Part A, private and safe on the phone:** PB1 to PB6 and PB12 (55).
- **Part B, backup and a light server:** PB7 to PB11 (26).

Both phones would update together. New native pieces mean a new APK.

## Limits to accept

- No backup, or a forgotten recovery password: old chats and photos cannot be recovered by anyone.
- The server still sees who sent something, when, and how big it is.
- Encryption protects the stored data. Whoever publishes the app still has to be trusted not to ship a
  version that reads it.
- Existing messages and files are readable until they are moved or deleted. The owner is told before
  anything is deleted.

## Open questions (answered 2026-12-25, see PRIVACY_DESIGN.md §15)

1. Notifications: show the message text (more native work), or only "New message"?
2. Recovery: a password the user chooses, or a long recovery key the app gives?
3. Keep a small preview on the server, or nothing at all after delivery?
4. A partner's phone stays off: how long does the server hold items? Suggested: 30 days.
5. Old test data: move it to the phones, or start empty?
6. Does the drawing board need encryption too? Suggested: yes, in a later step.

## After this: Room 4: Memories (ideas discussed)

A memory tree that grows from photos, notes, dates, trips, visits, anniversaries and letters; a
timeline with "on this day"; places visited and a wish list. It rests when a couple is busy and never
loses growth. Warm, rich couple design with our own drawings, approved as a mockup before building.
