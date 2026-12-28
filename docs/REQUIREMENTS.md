# Ma3an (معًا) app requirements and features

Last updated: 2026-12-25 · Owner: Khaled

## Changelog

**2026-12-25 · MA3-322 (PB1): the Room becomes private.** New section [Private chat, phone storage and backup](#private-chat-phone-storage-and-backup-designed-2026-12-25): Room chat, photos, voice notes and sounds move to the phones, are end-to-end encrypted, and can be backed up to the user's Google Drive with a password. It replaces decision Q15 (the server can read messages) **once built and released**; until then the old behaviour and policy text stand. The Sync and Privacy rows, search, retention and notification rules are marked. Tasks is unchanged.

**2026-12-23 · MA3-24 (QA #45): nicknames in a couple space.** In a couple space the partner a nickname is for can now see it, and when it was last changed; only the person who set it can change or clear it. Group and personal spaces are unchanged: a nickname stays private to the person who set it. F21, the `nicknames` row of the data model and "Who sees what" are updated.

**2026-12-16 · MA3-164 (X1): amendments for the expansion.** Nothing in F1-F21, P1-P10 or the data model was rewritten. The changes below are the whole diff, for review:

1. **Out of scope:** "Chat or messaging inside the app" removed. Replaced by a list of what stays out (alarm module, daily question, calls, in-app map, video, GIF search, paid services, location for now).
2. **Non-functional table:** the Privacy and Distribution rows now describe messages, photos, voice and the APK-first release. Two rows added: Retention and deletion, Free tier.
3. **Decisions:** the 2026-12-16 product decisions are added under Risks and open questions. The full list is in [DECISIONS.md](DECISIONS.md).
4. **New section "Expansion scope (amendments of 2026-12-16)"** with the sub-sections: modules (in, later, out), scope per space type, distribution and cost rule, privacy and policy rules, retention and account deletion, the "counts from the next day" rule for new features, notification rules, storage budget and free-tier limits, and the sprint plan summary (Sprints 6-18).
5. **Phase 2 table:** unchanged; a note says where P1-P4, P7, P8 and P10 now sit in the sprint plan.
6. **Open questions:** four new questions at the end (retention after a breakup, rate limits, export format, what a new partner sees).
7. Related policy files updated in the same story: [PRIVACY_POLICY.md](PRIVACY_POLICY.md), [PLAY_STORE.md](PLAY_STORE.md) and the scope and sprint lines of [README.md](../README.md).

Where this file and an older document disagree (NEW_FEATURES.md, ROADMAP_PLAN.md, ROADMAP_ANALYSIS.md), the order is: this file, then [DECISIONS.md](DECISIONS.md), then [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md) for the sprint order, then the rest.

## Overview

Ma3an is an Android app for daily routines that you keep alone, as a couple or as a group. Each member checks off their own part and sees everyone else's progress live. In a shared space, a habit counts as done only when every member has finished it.

- **Problem:** Google Tasks and similar to-do apps can't share one list where each person checks items separately. Nobody can see whether the others finished today's routine.
- **Goal:** one place to set daily habits (أذكار, two hours of study, الصلاة على النبي 1000, الاستغفار 1000). You can keep them alone, with a partner or with a group, and everyone sees each other's status right away.
- **Target users:** individuals building a routine, couples (engaged couple, spouses), and small groups (family, friends, study circle).
- **Platform:** Android first. The stack also builds for iOS later without a rewrite.

**MVP success criteria**

- A couple uses the app daily for 2 weeks without going back to WhatsApp to ask "did you finish?"
- A check by one member appears on the other members' phones within a few seconds while their apps are open.
- Deleting the app, reinstalling it and signing in again restores every space, habit and past check-in.
- No data loss or wrong counts after app restarts, day changes or poor connection.

## Users and spaces

Everything in the app belongs to a **space**, a shared routine with its own members, habits and streak. A user can belong to several spaces at once, for example a personal one, one with their fiancée and a family group.

A space is laid out like a page: a **title**, a **background** (color or photo) and **sections**, each holding its habits. For example, a couple space called معًا can have the sections الصباح, المذاكرة and التسابيح, each with its own habits.

| Space type | Members | How people join | "Done" means |
| --- | --- | --- | --- |
| Personal | 1 (just you) | Nobody else can join | You finished the habit |
| Couple | Exactly 2 | Invite code | Both of you finished it |
| Group | 3 up to 10 | Invite code | Every member finished it |

**Rules**

- Every member of a space can add, edit and delete its habits and sections, and change its title and background. Every change applies to everyone.
- Each member can only change their own check-ins. Other members' progress is read-only.
- The person who creates a space is its owner. The owner can remove members, rename the space and delete it.
- Any member can leave a space. Their past check-ins stay in the space's history.
- When the owner leaves a group, the member who joined earliest becomes the owner.
- A habit counts toward "done together" and the streak from the day it is added. A member who joins today counts from the next day.
- A couple space can't take a third member; to add more people, create a group.

## MVP features

The MVP covers 21 features in five areas: accounts and sync, spaces, habits, daily tracking and notifications. Everything outside this table waits for phase 2.

Every habit is one of two types, chosen when it is added:

- **Check**: done once a day, one tap (e.g. مذاكرة ساعتين).
- **Counter**: a daily target number, counted like a misbaha (e.g. الاستغفار 1000, سبحان الله 33).

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| F1 | Email sign up / sign in | Create an account with name, email and password, or sign in with them | Password of 6+ characters; a wrong password or a duplicate email shows a clear Arabic error |
| F2 | Continue with Google | One button signs up a new user or signs in an existing one with their Google account | Name and email come from Google; the same email used with F1 opens the same account, not a second one |
| F3 | Session and sign-out | The session stays after closing the app | Reopening the app goes straight to the last space; sign-out asks to confirm |
| F4 | Cloud sync and restore | All spaces, habits and check-ins live on the server, not only on the phone | After uninstalling and signing in again, or on a new phone, everything is back, including history and streaks |
| F5 | Create space | Choose Personal, Couple or Group and give the space a name | A personal space is ready at once; a couple or group space shows its invite code |
| F6 | Invite | Share a unique 6-character code through the Android share sheet | The code is unique; the owner can create a new code, which invalidates the old one |
| F7 | Join space | Enter a code to join a couple or group space | Wrong code, full space or already a member each show their own error |
| F8 | Space list and switcher | See all your spaces with today's progress and switch between them | The list updates when someone joins, leaves or removes you |
| F9 | Add habit | Add a habit with a title and a type: Check, or Counter with a daily target; or pick a preset | Title can't be empty; a counter target is a whole number from 2 to 100,000; appears for every member |
| F10 | Edit habit | Any member changes a habit's title, type or target | Past check-ins stay; a lower target caps today's counts at the new target; the editor is warned first, with the numbers, and can keep the old target (a later raise does not bring a capped count back) |
| F11 | Delete habit | Any member deletes a habit and its history | Confirmation dialog warns that it is deleted for every member |
| F12 | Daily check | One tap checks or unchecks a Check habit for today | Saves even if the app is closed right after |
| F13 | Misbaha counter | Opening a Counter habit shows a full-screen misbaha: tap anywhere to add 1, with the dhikr text, count and target large in the middle | Light vibration on every tap, a stronger one at every 33 and at the target; undo 1; +10 / +100 for counts done elsewhere; count stays between 0 and the target and is saved while counting |
| F14 | Members' status | See every member's check or count next to yours, with the time each one finished (e.g. خلّصها 7:40 ص) | Updates live within a few seconds, without pulling to refresh |
| F15 | Done together and streak | A habit turns green when every member finishes; a 7-day strip and a streak per space | Today being unfinished doesn't break the streak; a new day starts at local midnight |
| F16 | Leave or remove | Any member leaves a space; the owner removes a member or deletes the space | Confirmation first; a removed member loses access at once |
| F17 | Space title and background | Every space has a title and a background (a color or a photo from the gallery) that any member can change | The change shows on every member's phone; text stays readable on any background; photos are resized before upload |
| F18 | Sections | Group a space's habits into named sections (e.g. الصباح، المذاكرة، التسابيح); any member can add, rename, reorder or delete a section and move habits between sections | Today shows each section as a heading with its own progress; deleting a section asks whether to delete its habits or move them to another section |
| F19 | Task time and reminder | Any habit can have an optional time (e.g. 9:00 ص). At that time every member of the space gets a reminder notification | Fires with the app closed; no reminder for a member who already finished it today; changing or removing the time updates every member's phone |
| F20 | New-task notification | When a member adds a habit, every other member gets a push (e.g. "\<nickname> ضاف: الاستغفار 1000") | Arrives within seconds; uses the receiver's nickname for the sender; tapping it opens that space; the sender gets no push |
| F21 | Profile and nicknames | Name and photo come from Google on first sign-in; each user can change their own name and photo, and give any other member a nickname | In group and personal spaces a nickname is private: only the person who set it sees it. In a couple space the partner it is for also sees it (in the member sheet, read-only, updated without restarting the app, with a small "updated" note after a change). Only the setter can change or clear it. Names elsewhere and in notifications use the viewer's own nickname first; without one, the member's own name shows |

Presets cover common tasbeeh as counters: سبحان الله، الحمد لله، الله أكبر (33 each), لا إله إلا الله، الاستغفار، الصلاة على النبي. Any custom dhikr can be added as a counter with its own target.

## Non-functional requirements

The server, not the app, guarantees data correctness and privacy. A modified client must not be able to read another space's data or corrupt counts.

| Area | Requirement |
| --- | --- |
| Security | Row Level Security on every table: a user reads only spaces they are a member of |
| Data integrity | Check-ins are written only through a server function that checks membership and clamps the count to 0..target |
| Sync | The server is the source of truth; the phone keeps only the session. Reinstalling loses nothing. Once the private Room is built this holds for Tasks only: Room content lives on the phones and comes back only from a backup |
| Accounts | Google and email sign-in for the same verified email resolve to one user |
| Realtime | Other members' changes appear within a few seconds while the app is open |
| Responsiveness | Taps update the screen instantly (optimistic UI); a failed save reloads the true state |
| Day boundary | A day = the phone's local calendar day; the app rolls over to the new day when it returns to the foreground |
| Language | Arabic UI with right-to-left layout; Arabic numerals for counts |
| Offline | MVP needs a connection to save; no crash when offline. A queued offline mode is phase 2 |
| Privacy | No analytics or crash-reporting SDK. Stored: name, email, spaces, habits, counts and nicknames (MVP), plus, once built, messages, status and mood, photos and voice notes of couple spaces. No location (backlog). The server can read message text; the app and policy say so plainly (until the private Room is released, see [Private chat](#private-chat-phone-storage-and-backup-designed-2026-12-25)). Details: [Privacy and policy rules](#privacy-and-policy-rules) |
| Secrets | Supabase keys and the Google client ID come from environment variables, never committed to git |
| Distribution | Installable APK (EAS Build or a local build) is the release channel for now. The Play Store release (P10) stays in the backlog until there are testers; Play compliance work (X15) is done before it, not before. Details: [Distribution and cost rule](#distribution-and-cost-rule) |
| Retention and deletion | Every new table and storage path is covered by account deletion and data export. Details: [Retention and account deletion](#retention-and-account-deletion) |
| Free tier | Every feature must run on the free plans (Supabase Free, FCM, Expo push). A feature that needs a paid service is out. Limits: [Storage budget and free-tier limits](#storage-budget-and-free-tier-limits) |

## Screens

The MVP needs seven screens. Sign-in shows once; after that the app opens on the last space used.

1. **Sign in**: Continue with Google, or email and password (with a name on sign-up) (F1–F3).
2. **My spaces**: list of spaces with today's progress, a "new space" button and a "join with code" field (F5, F7, F8).
3. **Today** (inside a space): header with streak and "done together X of Y", invite card while members are missing, 7-day strip, then the sections in order, each with its habit cards showing every member, all over the space's background (F6, F12, F14, F15).
4. **Habits** (inside a space): sections with add, rename, reorder and delete; habits inside each with add, presets, time, edit, delete and move (F9–F11, F18).
5. **Space settings**: title, background (F17), members, new invite code, leave, and for the owner remove member or delete space (F6, F16).
6. **Misbaha** (opens from a Counter habit): full-screen tap area, dhikr text, count and target, undo and +10 / +100 (F13).
7. **Profile and settings** (from My spaces): your name and photo, nicknames for the people in your spaces, notification on/off, sign-out (F21).

Screens 3–5 are tabs inside a space; the misbaha opens on top of Today. Sign-out sits on the Profile and settings screen.

## Data model and backend rules

"Done together" is never stored. Each member's daily count is its own row, and the app derives the shared state from the rows of everyone in the space. The same rule covers 1, 2 or 10 members, so personal, couple and group spaces share one model.

| Table | Key columns | Rule |
| --- | --- | --- |
| profiles | id, name, avatar\_url | Created on first sign-in; name and photo filled from Google when available; the user can change both later |
| spaces | id, title, type, max\_members, invite\_code, owner\_id, background\_color, background\_path | type = personal, couple or group; max\_members = 1, 2 or 10 |
| space\_members | space\_id, user\_id, role, joined\_at | role = owner or member; a user can be in many spaces, but only once per space |
| sections | id, space\_id, title, position | Every space starts with one default section; position sets the order |
| habits | id, space\_id, section\_id, title, kind, target, remind\_at, position, created\_by, created\_at | kind = check (target 1) or counter (target 2 to 100,000) |
| checkins | habit\_id, user\_id, day, count, completed\_at, updated\_at | Primary key (habit\_id, user\_id, day); count between 0 and target; completed\_at is set when count first reaches the target and cleared if it drops below |
| nicknames | owner\_id, target\_user\_id, space\_id, nickname | Only the owner can write their own nicknames; the owner reads them, and in a couple space the target reads theirs too; owner and target must both be members of that space. A nickname belongs to one space (MA3-24) |
| push\_tokens | user\_id, token, updated\_at | One row per device; saved on sign-in, removed on sign-out |

**Server functions**

- `create_space(name, type)`: creates the space, makes the caller its owner and issues an invite code (none for personal).
- `join_space(code)`: rejects a wrong code, a personal space, a full space or an existing member.
- `bump_checkin(habit, day, delta)`: the only way to write a check-in. It checks membership and clamps the result.
- `leave_space(space)` and `remove_member(space, user)`: the second is for the owner only.

Realtime is enabled on `checkins`, `habits` and `space_members`, filtered by `space_id`. Google and email identities attach to the same `auth.users` row, so every table keys on one user id whichever way someone signs in.

Background photos are stored in Supabase Storage, readable only by that space's members; the space row keeps the file path.

## Tech stack and architecture

The app is Expo (React Native) on the phone and Supabase as the whole backend, so there is no server of your own to host.

| Layer | Choice | Why |
| --- | --- | --- |
| App | Expo + React Native + TypeScript | Real Android app from React skills you already have; iOS later from the same code |
| Auth | Supabase Auth: email + password and Google | One user id per person whichever way they sign in |
| Google sign-in | `@react-native-google-signin/google-signin` + `signInWithIdToken` | Native Google account picker on Android; needs a development build, not Expo Go |
| Database | Supabase Postgres with RLS | Security rules live next to the data; also what makes reinstall-and-restore work |
| Writes | Postgres function `bump_checkin()` | Validation and clamping on the server |
| Live updates | Supabase Realtime | Other members' changes arrive without polling |
| Builds | EAS Build | APK in the cloud, no Android Studio needed |
| Notifications | expo-notifications for task-time reminders; Expo Push + a Supabase Database Webhook and Edge Function for new-task pushes | Reminders are scheduled on each phone from synced habits, so they work offline; pushes need the server because they start from another person's action |

```mermaid
flowchart LR
  A["Your phone<br/>Expo app"] -- "bump_checkin()" --> R
  subgraph S[Supabase]
    Auth["Auth<br/>Google or email"]
    R["bump_checkin()<br/>only write path"] --> DB["Postgres + RLS"]
    DB --> RT["Realtime"]
  end
  RT -- "live update" --> B["Members' phones<br/>Expo app"]
```

Your tap updates your screen first, then saves through `bump_checkin()`. Realtime then pushes the new row to every other member's phone, which reloads its view.

## Phase 2 and later

Phase 2 starts once the MVP has been in daily use for two weeks. Its order follows what was actually missed during that time.

The first phase 2 feature is a built-in **Adhkar section**, a personal adhkar reader like the Sunnah app. It sits apart from spaces and shared habits.

- Two lists for now: أذكار الصباح and أذكار المساء.
- One dhikr per card: the Arabic text, its source, and its repeat count (e.g. 3, 7, 100).
- Tapping the card counts down; at zero it moves to the next dhikr, with vibration.
- A progress bar for the whole list, and today's progress saved to the account.
- Morning and evening reminders at chosen times.
- Optional link: finishing the morning list in the Adhkar section can auto-check an "أذكار الصباح" habit in a space you choose.
- The texts ship inside the app, so the section works offline.

| ID | Feature | Why it matters |
| --- | --- | --- |
| P1 | Push notification when another member finishes a habit (reuses the F20 push setup) | The main motivation loop; needs Expo push tokens + a Supabase Database Webhook or Edge Function |
| P2 | Notification settings per space | Mute a busy group, or turn off some notification types, without leaving it |
| P3 | Nudge button ("remind them") | Sends one push to a member, limited to a few per day |
| P4 | Habit schedule (e.g. only Friday, or weekdays) | Not every habit is daily, e.g. سورة الكهف on Friday |
| P5 | History screen per habit | Calendar view of past days for every member |
| P6 | Group leaderboard and per-member streaks | Groups need to see who keeps the routine, not only whether everyone did |
| P7 | Offline queue | Save taps while offline and sync when back online |
| P8 | Home Screen widget | Check off habits without opening the app |
| P9 | Join by invite link (deep link) | Faster than typing a code |
| P10 | Play Store release | Store listing, privacy policy, signed app bundle, Google sign-in on the release key |

Where they sit now (2026-12-16): P4 habit schedule in Sprint 7, P2 notification settings in Sprint 8, P1 and P3 in Sprint 12, P5 history merged into habit statistics, P7 offline queue and P9 invite link in the backlog, P8 habit widget on the widget foundation, P10 Play release in the backlog until there are testers. See [Sprint plan summary](#sprint-plan-summary-sprints-6-18).

## The Room as its own part (approved 2026-12-24)

Details and rules: `docs/ROOM_PLAN.md`. It takes precedence over earlier text about the Room.

- The app hosts separate parts: **Room** and **Tasks**, fully isolated. Tasks has nothing of the Room (no entry, statuses or mood); the Room card and push taps are the only ways in.
- **The Room is separate from couple spaces.** It is its own kind of space. There is none until
  one partner creates it, with its question and date, and the other joins with a code. It starts
  empty. One Room per person. Couple spaces are tasks only, with no limit on how many.
- A Room card at the top of home: create or join, waiting for partner, or paired. Room settings
  hold the lock, the partner's nickname and leaving the Room.
- The paired card has one mark for each kind of new thing from the partner (chat, scheduled,
  secret), also while the Room is locked. It never shows content or who sent it.
- The Room's home is a **live shared board** (pen, colours, eraser, undo of my own stroke); either
  partner can erase anything; drawing sends no notification. Chat, Nudge and Settings are separate.
- **Date lock:** the answer is a date with an optional time, both can change it (with the current
  answer), only a hash is stored, 5 wrong tries then a wait. One right answer keeps the Room open,
  also after the app is closed, until the **next 9:00** phone time; signing out, leaving the Room
  or a changed question or date asks again. Settings change the lock one question per screen. A forgotten answer: one asks, the other chooses a new
  question. Stored in `room_locks` and `room_lock_tries`, reached only through functions.
- **Keyboard stickers:** images sent by the keyboard arrive as stickers, saved for both.
- Pings: 3 to the partner in 5 minutes, 200 a day. They are notifications only and never appear
  in the chat.

## Private chat, phone storage and backup (designed 2026-12-25)

**Approved by the owner 2026-12-25. Built, but not released or proven on phones; removing delivered items from the server stays off.** Design: [PRIVACY_DESIGN.md](PRIVACY_DESIGN.md); stories PB1-PB12: [PRIVACY_BACKUP_SPRINT.md](PRIVACY_BACKUP_SPRINT.md). All points below are decided.

- Room chat, photos, voice notes, photo stickers and the couple's own sounds are stored on the two phones and are end-to-end encrypted on the server. The server still sees who sent what kind of thing, when and how big.
- The server removes an item only after the other phone has confirmed it saved it, or after 30 days, when the sender sees "not delivered" and can send again. No preview stays. Secret messages are removed after opening, as today, and are never backed up.
- One phone per person. A new phone or reinstall either restores from backup or starts fresh; the partner is told when a key changes, and a safety code can be compared.
- **Backup:** one setting for the whole app, to a hidden app folder in the person's own Google Drive; back up now; automatic Off, Daily, Weekly or Monthly (Daily), run when Android allows, never at a promised time; Wi-Fi only; progress, success and failure shown with the last good backup date; restore; delete backup. Protected by a password the person chooses (at least 8 characters). A forgotten password, or no backup, means old chats and media cannot be recovered by anyone.
- Search, stars, pins, replies, edit, delete, reactions, scheduled and secret messages keep working; search and the lists run on the phone.
- Notifications show the partner's name (the account name, once Room nicknames are encrypted) and the kind ("New message", "Photo"), never the text. A reaction notification leaves the emoji out. Until PB12, the one content switch left, "Mood in notifications", is for mood changes (PB5).
- Signing out or leaving the Room removes the Room's content from that phone, after a warning.
- **All private Room data is encrypted** (owner, 2026-12-25; story PB12): also special dates, drawing board, mood and status, reactions, Room nicknames, Room name and lock question; the server no longer receives the lock date. A Room key, shared between the two phones, protects them. Room notifications then use the partner's account name, not the nickname, and never show a mood or emoji. What the server still sees is listed in [PRIVACY_DESIGN.md](PRIVACY_DESIGN.md) §14.5.
- Old history moves to the phones and is deleted from the server only after the owner's yes.
- Tasks data stays on the server, unencrypted.
- The privacy policy (`docs/PRIVACY_POLICY.md` and `src/features/privacy/policy.ts`, Arabic and English) and in-app texts change in the same release as each behaviour and claim nothing earlier ([PRIVACY_DESIGN.md](PRIVACY_DESIGN.md) §13).

## Special dates in the Room (CP2, CP3)

- A date has a name, a day, an optional time of day (not for days together), an icon, one of three kinds (countdown, yearly anniversary, days together with milestones at 100, 365, 500 and 1000 days), reminder days (on the day, 1, 3, 7 or 30 days before) and "show on home". A Room keeps at most 50.
- Adding and editing is one card (V10-19): name, icon and day, with the count shown as it will read. Nobody picks a kind: the day decides it, with one switch. A day ahead or today counts down, and the switch repeats it every year; a day gone by counts days together, and the switch celebrates it every year instead. A saved date keeps its kind and reminders unless its day or the switch changes it. Reminders start preset (on the day and a day before), behind a small "change" link.
- Dates belong to the Room (not to couple spaces in Tasks). Either partner adds, changes and deletes them; adding needs both partners, and a later partner sees nothing from before joining.
- The date lock is never read: its answer is not suggested, copied or shown as "our date". "Show on home" is off by default and warns that home is outside the lock.
- Reminders are local notifications at 9:00 on each phone, under the "reminders" switch. A tap opens the dates, behind the lock. On the day, the Room home shows one small pill under the days line, with the date's name and how many other dates are ahead; it floats over the board, so nothing moves, and opens "Our dates" as a sheet: today's dates as large cards, the others as tickets, and "New date". The first time the Room home is shown on the day, one pop-up (one for all of the day's dates, once per date per phone) celebrates it and shrinks into the pill; with reduced motion it does not move. on home the Room card itself celebrates it, for dates shown there.
- On home, dates live inside the Room card: the number of days together with that date's name, and one line for the next date. Only dates marked "show on home" appear.

## Out of scope

These are deliberately left out so the MVP can ship in weeks rather than months.

- Groups above the member limit.
- Group chat. The Room (private messages) exists only as **its own space for two people**, separate from couple spaces ([ROOM_PLAN.md](ROOM_PLAN.md) sections 9 and 10); see [Expansion scope](#expansion-scope-amendments-of-2026-12-16). (Chat in general was removed from this list on 2026-12-16.)
- An alarm clock module (personal alarms, alarm groups, partner alarms, dismiss challenges, wake-up check, bedtime reminder, sleep sounds, prayer presets). Removed by the owner on 2026-12-16; the Jira issues are kept marked `[Removed]`.
- The daily question for couples (CP4, CP5). Dropped by the owner.
- Voice or video calls, an in-app map, video messages, GIF search, AI features, paid fonts, paid animation packs: they need paid services or too much storage.
- Live location: not needed now, kept in the backlog (LC1).
- Sign-in with Apple, Facebook or phone number; Google and email only.
- Prayer times, a Quran reader, or adhkar beyond morning and evening (sleep, after prayer, etc.).
- iOS release (the code supports it, but it isn't tested or published).
- Web version.
- Payments or ads.

## Expansion scope (amendments of 2026-12-16)

After phone testing of the MVP the owner changed the order: **redesign first, expansion later**, APK first, no alarm module, no daily question. This section is the agreed scope for everything built after Sprint 5. Feature ids (MS, SM, CP, PL, ME, WG, HB, MO, LC, X, R) are the Jira story ids; the older `A`, `M`, `C`, `H` ids in [NEW_FEATURES.md](NEW_FEATURES.md) appear in each story's Source line. Reasoning and the full story list: [ROADMAP_PLAN.md](ROADMAP_PLAN.md), [ROADMAP_ANALYSIS.md](ROADMAP_ANALYSIS.md), [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md).

### Modules: what is in, later and out

| Module | Status | What it contains |
| --- | --- | --- |
| Habits (MVP, F1-F21) | Built | Unchanged. Gets bug fixes B1-B3 and the redesign (R9-R15) first |
| Redesign (E7) | Next (Sprints 6-8) | Couple-first brief (R9, owner approves before any building), design system with light/dark/follow-phone (R10), home (R11), space screen (R12), add-habit form (R13), warm copy ar/en (R14), RTL audit (R15), data layer and docs (D1, D2) |
| Foundation (E8) | Sprints 6-11 | Native dev-build batch, motion tokens, push channels, scheduled jobs, media pipeline, storage screen, privacy centre, test strategy, asset licences, account-deletion coverage, free-tier health |
| The Room (E9) | Sprints 9-11 | Couple-space chat: text, stickers, status and mood, pings (thinking of you, nudge), unsend, scheduled messages, offline outbox, reply/react/pin, typing and presence |
| Secret, media and effects (E10) | Sprints 11-14 | Secret messages (view once, timer), photos, voice notes and short sounds, search, room wallpaper |
| Couple hub (E11) | Sprint 10, 13 | Reactions, special dates (countdowns, anniversaries, days together) with reminders and a home banner, mood history |
| Plans, lists, calendar (E14) | Sprints 14-15 | Plans by category with timeline, checklist, budget, templates, shared calendar, places by Google Maps link |
| Memories (E15) | Sprint 15 | Shared album, timeline, On this day, letters |
| Widgets (E16) | Sprint 16 | Foundation, partner status, days together, countdown, canvas |
| Habit and misbaha extras (E17) | Sprints 14-18 | Statistics and heatmap, pause, archive, saved counters, laps, misbaha themes |
| Motion and mood themes (E18) | Sprints 10-17 | Mood theme engine, animated stickers, habit and misbaha motion, UI sounds |
| Later ideas (E19) | Backlog | Live location (LC1), shared pet, quizzes, date ideas, love languages, custom theme from a photo (LC6 is scheduled in Sprint 12), photo stickers |
| Alarm | **Removed** | All alarm work: personal alarms, groups, partner alarms, challenges, wake-up check, bedtime reminder, sleep sounds, prayer presets (source ids A1-A25, C16-C19). Issues kept as `[Removed]` and can be restored |
| Daily question | **Dropped** | CP4, CP5. Quizzes (LC3) would need their own engine |
| Calls, in-app map, video, GIF search, AI, paid assets | **Out** | Need paid services or too much storage |

### Scope per space type

| Feature family | Personal | Couple | Group (3-10) |
| --- | --- | --- | --- |
| Habits, misbaha, streaks, reminders, sections | Yes | Yes | Yes |
| Statistics, pause, archive, saved counters | Yes | Yes | Yes |
| Habit-finished push (P1), per-space notification settings (P2) | n/a | Yes | Yes |
| Nudge button (P3) | n/a | Yes | Yes |
| Room (messages, stickers, secret, photos, voice, sounds) | No | **Yes, the Room only** | No |
| Status, mood, pings (thinking of you, nudge) | No | Yes | No |
| Reactions on finished habits | No | Yes | Possible later; not scheduled |
| Special dates, mood themes, letters, album, timeline | No | Yes | No |
| Plans, lists, calendar | No | Yes | Not scheduled (trips with friends possible later) |
| Widgets | Habits widget (P8) | Status, countdown, canvas, habits | Habits widget |
| Live location | No | Backlog, opt-in | No |

"Room only" is enforced in the database, not the app: every Room policy checks `spaces.type = 'room'` (since 2026-12-24; older "couple space" wording about Room features means the Room), so a future group cannot inherit a room. Everything is keyed by `space_id`, so a group version stays possible without a rewrite. A person's own settings (language, theme, notification categories, privacy switches) are per user, not per space.

### Distribution and cost rule

- **APK first.** The app is installed from an APK built with EAS Build or locally. The Play Store release (P10, MA3-46) and the Play compliance work for the expansion (X15) are in the backlog until there are testers (Play needs a closed test with 12 testers for 14 days on a new personal account). Decision Q2, revised.
- **Everything runs free.** Supabase Free, Firebase Cloud Messaging and Expo push, EAS Build free tier or a local build, the phone itself, deep links to the Google Maps app. A feature that needs a paid service (calls, an in-app map, video, GIF search, AI, licensed audio, paid art) is out, and paid assets are never bought: open-licence or drawn in code, each recorded in `assets/LICENSES.md`.
- **Play compatibility is kept cheap.** No background location, no restricted permissions, no analytics SDK, so a Play build later needs only the forms and an in-app account deletion.

### Acting on a message (MA3-322)

- A long press selects a message: it is highlighted, the phone gives a light tap, and the chat header becomes an action bar. A normal tap keeps what it does (play, open a photo, retry). While one is selected, tapping another moves the selection; tapping the selected one or empty space, the bar's close button or the phone's back button ends it. Swipe to reply stays.
- The bar offers only what applies: reply, copy (text), edit (my text, 15 minutes), info (my messages), pin or unpin, delete. Where they do not all fit with 48 dp touch targets, the less used go under "more".
- Reactions float by the selected message, mine or the partner's; both people's show under it. A reaction to my own message sends no notification.
- Swiping a message left to right replies to it (in Arabic right to left works too), with a light tap, and the keyboard opens.
- Tapping a quote goes to the original. The pinned bar goes to the pinned messages one by one, latest pin first; a button at its end opens the list, where a tap goes back to the chat at that message.
- Star keeps a message for me alone: a small mark only I see, and a starred list that goes back to it in the chat. Stars are stored per person (`message_stars`), readable only by their owner.
- Tapping the partner's name or picture in the chat header opens their page: picture, my nickname (and their own name), status with its reactions, days together, and ways into pinned, starred, photos, search, moods, space used and Room settings. The status emoji in the header still offers the reactions.
- Delete asks once: for everyone (mine, 15 minutes), for me, or cancel. Nothing else asks. Copy shows "Copied".
- Info shows when the message was sent and edited, and whether it was delivered and seen, under the read-receipts consent. Delivered and seen have no time: `room_receipts` holds a line up to which the partner has the messages, not the moment of each.

### Privacy and policy rules

These apply to every story in the expansion. Until the private Room is released, the server can read what is stored (there is no end-to-end encryption, decision Q15), and the privacy centre and [PRIVACY_POLICY.md](PRIVACY_POLICY.md) say so plainly.

| Area | Rule |
| --- | --- |
| Who sees what | Only members of a space see its data. The Room, mood, status, album, letters and plans of a couple space are visible to its two members and nobody else. A nickname stays private to the person who set it, except in a couple space, where the partner it is for also sees it |
| Messages | Text is kept (decision Q5). Delete for me always; "delete for everyone" (unsend) on my own within **15 minutes** (Q9), and they then show "message deleted" to both. My own **text** message can be edited within the same 15 minutes (MA3-322): both see the new text with a small "edited" label, no old text is kept, an edit sends no push, and one made offline is refused rather than queued. Search covers the room's text, never secret messages. In the private Room it runs on the phone, and history is kept on the phones, not the server |
| Scheduled messages | Hidden from the recipient by row security until delivered. One time by default, with an optional repeat (daily or weekly, capped). A maximum number pending per sender, a minimum gap between repeats. Delivered by a server job, not by the sender's phone |
| Secret messages | Their own feature, apart from the chat: their own Secret icon in the Room, screen and "new" mark. Words or a voice note of at most 20 seconds. Words and stickers are view once, a 3-10 second timer, which starts when they are fully visible, or 2 to 5 opens; a voice note is view once or 2 to 5 opens and never has a timer. The server counts the opens; while some are left the reader opens it again from the history, and after the last close it is gone. A voice plays only when the reader taps play, which is also what opens it, so looking at its card uses nothing; one full play ends that viewing. It is kept and wiped exactly like the words (no storage file, never cached, no file left on a phone), and it is heard even on a silent phone because it cannot be replayed. The words or audio live in a private table no client can read and that is **not** in the Realtime publication; they are read once through a function that records the open; the client never caches them. After opening only who sent it and when it was opened stay. A secret never opened does not expire, and its sender can take it back any time before it is opened. The push says only that it is a secret message; tapping it asks the date lock if needed, then opens that secret over the Room home, or says "This message is gone". A partner already in the Room home only gets the mark. Screenshots are blocked on the open message (Android `FLAG_SECURE`), but another phone can still photograph the screen, and the app says so rather than promising secrecy. If the app dies before showing it, the message is lost by design |
| Photos | Compressed on the phone to about 200-400 KB plus a small thumbnail before upload. Private bucket, path `{space_id}/{kind}/{uuid}`, storage policy checks membership. No public URLs; signed URLs are cached by storage path. Hard size limits live in the storage policy, not only in the app |
| Voice notes and sounds | Voice notes up to 2 minutes, the couple's own little sounds up to 30 seconds, 500 KB each and 20 for a Room (owner, 2026-12-24; recorded or chosen from the phone, named, deleted only by their maker), compressed. Voice notes may expire when storage is near full (default of Q5). A voice clip plays when opened, not as a notification sound |
| Status and mood | Visible to the other member of the couple space. A status can expire after a chosen time. Mood history is private to the couple |
| Presence, typing, read receipts | Each user can switch them off; the default is the most private option, except read receipts, which are on for a new account and are switched off only after a confirmation (owner, 2026-12-27). One exception (owner, 2026-12-27): the sender of a voice note always sees when the other first played it. Consent flags are stored on the server and checked in functions, never only in the app, and every change is written to `consent_log` (who, what, when) |
| Push content | No secret content in any payload. A message or reaction push never carries content. A setting, off by default, decides whether a mood push says the mood. Details under Notification rules |
| Location | **Not collected.** Live location (LC1) is backlog. If it is ever built: opt-in, off by default, foreground only with a visible indicator, one-tap stop, only the latest point stored and expiring on the server, the policy updated first. Until then the privacy policy states that no location is collected |
| Analytics | None. No analytics or crash-reporting SDK. Usage counters used for rate limits are not analytics and are described in the policy. Native diagnostics stay on the device |
| Abuse | A private two-person room needs no moderation queue. It needs server-side rate limits (pings, nudges, uploads, scheduled messages), no public discovery, and "leave the space" as the way to block. Whether that satisfies Play's user-generated-content rules is checked in X15 |
| Policy files | [PRIVACY_POLICY.md](PRIVACY_POLICY.md) lists messages, photos, voice notes and moods, and says no location. [PLAY_STORE.md](PLAY_STORE.md) data safety and content rating describe user-generated content and chat between two people |

### Retention and account deletion

In the private Room, "kept" below means on the phones; the server removes content after delivery.

| Data | Kept | Removed when |
| --- | --- | --- |
| Account, profile, push tokens | While the account exists | The user deletes the account |
| Habits, check-ins, sections | In the space | The habit, the space or the account is deleted. A member who leaves keeps their past check-ins in the space history (F16) |
| Text messages | Kept, no expiry; an edit replaces the old text | Delete for me, unsend, or the space or account is deleted |
| Voice notes | Kept, may expire when storage is near full | Expiry, delete, or the space or account is deleted |
| Photos, album, letters, timeline, plans | Kept | Deleted by the owner of the item, or the space or account is deleted. Locked letters are kept until opened or dated |
| Secret messages | The words or voice: until viewed, or until the last of 2 to 5 opens, however long that takes. Who sent it and when it was opened: kept | The words or voice: on closing, when the timer ends (a server job is the backstop), when taken back, or when the receiver leaves. The rest: the space or account is deleted |
| Scheduled messages | Until delivered; a delivered one is kept in the scheduled messages list | Waiting ones: cancelled, or the sender leaves the space. Delivered ones: the space or account is deleted |
| Status | Until it expires or changes | Expiry or replacement |
| Backgrounds and other storage objects | While referenced | The space or account is deleted. An orphan-cleanup job removes unreferenced files |

**Account deletion (F22, MA3-150; extended by X12).** Required before any Play release and good practice for the APK:

- An in-app "Delete my account" action, and a public web page with the same instructions once the policy is published.
- It removes the user's profile, memberships, nicknames, push tokens, check-ins, messages, photos, voice notes and every row and storage object of every table added later. **Every later database story carries a checklist line "deletion and export covered".**
- Spaces the user owns: personal spaces are deleted; in a group the earliest member becomes the owner (rule of MA3-17); a couple space ends, and the partner's access to shared memories follows the rule below.
- **Shared memories after deletion or leaving a couple** (proposed, owner to confirm): the person who leaves is shown, before they confirm, a choice to delete the shared memories or leave them with the partner. Their own messages and photos are removed in either case unless they choose otherwise.
- "Export my data" produces a zip of my photos and messages.
- Leaving a space and deleting a space (F16) follow the same cleanup for storage objects.

### Counts from the next day, for new features

The MVP rule (MA3-16: a member who joins today counts toward "done together" and the streak from the next day; a new habit counts from the day it is added, changed on 2026-12-23) applies as follows to the shared habit state:

- A habit's repeat schedule (P4, MA3-40): a new or changed schedule counts from the next day, and only on scheduled days. A day that is not scheduled never breaks the streak.
- Un-pausing a habit (HB2) or restoring an archived one (HB3): counts from the next day. While paused or archived the habit is not counted and the streak is not broken.
- A member who joins mid-day, or a new partner after the old one left, is not counted until the next day. The Today screen must not show "done together" misleadingly on that day (bug B2).
- Editing a habit's target keeps the F10 rule: past check-ins stay, today's count is capped.
- **Not covered by this rule:** the Room, status, plans, lists, calendar, album, letters and special dates are not daily shared state. They apply immediately to everyone in the space.
- Special dates and reminders use the phone's local calendar day, like check-ins, with the time-zone name stored for repeating server jobs.

### Notification rules

- **Channels.** A versioned registry of Android channels (for example `messages_v1`, `ping_thinking_v2`, `ping_nudge_soft_v2`, `ping_nudge_long_v2`, `countdown_v1`, `mood_v1`, `habit_v1`), created at app start and capped at about 12, because channel sound and vibration cannot change after creation. Release A ships three vibration patterns only: a gentle nudge rings for about 3 s, a long nudge for 5 s and "thinking of you" for 7 s. Silent mode and Do Not Disturb still apply.
- **Preferences.** Per-category mute and quiet hours in settings, and per-space settings (P2, MA3-38). A muted category or quiet hour suppresses the push, not the data.
- **Sender and receiver.** The sender never gets a push for their own action (F20). The text uses the receiver's private nickname for the sender and the receiver's language. Tapping a push opens that space or room.
- **Content.** No secret or locked content in a payload. A message push says only the kind of thing that arrived, and a reaction push only that there is one. A mood push says the mood only if the receiver turned "Mood in notifications" on.
- **Rate limits** live in server functions, not the client, with a counter per user and window: pings (3 to the partner in 5 minutes and 200 a day; habit reminders 3 a day to one person), nudges, uploads, scheduled messages pending. Errors are typed (`rate_limited`).
- **Reminders** (F19, special dates, countdowns) are scheduled on each phone from synced data, so they work offline. Pushes that start from another person's action go through the server.
- **Push list for the expansion:** habit added (F20, built), habit finished (P1), nudge button (P3), new message, ping, status or mood change, special-date reminder, scheduled message delivered. Anything new needs a registered channel before it ships.

### Storage budget and free-tier limits

Numbers come from the owner's cost rule and general knowledge of the free plans; each is verified in X14 (free-tier health) before it is relied on.

| Limit (free plan) | Pressure | Rule |
| --- | --- | --- |
| Database 500 MB | Messages, statuses, plans, lists | Text only in the database; never store media there. A DB-size query warns early. Two people at 150 messages a day is about 25 MB a year |
| File storage 1 GB | Photos, voice notes, backgrounds, drawings | Compress on the phone; hard size caps in the storage policy; the budget screen (X8) shows use per kind and warns at **80 %**, refuses uploads at 100 %, and offers a one-tap clean-up of old voice notes. At 5 photos and 2 voice notes a day the gigabyte lasts about a year. Videos are out |
| Egress 5 GB a month | Album browsing, voice playback | Upload a thumbnail with each photo; cache images by storage path, not by signed URL |
| Project pauses after about a week without activity | Holidays, a lost phone | Weekly keep-alive; documented manual dump and restore rehearsal (X14). The free plan has no downloadable backup (verify) |
| Edge Functions about 500,000 calls a month | A minute-by-minute job | The job checks a due-queue in SQL and calls the function only when something is due (X6) |
| Realtime about 2 million messages a month | Typing and presence | Throttle to one event per 3 seconds; one channel per space with a unique name |
| Push (FCM, Expo) | None | Free; rate limits exist for annoyance, not cost |

Every expansion story notes its free-tier impact in the PR (rows, bytes, Realtime messages, Edge Function calls).

### Sprint plan summary (Sprints 6-18)

The Jira Sprint field is the source of truth; [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md) records the order and the points (from Jira on 2026-12-16). The "Plan: Sprint N" lines inside older story descriptions use the earlier numbering and are superseded. Sprints 1-5 are the MVP and the first redesign pass (README).

| Sprint | Name | Goal and main stories | Points |
| --- | --- | --- | --- |
| 6 | Brief and fixes | Couple-first brief approved (R9, the gate), bugs B1-B3, RTL audit (R15), native dev-build batch (X2), test strategy (X10), asset licences (X11), these requirements (X1) | 32 |
| 7 | Redesign I | Design system and theme switch (R10), home (R11), add-habit form (R13), habit schedule (P4, MA3-40), scheduled-jobs framework (X6), free-tier health (X14) | 32 + P4 |
| 8 | Redesign II | Space screen (R12), warm copy (R14), data layer (D1), docs (D2), motion tokens (X3), push channels (X5), privacy centre (X9), per-space notification settings (P2) | 39 + P2 |
| 9 | The Room | Room data model, screen, text, unsend, stickers, status and mood, pings (MS1-MS6) | 34 |
| 10 | Release A | Scheduled and offline messages, reactions, special dates and reminders, mood themes, account-deletion coverage (X12). Tag `expansion-a`, APK, two weeks of daily use | 42 |
| 11 | Media and Room extras | Media pipeline (X7), reply/react/pin, typing and presence | 16 |
| 12 | Notifications and design polish | Habit-finished push (P1), nudge button (P3), custom theme from a photo, animated stickers, habit and misbaha motion, misbaha themes, UI sounds | 29 + P1, P3 |
| 13 | Secret and media | Storage budget screen, secret messages and their protection, photos, voice notes and sounds, message search, mood history | 41 |
| 14 | Plans | Room wallpaper, plans and categories, timeline, lists, shared calendar, places, pause and archive for habits | 39 |
| 15 | Memories | Budget, templates, trip journal, album, timeline, letters | 39 |
| 16 | Widgets and stats | Widget foundation, partner widgets, canvas, habit statistics | 37 |
| 17 | Motion polish | (indicative) Ambient effects, message motion, send effects, couple-hub motion | 16 |
| 18 | Tail | (indicative) Misbaha extras, album auto-save, buffer | 15 |

Backlog (no sprint): live location and the other later ideas (E19), offline queue (P7), history screen (merged into habit statistics), habit widget (P8, built on the widget foundation), join by invite link (P9), Play compliance (X15) and the Play release (P10).

Rules for every expansion story: strings in `ar.ts` and `en.ts`; RTL and 48 dp targets checked; new tables have RLS, a SQL test with three users and deletion/export coverage; push uses a registered channel; two-phone scenarios from [TEST_STRATEGY.md](TEST_STRATEGY.md) are run before In Review.

## Milestones and tasks

The MVP runs in five milestones, each ending in something you can run on a phone. The project starts fresh; the earlier ma3an.zip prototype (couples + email only) can be used as a reference for the check-in RPC and realtime hook.

### M1: Backend for spaces

- [ ] Create the Supabase project
- [ ] Change the schema from pairs to spaces (type, max\_members, owner) and space\_members (role)
- [ ] Write `create_space`, `join_space`, `leave_space`, `remove_member`; update `bump_checkin`
- [ ] Test RLS with three accounts: nobody reads a space they aren't in

### M2: Accounts and sync (F1–F4)

- [ ] Create a Google Cloud project with an Android OAuth client (package name + SHA-1) and a Web client ID
- [ ] Enable the Google provider in Supabase with the Web client ID
- [ ] Add Google sign-in to the app; switch from Expo Go to a development build
- [ ] Test: same email via Google and via password opens one account
- [ ] Test: uninstall, reinstall, sign in, and everything is back

### M3: Spaces (F5–F8, F16–F18)

- [ ] My spaces screen with create, join and switch
- [ ] Invite code, share sheet, new code
- [ ] Space settings: members, leave, remove, delete
- [ ] Space title and background: color picker, photo from gallery, upload to Storage (F17)
- [ ] Sections: add, rename, reorder, delete, move habits between them (F18)

### M4: Habits, tracking and notifications (F9–F15, F19–F21)

- [ ] Add, edit and delete habits; presets
- [ ] Check and count on one phone; confirm it appears live on the others
- [ ] Test "done together" in a personal, a couple and a 3-person group space
- [ ] Test the day change after midnight and the streak
- [ ] Build the misbaha screen with vibration; count 1000 استغفار and confirm nothing is lost if the app closes midway
- [ ] Task time: pick a time per habit; schedule and reschedule reminders on every member's phone (F19)
- [ ] Push setup: Firebase project for Android push, Expo push token saved per device, Edge Function on habit insert (F20)
- [ ] Profile and settings: edit own name and photo, private nicknames for others (F21)

### M5: Ship

- [ ] Build the APK with EAS (env variables + Google client IDs)
- [ ] Install on both phones and use it daily for 2 weeks
- [ ] Write down what you missed; that list orders phase 2

## Risks and open questions

The biggest risk is the routine itself, not the tech: if the habit list is too long, the streak breaks early and the app stops being used.

| Risk | Mitigation |
| --- | --- |
| Google sign-in fails in release builds | Register the SHA-1 of both the debug key and the EAS release key in Google Cloud |
| Google sign-in doesn't run in Expo Go | Use an Expo development build from M2 onward |
| One member's slip breaks a group's streak every day | Per-member streaks in phase 2 (P6); keep group habit lists short |
| Free Supabase projects pause after a period of inactivity | Daily use keeps it active; upgrade or self-host if it ever pauses |
| Realtime stops when the app is in the background | Reload on returning to the foreground (already built); push notifications in P1 |
| Late-night check-ins land on the wrong day | Day follows the phone's local clock; keep phones on automatic time |

**Decisions (2026-12-15)**

- The group member limit is 10 (MA3-15).
- A habit counts from the day it is added; a member who joins mid-day counts from the next day (MA3-16).
- When the owner leaves a group, the member who joined earliest becomes the owner (MA3-17).

**Decisions (2026-12-16)**, recorded in [DECISIONS.md](DECISIONS.md):

- The Room is its own space for two people (Q1, changed 2026-12-24). Text is kept (Q5). Unsend window is 15 minutes (Q9). The server can read messages (Q15; replaced on 2026-12-25 by the private Room, from its release).
- APK first; the Play release waits for testers (Q2, revised). Assets are open-licence or drawn in code (Q3, Q4).
- The alarm module is removed. The daily question is dropped. Live location stays in the backlog (Q14).
- Redesign comes before the expansion: Sprints 6-8 are the redesign, the Room starts in Sprint 9.

**Open questions**

- Retention after a breakup or account deletion: does the person who leaves choose what happens to shared memories (proposed in Retention and account deletion), or does everything of theirs go?
- What does a new partner see in a couple space after the old one left: nothing from before, or the shared history?
- Rate limits for pings, nudges and uploads (proposed numbers are in Notification rules): confirm or change them.
- Export format for "Export my data": a zip of photos and a text file of messages is proposed.
- Do counter habits need a free-type number field (for counting with a misbaha) in addition to the buttons?
- Phase 2: which source will the adhkar texts and repeat counts come from, and does its license allow shipping them in the app?

## Our monthly sit-down (approved 2026-12-28)

Once a month from the couple's own date, the two sit down on their own phones and open what each added during the month. The partner sees nothing before it is shown, enforced by the database. Full rules, data model and screens: [SIT_DOWN_PLAN.md](SIT_DOWN_PLAN.md).
