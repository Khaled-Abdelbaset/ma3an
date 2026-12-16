# Ma3an (معًا) app requirements and features

Last updated: 2026-12-16 · Owner: Khaled

## Changelog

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
- A habit added today, or a member who joins today, counts toward "done together" and the streak from the next day.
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
| F10 | Edit habit | Any member changes a habit's title, type or target | Past check-ins stay; a lower target caps today's counts at the new target |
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
| F21 | Profile and nicknames | Name and photo come from Google on first sign-in; each user can change their own name and photo, and give any other member a nickname | A nickname is private: only the person who set it sees it, everywhere in the app and in notifications; without one, the member's own name shows |

Presets cover common tasbeeh as counters: سبحان الله، الحمد لله، الله أكبر (33 each), لا إله إلا الله، الاستغفار، الصلاة على النبي. Any custom dhikr can be added as a counter with its own target.

## Non-functional requirements

The server, not the app, guarantees data correctness and privacy. A modified client must not be able to read another space's data or corrupt counts.

| Area | Requirement |
| --- | --- |
| Security | Row Level Security on every table: a user reads only spaces they are a member of |
| Data integrity | Check-ins are written only through a server function that checks membership and clamps the count to 0..target |
| Sync | The server is the source of truth; the phone keeps only the session. Reinstalling loses nothing |
| Accounts | Google and email sign-in for the same verified email resolve to one user |
| Realtime | Other members' changes appear within a few seconds while the app is open |
| Responsiveness | Taps update the screen instantly (optimistic UI); a failed save reloads the true state |
| Day boundary | A day = the phone's local calendar day; the app rolls over to the new day when it returns to the foreground |
| Language | Arabic UI with right-to-left layout; Arabic numerals for counts |
| Offline | MVP needs a connection to save; no crash when offline. A queued offline mode is phase 2 |
| Privacy | No analytics or crash-reporting SDK. Stored: name, email, spaces, habits, counts and nicknames (MVP), plus, once built, messages, status and mood, photos and voice notes of couple spaces. No location (backlog). The server can read message text; the app and policy say so plainly. Details: [Privacy and policy rules](#privacy-and-policy-rules) |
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
| nicknames | owner\_id, target\_user\_id, nickname | Only the owner can read or write their own nicknames; target must share a space with the owner |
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

## Out of scope

These are deliberately left out so the MVP can ship in weeks rather than months.

- Groups above the member limit.
- Group chat. The Room (private messages) exists for **couple spaces only**; see [Expansion scope](#expansion-scope-amendments-of-2026-12-16). (Chat in general was removed from this list on 2026-12-16.)
- An alarm clock module (personal alarms, alarm groups, partner alarms, dismiss challenges, wake-up check, bedtime reminder, sleep sounds, prayer presets). Removed by the owner on 2026-12-16; the Jira issues are kept marked `[Removed]`.
- The daily question for couples (CP4, CP5). Dropped by the owner.
- Voice or video calls, an in-app map, video messages, GIF search, AI features, paid fonts, paid animation packs: they need paid services or too much storage.
- Live location: not needed now, kept in the backlog (LC1).
- Sign-in with Apple, Facebook or phone number; Google and email only.
- Prayer times, a Quran reader, or adhkar beyond morning and evening (sleep, after prayer, etc.).
- iOS release (the code supports it, but it isn't tested or published).
- Web version.
- Payments or ads.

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
- A habit added today, or a member who joins mid-day, counts from the next day (MA3-16).
- When the owner leaves a group, the member who joined earliest becomes the owner (MA3-17).

**Open questions**

- Do counter habits need a free-type number field (for counting with a misbaha) in addition to the buttons?
- Phase 2: which source will the adhkar texts and repeat counts come from, and does its license allow shipping them in the app?
