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
| Paired | The way into the Room |

**One room per person.** It exists once the partner accepts. It uses the couple space's pairing,
so the one visible change to Tasks is that a person cannot have a second couple space.

## 3. Inside the Room

The Room's home is a **shared live board**, not the chat.

| On the home screen | |
|---|---|
| Header | Your partner's nickname, and both moods and statuses |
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
Limits (built): 3 pings in 5 minutes, 200 a day.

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
- Changing the question needs the current answer.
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

1. **The lock asks again** after the app was closed or unused for 5 minutes.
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
- **The lock asks on every entry.** This replaces the 5-minute rule.
- **Board redesign** (the current screen looks and is ordered badly): modern layout and buttons.
  Pen types (pen, brush, marker, glow) with sizes; eraser with sizes, rubbing out only what it
  touches. The mockup is approved by the owner before building.

### As built: the separate Room and the lock on every entry

- A Room is a space of type `room`. Couple spaces stopped being Rooms: what they held of the old
  Room stays in the database and nobody can read it.
- A Room is never without a question, so "reset" means the partner chooses a new question and date.
  Someone alone in a Room who forgot can only leave it, which deletes it.
- A partner who leaves loses the Room; the other keeps it, with the same question, and a later
  partner sees nothing from before joining.
- The photo picker used to make a sticker does not end the visit.
