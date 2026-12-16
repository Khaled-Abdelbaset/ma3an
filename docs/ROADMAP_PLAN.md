# Ma3an expansion: Jira plan and schedule

Status: **proposal for owner approval, updated 2026-12-16 with the owner answers (section 9). Nothing has been created in Jira.** Analysis and reasoning: [ROADMAP_ANALYSIS.md](ROADMAP_ANALYSIS.md). Decisions: [DECISIONS.md](DECISIONS.md). Source documents: [NEW_FEATURES.md](NEW_FEATURES.md), [DESIGN_AND_ANIMATIONS.md](DESIGN_AND_ANIMATIONS.md). Machine-readable copy: [roadmap/jira-import.json](roadmap/jira-import.json) (same ids, points, sprints, dependencies).

## 1. How to read this plan

- **IDs.** The owner's `A`, `M`, `C`, `H` ids stay in each story's *Source* line. New Jira ids are local prefixes (`X` foundation, `MS` messages, `SM` secret/media, `CP` couple, `AL`/`PA` alarm, `PL` plans, `ME` memories, `WG` widgets, `HB` habits, `MO` motion, `LC` later). The `M` prefix was dropped as a story id because `M1-M5` already mean milestones in REQUIREMENTS. In Jira the summary starts with the id, like the existing `F13 Misbaha counter`.
- **Epics** start at **E8** because E7 is "Redesign and branding" (MA3-141).
- **Capacity assumption.** One developer plus AI sessions, 2-week sprints, **40 to 50 points** per sprint. Sprints 1-5 are not used as a velocity source here because AI-assisted stories were smaller than these. Re-estimate in each planning, as the README says. Points are Fibonacci.
- **Existing issues are not duplicated.** They appear only as dependencies: MA3-38 (P2 notification settings), MA3-39 (P3 nudge, superseded by MS6), MA3-41 (P5 history, merged into HB1), MA3-43 (P7 offline queue), MA3-44 (P8 habit widget, built on WG1), MA3-46 (P10 Play Store), MA3-150 (F22 account deletion, extended by X12). They are not counted in the sprint totals below; MA3-43 and MA3-38 are unestimated and may add 5-13 points to Sprints 6-8.
- **Placeholder key.** `MA3-151` is reserved for the analysis work itself (branch `MA3-151-roadmap-analysis`).

## 2. Epics

| Epic | Name | Goal | Stories | Points |
| --- | --- | --- | --- | --- |
| E8 | Expansion foundation | Shared layers every new module needs, built once: native dev-build batch, motion and haptics tokens, push channels, scheduled jobs, media storage, privacy and consent, test harness. Goal: no feature invents its own plumbing. | 15 | 66 |
| E9 | Messages: the Room | A private room for a couple space: text, stickers, status, pings (thinking of you and nudge), unsend and scheduled messages. Goal: the couple stops using WhatsApp for small daily messages. | 8 | 47 |
| E10 | Messages: secret, media and effects | Secret messages, photos, voice notes, replies, reactions, pins, presence, search. Goal: the rich half of the Room, built on the media pipeline and privacy rules. | 8 | 37 |
| E11 | Couple hub: connection and special dates | Reactions, one table of special dates (countdowns, anniversaries, days together), daily question, mood history. Goal: small daily reasons to open the app together. | 6 | 30 |
| E12 | Alarm: core and groups | A reliable native alarm clock with groups. Goal: rings with the app closed, phone locked and after a reboot, on the two real phones. | 9 | 57 |
| E13 | Alarm: challenges and extras | Dismiss challenges, wake-up check, bedtime reminder and extra missions for the user's own alarms. Partner alarms (C16-C18) were removed by the owner on 2026-12-16. | 4 | 18 |
| E14 | Plans, lists and calendar | Plans by category with timeline, checklists, budget, templates and one shared calendar. Goal: prepare dates, trips and the wedding in one place. | 8 | 42 |
| E15 | Memories | Shared album, timeline, On this day and letters. Goal: a private keepsake the two of you build over time. | 4 | 23 |
| E16 | Widgets | Android home-screen widgets: one shared foundation, then partner status, countdowns and the canvas. Goal: see your partner without opening the app. | 4 | 29 |
| E17 | Habits and misbaha extras | Statistics, pause, archive, saved counters, laps, history. Goal: the original habit loop stays the best part of the app. | 5 | 27 |
| E18 | Motion, mood themes and assets | The animation spec delivered in layers: tokens first, then mood themes, Lottie stickers, Skia effects, per-feature motion. Goal: calm, consistent motion that respects reduced-motion and mid-range phones. | 11 | 68 |
| E19 | Later ideas and live location | Everything valuable but not yet justified: live location, shared pet, quizzes, date ideas, love languages, photo themes, photo stickers. Goal: keep them visible without paying for them now. | 16 | 95 |

## 3. The first release: "Ma3an Room" (Sprints 6-8)

The expansion's MVP ships when Sprint 8 ends, as **one coherent release**: a couple opens the app, sees each other's mood, talks in a private room, pings each other and counts down to a date. Why this cut:

- It reuses what exists (spaces, realtime, push, nicknames) and needs only the shared layers in E8, so the risk is mostly design, not platform.
- It is the only part that conflicts with the written scope (chat was out of scope), so the owner sees it in daily use before more is built on it.
- The riskiest unknown, native alarm ringing, is proven by a 5-point spike in Sprint 6 but built only after Release A is in use.

Release A contents: X1-X6, X9-X15 as scheduled in Sprints 6-8, MS1-MS8, CP1-CP3, MO1. Tag `expansion-a` on `main`, build the APK, 2 weeks of daily use, then decide Sprint 9 onwards from what was missed (the same rule REQUIREMENTS uses for phase 2). Because the owner chose the Play Store (decision Q2), Release A also carries X15 (Play compliance) and the account deletion MA3-150; the 2-week test can double as the Play closed test if 12 testers are found.

Later releases: **B "Alarm"** (end of Sprint 10), **C "Secret and media"** (Sprint 11), **D "Plans and memories"** (Sprint 13), **E "Widgets and habits"** (Sprint 14), then motion polish. Partner alarms were removed from scope on 2026-12-16 (see docs/DECISIONS.md).

## 4. Sprint outline

Risky sprints are marked **RISK**: they contain native Android work or privacy-critical logic that may overrun.

| Sprint | Goal | Stories | Points | Risk |
| --- | --- | --- | --- | --- |
| Sprint 6 | Decide, de-risk, lay foundations. Decisions recorded, one native dev build with every new module, motion tokens, push channels, test harness; the alarm spike proves (or kills) native ringing. | X1, X2, X3, X4, X5, X9, X10, X11, X13, AL1 | 42 | **RISK** |
| Sprint 7 | The Room works: realtime text, stickers, status, pings, unsend, on a hardened subscribe helper and the job runner. | X6, X14, MS1, MS2, MS3, MS4, MS5, MS6 | 42 |  |
| Sprint 8 | Release A complete and Play-ready: scheduled (one-time or repeating) and offline messages, reactions, special dates, mood themes, account-deletion coverage, Play compliance. Ships as one release. | X12, MS7, MS8, CP1, CP2, CP3, MO1, X15 | 47 |  |
| Sprint 9 | A native alarm that rings reliably: scheduling, reboot, ringing screen, list and editor, snooze, self-check, backup. | AL2, AL3, AL4, AL5, AL6, AL7, AL8 | 44 | **RISK** |
| Sprint 10 | Alarm groups, dismiss challenges, wake-up check and alarm motion; media pipeline built; reply/react/pin and typing in the Room. Release B. | X7, SM5, SM6, AL9, PA1, PA2, PA4, MO10 | 42 | **RISK** |
| Sprint 11 | Secret messages, photos and voice notes; storage budget; search and mood history. | X8, SM1, SM2, SM3, SM4, SM7, CP6, MO6 | 41 | **RISK** |
| Sprint 12 | Plans and the shared calendar; daily question with content. | CP4, CP5, PL1, PL2, PL3, PL6, PL7 | 40 |  |
| Sprint 13 | Budget, templates, memories (album, timeline, letters); message motion. | PL4, PL5, PL8, ME1, ME2, ME3, MO4 | 39 |  |
| Sprint 14 | Widgets and habit extras: foundation, partner widgets, canvas; statistics, pause, archive. | WG1, WG2, WG3, WG4, HB1, HB2, HB3 | 45 | **RISK** |
| Sprint 15 | Motion polish: stickers, ambient effects, send effects, habit and misbaha motion, UI sounds, room wallpaper. | SM8, MO2, MO3, MO5, MO7, MO8, MO11 | 39 |  |
| Sprint 16 | Tail and buffer: misbaha extras, couple-hub motion, steps/barcode mission, album auto-save. | PA3, ME4, HB4, HB5, MO9 | 23 |  |
| **Total** | 11 sprints, about 22 weeks | 82 stories | 444 | |

Backlog (no sprint): 16 stories, 95 points.

### Why the order

