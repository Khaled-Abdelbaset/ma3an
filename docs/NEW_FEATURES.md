# Ma3an: new modules (Couple hub, Messages, Alarm)

Last updated: 2026-12-15 · Owner: Khaled · Status: draft, not scheduled

Ma3an grows from a habit tracker into a feature-rich couples app with four modules. Each module has its own tab, and they share one account, one profile and the same partner/space connections:

| Module | What it is | Status |
| --- | --- | --- |
| Habits | Shared daily routines (spaces, sections, check and counter habits) | MVP, see `REQUIREMENTS.md` |
| Alarm | A full alarm clock with alarm groups | New, this file |
| Messages | A private room between partners, in the style of Love Canvas | New, this file |
| Couple hub | Mood check-in, canvas widget, countdowns, shared calendar and lists, memories, letters, partner alarms | New, this file (§3) |

These modules are **not part of the MVP**. They start after the MVP has been in daily use (see § Suggested rollout). IDs use `A` for Alarm, `M` for Messages and `C` for couples features, so they never clash with `F1–F21` or `P1–P10`.

---

## 0. Cost rule: everything runs free

Ma3an is a personal app for two people, so every feature must run without paying for any service. Features that need a paid service are left out on purpose, and listed at the end of this section.

**What the app runs on, all free:**

| Service | Used for | Free limit that matters |
| --- | --- | --- |
| Supabase Free | Database, auth, realtime, file storage, Edge Functions, pg_cron | 500 MB database, 1 GB file storage, 5 GB egress; the project pauses after 1 week without activity (daily use keeps it awake) |
| Firebase Cloud Messaging + Expo push | All push notifications | Free |
| EAS Build free tier, or a local build with Android Studio | Building the APK | Local builds have no limit |
| The phone itself | Alarms, reminders, on-device ML (sticker cut-out, squat/photo missions), compression | Free |
| Google Maps app (deep links) | Opening places and directions | Free; no API key |
| Sideloaded APK | Installing on the two phones | Free; no Play Store account needed |

**Storage budget:** 1 GB of files is plenty for text, stickers and compressed photos and voice notes. It is not enough for videos, so videos are out. Show storage used in Settings, and warn at 80 %.

**Removed because they need paid services:**

| Feature | Why it's out | Free alternative kept |
| --- | --- | --- |
| Voice and video calls (was M12) | Needs a paid relay or media server (Agora, LiveKit, TURN server) | Voice notes (C20) and nudges (M5) |
| Map inside the app (was C40) | Google Maps SDK needs an API key with billing | Places open in the Google Maps app (C41) |
| Video messages | Would fill 1 GB of free storage quickly | Photos and voice notes, compressed |
| GIF search | Needs an outside GIF API | Built-in stickers and photo stickers (M15) |
| Licensed audio (e.g. recitations in sleep sounds) | Licensing | Free-license sounds bundled in the app |
| Play Store release | One-time developer fee | Sideloaded APK |
| AI features, paid fonts, paid Lottie or sticker packs | Paid APIs or licenses | Our own designs and free-license assets only |

---

## 1. Alarm module

A complete alarm clock, at the level of the stock Samsung Clock app, plus **alarm groups**: named folders of alarms (e.g. Work, Prayer, Gym) that can be switched on or off together.

