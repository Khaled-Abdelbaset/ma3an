# Expansion analysis: new features and animation spec

Last updated: 2026-12-16 · Prepared for: Khaled · Placeholder Jira key: `MA3-151` · Companion: [ROADMAP_PLAN.md](ROADMAP_PLAN.md), [roadmap/jira-import.json](roadmap/jira-import.json)

Reviewed: [NEW_FEATURES.md](NEW_FEATURES.md) and [DESIGN_AND_ANIMATIONS.md](DESIGN_AND_ANIMATIONS.md) against `REQUIREMENTS.md`, `DATABASE.md`, `DESIGN.md`, `I18N.md`, `PLAY_STORE.md`, `README.md`, `package.json`, `app.json`, `eas.json`, the migrations and `src/`, and against Jira (read-only: epics E1-E7, stories MA3-7 to MA3-150).

Statements about platform limits (Supabase free plan, Android permissions, Play policy, library versions) come from the owner's documents and general knowledge and **must be verified at build time**; they are marked *verify*. Nothing here was tested on a device.

> **Update 2026-12-16.** The owner answered the open questions (see [DECISIONS.md](DECISIONS.md)): couples only, **Play Store** release, partner alarms **removed** (C16-C18), stickers from open-licence emoji, scheduled messages with an optional repeat. Parts of this analysis that assume sideload-only distribution (§1.3) or discuss partner-alarm consent and delivery (§1.6, §1.7, §2.1, the PA nodes of the dependency graph) are kept as background and are superseded by that file. Because Play is now the target, the alarm permissions review (X13) and Play compliance (X15) are release gates.

## 0. The ten findings that matter most

| # | Finding | Why it matters | Where |
| --- | --- | --- | --- |
| 1 | **Product identity conflict.** NEW_FEATURES §0 says Ma3an is "a personal app for two people", free, sideloaded, "no Play Store". REQUIREMENTS targets individuals, couples and groups of 10, README and PLAY_STORE.md prepare a Play release, and MA3-46 and MA3-150 exist for it. | Every permission, policy and moderation decision depends on this. Decide first (Q2). | §1.2, §1.3 |
| 2 | **Chat is currently out of scope** in REQUIREMENTS ("Chat or messaging... WhatsApp already covers this"), the Play content rating text says "no user-to-user free-text chat", and the privacy policy lists no messages, photos or voice. | The Messages module reverses a written decision and changes the data-safety form and policy. | §1.2 |
| 3 | **Epic and story ids clash.** The documents propose E7-E25, but E7 exists (MA3-141 Redesign and branding). `M1-M5` already mean milestones in REQUIREMENTS. The Jira structure table lists E20 before E15. | The plan renumbers epics from E8 and uses new id prefixes. | §1.1 |
| 4 | **Secret-message and locked-letter bodies would leak through Realtime.** The existing publication uses replica identity full, so an UPDATE that wipes `body` broadcasts the old body to subscribers. | Put secret and locked content in a separate, unpublished table read only through an RPC. | §1.7 |
| 5 | **The native alarm is the biggest risk** and also hits Play policy: exact alarms and full-screen intents are restricted to "alarm-core" apps, and Ma3an's core function is habits. | A 5-point spike in Sprint 6 proves ringing before 70+ points of alarm work; Q2 decides if Play is even in play. | §1.6 |
| 6 | **Windows build route.** The doc says local builds are unlimited, but `eas build --local` is not supported on Windows. The route is EAS cloud (limited free builds) or `expo prebuild` plus Android Studio. | New native modules (Lottie, Skia, haptics, audio, alarm) force rebuilds; batch them (X2). | §1.5 |
| 7 | **Animation spec is larger than the design system allows today.** DESIGN.md says no bounce on everyday taps, celebrate milestones only, durations 120/200/350/600 ms, "calm, not a game". The spec has bouncy springs on checkmarks, a flip on every done-together, 150/250/450 ms tokens, points and levels (H5). | Reconcile in one tokens file (X3); drop H5; scale MO7 down to match the brand. | §1.8 |
| 8 | **Many features are duplicates.** Countdowns, anniversaries and days-together; mood and status; three nudges; events and plans; lists and plan checklists; two letter features. | About 30 of the owner's 94 ids merge into shared stories (see the merge table in ROADMAP_PLAN §8); fewer tables, less UI. | §1.9 |
| 9 | **Blur is not security.** The daily question "blurs" the partner's answer; secret messages hide content. Only the server may withhold the text. | RPC returns the partner's answer only after both answered. | §1.7 |
| 10 | **The free tier is enough for text, tight for media.** 1 GB holds roughly 3,000 compressed photos or about 2,000 two-minute voice notes, shared; there is no image transformation, no automatic backup and the project pauses after a week idle. | Storage budget screen, thumbnails made on the phone, retention for voice notes, a keep-alive and a manual backup routine. | §1.4 |

## 1. Gap and conflict review

### 1.1 Ids, numbering and structure

