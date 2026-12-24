# Sprint 9 addition: the app shell, the Room and keyboard stickers

**Status: approved by the owner (2026-12-24). Building has not started; the owner will say when.**
Except where it says "built", nothing here exists yet. When work starts, `docs/REQUIREMENTS.md` is
updated first.

## 1. The app is a host for separate parts

- Ma3an has a home screen that leads to separate parts: **Room** and **Tasks**.
- They are **fully isolated** for now: neither shows the other's data. Linking them can come later.
- **Tasks stays exactly as it is today** (owner, 2026-12-24): personal, couple and group spaces,
  habits and the misbaha, with or without a partner. Only the Room changes. This replaces the
  earlier couples-only design (MA3-322) for Tasks.
- A new part can be added later without changing the existing ones.

**Added by the owner while building (2026-12-24):** Tasks has nothing of the Room. A couple
space has no Room entry, statuses or mood badge and no switch for Room messages; the Room card
and push taps are the only ways in. The habit reminder on the member sheet stays.

## 2. Home screen

The Room card is at the top, with its own design. It always shows one of three states:

| State | The card shows |
|---|---|
| No partner | Invite or join |
| Waiting | Waiting for the partner to join or approve |
| Paired | The way into the Room: two pictures joined by a string, the Room's name, days together, the next date, the partner's status, and a pill for each kind of new thing |

Home is outside the date lock. Only dates marked "show on home" appear on the card, and a mark says
only what kind of thing is new (chat, scheduled, secret), never its content or sender.

**One room per person.** It exists once the partner accepts. It uses the couple space's pairing,
so the one visible change to Tasks is that a person cannot have a second couple space.

## 3. Inside the Room

The Room's home is a **shared live board**, not the chat.

| On the home screen | |
|---|---|
| Header | Your partner's nickname. A status circle each floats under it: theirs at one edge, yours at the other |
| Board | Draw together |
| Tools | Pen, colours, eraser, undo |
| Separate buttons | Chat, Nudge, Settings |

**Board rules**

- Each stroke appears on the other phone while you are both there, and is saved.
- Either partner can erase anything, including the other's drawing.
- Undo removes only your own last stroke.
- Drawing sends **no notification**.
- Simple and good looking. No layers, shapes or photos in this version.

**Chat** holds messages and stickers. **Nudge** is its own button, one tap from the board.
Limits (built): 3 pings in 5 minutes, 200 a day. A nudge is a notification only; it is not a
chat message.

**Nicknames** (built rule): each of you names the other, and the person named can see it.

**Notifications** (messages, pings, mood changes) use the couple theme. Tapping a message opens
the chat; tapping a ping opens the Room.

**Theme:** a warm couple look across the Room.

## 4. Date lock

- The room creator writes a question. The answer is a **date**, with an optional time.
- Both partners can change the question and answer in the Room settings.
- Only a hash of the answer is stored.
- After 5 wrong tries there is a waiting period, because dates are easy to guess.

As built (steps 1 and 4):

- The lock is off until the room creator sets it, which needs a joined partner. A new partner
  starts without the old one.
- "Forgotten answer": the locked-out person asks for a reset, and the partner approves it from
  their own phone. A reset nobody has to ask for would let anyone holding one phone remove the lock.
- Changing the question or the date needs the current answer.
- One right answer keeps the Room open until the next 9:00 on the phone's clock (§9).
- The Room settings are rows only. Each change is its own screens, one question each: the current
  date, then a suggested or own question, then its date. Changing only the date skips the question.
- Each wait after 5 wrong tries is double the last one (15 minutes up to 24 hours).
- The lock guards the app's screens. It does not encrypt: notification previews still show message
  text, and the database still lets a signed-in member read their own Room.

## 5. Keyboard stickers

- The chat accepts images sent by the keyboard (Samsung stickers, Bitmoji and similar).
- They arrive as stickers and are saved in the tray for both of you.
- Sent as they are: no background cut-out and no outline. Animated ones become still pictures.
- WhatsApp packs cannot be pulled from WhatsApp; only what the keyboard sends.

## 6. Not in this sprint

Drawing on the partner's wallpaper or lock screen, home screen widgets, secret messages,
scheduled messages, voice notes and photos.

## 7. Build order