### 1.1 Alarms

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| A1 | Create alarm | Set a time and save | Rings at the exact minute, with the app closed, the phone locked, in silent mode and after a reboot |
| A2 | Repeat | One-time, specific date, or chosen weekdays (Sat–Fri) | Next ring time shown under the alarm ("in 7 h 20 m"); a one-time alarm turns itself off after ringing |
| A3 | Label | Optional name shown on the ringing screen | Shows in Arabic on the ringing screen and in the list |
| A4 | Sound | Choose from built-in tones or a sound file on the phone; set volume per alarm | Preview before saving; plays at the chosen volume even if media volume is 0 |
| A5 | Gradual volume | Optional fade-in over 30 s / 1 min / 2 min | Starts quiet and reaches the set volume by the end of the fade |
| A6 | Vibration | On/off and a choice of vibration patterns | Works with sound off |
| A7 | Snooze | On/off, interval (5, 10, 15, 30 min) and repeat count (3, 5, unlimited) | Snooze button follows the settings; after the last snooze only Dismiss shows |
| A8 | Ringing screen | Full-screen over the lock screen: time, label, Dismiss, Snooze | Shows even when the phone is locked; Dismiss needs a swipe, not a tap |
| A9 | Edit, duplicate, delete | Full edit of every field; duplicate an alarm; delete one or many | Delete asks for confirmation; multi-select delete |
| A10 | On/off toggle | Each alarm has a switch in the list | A switched-off alarm keeps its settings |
| A11 | Skip next | Skip only the next ring of a repeating alarm | Alarm resumes after the skipped day |
| A12 | Alarm list | Sorted by next ring time, with the next alarm highlighted at the top | Updates the countdown live |

### 1.2 Alarm groups

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| A13 | Create group | Name, color and icon (e.g. Work, Prayer, Gym) | Group appears as a collapsible block in the list |
| A14 | Ungrouped alarms | An alarm doesn't have to belong to a group | Ungrouped alarms show in their own block |
| A15 | Move alarms | Move an alarm into a group, between groups, or out of a group | Works by long-press → Move, and by drag and drop |
| A16 | Group toggle | One switch turns all alarms in a group on or off | Each alarm remembers its own state; turning the group back on restores those states |
| A17 | Edit and delete group | Rename, recolor, reorder groups; delete a group | Deleting asks: delete its alarms, or keep them as ungrouped |
| A18 | Group defaults | Optional default sound, vibration and snooze for new alarms in the group | Changing a default asks whether to apply it to existing alarms |

### 1.3 Alarm: data and technical notes

- **Storage:** alarms live on the phone so they ring without internet, and are backed up to the account so they come back after reinstalling.
  - Tables: `alarm_groups (id, user_id, name, color, icon, position, enabled, defaults)` and `alarms (id, user_id, group_id?, time, repeat_days, date?, label, sound, volume, fade_seconds, vibration, snooze_minutes, snooze_count, enabled, skip_next)`.
- **Ringing reliably needs native Android code.** Local notifications (`expo-notifications`) can't loop a sound, show a full-screen ringing screen over the lock screen, or ring in Do Not Disturb. The alarm needs a small native module (Kotlin, through an Expo config plugin) that:
  - uses `AlarmManager.setAlarmClock()`;
  - shows a full-screen intent activity;
  - plays sound on the alarm audio stream;
  - re-schedules every alarm after a reboot (`BOOT_COMPLETED`).
- **Android permissions and Play Store policy:**
  - Exact alarms (`USE_EXACT_ALARM` / `SCHEDULE_EXACT_ALARM`) and full-screen intents are restricted on recent Android versions. The app may need to ask the user to allow them in system settings.
  - For a Play Store release, the listing must justify these permissions with the alarm feature.
  - Verify the current rules before building.
- **Battery optimisation:** some phones (Samsung, Xiaomi) can delay alarms. Show a one-time prompt to exclude the app from battery optimisation.

---

## 2. Messages module (the Room)

A private **room** between partners: the shared space you enter together, inspired by Love Canvas. Beyond normal messages, it has playful and private message types.