| Issue | Detail | Resolution in the plan |
| --- | --- | --- |
| Epic numbers E7-E25 | E7 is "Redesign and branding" (MA3-141); the doc's table also lists E20-E25 before E15-E19 and mixes phases | New epics E8-E19, grouped by delivery, not by the doc's phase |
| `M` prefix | `M1-M5` are milestones in REQUIREMENTS § Milestones; the doc says it avoids clashes with F and P only | Owner ids kept in each story's *Source*; Jira ids use new prefixes (`MS`, `SM`, ...) |
| `P` ids | The doc adds P1-P10 to phase 2 by reference; those exist as MA3-37 to MA3-46 | Referenced as dependencies, never recreated |
| `T`, `R`, `F22` | T1-T5 (technical), R1-R8 (redesign), F22 (MA3-150) already exist | New technical prefix is `X` |
| Gaps in numbering | C40 and M12 were removed (paid services) but later ids were not renumbered; §3.6 sits after §3.7 | Cosmetic; documented in the merge table |
| Phase table vs Jira table | §5 puts C32 and C36 in Phase 3 but the Jira table puts them in a late epic (E25) | Plan follows value and dependency, not either table |
| Missing items | "Send with effect" (DESIGN §3.1) has no id or acceptance criteria; the doc lists 8 statuses in M4 and 9 in DESIGN §2 (adds بحبك) | New story MO5 with proposed AC; status list fixed at 9 plus custom |
| Mislabel | DESIGN §2 labels متضايق as "angry"; it means upset or fed up | Keep the Arabic word; rename the English label to "upset" |

### 1.2 Conflicts with `REQUIREMENTS.md`

| REQUIREMENTS says | New documents say | Impact | Recommendation |
| --- | --- | --- | --- |
| Out of scope: chat or messaging | Messages module (M1-M11, C20-C24) | Scope reversal; policy, content rating and data-safety changes | Amend REQUIREMENTS in X1 once Q1 is answered |
| Out of scope: prayer times | A25 prayer alarm presets | Depends on a feature that is excluded | Backlog (LC12) |
| Privacy: "Only name, email, spaces, habits and counts are stored; no analytics" | Messages, photos, voice, location, moods, letters, widgets | The statement becomes false | Rewrite the row; keep "no analytics" (see §2.8) |
| Distribution: APK; Play is phase 2 | "No Play Store account needed" | Contradiction with MA3-46 and PLAY_STORE.md | Q2; plan treats Play as optional |
| Out of scope: payments or ads | "No artificial limits, no paid tier" | Consistent | None |
| Spaces: couple has exactly 2 members | Features say "couple space" | Consistent; groups have no Messages/Couple hub | Make this explicit per feature (§3) |
| Offline: "needs a connection to save; queue is phase 2" (P7) | Alarms work offline; plans offline (C44); messages implied | Alarms are local-first, which is new; others still need P7 | Alarm local store in AL2; message outbox in MS8 on top of MA3-43 |
| "A day is the phone's local calendar day" (CLAUDE.md) | Daily question, daily mood, "once a day" counts | Two phones in two time zones disagree on "today" | Define the couple's day as each viewer's own local day for display; the question for "day N" is keyed by a server date for the couple (decide in CP4) |
| "Done together is derived, never stored" | Weekly recap, rewards, statistics | Statistics must also be derived | HB1 computes from check-ins; no stored "together" flag |
| Only RPCs write `checkins` | New features write many tables | Pattern should extend, not be bypassed | Every new write that needs a rule goes through an RPC (messages, pings, partner alarms, secrets) |

### 1.3 The "everything free, sideloaded, no Play Store" rule versus Play

| Topic | Owner doc | Existing project | Analysis |
| --- | --- | --- | --- |
| Play fee | "One-time developer fee" excluded | PLAY_STORE.md step 1 | Not a recurring cost; the rule is a preference, not a technical limit |
| 12 testers, 14 days | Not mentioned | PLAY_STORE.md step 6 | Applies to new personal accounts; the planned 2-week test does not meet "12 testers" with two phones; plan for recruiting testers if Play stays |
| Account deletion | Not mentioned | MA3-150 (F22) not built | Mandatory for Play; the expansion adds data (messages, media, alarms); X12 extends it |
| Alarm permissions | "Verify the current rules" | n/a | `USE_EXACT_ALARM` is for apps whose core function is alarms or calendar; `SCHEDULE_EXACT_ALARM` is user-granted on recent Android; `USE_FULL_SCREEN_INTENT` needs a Play declaration and is restricted outside calling and alarm apps (*verify*). Ma3an's main function is habits |
| Foreground services | Not mentioned | n/a | Since Android 14 each foreground service needs a declared type; alarm sound and location each need a type and a Play declaration (*verify*) |
| Background location | "Review" | n/a | Avoid it. Foreground-only sharing with a visible notification is far easier; background location needs a justification video and review |
| UGC policy | Not mentioned | Content rating says no chat | A messaging app with photos is user-generated content; Play expects a way to report or block. In a private 2-person room, "leave the space" may satisfy it, but this is unverified |
| Data safety form | Not mentioned | PLAY_STORE.md table | Must add messages, photos, audio, user content; stays "not sold, no analytics" |
| Content rating | Not mentioned | "Everyone, no chat" | Needs re-answering for chat and UGC |

**Recommendation.** Keep one codebase and decide per Q2. If sideload-first: the expansion can use the alarm and full-screen permissions without policy risk; Play becomes a later build that may need those features disabled behind a build flag. If Play-first: build the Play-compatible subset first (no exact-alarm-as-core claim, no background location) and expect the alarm to be rejected or limited. X13 turns this into a written decision before Sprint 9.

### 1.4 Free-tier limits versus the features

Numbers are from the owner's table and general knowledge; *verify* each before relying on it.