1. The Room card at the top of the home screen, one room per person. Tasks is not changed.
2. Room home with the live board, header and buttons.
3. Keyboard stickers.
4. Date lock.
5. Couple theme and notifications.

Steps 2 and 3 need new native code, so they share one new APK.

## 8. Decided with the approval

1. **The lock asks again** after the app was closed or unused for 5 minutes. Replaced twice; the
   current rule is in §9: at the next 9:00.
2. **Forgotten answer:** the partner can reset it from their own phone.

## 9. Next round (asked 2026-12-24, waiting for the owner to say when to build)

- **Board is dark in every theme** (light and dark mode), the same on both phones. Ink is light;
  black ink already drawn must show as a light colour.
- **Pen colours:** the fixed colours stay, plus any colour picked from a colour palette.
- **Date lock:** date and time pickers instead of typing (written on
  `MA3-322-lock-date-picker`, not merged).
- **The Room is separate from couple spaces** (confirmed by the owner). No Room until one partner
  creates it, setting the question and date, and the other joins. A new Room starts empty; old test
  data stays in the database. Couple spaces in Tasks are tasks only, with no one-couple-space limit.
- **The lock asks once a day** (owner, 2026-12-24): one right answer keeps the Room open, also
  after the app is closed, until the next 9:00 on the phone's clock. This replaces asking on every
  entry and the 5-minute rule. Accepted: until then, anyone holding the unlocked phone can open it.
- **Board redesign** (the current screen looks and is ordered badly): modern layout and buttons.
  Pen types (pen, brush, marker, glow) with sizes; eraser with sizes, rubbing out only what it
  touches. The mockup is approved by the owner before building.

### As built: the separate Room and the lock

- A Room is a space of type `room`. Couple spaces stopped being Rooms: what they held of the old
  Room stays in the database and nobody can read it.
- A Room is never without a question, so "reset" means the partner chooses a new question and date.
  Someone alone in a Room who forgot can only leave it, which deletes it.
- A partner who leaves loses the Room; the other keeps it, with the same question, and a later
  partner sees nothing from before joining.
- The phone saves, per person and Room, when the unlock ends and which lock was answered (its
  question and when it last changed), never the answer. It is removed on sign-out and on leaving
  the Room.
- A changed question or date asks again on the other phone too, the next time a Room screen opens
  or the app comes back to the front; a Room screen left in front does not look by itself.
  `room_lock_state` says when the lock changed (`changed_at`, migration `20261226000100`);
  until that is applied, a change of the date alone goes unnoticed.
- Offline, the saved unlock still opens the Room on what the phone has cached.

## 10. Upcoming sprints: Room or Tasks (2026-12-24)

The Room and Tasks are separate, so every story still to be built belongs to one side. Former "couple only" stories are Room stories: they require a Room (`spaces.type = 'room'`), live inside it behind the date lock, and never change a Tasks screen. Alarm stories are removed and left out.

Jira holds the order below (reordered 2026-12-24): Room sprints first, then Tasks sprints, none mixing the two. It replaces the sprint numbers of ROADMAP_PLAN.md for unfinished work.

| Jira sprint | Stories | Points |
| --- | --- | --- |
| Room 1: Release A | MS7, MS8, CP1, CP2, CP3, MO1, then X12 | 42 |
| Room 2: Media and secrets | X7, X8, SM5, SM6, SM3, SM4, SM1, SM2, MO6, SM7, CP6 | 57 |
| Room 3: Plans | PL1, PL2, PL3, PL4, PL5, PL6, PL7 | 39 |
| Room 4: Memories | ME1, PL8, ME2, ME3, ME4, SM8, MO4, MO9 | 38 |
| Room 5: Motion and sounds | MO2, MO3, MO5, MO11, LC6 | 29 |
| Room 6: Widgets | WG1, WG2, WG3, WG4 | 29 |
| Tasks 1: Habits | HB1, HB2, HB3, P1, MO7 | 27 |
| Tasks 2: Misbaha | MO8, HB5, HB4 | 16 |

- WG3 and WG4 (draw and send, canvas widget) overlap the live board already built: re-scope them to "the board on a widget".
- **Open:** a home-screen widget or an app-home banner would show Room things without the date lock. Until the owner decides, Room content stays inside the Room.