### 2.1 Features

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| M1 | Room | Every couple space has one room; open it from the space or the Messages tab | Shows the partner's name or nickname, photo and current status at the top |
| M2 | Text message | Send and receive text, in real time | Delivered and read ticks; push notification when the app is closed |
| M3 | Stickers | Send stickers from built-in packs | Sticker shows large, not as a text bubble |
| M4 | Status | Pick a status from a set of status stickers (e.g. سعيد، زعلان، متضايق، مستنيك، وحشتني، في الشغل، بذاكر، نايم) or write your own with an emoji. Two ways to use it: **send** it to the partner as a big status sticker in the room, or **set** it as your current status in the room without sending a message | A sent status shows as a sticker message with a push; a set status shows at the top of the room and on the home screen until you change it or it expires after a chosen time; both partners can see each other's current status at a glance |
| M5 | Nudge | One button makes the partner's phone vibrate with a short pattern | Arrives as a push with a distinct vibration; limited to a few per minute so it can't be spammed |
| M6 | Sound | Send a short sound: from a built-in set, or a voice clip recorded in the app (up to 10 s) | Plays when the partner opens it; built-in sounds can also play as the notification sound |
| M7 | Scheduled message | Write a message now, choose a date and time to deliver it | Sent by the server at that time even if the sender's phone is off; the sender can edit or cancel it until then; it shows as "scheduled" for the sender only |
| M8 | Secret message: disappear on close | Any message type can be sent as secret: text, sticker, status sticker, photo or voice note. The partner sees a sealed bubble and taps to open it; it disappears as soon as they close it | Content is deleted from the server after viewing; the bubble shows "opened" with the time on the sender's side; no special permissions needed |
| M9 | Secret message: timer | Same as M8, but the sender picks a timer from 3 to 10 seconds; the timer starts when the partner opens it, and the message closes and disappears when it ends, or earlier if they close it | A countdown shows while open; deleted from the server when the timer ends |
| M10 | Secret message privacy | Secret messages are protected from casual copying | No content in the push preview; screenshots blocked on the open secret message (Android `FLAG_SECURE`); can't be forwarded or copied |
| M11 | Delete and unsend | Delete a message for yourself, or unsend for both within a time limit | Unsent messages show "message deleted" to both |

### 2.2 Messages: data and technical notes

- **Tables:** `messages (id, space_id, sender_id, kind, body, sticker_id, sound_path, secret_mode, secret_seconds, deliver_at, delivered_at, viewed_at, deleted_at)` and `statuses (user_id, text, emoji, expires_at)`.
  - `kind` = text, sticker, status, nudge, sound.
  - `secret_mode` = none, view_once or timer.
- **Realtime** on `messages` filtered by `space_id`. RLS limits a room to the members of its space.
- **Scheduled messages** are sent by the server: `pg_cron` runs every minute and calls an Edge Function. That function marks due messages as delivered and sends the push. Nothing depends on the sender's phone.
- **Secret messages:**
  - The content is read through an RPC that returns the body once and records `viewed_at`.
  - A server job then wipes the body.
  - The client never caches the body.
  - Blocking screenshots works on Android, but no app can stop a photo taken with another phone. The UI says so honestly, and doesn't promise full secrecy.
- **Nudge and sound** arrive as pushes:
  - A closed app can only use the vibration and sound set on its Android **notification channel**. Each built-in nudge pattern and notification sound needs its own channel, defined at build time.
  - A recorded voice clip plays when the message is opened, not as the notification sound.
- **Storage:** voice clips go to Supabase Storage in a private bucket per space.

---

## 3. Couples features

Ma3an is built for couples first, and the goal is a feature-rich app. Apps like Love Canvas put many couple features behind a paid tier. Ma3an's own features have **no artificial limits**: no caps on messages, drawings or widgets. The only limits are the technical ones the notes in this file state.

IDs use `C`. Every feature works inside a couple space. Where it also fits groups, the row says so.

### 3.1 Staying connected through the day

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C1 | Thinking of you | One tap sends a "بفكر فيك" tap with a small animation and a soft vibration | Partner gets it as a push; a daily count shows how many were sent each way |
| C2 | Daily mood check-in | Each partner picks a mood (emoji + optional one line) once a day | Both moods show side by side on the home screen; a reminder if not set by a chosen time; mood history per month |
| C3 | Shared canvas widget | Draw or write on a canvas; it appears on the partner's Android home screen widget | Widget updates within seconds; send a photo to the widget too; history of past drawings |
| C4 | Daily question | One question a day for the couple (e.g. "إيه أكتر يوم مبسوط فيه معايا؟"); each answers, and answers unlock only when both have answered | Question bank built into the app; past answers kept as a journal |
| C5 | Reactions and cheers | React to a partner's finished habit, mood, message or drawing | Reaction shows to the partner with a push |
| C6 | Live location (opt-in) | Each partner can choose to share their location with the other, any time | Off by default; both see who is sharing; one tap pauses or stops it; a visible indicator while it's on; never shared with anyone outside the couple space |