| Limit | Feature pressure | Estimate | Mitigation |
| --- | --- | --- | --- |
| Database 500 MB | Messages, statuses, answers, plans, lists, alarms | Text: 2 people at 150 messages a day is about 25 MB a year (rows plus indexes); plans and lists are small | Fine. Add a DB-size query (X14); never store media in the database |
| Storage 1 GB | Photos (C12, C20), voice notes (C20), canvas drawings (C3), partner voice alarms, space backgrounds | One compressed photo (300 KB) plus thumbnail (30 KB) means about 3,000 photos; a 2-minute voice note at about 32 kbps is about 0.5 MB, so about 2,000 notes; they share the gigabyte. At 5 photos and 2 voice notes a day, the budget lasts about a year | Compress on the phone (X7), hard size caps in the storage policy, storage screen with an 80 % warning (X8), expire voice notes after 30 days when near the limit (Q5) |
| No image transformation (a paid feature, *verify*) | Thumbnails for grids | Without it, a 100-photo album downloads full-size files | Upload a thumbnail with each photo |
| Egress 5 GB a month | Album browsing, voice playback | 5 GB is about 15,000 full photo views; signed URLs change on every call, which defeats image caches | Cache by storage path (`expo-image` cache key), not by URL |
| Project pauses after 1 week idle | Holidays, a phone lost for a week | Realistic for a two-person app | Weekly keep-alive and a documented restore (X14) |
| No point-in-time backup or downloadable backup on the free plan (*verify*) | Letters, photos, memories are irreplaceable | Losing the project loses the couple's memories | Manual `supabase db dump` plus a storage export on a schedule; "Export my data" in X12 |
| Edge Functions about 500,000 calls a month, short CPU time (*verify*) | `pg_cron` every minute | 43,200 calls a month if it always calls the function | Cron checks a due-queue in SQL and calls the function only when something is due (X6); or use `pg_net` straight from SQL |
| `pg_cron` and `pg_net` | Scheduled messages, letters, secret wipe, reminders | Both exist as Supabase extensions, including on the free plan (*verify*) | X6 verifies in Sprint 7; if unavailable, an external scheduler (for example a GitHub Actions cron calling the Edge Function) is the fallback, since the doc forbids depending on the sender's phone |
| Realtime about 2 million messages a month and 200 connections (*verify*) | Typing, presence, many channels | Two users are far below it; per-keystroke typing events would not be | Typing and presence on Broadcast, throttled to one event per 3 seconds (SM6) |
| FCM and Expo push free | Pings, messages, reminders | Trivial volume for two users | Rate limits are for abuse and annoyance, not cost |

The existing app also has a Realtime bug seen in the Metro log supplied with this task: `cannot add postgres_changes callbacks for realtime:spaces-list after subscribe()` in `src/features/spaces/api.ts`. A channel name is reused after subscribing. With a Room, statuses and pings the number of channels grows, so the subscribe helper must be fixed and made reusable (one channel per space, with unique names) before MS1.

### 1.5 Tooling and the animation libraries

| Library (spec §1.1) | In the project now | Native? | Cost and risk on SDK 58 / RN 0.88 |
| --- | --- | --- | --- |
| `react-native-reanimated` 4.7.1, `react-native-worklets` 0.13.0, `react-native-gesture-handler` 3.3 | In `package.json` (Expo template) but **imported nowhere in `src/`**; existing motion uses React Native `Animated` (`use-pop.ts`, `check-button.tsx`, `skeleton.tsx`) | Yes, but likely already compiled into the dev build | *Verify* the installed dev build contains them. Reanimated 4 needs the New Architecture (SDK 58 default). `app.json` enables the React Compiler; mutating shared values (`.value =`) needs care with the compiler's lint rules |
| `lottie-react-native` | No | Yes | New dev build. Many animated stickers in a chat list are heavy: animate only visible items, play once, rest on a poster frame |
| `@shopify/react-native-skia` | No | Yes | New dev build; adds several MB to the APK (*verify*); version must match Reanimated 4 and RN 0.88. Also the natural fit for the drawing canvas (C3), the misbaha beads and `ProgressRing` (today built from Views because `react-native-svg` is not installed) |
| `expo-haptics` | No (DESIGN.md §7: "not in the current dev build"; misbaha uses `Vibration`) | Yes | New dev build; replaces `Vibration` for taps. Notification vibration remains channel-based |
| `expo-audio` | No | Yes | New dev build; recording permission; audio focus with alarms |
| Others the features imply | No | Yes | `expo-screen-capture` (FLAG_SECURE, M10), `expo-task-manager` (data pushes), `expo-sensors` (shake, steps, A19, C19), `expo-camera` (barcode), a widget library (C3, C37, P8), a Kotlin local module (alarm) |

Build route and cost:

- Each new native module needs a new development build. **Batch them in one build (X2)** and avoid adding native modules one story at a time.
- EAS cloud builds on the free plan are limited each month (*verify*); `eas build --local` does not run on Windows. Alternatives: `npx expo prebuild` then Android Studio and Gradle (the project then needs a committed or regenerated `android/` folder), or WSL. The owner's doc assumes unlimited local builds; this should be confirmed on the actual machine in X2.
- A Kotlin alarm module is best written as a **local Expo module** (`npx create-expo-module --local`) plus a config plugin for the manifest, not a hand-edited `android/` folder, so `expo prebuild` stays reproducible.
- Widgets: `react-native-android-widget` (JS-rendered widgets with a config plugin) may avoid Kotlin, but compatibility with RN 0.88 is unverified (spike WG1). A hand-written `AppWidgetProvider` is the fallback.
- **Performance on mid-range phones.** The spec's cap of 60 particles and "pause in background" are right. Add: one animated Skia canvas at a time; no Lottie in long lists (poster frame instead); a test on a low-end device or emulator with throttled CPU; a frame-rate note per effect in the PR. Skia blur for the secret-message reveal is expensive on weak GPUs; fall back to a dark overlay.
- **RTL.** `translateX` is not mirrored by React Native. All direction-based motion needs a helper (X3). DESIGN §3.1 says received bubbles slide in "from the left" and the motion rules say messages slide from the right for the sender; in Arabic RTL these must be written as start/end, not left/right (consistent with `docs/I18N.md`).
- **Reduced motion.** `use-reduced-motion.ts` already exists; the new tokens must go through it.