1. **Sprint 6 first** because everything later depends on it: the native build, motion tokens, channels, privacy flags and the test harness. The alarm spike and the Play policy review (X13) sit here on purpose: if native ringing fails on the real phones, or Play restricts the permissions, Sprints 9-10 are re-planned before time is spent on UI.
2. **Messages before alarms** (the owner's own rollout order, `NEW_FEATURES.md` §5): they reuse existing infrastructure.
3. **Secret messages after media**: the privacy logic is the hardest server-side piece and gets its own sprint and review.
4. **Motion is layered**: tokens (Sprint 6) and the mood engine (Sprint 8) first; expensive Lottie/Skia work (Sprint 15) after the features exist and the owner decided who draws the assets. Features never wait for animation.
5. **Widgets late**: they need the foundation spike (WG1) and the media pipeline, and are the least necessary for daily use.

### Definition of Done additions for every expansion story

- Strings in `ar.ts` and `en.ts` (parity test passes); RTL checked; 48 dp targets; accessibility labels; reduced-motion path works.
- New tables: RLS on, SQL test with three users added, `get_advisors` run, types regenerated, **deletion/export coverage updated** (X12).
- Push: uses a registered channel; respects quiet hours; no secret content in previews.
- Two-phone scenario written in `docs/TEST_TWO_PHONE.md` and run before moving to In Review (say which criteria were tested on a device).
- Free-tier impact noted in the PR (rows, bytes, Realtime messages, Edge Function calls).

## 5. Sprint contents

### Sprint 6 (42 points) **RISK**

Goal: Decide, de-risk, lay foundations. Decisions recorded, one native dev build with every new module, motion tokens, push channels, test harness; the alarm spike proves (or kills) native ringing.

| Story | Points | Depends on |
| --- | --- | --- |
| X1 Requirements and policy amendments for the expansion | 2 | - |
| X2 Native dev-build batch #1 | 5 | - |
| X3 Motion and haptics foundation (tokens) | 5 | X2 |
| X4 Native alarm spike (timeboxed) | 5 | X2 |
| X5 Push channels registry and notification preferences | 5 | MA3-38 |
| X9 Privacy centre and consent flags | 5 | - |
| X10 Test strategy for two-phone scenarios | 5 | - |
| X11 Lottie and Skia asset pipeline and licences | 3 | - |
| X13 Play policy review and alarm Play-compatibility plan | 2 | - |
| AL1 Alarm rules engine | 5 | - |

### Sprint 7 (42 points)

Goal: The Room works: realtime text, stickers, status, pings, unsend, on a hardened subscribe helper and the job runner.

| Story | Points | Depends on |
| --- | --- | --- |
| X6 Scheduled jobs framework (pg_cron + pg_net) | 5 | - |
| X14 Free-tier health and backup routine | 3 | - |
| MS1 Room data model and RLS | 5 | X1 |
| MS2 Room screen and text messages | 8 | MS1, X5 |
| MS3 Delete and unsend | 3 | MS2 |
| MS4 Stickers v1 (open-licence emoji stickers) | 5 | MS2, X11 |
| MS5 Status: set, send and expire (includes daily mood) | 8 | MS1 |
| MS6 Pings: thinking of you and nudge | 5 | X5, MS1 |

### Sprint 8 (47 points)

Goal: Release A complete and Play-ready: scheduled (one-time or repeating) and offline messages, reactions, special dates, mood themes, account-deletion coverage, Play compliance. Ships as one release.

| Story | Points | Depends on |
| --- | --- | --- |
| X12 Account deletion and data export coverage | 5 | MA3-150, MS1 |
| MS7 Scheduled messages (one time, optional repeat) | 8 | X6, MS2 |
| MS8 Offline outbox for messages | 5 | MS2, MA3-43 |
| CP1 Reactions and cheers | 5 | X5, MS1 |
| CP2 Special dates: countdowns, anniversaries, days together | 8 | MS1 |
| CP3 Special-date reminders and home banner | 3 | CP2, X6, X5 |
| MO1 Mood theme engine and palettes | 8 | X3, MS5 |
| X15 Play compliance for the expansion | 5 | X1, X13, X12 |

### Sprint 9 (44 points) **RISK**

Goal: A native alarm that rings reliably: scheduling, reboot, ringing screen, list and editor, snooze, self-check, backup.

| Story | Points | Depends on |
| --- | --- | --- |
| AL2 Native scheduling and reboot recovery | 8 | X4, AL1 |
| AL3 Ringing screen and audio | 8 | AL2 |
| AL4 Alarm list and editor | 8 | AL1 |
| AL5 Sound, volume and fade-in | 5 | AL3 |
| AL6 Snooze and skip next | 5 | AL3, AL1 |
| AL7 Permissions, battery and reliability self-check | 5 | AL2 |
| AL8 Alarm backup and restore | 5 | AL4 |

### Sprint 10 (42 points) **RISK**

Goal: Alarm groups, dismiss challenges, wake-up check and alarm motion; media pipeline built; reply/react/pin and typing in the Room. Release B.

| Story | Points | Depends on |
| --- | --- | --- |
| X7 Media pipeline and storage | 8 | X6 |
| SM5 Reply, react and pin | 5 | MS2, CP1 |
| SM6 Typing and presence | 3 | MS2, X9 |
| AL9 Alarm groups | 8 | AL4, AL8 |
| PA1 Dismiss challenges | 8 | AL3, X2 |
| PA2 Wake-up check | 3 | AL6 |
| PA4 Bedtime reminder | 2 | AL4 |
| MO10 Alarm motion | 5 | AL3, AL9, X3 |

### Sprint 11 (41 points) **RISK**

Goal: Secret messages, photos and voice notes; storage budget; search and mood history.

| Story | Points | Depends on |
| --- | --- | --- |
| X8 Storage budget screen | 3 | X7 |
| SM1 Secret messages: view once and timer | 8 | X6, MS2 |
| SM2 Secret message protection | 3 | SM1, X2 |
| SM3 Photos in the room | 5 | X7, MS2 |
| SM4 Sounds and voice notes | 8 | X7, X2 |
| SM7 Message search | 3 | MS2 |
| CP6 Mood history | 3 | MS5 |
| MO6 Secret envelope seal and dissolve | 8 | SM1, X11 |

### Sprint 12 (40 points)

Goal: Plans and the shared calendar; daily question with content.

| Story | Points | Depends on |
| --- | --- | --- |
| CP4 Daily question | 8 | X6, MS1 |
| CP5 Question bank content (ar and en) | 3 | CP4 |
| PL1 Plans and categories | 8 | MS1 |
| PL2 Plan timeline and step reminders | 5 | PL1, X6 |
| PL3 Shared lists and plan checklists | 8 | PL1 |
| PL6 Shared calendar | 5 | PL1, CP2 |
| PL7 Places by Google Maps link | 3 | PL1 |

### Sprint 13 (39 points)

Goal: Budget, templates, memories (album, timeline, letters); message motion.

| Story | Points | Depends on |
| --- | --- | --- |
| PL4 Budget and expenses | 5 | PL3 |
| PL5 Templates (including wedding preparation) | 5 | PL2, PL3 |
| PL8 Plan done, trip journal and move to Memories | 3 | PL1, ME1 |
| ME1 Shared photo album | 8 | X7 |
| ME2 Memory timeline and On this day | 5 | ME1, PL8, CP4 |
| ME3 Letters (open-when, dated, long-form) | 8 | X6, MS1 |
| MO4 Message motion | 5 | X3, SM5 |

### Sprint 14 (45 points) **RISK**

Goal: Widgets and habit extras: foundation, partner widgets, canvas; statistics, pause, archive.

| Story | Points | Depends on |
| --- | --- | --- |
| WG1 Widget foundation | 8 | X2 |
| WG2 Partner status, days together and countdown widgets | 5 | WG1, MS5, CP2 |
| WG3 Canvas: draw and send | 8 | X7, X2 |
| WG4 Canvas widget refresh and replay | 8 | WG1, WG3 |
| HB1 Habit statistics and heatmap | 8 | MA3-41 |
| HB2 Pause and vacation mode | 5 | - |
| HB3 Archive habit | 3 | - |

### Sprint 15 (39 points)

Goal: Motion polish: stickers, ambient effects, send effects, habit and misbaha motion, UI sounds, room wallpaper.

| Story | Points | Depends on |
| --- | --- | --- |
| SM8 Room wallpaper and bubble colours | 2 | MS2 |
| MO2 Animated status stickers (open-licence emoji and code) | 5 | X11, MS5, MS4 |
| MO3 Ambient effects (Skia) | 8 | X2, MO1 |
| MO5 Send with effect | 8 | MS2, MO3, X11 |
| MO7 Habit motion | 8 | X3, X11 |
| MO8 Misbaha beads and ring (Skia) | 5 | X2, X3 |
| MO11 UI sounds and settings switch | 3 | X3, X11 |

### Sprint 16 (23 points)

Goal: Tail and buffer: misbaha extras, couple-hub motion, steps/barcode mission, album auto-save.

| Story | Points | Depends on |
| --- | --- | --- |
| PA3 More missions: steps and barcode | 5 | PA1 |
| ME4 Auto-save room photos to the album | 2 | ME1, SM3 |
| HB4 Misbaha: saved counters, laps, resume and history | 8 | X3 |
| HB5 Misbaha themes and full-screen mode | 3 | MO8 |
| MO9 Couple hub motion | 5 | CP2, ME2, PL1, X3 |

## 6. Story catalogue (paste-ready)

Each block is one Jira story. *Sub-tasks* follow the README template (DB, API, UI, Tests, Review) and are created when the sprint starts, not now.

### E8 Expansion foundation

Epic goal: Shared layers every new module needs, built once: native dev-build batch, motion and haptics tokens, push channels, scheduled jobs, media storage, privacy and consent, test harness. Goal: no feature invents its own plumbing.

#### X1 Requirements and policy amendments for the expansion

**2 pts** · Sprint 6 · labels: expansion, technical · source: NEW_FEATURES §0, §6

As the owner, I want the open product decisions written into the requirements so that every later story builds on one agreed scope.

- REQUIREMENTS: chat removed from Out of scope; Privacy and Distribution rows updated (decisions are in docs/DECISIONS.md)
- PRIVACY_POLICY lists messages, photos, voice notes, moods and alarms; no location
- PLAY_STORE.md data-safety and content-rating sections updated (user-generated content, chat)

#### X2 Native dev-build batch #1

**5 pts** · Sprint 6 · labels: expansion, technical, native, mobile · source: DESIGN_AND_ANIMATIONS §1.1

As a developer, I want every new native module installed in one development build so that I do not rebuild for each feature.

- expo-haptics, expo-audio, expo-screen-capture, expo-task-manager, expo-sensors, lottie-react-native and @shopify/react-native-skia added and verified on SDK 58 / RN 0.88 (Skia version compatible with Reanimated 4.7)
- Smoke screen under /design renders one Lottie, one Skia canvas, one haptic and one sound
- Build route documented for Windows (EAS cloud, or expo prebuild + Android Studio; eas build --local is not supported on Windows)
- APK size before/after recorded; budget agreed
- *Risk:* Library/RN-version mismatch; build minutes on the free EAS tier

#### X3 Motion and haptics foundation (tokens)

**5 pts** · Sprint 6 · labels: expansion, motion, mobile · source: DESIGN_AND_ANIMATIONS §1 · depends on: X2

As a developer, I want one motion, spring and haptic token set so that every effect feels the same and honours reduced motion.

- src/constants/motion.ts exports motion.fast/base/slow/celebrate, spring.soft/bouncy, haptic.tap/success/heavy as in DESIGN_AND_ANIMATIONS §1.2
- useMotion() returns reduced-motion-safe values; RTL helper mirrors direction-based motion
- Settings switches: haptics on/off, UI sounds (default off)
- Misbaha moves from Vibration to expo-haptics; docs/DESIGN.md §7 updated to the merged values (conflicts resolved, see analysis A2)
- *Risk:* Token values clash with DESIGN.md §7; decide once

#### X4 Native alarm spike (timeboxed)

**5 pts** · Sprint 6 · labels: expansion, alarm, native, risk-high · source: NEW_FEATURES §1.3 · depends on: X2

As a developer, I want a throwaway proof that a native alarm rings so that the biggest technical risk is known before any alarm UI is built.

- Local Expo module in Kotlin schedules AlarmManager.setAlarmClock and shows a full-screen activity with looping sound on the alarm stream
- Verified: app closed, phone locked, silent mode, after reboot (BOOT_COMPLETED) on an emulator and on both real phones
- Written go/no-go note with permission findings for Android 14+ (exact alarm, full-screen intent, foreground-service type)
- Timebox: 5 points; if it fails, AL2a/AL2b are re-estimated
- *Risk:* Highest technical risk in the expansion

#### X5 Push channels registry and notification preferences

**5 pts** · Sprint 6 · labels: expansion, notifications, backend, mobile · source: NEW_FEATURES §2.2 · depends on: MA3-38

As a user, I want to control which kinds of pushes I get so that the new features do not become noise.

- Versioned registry of Android channels (messages, ping, nudge patterns, countdown, mood) created at app start; channel ids carry a version because sound/vibration cannot change after creation
- Per-category mute and quiet hours in settings; reuses/merges MA3-38 (P2 per-space settings)
- send-push Edge Function shared helper: receiver language (push_tokens.language), channel id, no-content mode
- Total channels capped at about 12
- *Risk:* Channels are immutable; wrong first design costs a reinstall

#### X6 Scheduled jobs framework (pg_cron + pg_net)

**5 pts** · Sprint 7 · labels: expansion, backend, technical · source: NEW_FEATURES §2.2 (M7)

As a developer, I want one safe pattern for server-side timed work so that scheduled messages, letters and wipes share one job runner.

- pg_cron job each minute checks a due-queue in SQL and calls the Edge Function only when rows are due (protects Edge Function quota)
- Idempotent processing (a row is claimed once), retry limit, dead-letter marker
- Secret kept in Vault; a monitoring query shows last run and failures
- Documented in docs/DATABASE.md
- *Risk:* pg_cron/pg_net availability and limits on the free plan must be verified first

#### X7 Media pipeline and storage

**8 pts** · Sprint 10 · labels: expansion, media, backend, mobile · source: NEW_FEATURES §0, C20 · depends on: X6

As a developer, I want one way to upload, protect and clean up media so that photos and voice notes cannot leak or fill storage.

- Private bucket with path {space_id}/{kind}/{uuid}; storage RLS checks space membership
- On-device compression (photo 200-400 KB plus a small thumbnail; voice m4a at low bitrate) with hard size limits enforced in the policy
- Signed-URL cache so a photo is not re-downloaded on every view
- Orphan-cleanup job; deletion cascades when a message or space is deleted
- *Risk:* Storage egress (5 GB) and 1 GB cap on the free plan

#### X8 Storage budget screen

**3 pts** · Sprint 11 · labels: expansion, media, mobile · source: NEW_FEATURES §0 storage budget · depends on: X7

As a user, I want to see how much storage we used so that we are warned before the free limit is reached.

- Settings shows used bytes per kind (photos, voice, backgrounds) for each space
- Warning banner at 80 %; one-tap clean-up of old voice notes
- Upload refused with a clear message at 100 %

#### X9 Privacy centre and consent flags

**5 pts** · Sprint 6 · labels: expansion, privacy, backend, mobile · source: NEW_FEATURES §3.6

As a user, I want to see and switch off every sensitive thing the app does so that I stay in control.

- Privacy screen lists: presence/typing visible, read receipts, push previews (location sharing is added only if LC1 is ever built)
- Consent flags live server-side in profiles and are checked in RPCs, never only in the client
- Every change writes a row to consent_log (who, what, when)
- Defaults are the most private option

#### X10 Test strategy for two-phone scenarios

**5 pts** · Sprint 6 · labels: expansion, technical · source: NEW_FEATURES §1.3

As a developer, I want repeatable tests for shared features so that regressions are caught without two people and two phones every time.

- SQL test template (3 users, set role authenticated) copied for each new table, as in supabase/tests
- docs/TEST_TWO_PHONE.md with scripted scenarios and the alarm device matrix (Pixel emulator, Samsung, Xiaomi; Doze; reboot; adb dumpsys alarm)
- Pure-logic modules (next ring time, repeat rules, secret-message state machine, due selection) built so Jest covers them
- CI runs the new Jest tests

#### X11 Lottie and Skia asset pipeline and licences

**3 pts** · Sprint 6 · labels: expansion, motion, design · source: DESIGN_AND_ANIMATIONS §7

As a developer, I want every animation asset tracked with its licence so that we never ship something we may not use.

- assets/LICENSES.md with source, licence and modification rights per asset; a script fails CI if an asset has no entry
- Size budget per Lottie file (target < 100 KB) and a poster-frame fallback for reduced motion
- Naming and folder convention; loader hook that plays once and freezes on the last frame
- *Risk:* Assets are open-licence or drawn in code (decision Q3); each needs a LICENSES.md entry

#### X12 Account deletion and data export coverage

**5 pts** · Sprint 8 · labels: expansion, privacy, backend, mobile · source: PLAY_STORE.md known gaps · depends on: MA3-150, MS1

As a user, I want deleting my account (or leaving the couple) to remove my messages, photos, voice notes and alarms so that nothing is left behind.

- Extends MA3-150 (F22): deletion removes storage objects and every new table row of the user
- Defined rule for the other partner: shared memories stay or are deleted by an explicit choice shown before deletion
- "Export my data" produces a zip of my photos and messages
- Every later DB story has a checklist line "deletion/export covered"
- *Risk:* Play requires deletion before release

#### X13 Play policy review and alarm Play-compatibility plan

**2 pts** · Sprint 6 · labels: expansion, privacy, needs-decision · source: NEW_FEATURES §1.3, PLAY_STORE.md

As the owner, I want the Play rules for alarm, full-screen intent and foreground services checked so that the alarm ships on the Play Store or degrades safely.

- Written findings: SCHEDULE_EXACT_ALARM (user-granted) vs USE_EXACT_ALARM, USE_FULL_SCREEN_INTENT declaration, foreground-service types
- Decision: ship the alarm with user-granted exact alarms; if Play restricts it, fall back to a high-priority alarm notification
- Recorded in docs/DECISIONS.md; Play Console declarations list prepared
- *Risk:* Play is the chosen route (Q2), so a rejection forces the fallback

#### X14 Free-tier health and backup routine

**3 pts** · Sprint 7 · labels: expansion, backend, technical · source: NEW_FEATURES §0

As the owner, I want to know when the free plan is close to a limit so that the project never pauses or fills up by surprise.

- SQL view/queries: database size, storage size, rows per table; weekly keep-alive so the project is never idle for 7 days
- Documented manual export (pg_dump or supabase db dump) and a restore rehearsal
- Warning threshold written in docs/DATABASE.md
- *Risk:* Backups are not included on the free plan (verify)

#### X15 Play compliance for the expansion

**5 pts** · Sprint 8 · labels: expansion, privacy, technical · source: Decision Q2 (Play Store) · depends on: X1, X13, X12

As the owner, I want the Play Store forms and in-app rules updated for chat and photos so that the app can be released.

- Data safety, content rating (user-generated content) and permission justifications updated for messages, photos, voice and alarms
- In-app way to block or leave the room and a contact for reports (private two-person room; confirm what Play requires)
- Closed-test plan for the 12-tester, 14-day rule; linked to MA3-46 (P10) and MA3-150 (F22)
- *Risk:* Play rules change; verify at submission

### E9 Messages: the Room

Epic goal: A private room for a couple space: text, stickers, status, pings (thinking of you and nudge), unsend and scheduled messages. Goal: the couple stops using WhatsApp for small daily messages.

#### MS1 Room data model and RLS

**5 pts** · Sprint 7 · labels: expansion, messages, backend, couple-only, privacy · source: M1, §2.2 · depends on: X1

As a partner, I want my room readable only by the two of us so that private messages stay private.

- Tables messages, statuses with space_id on every row; RLS: member of the space and space.type = couple (or decision Q1)
- Send goes through an RPC that enforces rate limits and kind rules; no direct client insert
- Realtime on messages filtered by space_id
- SQL test with 3 users: outsider reads nothing; non-couple space is rejected
- *Risk:* Realtime channel reuse bug seen in Metro log (spaces-list) must be fixed in the shared subscribe helper first

#### MS2 Room screen and text messages

**8 pts** · Sprint 7 · labels: expansion, messages, mobile, notifications, couple-only · source: M1, M2 · depends on: MS1, X5

As a partner, I want to send and read text messages in real time so that I can talk to my partner inside the app.

- Room opens from the space and from the Messages tab; header shows partner name/nickname, photo and status
- Real-time text with sent, delivered, read ticks
- Push when the app is closed; setting to hide the text in the preview
- Arabic RTL and English; accessible labels; reduced-motion safe

#### MS3 Delete and unsend

**3 pts** · Sprint 7 · labels: expansion, messages, backend, mobile · source: M11 · depends on: MS2

As a partner, I want to delete a message for me or unsend it for both within a time limit so that I can fix a mistake.

- Delete for me; unsend for both within a time limit (default 15 min, decision Q9)
- Unsent shows "message deleted" on both sides; media removed from storage
- Server enforces the limit

#### MS4 Stickers v1 (open-licence emoji stickers)

**5 pts** · Sprint 7 · labels: expansion, messages, mobile, needs-assets · source: M3 · depends on: MS2, X11

As a partner, I want WhatsApp-style stickers that nobody owns so that I can reply without typing.

- Packs built from open-licence emoji art (for example Google Noto Animated Emoji or OpenMoji; confirm licence and attribution in LICENSES.md) and our own simple drawings; no paid or third-party-owned packs
- Sticker shows large, not in a bubble; ids stored, art bundled, works offline
- Recent and favourite stickers row
- Animated playback arrives with MO2; user-made photo stickers stay in the backlog (LC7)
- *Risk:* Licence and attribution wording must be checked per pack

#### MS5 Status: set, send and expire (includes daily mood)

**8 pts** · Sprint 7 · labels: expansion, messages, couple-hub, mobile, backend, couple-only · source: M4, C2 · depends on: MS1

As a partner, I want to set how I feel and see how my partner feels so that we understand each other at a glance.

- Nine preset statuses plus custom emoji + text; two modes: set (shown on top of the room and home) or send (sticker message)
- Optional expiry; latest unexpired status wins, then the other partner's, then default (see DESIGN_AND_ANIMATIONS §2)
- Setting a status once a day also counts as the daily mood check-in (C2 merged into M4); history kept as a log
- Status chip on home and My spaces
- *Risk:* Merges C2 and M4; reminder to set a mood belongs to the notification settings

#### MS6 Pings: thinking of you and nudge

**5 pts** · Sprint 7 · labels: expansion, messages, couple-hub, notifications, backend · source: M5, C1, P3 · depends on: X5, MS1

As a partner, I want to send a tiny signal so that my partner knows I am thinking of them.

- One feature, three kinds: thinking of you (heart), nudge (vibration pattern), habit reminder (P3 for groups)
- Server-side rate limit (for example 5 per minute, 30 per day), not only in the client
- Each nudge pattern has its own channel from X5; daily count shown
- Closes MA3-39 (P3) as superseded or links it
- *Risk:* Channel design must be right the first time

#### MS7 Scheduled messages (one time, optional repeat)

**8 pts** · Sprint 8 · labels: expansion, messages, backend, mobile · source: M7 · depends on: X6, MS2

As a partner, I want to write a message now and have it delivered later, once or repeating, so that my partner wakes up to it.

- Choose date and time; the default is one time. Optional repeat: daily or weekly on chosen days, with an end date or "until I stop it"
- The server delivers even if the sender's phone is off; each delivery creates a normal message and a push; the recipient never sees scheduled rows before they are due
- Sender can edit, pause or cancel until the next delivery; a list of scheduled messages is visible to the sender only
- Repeat uses the sender's time zone and survives daylight-saving changes; a repeat stops if the sender leaves the space
- Maximum pending scheduled messages per sender (for example 20)
- *Risk:* Repeat adds recurrence rules and spam risk; capped and rate-limited

#### MS8 Offline outbox for messages

**5 pts** · Sprint 8 · labels: expansion, messages, mobile · source: M2, P7 · depends on: MS2, MA3-43

As a partner, I want messages written without internet to be sent when I am back online so that nothing is lost.

- Pending messages stay visible with a clock icon and send in order when the connection returns; no duplicates (client message id)
- Builds on the generic offline queue (MA3-43 / P7); if P7 is not done, this story delivers the shared queue
- *Risk:* MA3-43 is unestimated; may add points

### E10 Messages: secret, media and effects

Epic goal: Secret messages, photos, voice notes, replies, reactions, pins, presence, search. Goal: the rich half of the Room, built on the media pipeline and privacy rules.

#### SM1 Secret messages: view once and timer

**8 pts** · Sprint 11 · labels: expansion, messages, privacy, backend, mobile, couple-only · source: M8, M9 · depends on: X6, MS2

As a partner, I want to send a message that disappears after my partner reads it so that private things do not stay in the chat.

- Sealed bubble; opening calls an RPC that returns the body once and records viewed_at; timer mode 3-10 s starts at open
- Server wipes the body after viewing or when the timer ends; client never caches it
- State machine (sent, opened, expired, wiped) is a pure function with Jest tests
- A crash after the RPC but before display is handled (message is not silently lost without trace)
- *Risk:* Hardest privacy logic; own review

#### SM2 Secret message protection

**3 pts** · Sprint 11 · labels: expansion, messages, privacy, mobile · source: M10 · depends on: SM1, X2

As a partner, I want secret messages protected from casual copying so that I can trust them a little more.

- Screenshots/recording blocked on the open secret message (expo-screen-capture / FLAG_SECURE)
- No content in push preview; no copy or forward; excluded from search and Android backup
- UI states honestly that another phone can still photograph the screen

#### SM3 Photos in the room

**5 pts** · Sprint 11 · labels: expansion, messages, media, mobile · source: C20 · depends on: X7, MS2

As a partner, I want to send photos so that I can share what I see.

- Photo compressed on the phone (about 200-400 KB) plus thumbnail before upload
- Private storage via X7; viewer with pinch-zoom; save to phone is optional
- Upload progress and retry; offline outbox aware

#### SM4 Sounds and voice notes

**8 pts** · Sprint 11 · labels: expansion, messages, media, mobile · source: M6, C20 · depends on: X7, X2

As a partner, I want to send a short sound or a voice note so that my partner hears me.

- Built-in sound set plus recorded voice clip; length limit per decision Q6 (proposed 2 min notes, 10 s clips)
- Waveform, playback speed chip; clip plays on open, not as the notification sound
- Compressed m4a; counts toward the storage budget
- *Risk:* Recording permission and background audio focus

#### SM5 Reply, react and pin

**5 pts** · Sprint 10 · labels: expansion, messages, mobile, backend · source: C21 · depends on: MS2, CP1

As a partner, I want to reply to, react to and pin messages so that the conversation stays organised.

- Swipe to reply with quote preview; long-press reactions; pinned list on the room info screen
- Reactions use the shared reactions table from CP1

#### SM6 Typing and presence

**3 pts** · Sprint 10 · labels: expansion, messages, mobile, privacy · source: C22 · depends on: MS2, X9

As a partner, I want to see when my partner is typing so that the chat feels alive.

- Uses Realtime Broadcast/Presence, not database writes, throttled to protect the Realtime message quota
- Each partner can hide presence (X9 setting)
- *Risk:* Counts against the free Realtime message quota

#### SM7 Message search

**3 pts** · Sprint 11 · labels: expansion, messages, backend, mobile · source: C24 · depends on: MS2

As a partner, I want to search the room so that I can find something we said.

- Server-side search over text only; secret and deleted messages never appear
- Results jump to the message in context

#### SM8 Room wallpaper and bubble colours

**2 pts** · Sprint 15 · labels: expansion, messages, mobile, design · source: C23 · depends on: MS2

As a partner, I want to choose the room look so that it feels like ours.

- Reuses the space background (F17) for the wallpaper; bubble colour chosen from the design tokens (contrast-checked)
- Applies to both partners

### E11 Couple hub: connection and special dates

Epic goal: Reactions, one table of special dates (countdowns, anniversaries, days together), daily question, mood history. Goal: small daily reasons to open the app together.

#### CP1 Reactions and cheers

**5 pts** · Sprint 8 · labels: expansion, couple-hub, backend, mobile, notifications · source: C5 · depends on: X5, MS1

As a partner, I want to react to my partner's finished habit, mood, message or photo so that effort is noticed.

- One reactions table (target_type, target_id, emoji) with RLS by space
- Reaction sends a push with the sender's nickname rules (private nicknames respected)
- Rate-limited; reactions can be removed

#### CP2 Special dates: countdowns, anniversaries, days together

**8 pts** · Sprint 8 · labels: expansion, couple-hub, backend, mobile, couple-only · source: C7, C8, C32 · depends on: MS1

As a couple, I want to save important dates so that we count down to them and celebrate them.

- One special_dates table: title, date, repeat (none or yearly), direction (until or since), reminder offsets, show on home
- Countdown = until, days together = since, anniversary = yearly; milestones at 100, 365, 500, 1000 days
- Home card and list screen; either partner can edit
- Replaces separate C7, C8 and C32 stories

#### CP3 Special-date reminders and home banner

**3 pts** · Sprint 8 · labels: expansion, couple-hub, notifications, backend · source: C7, C8 · depends on: CP2, X6, X5

As a partner, I want a reminder before and on a special day so that I never forget it.

- Reminders on chosen days before and on the day, for both partners, through the job runner
- Themed home banner on the day (rings, cake)

#### CP4 Daily question

**8 pts** · Sprint 12 · labels: expansion, couple-hub, backend, mobile, privacy, couple-only · source: C4 · depends on: X6, MS1

As a couple, I want one question a day that we both answer so that we learn something new about each other.

- Server returns the partner's answer only after both have answered (the blur is decoration; the text is not sent earlier)
- Question bank of at least 100 questions in ar and en, in Egyptian-neutral Arabic (decision Q10); rendered in each viewer's language
- Answers kept as a journal; feeds the memory timeline
- *Risk:* Content authoring is the real cost

#### CP5 Question bank content (ar and en)

**3 pts** · Sprint 12 · labels: expansion, couple-hub, content · source: C4 · depends on: CP4

As the owner, I want a reviewed bank of questions so that the daily question has good content on day one.

- 100 questions per language reviewed by the owner; categories and tone (no pressure, no scoring)
- Shipped as a seed migration

#### CP6 Mood history

**3 pts** · Sprint 11 · labels: expansion, couple-hub, mobile · source: C2 · depends on: MS5

As a partner, I want a monthly view of our moods so that I see how we have been.

- Monthly calendar of both statuses from the status log
- No scores or judgement language

### E12 Alarm: core and groups

Epic goal: A reliable native alarm clock with groups. Goal: rings with the app closed, phone locked and after a reboot, on the two real phones.

#### AL1 Alarm rules engine

**5 pts** · Sprint 6 · labels: expansion, alarm, mobile · source: A2, A11

As a user, I want the app to know exactly when each alarm rings next so that repeats, dates and skips are correct.

- Pure TypeScript module: next ring from time, weekdays (Sat-Fri), specific date, one-time auto-off, skip-next, snooze
- Handles DST and device time-zone change; stores wall-clock time
- Jest tests for at least 30 cases

#### AL2 Native scheduling and reboot recovery

**8 pts** · Sprint 9 · labels: expansion, alarm, native, risk-high · source: A1 · depends on: X4, AL1

As a user, I want my alarms to fire at the exact minute even after a reboot so that I can trust them.

- Expo local module schedules AlarmManager.setAlarmClock from the rules engine; local SQLite/AsyncStorage store is the source on the phone
- BOOT_COMPLETED and TIMEZONE_CHANGED receivers reschedule everything
- Exact-alarm permission flow for Android 12-14
- Verified on emulator and both real phones
- *Risk:* Play route: user-granted exact alarms; OEM battery management can still delay alarms

#### AL3 Ringing screen and audio

**8 pts** · Sprint 9 · labels: expansion, alarm, native, risk-high · source: A6, A8 · depends on: AL2

As a user, I want a full-screen ringing screen with sound and vibration so that I wake up.

- Full-screen activity over the lock screen with time, label, Dismiss (swipe) and Snooze; an accessible button alternative to the swipe
- Sound loops on the alarm stream at the alarm's volume even when media volume is 0; vibration pattern works with sound off
- Foreground service with the correct type; stops cleanly
- *Risk:* Full-screen intent needs a Play declaration; fall back to a high-priority notification (X13)

#### AL4 Alarm list and editor

**8 pts** · Sprint 9 · labels: expansion, alarm, mobile · source: A3, A9, A10, A12 · depends on: AL1

As a user, I want to create, edit, duplicate, switch and delete alarms so that I can manage them quickly.

- List sorted by next ring with the next alarm highlighted and a live countdown
- Editor for time, repeat, label, sound, volume, vibration, snooze; duplicate; multi-select delete with confirmation
- On/off switch keeps settings
- ar and en, RTL, 48 dp targets

#### AL5 Sound, volume and fade-in

**5 pts** · Sprint 9 · labels: expansion, alarm, native, mobile · source: A4, A5, A22 · depends on: AL3

As a user, I want to pick a tone and have it rise gently so that I am not shocked awake.

- Built-in tones (free-licence files recorded in LICENSES.md) or a file from the phone; preview before saving
- Fade-in 30 s, 1 min or 2 min; optional escalating volume while ringing (A5 and A22 merged)

#### AL6 Snooze and skip next

**5 pts** · Sprint 9 · labels: expansion, alarm, native, mobile · source: A7, A11 · depends on: AL3, AL1

As a user, I want to snooze and to skip just tomorrow's ring so that the alarm fits my day.

- Snooze interval 5/10/15/30 min and count 3/5/unlimited; after the last snooze only Dismiss shows
- Skip next for repeating alarms; resumes afterwards

#### AL7 Permissions, battery and reliability self-check

**5 pts** · Sprint 9 · labels: expansion, alarm, native, mobile · source: A (technical notes) · depends on: AL2

As a user, I want the app to tell me if my phone may block alarms so that I fix it before it matters.

- Check screen: exact-alarm allowed, full-screen intent allowed, notifications allowed, battery optimisation, OEM autostart hint; each with a fix button
- One-time prompt on first alarm; "last scheduled / next fire" diagnostic with a copyable log (no analytics)

#### AL8 Alarm backup and restore

**5 pts** · Sprint 9 · labels: expansion, alarm, backend, mobile · source: A (storage) · depends on: AL4

As a user, I want my alarms to come back after reinstalling so that I do not set them again.

- alarms and alarm_groups tables with RLS (owner only); synced from the phone
- Sign-out cancels all local alarms; sign-in restores them; two devices do not ring twice

#### AL9 Alarm groups

**8 pts** · Sprint 10 · labels: expansion, alarm, mobile · source: A13-A18 · depends on: AL4, AL8

As a user, I want groups such as Work, Prayer and Gym so that I can switch many alarms at once.

- Create, rename, recolour, reorder, delete group (delete asks: delete or ungroup alarms); ungrouped block
- Move via long-press menu; group switch turns all off and restores each alarm's own state
- Group defaults for sound/vibration/snooze; changing them asks to apply to existing

### E13 Alarm: challenges and extras

Epic goal: Dismiss challenges, wake-up check, bedtime reminder and extra missions for the user's own alarms. Partner alarms (C16-C18) were removed by the owner on 2026-12-16.

#### PA1 Dismiss challenges

**8 pts** · Sprint 10 · labels: expansion, alarm, native, mobile · source: C19, A19, A20 · depends on: AL3, X2

As a user, I want a challenge to turn the alarm off so that I do not fall back asleep.

- Math, shake and type-a-phrase challenges, set per alarm; chain of up to 3 (A19/A20 merged)
- Cannot be bypassed by swiping away; an accessible alternative exists (setting) and a safe emergency exit after N minutes
- *Risk:* Exact behaviour under accessibility rules

#### PA2 Wake-up check

**3 pts** · Sprint 10 · labels: expansion, alarm, native · source: A21 · depends on: AL6

As a user, I want the app to ask if I am awake a few minutes after dismissing so that I do not oversleep.

- Second ring if no answer within the set minutes; configurable per alarm

#### PA3 More missions: steps and barcode

**5 pts** · Sprint 16 · labels: expansion, alarm, native · source: A19 · depends on: PA1

As a user, I want to walk some steps or scan a barcode to dismiss so that I truly get up.

- Step count mission (ACTIVITY_RECOGNITION permission asked in context); barcode mission (camera permission)
- *Risk:* Adds camera and activity-recognition permissions to review

#### PA4 Bedtime reminder

**2 pts** · Sprint 10 · labels: expansion, alarm, notifications · source: A23 · depends on: AL4

As a user, I want a reminder to sleep based on my next alarm so that I get enough rest.

- Target sleep length setting; local notification before bedtime

### E14 Plans, lists and calendar

Epic goal: Plans by category with timeline, checklists, budget, templates and one shared calendar. Goal: prepare dates, trips and the wedding in one place.

#### PL1 Plans and categories

**8 pts** · Sprint 12 · labels: expansion, couple-hub, backend, mobile · source: C25, C26, C31 · depends on: MS1

As a couple, I want plans by category so that dates, trips and the wedding each have a place.

- Built-in categories (Date, Travel, Vacation, Wedding, Home) and custom ones; plan has title, category, date or range, time, place text/link, budget, notes, cover photo
- Status Idea, Planned, Done; ideas without a date
- RLS by space; either partner can edit

#### PL2 Plan timeline and step reminders

**5 pts** · Sprint 12 · labels: expansion, couple-hub, notifications, mobile · source: C27 · depends on: PL1, X6

As a couple, I want timed steps inside a plan so that the day runs smoothly.

- Steps sorted by time with place, cost, note; a reminder per step for both partners

#### PL3 Shared lists and plan checklists

**8 pts** · Sprint 12 · labels: expansion, couple-hub, backend, mobile · source: C10, C28 · depends on: PL1

As a couple, I want shared checklists so that we prepare things together.

- One lists/list_items model; a plan checklist is a list attached to a plan; items have assignee, due date, price, link, photo
- Ticking shows who and when; totals of prices; progress bar
- Boundary with habits written in the UI help: habits repeat daily, lists happen once
- *Risk:* Overlap with habits must stay clear

#### PL4 Budget and expenses

**5 pts** · Sprint 13 · labels: expansion, couple-hub, mobile, backend · source: C29, C43 · depends on: PL3

As a couple, I want expected and actual cost per plan so that we stay within budget.

- Expected vs actual per step and item; totals per plan and category; who paid and who owes whom

#### PL5 Templates (including wedding preparation)

**5 pts** · Sprint 13 · labels: expansion, couple-hub, content, mobile · source: C11, C30 · depends on: PL2, PL3

As a couple, I want to start from a template so that we do not begin from empty.

- Templates: date night, weekend trip, beach vacation, wedding preparation, apartment setup; save my own plan as a template
- Template copies steps and checklist
- *Risk:* Content authoring in ar and en

#### PL6 Shared calendar

**5 pts** · Sprint 12 · labels: expansion, couple-hub, mobile · source: C9 · depends on: PL1, CP2

As a couple, I want one calendar of plans and special dates so that we see what is coming.

- Month and agenda views fed from plans and special dates; no separate events table (an event is a plan without steps)
- Reminder per item through the shared job runner

#### PL7 Places by Google Maps link

**3 pts** · Sprint 12 · labels: expansion, couple-hub, mobile · source: C41 · depends on: PL1

As a couple, I want places to open in Google Maps so that we can navigate.

- A place is a name plus a Maps link or coordinates; tapping opens the Maps app; no in-app map or API key

#### PL8 Plan done, trip journal and move to Memories

**3 pts** · Sprint 13 · labels: expansion, couple-hub, media, mobile · source: C31, C45 · depends on: PL1, ME1

As a couple, I want a finished plan to become a memory so that the story is kept.

- Marking Done asks for photos and a short note; per-day journal notes during a trip; the plan appears in the memory timeline

### E15 Memories

Epic goal: Shared album, timeline, On this day and letters. Goal: a private keepsake the two of you build over time.

#### ME1 Shared photo album

**8 pts** · Sprint 13 · labels: expansion, couple-hub, media, mobile, couple-only · source: C12 · depends on: X7

As a couple, I want a private album so that our photos are in one safe place.

- Upload with caption and date; compressed on the phone; private bucket; only the two of us can read
- Grid with shared-element zoom (motion later); delete own photos; counts toward storage budget

#### ME2 Memory timeline and On this day

**5 pts** · Sprint 13 · labels: expansion, couple-hub, mobile · source: C13, C14 · depends on: ME1, PL8, CP4

As a couple, I want a timeline of our story so that we can look back.

- Derived feed (album, done plans, answered questions, letters), scrollable by year and month, no new table
- On this day appears only when there is something to show

#### ME3 Letters (open-when, dated, long-form)

**8 pts** · Sprint 13 · labels: expansion, couple-hub, messages, backend, mobile, couple-only · source: C15, M14 · depends on: X6, MS1

As a partner, I want to write letters my partner opens later so that they have words for the right moment.

- One letters feature: open-when conditions, unlock on a date (through the job runner), or a long-form letter with paper style
- Locked content is not readable by the partner before it unlocks (server-side); writer sees when it was opened
- Merges C15 and M14

#### ME4 Auto-save room photos to the album

**2 pts** · Sprint 16 · labels: expansion, media, mobile · source: M13 · depends on: ME1, SM3

As a partner, I want photos sent in the room to be saved to the album if I choose so that I do not copy them by hand.

- Per-room setting; copies a reference, not a second file

### E16 Widgets

Epic goal: Android home-screen widgets: one shared foundation, then partner status, countdowns and the canvas. Goal: see your partner without opening the app.

#### WG1 Widget foundation

**8 pts** · Sprint 14 · labels: expansion, widget, native, mobile, risk-high · source: C3, C37, P8 · depends on: X2

As a developer, I want one widget stack so that every widget shares updates and rendering.

- Spike and decision between react-native-android-widget (JS widgets, config plugin) and a Kotlin AppWidgetProvider; verified on SDK 58
- Update path: push or foreground refresh writes data, widget redraws; documented limits
- Habit widget MA3-44 (P8) planned on top
- *Risk:* Library compatibility with RN 0.88

#### WG2 Partner status, days together and countdown widgets

**5 pts** · Sprint 14 · labels: expansion, widget, couple-hub, mobile · source: C37 · depends on: WG1, MS5, CP2

As a partner, I want my partner's mood and our next date on my home screen so that I feel connected.

- Widgets for partner status, days together, next countdown; refreshed on change
- Tapping opens the app on the right screen; privacy: no secret content

#### WG3 Canvas: draw and send

**8 pts** · Sprint 14 · labels: expansion, widget, media, mobile · source: C3 · depends on: X7, X2

As a partner, I want to draw a note for my partner so that it appears on their home screen.

- Drawing canvas (Skia) with colours, brush sizes, undo; save history of drawings
- Drawing stored as a compressed image through X7

#### WG4 Canvas widget refresh and replay

**8 pts** · Sprint 14 · labels: expansion, widget, native, notifications, risk-high · source: C3 · depends on: WG1, WG3

As a partner, I want my partner's drawing to appear on my widget within seconds so that it feels instant.

- Push triggers download and widget update; replay animation on first app open; photo can be sent to the widget too
- *Risk:* Background execution limits

### E17 Habits and misbaha extras

Epic goal: Statistics, pause, archive, saved counters, laps, history. Goal: the original habit loop stays the best part of the app.

#### HB1 Habit statistics and heatmap

**8 pts** · Sprint 14 · labels: expansion, mobile, backend · source: H1, P5 · depends on: MA3-41

As a member, I want weekly, monthly and yearly stats so that I see how we are doing.

- Completion rate, best streak, calendar heatmap per habit and per member; merges P5 (MA3-41) history screen
- Computed server-side from checkins (no space_id on checkins: join through habits)

#### HB2 Pause and vacation mode

**5 pts** · Sprint 14 · labels: expansion, mobile, backend · source: H3

As a member, I want to pause a habit or space so that travel or illness does not break the streak.

- Pause a habit or the whole space for a date range; the streak skips paused days; every member sees it
- *Risk:* Changes streak maths; needs tests

#### HB3 Archive habit

**3 pts** · Sprint 14 · labels: expansion, mobile, backend · source: H4

As a member, I want to archive a habit so that its history stays.

- Archived habits leave Today and keep history; restore possible

#### HB4 Misbaha: saved counters, laps, resume and history

**8 pts** · Sprint 16 · labels: expansion, mobile, backend · source: H7, H8, H9 · depends on: X3

As a user, I want free-count dhikr counters with laps and history so that I use the misbaha outside habits.

- List of saved counters with target; laps of 33/100; session time; auto-save on leaving; daily totals history (H7-H9 merged)

#### HB5 Misbaha themes and full-screen mode

**3 pts** · Sprint 16 · labels: expansion, mobile, design · source: H11 · depends on: MO8

As a user, I want bead styles and a large tap mode so that counting feels right.

- Bead styles, colours, large-tap full screen; builds on MO8

### E18 Motion, mood themes and assets

Epic goal: The animation spec delivered in layers: tokens first, then mood themes, Lottie stickers, Skia effects, per-feature motion. Goal: calm, consistent motion that respects reduced-motion and mid-range phones.

#### MO1 Mood theme engine and palettes

**8 pts** · Sprint 8 · labels: expansion, motion, design, mobile · source: DESIGN §2 · depends on: X3, MS5

As a partner, I want the app to take on our mood so that the room feels alive.

- 10 palettes in light and dark added to theme.ts; the existing contrast test must pass for every text pair
- Winning-status rule from DESIGN_AND_ANIMATIONS §2; crossfade over motion.slow; light tint on Today only (decision Q11)
- *Risk:* Contrast-test failures are likely; budget time

#### MO2 Animated status stickers (open-licence emoji and code)

**5 pts** · Sprint 15 · labels: expansion, motion, design · source: DESIGN §2, §7 · depends on: X11, MS5, MS4

As a partner, I want status stickers that move so that they feel expressive.

- 9 + custom emoji frame; plays once then rests on the last frame; static poster when reduced motion is on
- Only visible items animate in a list
- *Risk:* Uses open-licence animated emoji plus our own code-drawn effects (decision Q3); check each licence

#### MO3 Ambient effects (Skia)

**8 pts** · Sprint 15 · labels: expansion, motion, mobile · source: DESIGN §2, §1.3 · depends on: X2, MO1

As a partner, I want gentle background effects so that moods are felt, not only seen.

- Hearts, rain, sparkles, stars, shimmer; at most 60 particles, stop after their duration, pause in background, off with reduced motion
- Frame-rate check on a mid-range phone recorded
- *Risk:* Performance on mid-range Android

#### MO4 Message motion

**5 pts** · Sprint 13 · labels: expansion, motion, messages, mobile · source: DESIGN §3.1 · depends on: X3, SM5

As a partner, I want bubbles, ticks and reactions to move softly so that chat feels polished.

- Bubble spring, tick animation, reaction fan and swipe-to-reply, mirrored for RTL, tap to skip

#### MO5 Send with effect

**8 pts** · Sprint 15 · labels: expansion, motion, messages · source: DESIGN §3.1 · depends on: MS2, MO3, X11

As a partner, I want to send a message with a full-screen effect so that it feels special.

- Long-press send to choose one of 7 effects; plays once when the partner first sees it (decision Q11b); skippable by tap
- *Risk:* Not listed in NEW_FEATURES.md; effects drawn in code with Skia (decision Q3)

#### MO6 Secret envelope seal and dissolve

**8 pts** · Sprint 11 · labels: expansion, motion, messages · source: DESIGN §3.2 · depends on: SM1, X11

As a partner, I want secret messages to feel different so that opening one is an event.

- Envelope with wax seal, press-and-hold to open (with tap-to-confirm alternative), timer ring, Skia dissolve about 600 ms

#### MO7 Habit motion

**8 pts** · Sprint 15 · labels: expansion, motion, mobile, design · source: DESIGN §4 · depends on: X3, X11

As a member, I want a quiet but rewarding check animation so that finishing feels good.

- Check stroke, done-together flip, all-done celebration once per day, streak flame sizes at 7/30/100, smoke on break without shame copy
- Respects the design rule: celebrate milestones, quiet on ordinary taps (DESIGN.md §7)
- *Risk:* Tension with "calm, never a game" brand

#### MO8 Misbaha beads and ring (Skia)

**5 pts** · Sprint 15 · labels: expansion, motion, mobile · source: DESIGN §4 F13 · depends on: X2, X3

As a user, I want beads sliding on a string so that counting feels physical.

- Ripple from touch point, bead on a curved string, ring pulse + heavy haptic every 33, glow and confetti at target

#### MO9 Couple hub motion

**5 pts** · Sprint 16 · labels: expansion, motion, mobile · source: DESIGN §5 · depends on: CP2, ME2, PL1, X3

As a couple, I want countdown flips, polaroid develop and shared-element transitions so that the hub feels crafted.

- Flip-clock days, gold shimmer 7 days before, polaroid develop on On this day, plan card to category transition

#### MO10 Alarm motion

**5 pts** · Sprint 10 · labels: expansion, motion, alarm, mobile · source: DESIGN §6, A15 · depends on: AL3, AL9, X3

As a user, I want the ringing screen and alarm list to move gracefully so that waking up is calm.

- Pulsing ring, lift-away dismiss, domino group toggle, drag-and-drop between groups with lift and bounce

#### MO11 UI sounds and settings switch

**3 pts** · Sprint 15 · labels: expansion, motion, mobile · source: DESIGN §1.3, §7 · depends on: X3, X11

As a user, I want optional soft sounds so that the app can be heard as well as seen.

- 4-6 short free-licence sounds (send, chime, nudge, celebrate); default off; one switch

### E19 Later ideas and live location

Epic goal: Everything valuable but not yet justified: live location, shared pet, quizzes, date ideas, love languages, photo themes, photo stickers. Goal: keep them visible without paying for them now.

#### LC1 Live location (opt-in)

**13 pts** · backlog · labels: expansion, backlog-deferred, privacy, native, couple-only · source: C6 · depends on: X9, X13

As a partner, I want to share my location with my partner when I choose so that we can find each other.

- Foreground-only by default with a persistent notification; latest point only, no history; one-tap stop; never outside the couple space
- Play review of foreground-service-location (and background location if ever added)
- *Risk:* Most sensitive data and strictest Play review; decision Q14: not needed now, stays in the backlog

#### LC2 Shared plant or pet

**8 pts** · backlog · labels: expansion, backlog-deferred, couple-hub · source: C33 · depends on: CP2, MO3

As a couple, I want something that grows when we both show up so that we are rewarded gently.

- Grows from habits, taps and mood; wilts gently, never punishes
- *Risk:* Scope creep; brand tension

#### LC3 Couple games and quizzes

**8 pts** · backlog · labels: expansion, backlog-deferred, couple-hub, content · source: C34 · depends on: CP4

As a couple, I want light quizzes so that we play together.

- This or That, Would You Rather, How well do you know me; answers compared, never scored as a relationship test; built on the daily-question engine
- *Risk:* Content cost

#### LC4 Date ideas library

**3 pts** · backlog · labels: expansion, backlog-deferred, content · source: C35 · depends on: PL1

As a couple, I want date ideas so that we never run out.

- Ideas by budget, place and season; one tap creates a Date plan

#### LC5 Love languages quiz

**5 pts** · backlog · labels: expansion, backlog-deferred, content · source: C39 · depends on: CP4

As a partner, I want suggestions in my partner's love language so that I act in ways they feel.

- Short quiz each; small suggested actions
- *Risk:* Content cost, thin evidence base

#### LC6 Custom app theme from a photo

**5 pts** · backlog · labels: expansion, backlog-deferred, design · source: C36 · depends on: MO1

As a couple, I want a theme from our photo so that the app looks like us.

- Accent colour extracted from a photo, contrast-checked; whole-app theme separate from mood themes
- *Risk:* Conflicts with mood-theme engine

#### LC7 Photo stickers

**8 pts** · backlog · labels: expansion, backlog-deferred, media, native · source: M15 · depends on: MS4, X7

As a partner, I want to turn a photo into a sticker so that I can send something personal.

- Background cut out on the phone with on-device ML; stored as a sticker pack
- *Risk:* Needs an on-device segmentation model

#### LC8 Secret photos and voice

**5 pts** · backlog · labels: expansion, backlog-deferred, messages, privacy · source: M8 · depends on: SM1, SM3, SM4

As a partner, I want secret photo and voice messages so that secrecy covers everything I can send.

- Secret mode for photo and voice using the SM1 state machine and a short-lived storage object
- *Risk:* Media deletion proof is harder than text

#### LC9 Offline plans

**5 pts** · backlog · labels: expansion, backlog-deferred, mobile · source: C44 · depends on: PL1, MA3-43

As a couple, I want to open plans without internet so that a trip works abroad.

- Cached plans readable offline; edits queue and sync

#### LC10 Reservations with attachments

**5 pts** · backlog · labels: expansion, backlog-deferred, media · source: C42 · depends on: PL1, X7

As a couple, I want tickets and bookings saved in a plan so that everything is together.

- Flight, hotel, ticket details with attachments through X7

#### LC11 Sleep sounds

**5 pts** · backlog · labels: expansion, backlog-deferred, alarm, native · source: A24 · depends on: AL5

As a user, I want calm sounds and a sleep timer so that I fall asleep.

- Free-licence rain, white noise, waves; plays with the screen off through a media foreground service
- *Risk:* Another foreground-service type to review

#### LC12 Prayer alarm presets

**5 pts** · backlog · labels: expansion, backlog-deferred, alarm · source: A25 · depends on: AL9

As a user, I want alarms relative to prayer times so that I wake for Fajr.

- Needs prayer times (out of scope in REQUIREMENTS); until then manual times in a Prayer group
- *Risk:* Prayer times are explicitly out of scope today

#### LC13 Weekly couple recap

**5 pts** · backlog · labels: expansion, backlog-deferred, couple-hub · source: H6 · depends on: HB1

As a couple, I want a Friday recap so that we celebrate the week.

- Finished together, longest streak, a highlight; shared via the Android share sheet as an image
- *Risk:* Needs view-shot native module for the image

#### LC14 Check-in notes and photos

**5 pts** · backlog · labels: expansion, backlog-deferred, media · source: H2 · depends on: HB1, X7

As a member, I want a note or photo on a check-in so that a day has context.

- Short note or photo per check-in; browse past days (extends P5)

#### LC15 Free/busy view

**5 pts** · backlog · labels: expansion, backlog-deferred, couple-hub · source: C38 · depends on: PL6

As a couple, I want to mark busy times so that we see when we are both free.

- Busy blocks per partner on the shared calendar
- *Risk:* Overlaps calendar; low evidence of use

#### LC16 Rewards and levels

**5 pts** · backlog · labels: expansion, backlog-deferred, design · source: H5 · depends on: HB1

As a couple, I want points and levels so that effort is acknowledged.

- Cosmetic only; never paid. Recommended: drop unless usage shows a need
- *Risk:* Conflicts with "calm, not a game" brand direction

## 7. Backlog (not scheduled), ordered by value

| # | Story | Points | Why deferred |
| --- | --- | --- | --- |
| 1 | LC8 Secret photos and voice (source M8) | 5 | Needs the secret-message state machine and short-lived media; deletion proof for files is harder than for text. |
| 2 | LC10 Reservations with attachments (source C42) | 5 | Useful for trips; needs attachments and a plans feature that does not exist yet. |
| 3 | LC9 Offline plans (source C44) | 5 | Needs a generic offline cache that is not built; low value until plans are used abroad. |
| 4 | LC13 Weekly couple recap (source H6) | 5 | Needs statistics first and a native image-capture module for the shareable image. |
| 5 | LC14 Check-in notes and photos (source H2) | 5 | Extends the history screen; wait for HB1 and media. |
| 6 | LC4 Date ideas library (source C35) | 3 | Content authoring only; trivial once plans exist. |
| 7 | LC12 Prayer alarm presets (source A25) | 5 | Prayer times are explicitly out of scope in REQUIREMENTS; decide that first. |
| 8 | LC11 Sleep sounds (source A24) | 5 | Adds a second foreground-service type and audio licensing; not needed to wake up. |
| 9 | LC1 Live location (opt-in) (source C6) | 13 | Most sensitive data and strictest Play review; the owner's own rollout puts it last. |
| 10 | LC3 Couple games and quizzes (source C34) | 8 | Content cost; reuses the daily-question engine, so cheap only after CP4. |
| 11 | LC7 Photo stickers (source M15) | 8 | Needs an on-device segmentation model (native, large); novelty over daily value. |
| 12 | LC5 Love languages quiz (source C39) | 5 | Content cost and weak evidence; low priority. |
| 13 | LC6 Custom app theme from a photo (source C36) | 5 | Conflicts with mood themes (two competing theming systems). |
| 14 | LC15 Free/busy view (source C38) | 5 | Overlaps the shared calendar; add only if the couple asks. |
| 15 | LC2 Shared plant or pet (source C33) | 8 | Scope creep; the brand is "calm, not a game". |
| 16 | LC16 Rewards and levels (source H5) | 5 | Conflicts with the design brief (no game mechanics); recommended to drop. |

## 8. Dropped or merged from the source documents (not created in Jira)

| Source item | Decision | Reason |
| --- | --- | --- |
| H10 volume-key counting | Drop | Needs custom Kotlin key handling, hijacks the volume keys, works only with the screen on. Low value for the cost. |
| A19 squat and photo-of-place missions | Drop | Camera pose detection and image matching need on-device ML models; large, unreliable, permission-heavy. |
| A20 combined missions | Merged into PA1 | A chain is a setting of the challenge feature. |
| A22 escalating volume | Merged into AL5 | One volume-behaviour story with A5 fade-in. |
| A21 wake-up check, A23 bedtime reminder | PA2, PA4 in Sprint 10 | Small, optional, built on the snooze logic. |
| C7, C8, C32 countdowns, anniversaries, days together | Merged into CP2 | One `special_dates` model (until/since, yearly or not). |
| C2 mood check-in and M4 status | Merged into MS5 | A mood is a status; the daily log is the history. |
| M5 nudge, C1 thinking of you, P3 nudge | Merged into MS6 | One ping feature, one rate limit, one channel family. |
| C10 shared lists, C28 plan checklist, C11 wedding list | Merged into PL3 + PL5 | One list model; a plan checklist is a list attached to a plan; templates unify C11 and C30. |
| C9 events | Merged into PL6 | An event is a plan without steps; no separate table. |
| C15 open-when letters, M14 love letters | Merged into ME3 | One letters feature with three unlock modes. |
| C13 timeline, C14 on this day | Merged into ME2 | A derived feed over existing tables. |
| C23 room wallpaper | Reduced to SM8 | Reuses the space background (F17). |
| C20 photos and voice, M6 sound | Split into SM3 and SM4 | Different permissions and storage cost. |
| H1 and P5 (MA3-41) | Merged into HB1 | Same screens (history, heatmap). |
| H7, H8, H9 misbaha | Merged into HB4 | One saved-counter model. |
| C3, C37, P8 widgets | Share WG1 | One widget stack, three feature sets. |
| C16, C17, C18 partner alarm, voice-note alarm sound, wake-up confirmation | Removed by the owner (2026-12-16) | Not wanted; this also removes the highest-risk consent and delivery design. C19 dismiss challenges stay for the user's own alarms. |
| C40 map in app, M12 calls | Already removed by the owner | Paid services; keep removed. |
| "Send with effect" (DESIGN §3.1) | New story MO5 | Exists only in the design document; it had no id or acceptance criteria. |

## 9. Owner decisions (2026-12-16)

The questions of the first plan were answered. The full record is in [DECISIONS.md](DECISIONS.md); the effect on this plan is below. Answers marked "default" were accepted as recommended.

| # | Decision | Effect on the plan |
| --- | --- | --- |
| Q1 | Messages for couples only | MS1 enforces `type = couple`; no group chat anywhere in the plan. |
| Q2 | The app goes to the Play Store | New X15 (Play compliance) in Sprint 8; X13 (policy review) gates the alarm; deletion (MA3-150, X12) and the 12-tester closed test become release blockers. Sideload-only assumptions in NEW_FEATURES §0 no longer apply. |
| Q15 | Accept that the server can read messages for now | Stated plainly in the privacy centre and policy; no end-to-end encryption story. |
| Q3 | Do what is possible now, with good modern animation and design | Open-licence assets plus effects drawn in code (Skia, Reanimated); no paid art; X11 licence file still required. |
| Q4 | Stickers like WhatsApp, owned by no one | MS4 uses open-licence emoji stickers (licence checked per pack); user-made photo stickers stay in the backlog (LC7). |
| Q5 | Keep text history; expire voice notes when storage is near full | Retention job in X8/SM4: text kept, old voice notes cleaned at 80 %. |
| Q9 | Unsend limit 15 minutes | MS3 default. |
| Q8 | Scheduled messages: send once by default, with an option to repeat | MS7 is 8 points: one-time by default, optional daily/weekly repeat with caps. |
| Q11 | Default: Room, header and a light tint on Today; effects play once when first seen | MO1 and MO5 as written. |
| Q6, Q12 | Partner alarm removed from the features; other defaults for voice length | The partner-alarm, voice-note alarm sound and wake-up confirmation stories were deleted and the remaining E13 stories renumbered PA1-PA4; epic E13 renamed "Alarm: challenges and extras"; the consent model for partner alarms is no longer needed. Voice notes 2 minutes, clips 10 seconds. |
| Q10 | Default: neutral Egyptian-friendly Arabic plus English | CP4/CP5 as written. |
| Q7 | Separate widgets | WG2-WG4 as separate widgets. |
| Q13 | Owner leaves ordering to the plan ("make what is right") | Plan order kept: dependencies first, then daily-use value. |
| Q14 | Live location: build only what is needed | Not needed now: LC1 stays in the backlog; Play review of location is avoided. |

## 10. Creating this in Jira (for the next step, after approval)

1. Create epics E8-E19 from `jira-import.json` (`type: Epic`). Existing epics E1-E7 stay unchanged.
2. Create stories with `epic`, `points`, `labels`; new labels: `expansion`, `native`, `media`, `privacy`, `messages`, `couple-hub`, `couple-only`, `alarm`, `motion`, `widget`, `content`, `needs-assets`, `needs-decision`, `risk-high`, `technical`, `backlog-deferred`. Existing labels stay (`backend`, `mobile`, `notifications`, `design`).
3. Create sprints 6-16 only when each starts (goals are in section 4); stories listed for a later sprint go to the backlog until then.
4. Link `dependsOn` as "is blocked by". Values starting with `MA3-` are existing issues.
5. Comment on MA3-39 (superseded by MS6), MA3-41 (merged into HB1) and MA3-44 (built on WG1) instead of closing them.
6. Do not create sub-tasks yet.