### 3.2 Planning together

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C7 | Countdowns | Count down to dates that matter (wedding, engagement anniversary, next meeting, travel) | Shown on the home screen and as a widget; a reminder on the day and on chosen days before it |
| C8 | Anniversaries and special days | Save recurring dates (engagement, first meeting, birthdays) | Reminder a few days before and on the day, for both partners |
| C9 | Shared calendar | Plans and events both can see and edit, with a reminder per event | Month and agenda views; events can link to a countdown |
| C10 | Shared lists | Keep-style shared lists beyond daily habits: wedding preparations, apartment items, groceries, wishlist, bucket list, movies to watch | Each item can be ticked by either partner with who/when shown; items can have a price, link and photo; list totals for prices |
| C11 | Wedding planner list template | A ready list of common wedding and apartment preparation items | Pick a template, then edit freely; progress per list |

### 3.3 Memories

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C12 | Shared photo album | Upload photos to a private album for the couple, with a caption and date | Only the two partners can see it; photos compressed on the phone before upload; private Storage bucket |
| C13 | Memory timeline | A timeline of your story: milestones, photos, notes, answered daily questions | Any partner can add an entry; scroll by year and month |
| C14 | "On this day" | Shows what you shared on this date last month or last year | Shows only when there is something to show |
| C15 | Open-when letters | Write letters the partner can open later: "افتحه لما تكون زعلان", "افتحه يوم الفرح", or unlock on a date | Locked until opened by the partner or until its date; the writer sees when it was opened |

### 3.4 Alarm, couple edition

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C16 | Partner alarm | Set an alarm on your partner's phone, for example to wake them up | Partner must allow it once in settings and can turn it off any time; they see who set it and can edit or remove it; it rings like their own alarm |
| C17 | Voice note as alarm sound | Record a voice note (up to 30 s) that plays as the partner alarm's sound | Plays on the alarm stream, looped, after a short tone |
| C18 | Wake-up confirmation | When the partner dismisses the alarm, you get "صحيت ✓" with the time | Sent only for partner alarms; if dismissed late or snoozed many times, that shows too |
| C19 | Dismiss challenge | Optional challenge to turn off an alarm: a short math problem, shaking the phone, or typing a phrase | Works for your own and partner alarms; set per alarm |

### 3.5 Messages, extended

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C20 | Photos and voice notes | Send photos and voice notes in the room, not only stickers and short sounds | Photos are compressed on the phone before upload (about 200–400 KB each); voice notes up to 2 minutes, compressed; no video (it fills the free storage too fast) |
| C21 | Reply, react, pin | Reply to a specific message, react with an emoji, pin messages to the top | Pinned messages listed in the room's info screen |
| C22 | Typing and presence | See when the partner is typing or in the room | Each partner can hide their own presence |
| C23 | Room wallpaper and theme | Choose a wallpaper and bubble colors for the room | The theme applies for both partners |
| C24 | Message search | Search the room's message history | Secret messages are never searchable |

### 3.7 Plans by category (dates, trips, wedding, vacations)

Plans are things you prepare for together. Each plan belongs to a category, has a time, and holds its own timed steps, checklist and budget. Daily habits repeat; plans happen once.