### 1.6 The native alarm: risks

| Risk | Detail | Mitigation |
| --- | --- | --- |
| Exact alarms | `setAlarmClock` needs the exact-alarm permission on recent Android; on Android 14 `SCHEDULE_EXACT_ALARM` is denied by default for new installs (*verify*) | Permission flow and a self-check screen (AL7); detect and explain |
| Full-screen intent | Restricted on Android 14+ for non-alarm apps; the user can revoke it | Fall back to a high-priority notification with sound; detect with `canUseFullScreenIntent` |
| Doze and OEM killers | Samsung, Xiaomi, Huawei delay or kill background work; `setAlarmClock` is the most reliable call but not immune | Battery-optimisation exemption prompt, OEM autostart hint, and a device matrix in X10 |
| Boot and time changes | Alarms vanish after reboot, time-zone change, manual clock change, app update | `BOOT_COMPLETED`, `TIMEZONE_CHANGED`, `TIME_SET`, `MY_PACKAGE_REPLACED` receivers; store the wall-clock rule, not an epoch |
| Foreground service | Alarm sound needs a foreground service with a declared type; background start is restricted | Start from the alarm broadcast (allowed for exact alarms); declare the type |
| Audio | Alarm stream volume is system-wide: setting it per alarm changes the user's alarm volume; DND can mute alarms in some modes; stream at volume 0 rings silently | Restore the volume afterwards; warn if the alarm volume is 0; support "Alarms only" |
| Two devices, one account | Backup to the account (A storage note) could ring on both phones | One scheduling device per user (device id), or schedule only on the device that created it until moved |
| Sign-out | A signed-out shared phone must not keep ringing another person's alarms | Sign-out cancels all (AL8) |
| Accessibility | "Dismiss needs a swipe, not a tap" (A8) is hard with TalkBack or motor limits | Keep the swipe, add an accessible alternative control and a setting |
| Partner alarms | A data push must schedule an alarm; data messages are delayed under Doze and when the app is force-stopped | High-priority FCM, fetch on app open, visible notification fallback, delivery log (PA2); tell the setter that delivery is best-effort |

### 1.7 Privacy and security

| Topic | Gap in the documents | Recommendation |
| --- | --- | --- |
| **Server can read everything** | The doc promises "secret" but the owner's database holds plaintext; no end-to-end encryption | Say this honestly in the privacy centre and policy (Q15). End-to-end encryption is out of scope for the free-tier solo project; revisit only if Ma3an is shared beyond the two of you |
| Secret body in Realtime | `messages` is in a publication with replica identity full; a wipe UPDATE would broadcast the old body | Store secret bodies in a separate table (`secret_payloads`) that is not in the publication and is readable only through the open RPC (SM1). Same for locked letters (ME3) |
| Open-RPC crash | RPC returns the body once; if the app dies before showing it, the message is lost | State machine with an "opened" marker, and a visible "could not display" state; document that it is lost by design |
| Push preview | M10 forbids preview for secrets only | Setting to hide text in every message push; secret and locked content never in a payload |
| Android backup and cache | Cached images, drafts, and `adb backup` can keep secrets | Exclude secret screens from backup and the recent-apps thumbnail (FLAG_SECURE also covers this); never cache secret bodies |
| Screenshots | FLAG_SECURE blocks capture on that window; another phone can still photograph it | Say so in the UI (the doc does) |
| Read receipts and presence | Ticks, typing and "in the room" reveal behaviour | Per-user switches in the privacy centre (X9), default private |
| Live location | Sensitive; "latest point only" is good | Foreground-only, visible indicator, one-tap stop, server-side expiry of the last point; backlog until reviewed (LC1) |
| Partner alarms | A partner could wake someone at 3 a.m. repeatedly; or an account takeover could ring a phone | Consent flag checked on the server, quiet hours, daily cap, "mute for N days", audit log, delivery log; **the consent decision must be enforced in the RPC, not in the client** (X9, PA1) |
| Consent evidence | Doc puts the flag in `profiles` | Add `consent_log` (who, what, when) for support and disputes |
| Blur as protection | DESIGN §5 blurs the unanswered daily question | Blur is decoration; the server must not send the text (CP4) |
| Retention and breakup | Not addressed | Define what happens to shared photos, letters and messages when one partner deletes their account or leaves (X12). Offer "export my data" |
| Moderation and abuse | Nothing | A private two-person room needs no moderation queue. It does need: server-side rate limits (nudges, pings, partner alarms), block-by-leaving, and no public discovery |
| Invite code and a third party | Couple spaces are capped at 2 members | Room RLS must also check `type = 'couple'` so a future group does not inherit the room |
| Secrets in files | Hooks block `.env`, keys | New Edge Functions need Vault for the service key (X6); keep out of git |

