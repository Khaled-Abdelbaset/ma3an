# Our Monthly Moment (قعدتنا)

Approved by the owner on 2026-12-27/28. This document is how it is built.

## What it is

In the app it is called **Our Monthly Moment** in English and **قعدتنا** in Arabic (the owner’s choice for
English; Arabic still being confirmed). The couple can change the title. "Sit-down" is the name in code.

Once a month, from the couple's own date, the two sit down together, each on their own phone.
During the month each of them adds small things (something good, something that bothered them,
something to change or add, a moment, the day's face). On the day they open them in turns.
Afterwards the month can be walked through again, and after a year it plays as a film.

No streaks, no counts against anyone. Not the Memory Tree and not a dashboard.

## Rules that must not break

1. **The partner sees nothing early.** A row is readable by its author, and by the partner only
   once it has been *shown* (`shown_at`). That is one column and one policy, and only database
   functions set it.
2. **Private stays private for ever** unless its owner shows it at a sit-down. Shown stays shown.
3. **Everything said is sealed** with the Room key on the phone (PRIVACY_DESIGN.md §14): the
   title, each item's words and category, its photo or voice note, promises and letters. The
   feature needs a switched Room, like the Memory Tree; there is no readable fallback.
4. **Nothing hidden leaks sideways.** No function or policy gives a count of the other's items.
   Adding, editing or deleting a private item changes nothing the partner can observe: Realtime
   is published for the cycle and the promises only, and `sit_cycles.rev` moves only for things
   both may see.
5. **Writes go through functions.** Clients have `select` and nothing else.
6. **A newcomer sees nothing** made before they joined (`private.board_since`).

## Data model

| Table | What it holds | The server can read | Sealed |
| --- | --- | --- | --- |
| `sit_settings` | One per Room: day of the month, title | Day of month | Title |
| `sit_cycles` | One per sit-down: the usual day, the planned day, and the live state (started, turn, card on the table, who has nothing left, ended) | All of it | Nothing |
| `sit_items` | Everything added: notes and moments, the day's face, the thank-you, the letter line, the shared picture | Author, day, form (`note`, `face`, `thanks`, `letter`, `selfie`), shared, shown, file kind and size | Words, category, face, file key |
| `sit_promises` | A card that became a promise | Who (one person or both), done | Words |

There is exactly one open cycle per Room. An item belongs to the cycle that is open when it is
added, so "what is added before the actual sit-down belongs to this month" needs no date rule.

The category (حلو, ضايقني, نغيّره, نضيفه, a moment) is inside the sealed value: the server does
not learn that someone was bothered.

Files (photo, voice note) live in a private bucket `room-sitdown` at `<space>/<file id>.bin`,
encrypted like the Room's other media. The partner can download one only when they can read an
item that carries it.

### When the partner may read an item

| Form | `shown_at` is set |
| --- | --- |
| note (shared or private), face | When its owner puts it on the table on their turn. A private one asks first ("ورّيها لها") |
| shared note or face never reached | When the sit-down ends: its owner had already chosen to share it |
| thanks | When written, inside the sit-down |
| selfie | When added |
| letter | When the **next** sit-down starts |

### Functions

`save_sit_settings`, `open_sit_cycle`, `move_sit_day`, `add_sit_item`, `edit_sit_item`,
`delete_sit_item` (both only before it is shown), `start_sit`, `show_sit_card`,
`settle_sit_card` (talked, later, or a promise), `pass_sit_turn`, `end_sit`,
`set_sit_promise_done`. Each takes a row lock on the cycle, so two phones cannot move it at once,
and each is safe to call again after a lost answer.

### Turns

The starter opens. A settled card passes the turn to the other, unless the other has said
"خلصت اللي عندي" (`done_users`); then the same person goes on. The server never knows how many
cards anyone still has, so "done" is the person's own word, not a count. Regular cards open only
after both thank-yous.

"خلّيها شوية": either person puts the card on the table aside (`later_at`). It stays shown, waits
at the end, and either of them can bring it back.

## Reminders and pushes

- **On the phone** (like Our dates, no server job): three days before the planned day ("confirm or
  pick another day"), on the day, and during the month for promises that are mine or both's and not
  done (days 7, 14 and 21 after the sit-down). The text never holds anything either person wrote.
- **From the server** (`notify-sit-down`): "the day moved" and "the sit-down started", to the
  other person. No content in either.

## Screens

All are `room*` routes, so they are behind the Room's date lock.

| Route | Screen |
| --- | --- |
| `room-sitdown` | The main screen, calm: the world drawing, the title, days left, "how was today?" with the faces, and small icons: add, past months, settings |
| `room-sitdown-setup` | First time and settings: the title, the day of the month, one question per screen |
| `room-sitdown-add` | Add: what it is, then words / voice / photo, then private or shared |
| `room-sitdown-day` | What I put on one day (mine only, until the sit-down) |
| `room-sitdown-live` | The sit-down: thanks, cards in turns, promise, letter, date together, picture, the month's view |
| `room-sitdown-past` | Past months |
| `room-sitdown-walk` | One past month: swipe through its days or press play |
| `room-sitdown-year` | The film of the year, after twelve sit-downs |

Home: a small "قعدتنا" card under the Room card, with the days left and nothing private (home is
outside the lock), and an icon on the Room home.

Words are spoken Egyptian in the app's couple voice; English beside them.

## Phases

1. **Database:** the four tables, the bucket, policies, functions, file cleanup, the push trigger
   and function, sealing types, reminder planning (pure, tested). SQL tests in
   `supabase/tests/sit_down.sql`.
2. **The month:** setup, main screen, adding notes and faces, my day, home card.
3. **The sit-down:** live screen, turns, promises, letters, date, picture; next month's
   done / still.
4. **Looking back:** past months, walking and playing a month, the year film.

The art of the world comes from a sample the owner approves first. Until then the screens draw a
plain placeholder behind one component (`SitWorld`), so the art changes nothing else.

## Migrations and release

Migrations `20270113…` are written and tested on a local PGlite stand-in. **Not applied.** When
released: apply them, then deploy `notify-sit-down` and `cleanup-room-media`, then ship the app.
No new native module.

## Choices made where the plan was silent

- The home entry is the suggested small card.
- A moment starts as shared, notes and faces as private.
- A missed sit-down does not close the month: it stays open until the two actually sit.
- If only one opens the app on the day, they can start; the other joins from the push. Turns
  still alternate, so the first one can only open one card until the other says something or says
  they have nothing.
