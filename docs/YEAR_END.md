# Our year (year-end, MA3-322)

Both partners add for two weeks in secret; at 11 PM on 31 December they see it together.
Code: `src/features/yearend` (`report/` is the animated report, built separately). Not in Jira.

## Whose clock

**The server's.** No policy or function trusts a time sent by a phone. A wrong phone clock changes
only what the phone shows; the app also measures the difference (`open_yearend` returns `now`).

**Time zone:** one per Room and year, stored in `yearend_years` with the three instants. It is the
zone of the phone that opens the year first, and it never changes afterwards. So both phones close
at the same instant even if one of them travels. A couple in two countries closes at 11 PM in the
opener's country; the hub says which.

| Instant | Local time in that zone | What happens |
| --- | --- | --- |
| `opens_at` | 18 December 00:00 | adding opens |
| `reveal_at` | 31 December 23:00 | adding closes, each reads the other's |
| `midnight_at` | 1 January 00:00 | midnight surprise, sealed wishes open |

## What the partner can read, and when

Enforced by row level security on `yearend_items` (`private.yearend_visible_at`); files follow
their items. Writes only through `save_yearend_item`, `set_yearend_crown`, `delete_yearend_item`,
which all refuse from `reveal_at`.

- Everything: from `reveal_at`.
- **Exception: questions** are readable as soon as they are written, or nobody could answer them
  before the close. Answers stay hidden until `reveal_at`.
- Wish: from `midnight_at`. Time capsule: from the reveal of the **next** year (after the reveal
  the server only says that one was sealed).
- A question that has an answer cannot be reworded or deleted.
- A partner who joined later sees nothing made before they joined.

## Contents

Per person and year: a photo per month, a top three (either crowns on monthly photos or three
separate uploads, which need no monthly ones; a separate upload removes the crowns), letter, chat screenshot with caption,
prediction, voice (60 s), video (30 s), song (audio file from the phone), one word, three
questions and the answers to the partner's three, capsule, thank-you card, shared goal, wish.

Words and files are sealed on the phone (Room key for the words, a key per file). The server reads
kind, month or question number, sizes and who made it. A Room must have switched to the Room key.

## Storage (Supabase free plan)

Bucket `room-yearend`. Limits: photo 220 KB, screenshot 400 KB, voice 400 KB, song 4 MB, video
8 MB; 17 MB per person per year at the very most. Typical: 2 to 8 MB per person; worst case about
32 MB per couple per year. These files are not counted in the Room's storage screen, which would
tell the partner how much was added; the project-wide ceiling still applies. Old years are kept.
Downloading the other's year costs the same size in egress, once per phone.

Unused uploads are removed nightly (`stale_yearend_files`, Edge Function `cleanup-room-media`).

## Reminders and midnight

The phone's own scheduled notifications (no push): nudges on 20, 26, 29 and 31 December at 19:00
(zone time) while something is still missing, one at the reveal and one at midnight. They follow
the Room's "reminders" switch. A phone that has not opened the app since 18 December gets none.

## Screens and the report

Home card (two weeks, first week of January; afterwards a quiet row once a past year exists).
Routes `room-yearend`, `-add`, `-photos`, `-questions`, all behind the date lock.
The report's routes (`room-year-report`, `-midnight`, `-shelf`) get their data from
`report-data.ts` through `report/source.ts`. The hub links to all three; the midnight
notification opens the midnight scene, which counts to midnight of the Room's zone.

## The last photo, and words without a limit

- `last` is one photo per person, taken when the report ends (its last scene asks for it). It is the
  only kind added after the reveal: from 11 PM until a week after midnight, seen by both at once.
- Words have no length limit in the app. The database only refuses more than a million sealed
  characters in one item.
- The first time the app is opened in the week after midnight, the midnight scene opens by itself,
  once per phone (`components/midnight-gate.tsx`).