### 1.8 Design system conflicts

| Existing (`DESIGN.md`) | New spec | Resolution |
| --- | --- | --- |
| "Calm, warm, trustworthy... not a game: celebrate gently, never shame" | Hearts, rain, shakes, flame growth, rewards and levels (H5), virtual pet (C33) | Keep mood effects inside the Room and as opt-in; drop H5 and defer C33; celebrate only milestones on habits |
| Durations 120 / 200 / 350 / 600 ms; ease-out, **no bounce on everyday taps** | `motion.fast/base/slow` = 150 / 250 / 450 ms; `spring.bouncy` for checkmarks and reactions | One tokens file (X3): map the old values to the new names; bounce only for stickers and reactions, not for habit checks |
| Celebrate milestones only (first time all done, streak 7/30/100) | "All habits done": full-screen celebration once a day; flip on every done-together | Once-a-day celebration only for the first all-done of the day; the flip is a short card transition, not a full effect (MO7) |
| Streak break: "start again together" tone | Flame becomes smoke | Acceptable if the copy stays kind; no sound |
| `expo-haptics` not installed; `Vibration` used | `haptic.tap/success/heavy` | X2 installs it; X3 migrates the misbaha |
| Colours tokens with WCAG AA tests in `theme.test.ts` | 10 mood palettes in light and dark | Add them to `theme.ts`; the existing contrast test enforces AA. Expect failures on yellow, orange and pastel tints; budget time (MO1) |
| `ProgressRing` built from Views | Rings that "close clockwise", glowing rings | Rebuild with Skia once available (MO7/MO8) |
| Icons: MaterialCommunityIcons only | Lottie stickers, emoji | Stickers are content, not icons; fine |
| Fonts: IBM Plex Sans Arabic | Handwritten letters, paper styles (M14) | Pick one free-licence handwriting font via the licence file; do not load many fonts |
| Space background (F17) | Room wallpaper (C23), app skins (C36), mood themes | One theming stack: space background for the room wallpaper, mood tint on top; C36 deferred |

### 1.9 Duplicate concepts

| Overlap | Owner ids | Merge into | Why |
| --- | --- | --- | --- |
| Countdown, anniversary, days together | C7, C8, C32 | One `special_dates` table: date, repeat none or yearly, direction until or since, reminder offsets | Same data, three UIs. One reminder path |
| Mood check-in vs status | C2, M4 | `statuses` plus a log; a status set today is today's mood | Two selectors for the same feeling confuse |
| Nudge, thinking of you, remind | M5, C1, P3 (MA3-39) | One ping feature with kinds | One rate limit, one channel family, one history |
| Events vs plans | C9, C25-C26 | An event is a plan without steps | One table and one editor |
| Shared lists vs habits | C10 vs F9-F18 | Keep both, and say it in the UI: habits repeat daily; lists happen once | The risk is a user making a "list" of daily items. Do not add recurrence to lists |
| List vs plan checklist vs wedding list | C10, C11, C28 | One `lists` model; a plan checklist is a list attached to a plan; templates are copies | Avoid three checklist UIs |
| Letters | C15, M14 | One letters feature with unlock modes (condition, date, none) | Same locked-content problem |
| Daily question, journal, quizzes | C4, C13, C34 | Question engine; the journal is the history; quizzes (later) reuse it | One content format |
| Photos | C12, C20, M13, C3 | One media table and bucket; album, room and canvas reference it | One storage policy and one cleanup job |
| History and statistics | H1, H2, P5 (MA3-41) | HB1 (and LC14 for notes/photos) | Same screen |
| Misbaha extras | H7-H9, H11 | HB4, HB5 | One saved-counter model |
| Widgets | C3, C37, P8 (MA3-44) | WG1 foundation, three feature sets | One stack |
| Themes | H5 unlocks, C36, mood themes | Mood themes (MO1); drop H5; defer C36 | Competing systems |
| Scheduled delivery | M7, C15 date unlock, C7-C8 reminders, secret wipe | One job framework (X6) | One due-queue pattern |

### 1.10 Data model

Existing facts to respect: all tables have RLS; `checkins` has **no `space_id`**, so Realtime cannot filter it by space (documented in `DATABASE.md`); helper functions live in the `private` schema; writes go through `security definer` RPCs with `set search_path = ''`; migrations only.

