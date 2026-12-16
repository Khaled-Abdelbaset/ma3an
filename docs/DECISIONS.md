# Product decisions for the expansion

Recorded 2026-12-16 (updated the same day) from the owner's answers to the questions at the end of [ROADMAP_PLAN.md](ROADMAP_PLAN.md) (§9). Where the owner accepted the recommended default, it is marked *default*. The analysis in [ROADMAP_ANALYSIS.md](ROADMAP_ANALYSIS.md) was written before these answers: where it discusses Play-first distribution, partner alarms, per-alarm consent or the daily question, this file wins.

| # | Question | Decision |
| --- | --- | --- |
| Q1 | Messages for couples only, or groups too? | **Couples only.** Messages are keyed by `space_id` and the policy checks `type = couple`. |
| Q2 | Play Store or sideload? | **Revised: APK for now** (no testers for the Play closed test). Play compliance (X15) and the Play release (MA3-46) are in the backlog. The first answer was "Play Store"; it is superseded. |
| Q3 | Who designs the Lottie and sticker assets? | **Do what is possible now**, with good, modern animation and design: open-licence assets plus effects drawn in code. No paid art. |
| Q4 | Where do stickers come from? | **WhatsApp-style, owned by no one**: open-licence emoji stickers (licence and attribution checked per pack and recorded in `assets/LICENSES.md`). |
| Q5 | Keep text history or expire it? | **Keep text.** Voice notes may expire when storage is near full (*default*). |
| Q6 | Voice clip length | Partner alarm is removed (see Q12); **other defaults**: notes up to 2 minutes, sound clips up to 10 seconds. |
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

- A scheduled message is a normal `messages` row with `deliver_at` in the future and no `delivered_at`. Row security hides it from the recipient until it is delivered, so only the sender sees it ("scheduled").
- The sender chooses date and time. The default is **one time**. The optional repeat is a rule stored on the row (`none`, `daily`, or `weekly` on chosen days) with an end date or "until I stop it", and the sender's time zone name so daylight saving is handled correctly.
- A job runs each minute in Postgres (`pg_cron`). It first checks in SQL whether anything is due and does nothing otherwise. For due rows it claims them (`for update skip locked`), marks them delivered, and asks an Edge Function to send the push. Nothing depends on the sender's phone.
- For a repeat, delivery creates the next occurrence from the rule. Edit, pause and cancel apply to the next delivery.
- Limits against spam: a maximum number of pending scheduled messages per sender (for example 20), a minimum gap between repeats, and a stop when the sender leaves the space.
- Built in stories X6 (job framework) and MS7 (scheduled messages, 8 points).

## Alarm features removed (2026-12-16)

The owner removed the whole alarm module from the plan: personal alarms, alarm groups, dismiss challenges, wake-up check, bedtime reminder, extra missions, alarm motion, sleep sounds and prayer presets (source ids A1-A25, C19). In Jira the 19 related issues (epics MA3-156 and MA3-157; stories MA3-167, 176, 198-210, 241, 253, 254) are marked `[Removed]`, labelled `descoped` and taken out of their sprints. They are not deleted, so they can be restored. Sprint 11 became "Media and Room extras" and Sprint 12 is spare capacity.