| ID | Feature | Requirement | Acceptance criteria |
| --- | --- | --- | --- |
| C25 | Plan categories | Built-in categories: Date (خروجة), Travel (سفر), Vacation (إجازة), Wedding (الفرح), Home (الشقة); plus custom categories with a name, color and icon | Categories show as tabs or cards with their count of upcoming plans; any partner can add, rename, recolor, reorder or delete a category (deleting asks where its plans go) |
| C26 | Create a plan | A plan has a title, category, date or date range, start time, place (text or map link), budget, notes and a cover photo | Shows in its category and on the shared calendar (C9); a countdown (C7) can be turned on for it |
| C27 | Plan timeline | Inside a plan, add timed steps (e.g. 6:00 م العشا، 8:00 م السينما, or Day 1 / Day 2 for a trip) | Steps sorted by time; each step can have a place, cost and note; a reminder per step for both partners |
| C28 | Plan checklist | A to-do list inside the plan (book tickets, pack bags, buy the dress) with who is responsible and a due date | Each item can be assigned to one partner or both; ticking shows who and when; progress bar on the plan card |
| C29 | Plan budget | Expected and actual cost per step and checklist item | Totals per plan and per category; who paid what (optional) |
| C30 | Templates | Start a plan from a template: date night, weekend trip, beach vacation, wedding preparation, apartment setup | Template copies its steps and checklist; everything editable afterwards; you can save your own plan as a template |
| C31 | Plan status and after | Plans move from Idea → Planned → Done; a done plan asks for photos and a short note | Done plans move to Memories (C13) with their photos; ideas list keeps "someday" plans without a date |

### 3.6 Couples features: data and technical notes

- **Widget (C3):** Android home screen widgets are native. Use an Expo config plugin with a Kotlin `AppWidgetProvider`. The widget's image refreshes from a push, which saves the latest drawing to the phone and then updates the widget.
- **Partner alarm (C16–C18):** reuses the native alarm module from §1. The server sends the alarm data as a data push, and the partner's phone schedules it locally. The consent flag lives in `profiles` and is checked on the server before the push is sent.
- **Live location (C6):** uses foreground location with a visible notification while sharing. Store only the latest point, not a history. Location is sensitive data, so a Play Store release needs a clear in-app explanation and the background-location permission review.
- **New tables:** `moods`, `daily_questions`, `answers`, `countdowns`, `events`, `lists`, `list_items`, `plan_categories`, `plans`, `plan_steps`, `plan_items`, `plan_templates`, `album_photos`, `memories`, `letters`, `partner_alarms`, `locations`. All are keyed by `space_id` and protected by RLS.

---

## 4. Competitive review and additions

I checked every module against popular apps in its category. Each table below says what those apps offer that Ma3an didn't have yet, and adds it with a new ID. IDs continue each module's numbering; habit additions use `H`.

Apps reviewed:
- **Couples:** Between, Coupled, Paired, Lovewick, Couple Tree, Loveya, LoveSketch, Couple Widget and other widget apps.
- **Alarm:** Alarmy, Samsung Clock.
- **Habits:** Streaks, Loop, Habitica, HabitShare, Habitify.
- **Misbaha:** popular tasbeeh counter apps.
- **Plans:** Wanderlog.

### 4.1 Habits (H, additions to the MVP)

| ID | Feature | Seen in | Requirement |
| --- | --- | --- | --- |
| H1 | Statistics | Habitify, Loop | Weekly, monthly and yearly views per habit and per member: completion rate, best streak, a calendar heatmap |
| H2 | Habit history and notes | Habit trackers generally | Add a short note or photo to a day's check-in; browse any past day |
| H3 | Pause and vacation mode | Streaks-style trackers | Pause a habit or a whole space for travel or illness without breaking the streak |
| H4 | Archive | Habit trackers generally | Archive a habit instead of deleting it; history stays |
| H5 | Rewards and levels | Habitica | Couple points for finished habits; levels unlock themes and stickers (cosmetic only, never paid) |
| H6 | Weekly couple recap | Couples apps' insights | Every Friday: what you finished together, longest streak, a highlight; shareable as an image |

### 4.2 Misbaha (additions to F13)