| New data (doc names) | Proposed shape | Keyed by | RLS and notes |
| --- | --- | --- | --- |
| `messages` | Metadata and non-secret body; `kind`, `secret_mode`, `deliver_at`, `deleted_at`, `client_id` | `space_id` | Member of a couple space; send only through RPC; soft delete (Realtime does not filter DELETE events) |
| `secret_payloads` (new) | Body of secret messages | `message_id` | **Not in the publication**; read by RPC only |
| `statuses` plus `status_log` (merge `moods`) | Current status and history | `space_id`, `user_id` | Own writes; partner reads |
| `pings` (new) | kind, sender, time | `space_id` | Write through RPC (rate limit); count per day |
| `reactions` (new) | target_type, target_id, emoji | `space_id` | One row per user per target |
| `special_dates` (merge `countdowns`) | See §1.9 | `space_id` | Either partner edits |
| `daily_questions`, `answers` | Bank is content; answers per user and question | `space_id` | **Answer readable by the partner only after both answered** (policy or RPC) |
| `plans`, `plan_steps`, `lists`, `list_items`, `plan_categories`, `plan_templates` (merge `events`, `plan_items`) | See PL1-PL5 | `space_id` | Standard member RLS |
| `media` (new) | path, kind, size, owner, linked entity | `space_id` | Storage RLS by `{space_id}/` path prefix; cleanup job |
| `album_photos`, `memories` | Thin rows over `media`; timeline is a view | `space_id` | Delete cascades to storage |
| `letters`, `letter_bodies` (new) | Metadata plus locked body, as with secrets | `space_id` | Body unreadable until unlock |
| `alarm_groups`, `alarms` | Per-user, not per-space | `user_id` | Owner only; `device_id` to avoid double ringing |
| `partner_alarms` | alarm for another user; status; delivery log | `space_id`, `target_user_id` | Created only through an RPC that checks consent, quiet hours, cap |
| `locations` | Latest point only | `space_id`, `user_id` | Expiry; owner writes, partner reads; backlog |
| `consent_log`, `consent` flags | Who, what, when | `user_id` | Append-only |
| `push_tokens` (existing) | Add device id and channel version if needed | `user_id` | Already holds `language`, good for server-composed pushes |

Realtime: one channel per space with several `postgres_changes` filters on `space_id`; Broadcast and Presence for typing. Do not publish `secret_payloads`, `letter_bodies`, `locations` history, or large tables that do not need live updates. Each published table with replica identity full adds write cost and leaks old rows on update: use default replica identity for the new tables unless the old row is needed.

### 1.11 Internal inconsistencies in the owner's documents

- A8 requires a swipe to dismiss; accessibility and 48 dp targets need an alternative (see §2.1).
- A1 acceptance says "in silent mode", but alarm behaviour depends on the alarm stream and Do Not Disturb, not the ringer switch.
- M8 "no special permissions needed" and M10 "screenshots blocked": `FLAG_SECURE` needs no permission; correct.
- M7 says the server sends at the time; C15 date-unlock and C7 reminders need the same job but are specified separately.
- C16 "partner must allow once" versus §6 "should the partner approve each one": undecided (Q12).
- C22 asks for "typing and presence" with private mode, but M2 ticks (read receipts) have no private mode.
- C3 says the widget updates "within seconds"; Android widgets update on a schedule or when the app triggers them, and the app may be killed; seconds is a goal, not a guarantee.
- C26 cover photo, C12 album, C3 canvas, C20 all say "private bucket" but no policy for size, count or deletion exists.
- DESIGN §2: "most recent status wins for both" can let one partner's status theme the other's screen; make the tint obvious and let each partner turn the tinting of their own screen off (accessibility, taste).
- DESIGN §8 asks questions already answered by the doc itself (send effects "proposed" first-seen); recorded as Q11.

## 2. Enhancements

### 2.1 Acceptance criteria that are missing, vague or contradictory

| ID | Problem | Add or change |
| --- | --- | --- |
| A1 | "Rings at the exact minute" with no tolerance or test | Within 5 seconds on the device matrix; a self-check screen; list the tested phones |
| A2 | "in 7 h 20 m" in Arabic | Plural-aware strings in both languages (i18n plurals exist) |
| A4 | Volume per alarm vs a system-wide stream | Restore the previous alarm volume after dismissing; warn if it is 0 |
| A8 | Swipe-only dismiss | Add an accessible control and a "gentle dismiss after N minutes" safety exit for challenges |
| A9 | Delete one or many | Undo toast instead of only a confirmation |
| A16 | Group toggle remembers states | Define what a new alarm added to a switched-off group does |
| M2 | Ticks and push | Offline outbox (MS8), idempotent send with a client id, ordering, what a failed send looks like |
| M4 | Expiry and "most recent wins" | Define time zones (expiry in UTC), what happens when both are active, and a manual "clear status" |
| M7 | "Sender can edit until then" | Define the cut-off (last minute), time zone of the sender at creation, and what if the partner left |
| M8-M10 | Opening on two devices, app killed mid-view, notifications while locked | State machine tests (SM1); one open per recipient; log "could not display" |
| M11 | "Time limit" unspecified | Q9, enforced on the server |
| C2 | Mood once a day | Local day vs server day (§1.2) |
| C3 | Widget "within seconds" | State the actual refresh path and its failure mode |
| C4 | Answers unlock when both answered | Server gate; handle one partner never answering (expire after N days) |
| C6 | Opt-in | Per-session expiry ("share for 1 hour") instead of open-ended sharing |
| C12 | Photo upload | Max count and size, deletion by owner, who owns a photo after a breakup |
| C15 | Letters | Draft saving, edit before sending, what "opened" shows, deleted writer account |
| C16-C18 | Partner alarms | Consent, quiet hours, cap, delivery log, failure notice to the setter |
| C19 | Challenges | Emergency exit, accessibility alternative |
| C25 | Delete category asks where plans go | Plus undo and archive |
| C30 | Templates | Content in both languages |
| H3 | Pause keeps the streak | Rules for per-member pause in a shared streak |

### 2.2 What to merge, split, rename, defer or drop

