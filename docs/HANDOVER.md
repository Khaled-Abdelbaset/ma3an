# Handover for the controller chat (2026-12-25)

The controller chat is the main chat: it talks with Khaled, starts sub-sessions, merges their
branches, releases and builds. The first chat of this project stays as an archive.
Read `CLAUDE.md`, `docs/GIT_WORKFLOW.md` and `docs/ROOM_PLAN.md` too.

## Khaled and how they like to work

- Learning backend and mobile; not a developer by trade. Use plain, short English. They also
  speak Egyptian Arabic and often talk by voice, so words can come through garbled.
- Parallel work goes to sub-sessions, on Sonnet 5.6. Delete sessions only when they ask.
- Jira only when they ask for it.
- Design: warm, soft, lovely couple style, small and light. Tasks screens stay as they are.
- Room and Tasks are separate tracks.
- On 2026-12-24 they told the first chat to apply database changes, deploy functions and build
  without asking each time, and to tell them before deleting their data. Treat that as their
  history, and confirm it with them before your first live change.

## Where things stand

- Current build: **APK version 14** (`ma3an-v14-2026-12-31.apk`): no text limits in the year-end, photo
  captions and top 3 in the report, a last photo when the report ends, and the midnight surprise opens
  by itself (migrations `20270121*` applied). 2433 app tests and 56 of 56 live year-end checks passed.
  **Nothing has been tried on a phone.** Both phones need it before 31 December 11 PM.
- Earlier: **APK version 13** (`ma3an-v13-2026-12-29.apk`, 77.8 MB): warm redesign (`docs/REDESIGN.md`),
  the year-end feature (`src/features/yearend`; migrations `20270120*` applied, `cleanup-room-media`
  deployed), new-messages line, updates page, sticker drawer on the UI thread. 2429 app tests passed;
  three older live SQL checks fail on real data (two in `reactions.sql`, one in
  `scheduled_messages.sql`). **Nothing has been tried on a phone.** Not done: photo crowns and captions
  in the report, shelf covers. Jira: sprints 57 (v12) and 58 (v13), MA3-413 to MA3-428, In Review.
  Native change: `plugins/with-no-backup.js`. Both phones need it before 31 December 11 PM.
- Earlier: **APK version 12** (`ma3an-v12-2026-12-28.apk`): version 11 plus one drawer top bar
  with a shared search, icon tabs, a thin secret history, 20 second secret voice notes (migration
  `20270114000000` applied), delete and discard in Our Monthly Moment, pause on lifting from the
  ear, and a drawer drag fix. 2394 app tests passed. **Nothing has been tried on a phone.** A full
  redesign (all but the chat) is being discussed, not agreed or built. The older notes below describe
  earlier versions.
- Current build: **APK version 11** (`ma3an-v11-2026-12-28.apk`, 76.0 MB): the version 10 QA fixes
  (V10-1 to V10-20), "Our Monthly Moment" (قعدتنا, `docs/SIT_DOWN_PLAN.md`) and the "what's new"
  pop-up (add an entry in `src/i18n/whats-new.ts` for each APK). Migrations `20270113*` are applied;
  `notify-sit-down` and `cleanup-room-media` are deployed. 2394 app tests and 58 live sit-down SQL
  checks passed. **Nothing has been tried on a phone.** Jira: sprints "Our Monthly Moment"
  (MA3-405 to MA3-410) and version 10 (MA3-411, MA3-412), all In Review.
- `src/types/database.ts` is hand-added for the new tables: regenerating it from the live database
  breaks the typecheck on older nullable fields.
- If a release build fails with "Duplicate resources", delete
  `android/app/build/generated/res/react/release` and build again.
- The older notes below describe version 10.
- Current build: **APK version 10** (`ma3an-v10-2026-12-27.apk`): version 9 plus voice notes (one at a
  time, seek, Played, raise to ear), all emojis with search, online stickers, faster chat and partner
  status, read receipts on by default, drawer drag, envelopes, Egyptian Arabic, forest touch and leaves.
  Database and functions are up to date. 2313 app tests passed. **Nothing has been tried on a phone.**
  Jira: sprint "V10: our little love corner" (MA3-386 to MA3-404).
  The tech lead review (a plan, not yet agreed) is on branch `MA3-322-tech-review`, not merged.
- Live SQL tests: two account-deletion checks in `reactions.sql` fail only because the live table
  now holds real reactions.
- Waiting on the owner: Google console steps (`docs/BACKUP_SETUP.md`); two-phone tests; a restore
  proof before server cleanup is switched on (`docs/ROOM_STORAGE.md`); a yes before converting old
  Room details to encrypted (`spaces.seal_old_ok`).
- Later for Memories: places and wish list, yearly recap, surprise leaves, seasons, better tree art.
  Room 3: Plans waits. Jira holds the privacy sprint and Memories.
- Open: X12 account deletion and data export (MA3-175); home-screen widgets (undecided).

## Sessions

- All sub-sessions up to version 5 are archived. Phone feedback comes to the controller chat.

## Jira (project MA3)

Updated 2026-12-25: MA3-338 to MA3-347 created, built work is In Review, MA3-346 is In Progress.
Active sprint "Room 2: Media and secrets". The connector cannot delete; 20 `[Removed]` items
remain and Khaled chose to leave them.

## Release steps

0. Add this release's entry to `src/i18n/whats-new.ts` (the pop-up shown once after an update;
   the highest number there is what the build calls itself). For version 11, set
   `MONTHLY_MOMENT_READY` to `false` if قعدتنا is left out.
1. Merge with `--no-ff` (`ALLOW_MAIN_COMMIT=1`), then `npm install`, typecheck, lint, test,
   prettier, `npm run check:assets`; push with `ALLOW_MAIN_PUSH=1`.
2. `npx supabase db push --linked --yes`; run every file in `supabase/tests` with
   `npx supabase db query --remote -f <file> --yes` (they roll back); check the advisors.
3. `npx supabase functions deploy <name> --project-ref ezbkgecmtqirulkgacak --no-verify-jwt
   --use-api --yes` for each changed function.

## Building the APK on this PC

EAS free builds are used up until 2027-01-01.

1. Only if `app.json`, native packages or `modules/` changed:
   `GOOGLE_SERVICES_JSON=./google-services.json CI=1 npx expo prebuild --platform android
   --no-install`, then `git checkout -- package.json`. Prebuild drops the next setting.
2. `android/app/build.gradle`, inside `android {`: `externalNativeBuild { cmake {
   buildStagingDirectory "D:/b" } }` (Windows path limit).
3. From `android/`: set `JAVA_HOME` to JDK 17 under `~/.gradle/jdks`, `NODE_ENV=production`,
   `GOOGLE_SERVICES_JSON=../google-services.json`, load `../.env`, then
   `./gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a`. Run it in the
   background; it can take over 20 minutes.
4. `node scripts/sign-apk.js` writes `ma3an.apk`, signed with the same key as before. Copy it to
   `ma3an-v<N>-<date>.apk`. Never open or print `credentials.json` or the keystore.
5. Drive folder "Ma3an builds" (`1wa8CzorQ3h9ZXfTr3thB4zKijizLJBfn`): add `<apk name>.txt` with
   build notes; Khaled drags the APK in. `scripts/drive-apk-mail.gs` emails about new builds
   once Khaled has run its `setup`.