| ID | Feature | Seen in | Requirement |
| --- | --- | --- | --- |
| H7 | Multiple counters | Tasbeeh counter apps | A list of saved dhikr counters outside habits, each with its own target, for free counting |
| H8 | Laps and timer | Tasbeeh counter apps | Count laps of 33 or 100; show how long the session took |
| H9 | Resume and history | Tasbeeh counter apps | Auto-save on leaving the screen; daily totals per dhikr with a history |
| H10 | Volume-button counting | Physical-tasbeeh feel | Count with the volume keys so you can count without looking at the screen (the screen stays on but dimmed; volume keys can't be read with the screen off) |
| H11 | Misbaha themes | Tasbeeh counter apps | Bead styles and colors, dark mode, a large-tap full-screen mode |

### 4.3 Alarm (additions to A1–A18)

| ID | Feature | Seen in | Requirement |
| --- | --- | --- | --- |
| A19 | More dismiss missions | Alarmy | Add memory game, steps (walk N steps), squats (camera or motion), photo mission (take a photo of a registered place, e.g. the bathroom sink), barcode scan; extends C19 |
| A20 | Combined missions | Alarmy | Chain 2–3 missions on one alarm |
| A21 | Wake-up check | Alarmy | A few minutes after dismissing, the app asks "are you awake?"; no answer → the alarm rings again |
| A22 | Escalating volume | Alarmy | Volume keeps rising the longer the alarm rings (on top of A5 fade-in) |
| A23 | Bedtime reminder | Alarmy | Reminder to sleep based on the next alarm and a target sleep length |
| A24 | Sleep sounds | Alarmy | A few calm sounds bundled in the app (rain, white noise, waves) with a sleep timer; only sounds with a free license for use in apps |
| A25 | Prayer alarm presets | Our users | Quick alarms relative to prayer times (e.g. 20 min before Fajr) once prayer times are added; until then, manual times in a Prayer group |

Alarmy also has **power-off prevention and anti-snooze**. On Android, an app can't fully stop someone switching the phone off, so Ma3an only does what Android allows. A sleep and snoring tracker is left out: it's a separate product.

### 4.4 Messages and couple features (additions to M and C)

| ID | Feature | Seen in | Requirement |
| --- | --- | --- | --- |
| M13 | Photos auto-save to the album | Coupled | Photos sent in the room can go straight into the shared album (C12), with a per-chat setting |
| M14 | Love letters | Between | A long-form letter composer with paper styles, separate from chat bubbles; delivered with the envelope animation |
| M15 | Photo stickers | Between | Make a sticker from your own photo; the background is cut out on the phone (on-device ML, no paid API). No GIF search, which needs an outside API |
| C32 | Days-together counter | Couple Widget and Love Widget apps | Count days since a chosen date (engagement, first meeting); milestone celebrations at 100, 365, 500 and 1000 days |
| C33 | Shared pet or plant | Couple Widget, LoveWidgets | A virtual plant or pet that grows when you both do daily things (mood, habits, taps) and wilts gently if you both disappear |
| C34 | Couple games and quizzes | Paired, Couple Tree, Lovewick | "How well do you know me" quizzes, Would You Rather, This or That; answers compared, never scored as a test of the relationship |
| C35 | Date ideas | Lovewick, Together | A library of date ideas by budget, at home or out, season; one tap turns an idea into a Date plan (C26) |
| C36 | App themes and skins | My Love | Whole-app themes for the couple, plus a custom theme from your own photo; separate from mood themes |
| C37 | Lock-screen and more widgets | Loveya | Widgets for: partner's mood, days together, next countdown, partner's latest photo, today's habits |
| C38 | Free/busy view | Between | Each partner marks busy times (work, study); the calendar shows when you're both free |
| C39 | Love languages | Love Nudge | Each partner takes a short love-languages quiz; the app suggests small actions in the partner's language |

### 4.5 Plans (additions to C25–C31)

| ID | Feature | Seen in | Requirement |
| --- | --- | --- | --- |
| C41 | Places and directions | Wanderlog | Each place in a plan is a name plus a Google Maps link; tapping it opens the Google Maps app for the map and directions. No map inside Ma3an, which would need a Maps API key with billing |
| C42 | Reservations | Wanderlog | Store flight, hotel and ticket details (with attachments) inside the plan |
| C43 | Expense tracking and split | Wanderlog | Log actual expenses during the plan and see who paid what and who owes whom |
| C44 | Offline plans | Wanderlog | Open plans you've already viewed without internet |
| C45 | Trip journal | Wanderlog | During or after the trip, add photos and notes per day; becomes a Memories entry (C13) |

---

## 5. Suggested rollout

| Phase | Scope | Why this order |
| --- | --- | --- |
| Phase 1 (MVP) | Habits, F1–F21 | Already planned in `README.md` sprints 1–4 |
| Phase 2 | Adhkar section + P1–P10 | Already planned in `REQUIREMENTS.md` |
| Phase 3 | Messages M1–M7, M11 + couple basics C1, C2, C5, C7, C8, C32, C36 + habit extras H1–H11 | Reuses spaces, realtime and push from the MVP; little new infrastructure |
| Phase 3b | Secret messages M8–M10, extended messages C20–C24, M13–M15 | Needs server-side deletion jobs, media storage and careful privacy testing |
| Phase 4 | Planning and memories: C4, C9–C15, plans C25–C31 and C41–C45, games and ideas C33–C35, C38, C39 | Mostly new tables and screens on the same stack |
| Phase 5 | Native work: Alarm A1–A25, partner alarms C16–C19, widgets C3 and C37 | All need native Android modules and restricted permissions; build them together on one native layer |
| Phase 6 | Live location C6 | Most sensitive data and the strictest Play Store review; build last, after the rest is stable |

Messages and the couple basics come first because they build on what the MVP already has. Alarm, partner alarms and the widget share one native Android layer, so they're built together, and that layer carries the most technical risk.

### Proposed Jira structure

Add these when each phase is planned, not now:

| Epic | Stories |
| --- | --- |
| E7 Messages: room and basic messages | M1–M4, M11 |
| E8 Messages: nudge, sound, scheduled | M5–M7 |
| E9 Messages: secret messages | M8–M10 |
| E10 Alarm: core alarms | A1–A12 |
| E11 Alarm: groups | A13–A18 |
| E12 Alarm: native module and permissions | Technical stories: AlarmManager module, full-screen ringing activity, reboot re-scheduling, permission and battery-optimisation prompts |
| E13 Couple: daily connection | C1, C2, C4, C5 |
| E14 Couple: planning | C7–C11 |
| E20 Couple: plans by category | C25–C31, C41–C45 |
| E21 Habits: stats and extras | H1–H6 |
| E22 Misbaha: extras | H7–H11 |
| E23 Alarm: missions and sleep | A19–A25 |
| E24 Messages: letters and stickers | M13–M15 |
| E25 Couple: fun and personalization | C32–C39 |
| E15 Couple: memories | C12–C15 |
| E16 Couple: partner alarms | C16–C19 |
| E17 Messages: extended | C20–C24 |
| E18 Couple: canvas widget | C3 + native widget technical story |
| E19 Couple: live location | C6 + permissions and privacy review |

---

## 6. Open questions

- **Alarms:**
  - Partner alarms (C16) are opt-in. Should the partner approve each one, or is one setting enough?
  - Should a habit's time (F19) be able to ring as a full alarm instead of a notification?
- **Messages:**
  - Is the room only for couple spaces, or do groups get a group chat too?
  - Where do the stickers come from? They must be our own designs or licensed packs.
  - Should scheduled messages support a repeat (e.g. every morning at 7)?
  - How long can a voice clip be?
- **Couple hub:**
  - Which of C1–C45 matter most to you two? That decides the order inside each phase.
  - Should the daily questions be in Egyptian Arabic, standard Arabic, or both?
  - Should the countdown and canvas widgets be one widget with tabs, or separate widgets?
  - Should text messages keep their full history, or expire after a time?