| Action | Items | Reason, cost and benefit |
| --- | --- | --- |
| **Merge** | See §1.9 | Fewer tables and screens; lower test surface; one place for rate limits |
| **Split** | A1 into AL2 (scheduling) and AL3 (ringing); M6/C20 into SM3 photos and SM4 sounds and voice; C3 into WG3 (draw) and WG4 (widget refresh); X-prefixed foundations out of feature stories | Each part can be estimated and verified alone; foundations are reusable |
| **Rename** | "Messages" to "the Room" in the UI; M4 "status" to "feeling" in English; متضايق English label | Plain wording; honest translations |
| **Defer** | C33 pet, C34 games, C35 date ideas, C36 photo theme, C38 free/busy, C39 love languages, M15 photo stickers, A24 sleep sounds, A25 prayer presets, C6 live location, C42, C44, H2, H6 | High content or native cost, weak evidence, or policy risk. They are listed in the backlog with reasons (ROADMAP_PLAN §7) |
| **Drop** | H10 volume-key counting, A19 squat/photo missions, H5 rewards and levels | Custom native key handling, ML models, and conflict with the brand |
| **Enrich** | Alarm reliability self-check (AL7), consent log (X9), storage budget (X8), export my data (X12), diagnostic log without analytics, per-session location sharing, undo on destructive actions | Cheap, and they prevent the failures most likely to hurt trust |
| **Add (new stories)** | X1 decisions, X4 spike, X5 channels, X6 jobs, X10 test strategy, X11 asset licences, X13 Play review, X14 backup and keep-alive, MO5 send effects (given an id) | Required by the analysis above |

### 2.3 Accessibility

- TalkBack labels on every icon-only control; messages announced as they arrive (polite live region); the ringing screen announces time and label.
- Press-and-hold to open a secret message (DESIGN §3.2) and swipe-to-dismiss need tap alternatives.
- Touch targets stay 48 dp (the existing `MinTarget`); text stays readable at the largest font setting; status is never colour-only (the status chip carries text and icon).
- Mood palettes must pass the existing WCAG AA contrast test (MO1).
- Reduced motion: every effect has a fade or poster-frame fallback; particles off; nothing flashes more than three times a second.
- Haptics and sound switches in settings (X3); sound off by default for UI effects, as the spec says.

### 2.4 Internationalisation

- Every new string exists in `ar.ts` and `en.ts`; the parity test keeps it so. Plural keys for counts ("بعد ٣ أيام").
- Sticker and status names, template content, the question bank and notification texts exist in both languages. Server-composed pushes use the receiver's `push_tokens.language` (already stored).
- **Egyptian versus standard Arabic**: UI is standard; the owner's examples are Egyptian ("إيه أكتر يوم مبسوط فيه معايا؟", "صحيت", "بفكر فيك"). Recommendation (Q10): short, neutral Egyptian-friendly phrasing for playful content (questions, stickers, pings) and standard Arabic for settings and errors; store the question id and render in the viewer's own language, never a stored translation.
- Two partners may use different app languages: a message is stored as written; only system text is translated per viewer.
- Dates: `formatClockTime` and `formatNumber` follow the language; countdowns need plural-aware day strings; the week starts on Saturday in the alarm repeat picker.
- `app.json` has an English-only `photosPermission` string; permission rationale strings for microphone, camera, exact alarm and notification need both languages.

### 2.5 Offline behaviour

| Area | Behaviour |
| --- | --- |
| Alarms | Local-first: ring and edit with no network; sync later |
| Messages | Outbox with client ids; pending shown with a clock; no duplicates (MS8, builds on MA3-43) |
| Photos, voice | Upload queue with retry; failed uploads keep the draft |
| Plans, lists | Read cached copy; edits queued (LC9 backlog); until then read-only offline |
| Secret and locked content | Never available offline |
| Widgets | Show last data with a "last updated" time |

### 2.6 Notification channels

Android channels are immutable once created (sound, vibration and importance cannot change afterwards, *verify*) and custom sounds must be bundled at build time. The current app has a single `default` channel (`app.json` plugin). X5 therefore defines a **versioned registry** (`messages_v1`, `ping_thinking_v1`, `ping_nudge_soft_v1`, `ping_nudge_long_v1`, `countdown_v1`, `mood_v1`, `partner_alarm_v1`, `habit_v1` ...) capped at about 12, because each channel appears in the phone's settings. Per-category mute and quiet hours extend MA3-38 (P2). Mood haptics from DESIGN §2 (two soft beats, long soft vibration) are only possible as a **channel vibration pattern** when the app is closed; they need their own channels, which multiplies the count, so Release A ships three patterns only.

### 2.7 Rate limits and abuse

Rate limits live in RPCs, not in the client, with counters per user and window: pings (for example 5 a minute, 30 a day), partner alarms (daily cap, quiet hours), reactions, uploads (size and daily count), scheduled messages (maximum pending). Edge Functions verify the JWT. Errors use the project's typed-error style (`not_authenticated`, `rate_limited`).

### 2.8 Backup, restore, retention and analytics-free policy

- **Backup:** weekly manual dump and a storage export (X14), and "Export my data" for each user (X12). *Verify* what the free plan provides.
- **Restore rehearsal** once, before real memories exist.
- **Retention:** text kept; voice notes optionally expire (Q5); secrets wiped on view or timer; locked letters kept.
- **Analytics-free:** no analytics SDK, no crash-reporting SDK (consistent with REQUIREMENTS and the Data safety form). Diagnostics for native problems stay on the device (AL7 log, copyable by the user). Usage counts for rate limiting are not analytics but must be described in the policy.

## 3. Couple-only versus groups

