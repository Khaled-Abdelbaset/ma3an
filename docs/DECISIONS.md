# Product decisions for the expansion

Recorded 2026-12-16 (updated the same day) from the owner's answers to the questions at the end of [ROADMAP_PLAN.md](ROADMAP_PLAN.md) (§9). Where the owner accepted the recommended default, it is marked *default*. The analysis in [ROADMAP_ANALYSIS.md](ROADMAP_ANALYSIS.md) was written before these answers: where it discusses Play-first distribution, partner alarms, per-alarm consent or the daily question, this file wins.

| # | Question | Decision |
| --- | --- | --- |
| Q1 | Messages for couples only, or groups too? | **Couples only.** Messages are keyed by `space_id` and the policy checks `type = couple`. |
| Q2 | Play Store or sideload? | **Revised: APK for now** (no testers for the Play closed test). Play compliance (X15) and the Play release (MA3-46) are in the backlog. The first answer was "Play Store"; it is superseded. |
| Q3 | Who designs the Lottie and sticker assets? | **Do what is possible now**, with good, modern animation and design: open-licence assets plus effects drawn in code. No paid art. |
| Q4 | Where do stickers come from? | **WhatsApp-style, owned by no one**: open-licence emoji stickers (licence and attribution checked per pack and recorded in `assets/LICENSES.md`). |
| Q5 | Keep text history or expire it? | **Keep text.** Voice notes may expire when storage is near full (*default*). |
| Q6 | Voice clip length | Partner alarm is removed (see Q12); **other defaults**: notes up to 2 minutes, sound clips up to 10 seconds. **Changed by the owner on 2026-12-24:** the couple's own sounds are up to 30 seconds and 500 KB, 20 for a Room. |
| Q7 | Widget structure | **Separate widgets.** |
| Q8 | Scheduled message repeat | **Send once by default, with an option to repeat** (daily or weekly, with caps). |
| Q9 | Unsend time limit | **15 minutes** for the other side; delete-for-me always. |
| Q10 | Daily-question language | Moot: the daily question was dropped (see below). Neutral Egyptian-friendly Arabic for stickers, templates and pings. |
| C4 | Daily question | **Dropped** by the owner. Stories CP4 and CP5 deleted; quizzes (LC3) would need their own engine. |
| Q11 | Mood theme scope; effect replay | *Default*: Room, header and a light tint on Today; effects play once, when first seen. |
| Q12 | Partner alarm consent | **Partner alarms are removed** from the features (C16, C17, C18). Dismiss challenges (C19) stay for a user's own alarms. |
| Q13 | Feature priority | Left to the plan (dependencies first, then daily-use value). |
| Q14 | Live location | **Only if needed**: not needed now, so it stays in the backlog (LC1). |
| Q15 | Server can read messages | **Accepted for now.** The privacy centre and policy say so plainly. |

## Scheduled messages (Q8): how they work

As built (MS7, 2026-12-24). This replaces the first sketch, a `messages` row hidden until due: a schedule now lives in its own table, so the partner cannot see it early by any route and ticks, unsend and delete need no special case.

- A schedule is a row of `scheduled_messages`, readable by its sender only. A one-time schedule is deleted once delivered; a repeating one moves to its next day.
- **A feature apart from the chat** (owner, 2026-12-24). A delivered one is a row of `scheduled_arrivals`, never a `messages` row, so the chat, its unread mark, search, pins, replies and reactions do not have it. Its push (notify-new-message, `scheduled_id`) opens the Received tab. "Seen" comes from opening that tab (`mark_scheduled_seen`), only with the receiver's read receipts consent, never from reading the chat. It cannot be unsent or deleted yet.
- The Room home is "our night sky" (owner approved, 2026-12-24): a slim side bar for chat, scheduled messages, our dates and settings, another for nudge, both foldable; the two status circles, the Room's name (either partner sets it, `set_room_name`) and the days since the "days together" date float over the board. The unread marks come from `room_unread()` and `room_opened`, which only its owner can read, so they work with read receipts off.
- The sender chooses date and time. The default is **one time**. The optional repeat is `daily` or `weekly` on chosen days, with an end date or "until I stop it", and the sender's time zone name so daylight saving is handled.
- A `pg_cron` SQL job runs each minute and does nothing unless something is due. No Edge Function of its own. Nothing depends on the sender's phone. Occurrences missed by an outage are sent once, not in a burst.
- Limits: 20 schedules waiting per sender, 30 creations or edits an hour, a repeat at most daily.
- Leaving the Room deletes the leaver's schedules and pauses the other person's, so nothing written for one partner reaches a later one without the sender resuming it.
- Text only for now; stickers cannot be scheduled.

## Offline messages (MS8)

Messages not yet sent are kept on the phone (AsyncStorage) until they are, for at most seven days, and removed at sign-out. This is the one exception to "Room messages never go to disk" (data layer decision 5): without it a message written offline is lost when the app is closed. **Needs the owner's confirmation.** The history of the Room is still memory only. The queue (`src/lib/offline-queue.ts`) is generic, for MA3-43 to reuse.

## Alarm features removed (2026-12-16)

The owner removed the whole alarm module from the plan: personal alarms, alarm groups, dismiss challenges, wake-up check, bedtime reminder, extra missions, alarm motion, sleep sounds and prayer presets (source ids A1-A25, C19). In Jira the 19 related issues (epics MA3-156 and MA3-157; stories MA3-167, 176, 198-210, 241, 253, 254) are marked `[Removed]`, labelled `descoped` and taken out of their sprints. They are not deleted, so they can be restored. Sprint 11 became "Media and Room extras" and Sprint 12 is spare capacity.