| Feature family | Couple | Group (3-10) | Personal | Note |
| --- | --- | --- | --- | --- |
| Habits, misbaha, streaks, reminders (existing) | Yes | Yes | Yes | Unchanged |
| Statistics, pause, archive (H1-H4) | Yes | Yes | Yes | Useful everywhere |
| Misbaha extras (H7-H11) | Yes | Yes | Yes | Personal feature; not tied to a space |
| Habit-finished push (P1), per-space notification settings (P2) | Yes | Yes | n/a | Existing backlog |
| Room messages | Yes | Decide (Q1); default no | No | Model with `space_id`; a group chat needs moderation, unread counts and mute |
| Status, pings, reactions | Yes | Reactions and habit reminders could work for groups | No | Reactions are the only part worth sharing with groups |
| Special dates, daily question, mood, letters | Yes | No | No | Written for exactly two |
| Plans, lists, calendar | Yes | Possible later (trips with friends) | Personal plans possible | Start couple-only; keep `space_id` |
| Album, timeline, On this day | Yes | No | No | Private pair memories |
| Live location | Yes | No (policy risk) | No | Strictly opt-in |
| Alarm module and groups | n/a: per user | n/a | Yes, any user | Not tied to a space |
| Partner alarm | Yes | No | No | Consent and abuse model is pairwise |
| Widgets | Yes (status, canvas) | Habits widget (P8) | Habits widget | |
| Mood themes | Yes | No | No | Two partners; groups would mix many moods |

## 4. Dependency graph

```mermaid
flowchart TD
  X1[X1 Decisions] --> MS1[MS1 Room data model]
  X2[X2 Native build batch] --> X3[X3 Motion tokens]
  X2 --> X4[X4 Alarm spike]
  X2 --> WG1[WG1 Widget foundation]
  X5[X5 Push channels] --> MS2[MS2 Room and text]
  X5 --> MS6[MS6 Pings]
  X6[X6 Scheduled jobs] --> MS7[MS7 Scheduled messages]
  X6 --> SM1[SM1 Secret messages]
  X6 --> CP3[CP3 Date reminders]
  X6 --> ME3[ME3 Letters]
  X7[X7 Media pipeline] --> SM3[SM3 Photos]
  X7 --> SM4[SM4 Voice]
  X7 --> ME1[ME1 Album]
  X7 --> PA3[PA3 Voice alarm]
  X7 --> WG3[WG3 Canvas]
  X9[X9 Privacy and consent] --> PA1[PA1 Partner alarm consent]
  X4 --> AL2[AL2 Native scheduling]
  AL1[AL1 Rules engine] --> AL2
  AL2 --> AL3[AL3 Ringing screen]
  AL3 --> PA2[PA2 Partner alarm delivery]
  AL3 --> PA5[PA5 Challenges]
  AL4[AL4 List and editor] --> AL8[AL8 Backup] --> AL9[AL9 Groups]
  AL8 --> PA1 --> PA2
  MS1 --> MS2 --> MS3[MS3 Unsend]
  MS2 --> SM1
  MS5[MS5 Status and mood] --> MO1[MO1 Mood themes]
  MS5 --> WG2[WG2 Partner widgets]
  MA343[MA3-43 Offline queue] --> MS8[MS8 Offline outbox]
  MS1 --> CP2[CP2 Special dates] --> PL6[PL6 Calendar]
  PL1[PL1 Plans] --> PL2 & PL3 & PL6
  PL1 --> PL8[PL8 Plan done] --> ME2[ME2 Timeline]
  ME1 --> ME2
  X12[X12 Deletion coverage] -. every new table .-> MS1
  X11[X11 Asset licences] --> MO2[MO2 Lottie stickers]
  X3 --> MO1 & MO4[MO4 Message motion] & MO7[MO7 Habit motion]
```

| Shared layer | Built in | Needed by |
| --- | --- | --- |
| Native dev-build batch | X2 (S6) | Haptics, Lottie, Skia, audio, screen capture, sensors, widgets, alarm |
| Motion and haptics tokens | X3 (S6) | Every motion story |
| Push channel registry and settings | X5 (S6) | Messages, pings, reactions, countdown, partner alarm |
| Scheduled jobs | X6 (S7) | Scheduled messages, secret wipe, letters, special-date reminders, plan reminders, daily question |
| Media pipeline | X7 (S10) | Photos, voice notes, album, canvas, voice alarm, backgrounds |
| Privacy centre and consent | X9 (S6) | Presence, partner alarm, location |
| Offline outbox | MA3-43 then MS8 | Messages; later plans |
| Native alarm layer | X4 then AL2 and AL3 | Alarm, partner alarm, missions, wake-up check, sleep sounds |
| Widget foundation | WG1 | Habit widget (MA3-44), partner widgets, canvas |
| Deletion and export coverage | X12 | Every table above |

## 5. Verify before building

1. Supabase free-plan limits, `pg_cron` and `pg_net`, backups, image transformation, Realtime quotas (X6, X14).
2. Whether the installed dev build already contains Reanimated, gesture-handler and worklets; Skia and Lottie versions for RN 0.88 (X2).
3. Build route on Windows (EAS cloud quota versus prebuild and Android Studio) (X2).
4. Exact-alarm, full-screen-intent, foreground-service-type and location rules for the Android version of the two phones and for Play (X4, X13).
5. Widget library compatibility (WG1).
6. Whether `P4` (habit schedule, MA3-40) is already partly built: `src/features/habits/schedule.ts` exists while the Jira issue is still To Do. Reconcile Jira with the code before planning around it.
7. Which of the stories MA3-7 to MA3-35 now in review or done still need the Realtime channel fix noted in §1.4.
