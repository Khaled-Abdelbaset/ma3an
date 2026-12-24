# Ma3an: design and animation spec

Last updated: 2026-12-15 · Owner: Khaled · Applies to: `REQUIREMENTS.md` (F, P) and `NEW_FEATURES.md` (A, M, C)

Every feature in Ma3an has its own look, motion, haptic and sound. A normal message and a secret message should never feel the same. The app's mood follows the couple's status: love turns it warm and full of hearts, sad turns it soft and blue.

The patterns below follow what well-known apps do well:
- iMessage's "send with effect" and full-screen effects;
- Telegram's animated emoji and reactions;
- Snapchat and WhatsApp's view-once reveal;
- Duolingo's celebrations;
- the Samsung Clock ringing screen.

All visuals and animations are our own designs; nothing is copied from those apps.

---

## 1. Motion system

### 1.1 Tools

| Need | Library |
| --- | --- |
| UI motion (springs, gestures, layout changes) | `react-native-reanimated` + `react-native-gesture-handler` |
| Character and illustration animations (hearts, envelope, flame, confetti) | `lottie-react-native` with our own Lottie files |
| Particles and shaders (falling hearts, rain, sparkles, blur reveal) | `@shopify/react-native-skia` |
| Haptics | `expo-haptics` (and native vibration patterns for nudges and alarms) |
| Short UI sounds | `expo-audio` |

### 1.2 Tokens

All durations, easings and haptics come from one tokens file, so the whole app feels consistent.

| Token | Value | Used for |
| --- | --- | --- |
| `motion.fast` | 150 ms | Taps, toggles, small state changes |
| `motion.base` | 250 ms | Bubbles appearing, cards expanding |
| `motion.slow` | 450 ms | Screen transitions, reveals |
| `motion.celebrate` | 1.2–2 s | Full-screen effects (hearts, confetti) |
| `spring.soft` | damping 18, stiffness 180 | Bubbles, cards |
| `spring.bouncy` | damping 10, stiffness 220 | Stickers, reactions, checkmarks |
| `haptic.tap` | Light impact | Any button, misbaha tap |
| `haptic.success` | Success notification | Habit done, message sent |
| `haptic.heavy` | Heavy impact | Every 33 on the misbaha, nudge received |

### 1.3 Rules

- **Reduce motion:** if Android's "remove animations" setting is on, every effect falls back to a short fade. Particles are turned off.
- **Performance:** 60 fps on a mid-range Android phone. Particle effects are capped at about 60 particles and stop after their duration. An ambient effect pauses when the app is in the background.
- **Every effect can be skipped:** tap anywhere to end a full-screen effect early.
- **Sound is off by default** for UI effects. One switch in settings turns it on; nudges and alarms follow their own settings.
- **RTL:** messages slide in from the right for the sender, and every direction-based motion is mirrored for Arabic.

---

## 2. Mood themes (status → whole-app look)

When a status is set (M4), the room takes on that mood: colors, a background effect, and the style of the status sticker. The theme fades in over `motion.slow` and stays until the status changes or expires.

| Status | Colors | Ambient effect | Sticker animation | Haptic on receive |
| --- | --- | --- | --- | --- |
| بحبك / love | Deep red and pink, warm gradient background | Hearts float up slowly from the bottom | Heart beats twice, then pulses softly | Two soft beats, like a heartbeat |
| وحشتني / miss you | Rose and lavender | A few hearts drift across, slower and further apart | Sticker hugs itself, with small hearts | Long soft vibration |
| سعيد / happy | Warm yellow and orange | Small sparkles twinkle | Sticker bounces and spins once | Light double tap |
| زعلان / sad | Soft blue and grey, slightly darker | Light rain falls behind the chat | Sticker droops, with a small tear | One soft, slow vibration |
| متضايق / angry | Deep orange and red, with a subtle shake | Faint heat shimmer at the edges | Sticker shakes, with a puff of steam | Short sharp buzz |
| مستنيك / waiting | Calm teal | A slow pulsing ring around the partner's photo | Clock ticks, sticker taps its foot | None |
| في الشغل / at work | Neutral slate | None (keeps focus) | Briefcase opens and closes | None |
| بذاكر / studying | Calm green | None | Book flips pages | None |
| نايم / sleeping | Night navy with stars | Stars twinkle slowly; the room dims a little | Moon rocks, "z z z" floats up | None (silent) |
| Custom | Colors picked from the chosen emoji | Soft emoji confetti once | Emoji pops in | Light tap |

**Where the theme shows:**
- the room's background, header and bubble colors;
- the status circles of the room;
- a small tinted ring around the partner's photo on the home screen and in My spaces;
- the Today screen of a couple space, as a light tint so the habits stay readable.

**Whose status drives the theme:** the most recent status wins. Whichever partner set a status last, the room takes that mood for both of them, until either partner sets a new one or it expires. If the latest status expires, the room falls back to the other partner's status if it is still active, otherwise to the default theme.

**As built (MA3-10):** only the Room chat takes the mood (grounds, lines, mood chips and bubbles; the ground crossfades). The board stays dark, and Tasks and the home screen are unchanged by the owner's decision. One palette covers every custom status. Ambient effects, sticker animations, mood haptics and the photo ring are later stories.

---

## 3. Messages and the Room

### 3.1 Sending and receiving

| ID | Feature | Sending | Receiving | Haptic / sound |
| --- | --- | --- | --- | --- |
| M2 | Text message | Bubble rises from the input field with `spring.soft`; ticks animate from one to two to colored when read | Bubble slides in from the left with a slight scale-up | `haptic.tap` on send |
| M2 | Send with effect | Long-press the send button to pick an effect: hearts, confetti, fireworks, kiss, balloons, "gentle" (text fades in letter by letter), "loud" (bubble slams in and shakes) | The effect plays full-screen once, when the partner opens the room | Effect's own haptic |
| M3 | Sticker | Sticker flies from the picker to the chat with `spring.bouncy` and lands with a small bounce | Sticker plays its Lottie loop once, then rests on the last frame | `haptic.tap` |
| M4 | Status sticker | Big sticker with its mood animation (§2); the room's theme crossfades to the new mood | Same, plus the theme change | Mood haptic (§2) |
| M5 | Nudge | Phone icon wiggles; a wave ripples out from the button | The whole room shakes for 400 ms; the partner's phone vibrates in a distinct pattern | Distinct nudge pattern |
| M6 | Sound / voice note | Waveform draws itself as you record; the bubble shows a live waveform | Waveform fills with color as it plays; playback speed chip animates | `haptic.tap` on start/stop |
| M7 | Scheduled message | Bubble gets a small clock badge and a dashed outline; it slides into a "scheduled" tray | At delivery time it arrives like a normal message, with a soft clock-chime ripple once | Soft chime (if sound is on) |
| C21 | Reactions | Long-press a bubble: reactions fan out in an arc; the chosen one pops onto the bubble | Reaction bounces onto the bubble with a small burst of the same emoji | `haptic.tap` |
| C21 | Reply | Swipe a bubble right to reply; it springs back with a quote preview above the input | Quote preview highlights when tapped and scrolls to the original | Light tick at the swipe threshold |
| C22 | Typing | Three dots that bounce in the partner's theme color | Same | None |

### 3.2 Secret messages

A secret message must feel different from the first frame to the last.

| Stage | Design and motion |
| --- | --- |
| Composing | Its own screen, one question at a time: words, a sticker or voice; then the words or sticker and how they vanish, or a recording of at most 10 seconds to listen back to. Very round, filled shapes with no hard borders |
| Sending | A **sealed envelope**; the seal is pressed onto it with a spring |
| Waiting | Never in the chat: a dot on the Room's Secret icon and an envelope in the Secret screen; no preview of the content anywhere, push included |
| Opening | Over the night sky, the same in light and dark: a floating envelope, "A secret, just for you". Partner presses and holds the heart: the flap lifts, the letter rises, the words fade in, hearts float up and a soft sound plays once (screenshots blocked). The timer starts when the words are fully visible |
| Voice note | The same envelope and sound; then "{name} is whispering to you" with a microphone and moving bars while it plays once, and the letter dissolves |
| Sticker | The same envelope and sound; the sticker pops out, bounces twice and hearts float up. Still under "remove animations" |
| Timer mode | A ring around the content counts down with the seconds; for the last 2 seconds the ring turns red and pulses |
| Disappearing | The content breaks into particles that drift up and fade (Skia dissolve), over about 600 ms |
| After | A line in the Secret screen's history, on both sides: who sent it and when it was opened |

### 3.3 Couple taps

| ID | Feature | Design and motion |
| --- | --- | --- |
| C1 | Thinking of you | Hold the heart button: it fills up, then releases a burst of small hearts. The partner sees one heart float across their screen, wherever they are in the app, plus a count badge for the day |
| C5 | Cheers on a finished habit | Partner's habit card does a quick shine sweep, and the chosen emoji bursts from it |

---

## 4. Habits (MVP)

| ID | Feature | Design and motion |
| --- | --- | --- |
| F12 | Daily check | Checkbox draws its checkmark stroke (Lottie), the card shifts to the done color, `haptic.success` |
| F13 | Misbaha | Each tap sends a ripple from the touch point and a bead slides along a curved string at the top. Every 33: a ring pulse plus `haptic.heavy`. At the target: the beads gather into a full circle that glows, then a soft confetti in the space's color |
| F14 | Members' status | When a partner finishes, their avatar on the card fills with a ring that closes clockwise, and their "خلّصها 7:40 ص" slides in under it |
| F15 | Done together | When the last member finishes, the card flips over with a "خلصتوها سوا" face and two avatars that come together with a small heart between them |
| F15 | All habits done for the day | Full-screen celebration once a day: confetti or hearts in the space's theme, plus the streak number rolling up |
| F15 | Streak | A flame next to the number; it grows a size at 7, 30 and 100 days. If the streak breaks, the flame becomes smoke (no sad sound, no shame message) |
| F18 | Sections | Sections collapse and expand with a smooth height change; each section header shows its own small progress ring |
| F17 | Space background | When changed, the new background crossfades in with a slight zoom-out |

---

## 5. Couple hub

| ID | Feature | Design and motion |
| --- | --- | --- |
| C2 | Mood check-in | Pick a mood on a ring of emojis that scales up under the finger. Both moods sit side by side on the home screen; if they match, a small spark connects them |
| C3 | Canvas widget | On send, the drawing shrinks into a paper plane that flies off. The partner's widget redraws it stroke by stroke the first time they open the app (replay animation) |
| C4 | Daily question | The partner's answer is shown blurred with a lock until you answer; after you answer, the blur clears from the center outward |
| C7 | Countdown | Flip-clock digits for days; on the day itself, a full-screen celebration; 7 days before, the countdown card gets a gold shimmer |
| C8 | Anniversary | Home screen gets a themed banner for the day (rings for engagement, cake for birthdays) |
| C10 | Shared lists | Ticked items get struck through with a hand-drawn line and drop to the bottom; the partner's ticks arrive with their avatar briefly shown on the item |
| C12–C14 | Album and memories | Photos open with a shared-element zoom from the grid; "On this day" arrives as a polaroid that develops (fades from white) |
| C25 | Plan categories | Each category is a card with its color, icon and a peek of its next plan; tapping expands it into the category screen with a shared-element transition |
| C26–C27 | Plan and timeline | Plan opens on its cover photo, which shrinks into the header as you scroll; timeline steps connect with a line that draws itself down as you scroll; the current step glows on the day |
| C28 | Plan checklist | Ticks use the habit checkmark; the plan's progress ring fills on the card |
| C31 | Plan done | Card flips to a polaroid stack of its photos, then slides into Memories |
| C15 | Open-when letters | A sealed letter with a wax seal and the condition written on it; opening plays the same unseal as secret messages but slower, and the letter stays (it doesn't disappear) |

---

## 6. Alarm

| ID | Feature | Design and motion |
| --- | --- | --- |
| A8 | Ringing screen | Large time in the middle, a slowly pulsing ring behind it, the label above; swipe up to dismiss (the screen lifts away), swipe sideways to snooze |
| A12 | Alarm list | The next alarm sits in a large card at the top with a live countdown; toggles slide with `spring.soft`; a turned-off alarm fades to 50 % |
| A15 | Move between groups | Long-press lifts the alarm (shadow + scale 1.05); drag over a group and it highlights; drop with a bounce |
| A16 | Group toggle | All alarms in the group flip their switches one after another, top to bottom, like dominoes |
| C16–C17 | Partner alarm | Ringing screen shows the partner's photo and "صحاك …" with a heart pulse; the voice note's waveform moves as it plays |
| C18 | Wake-up confirmation | The person who set it gets a sun rising over the partner's photo, with the wake-up time |
| C19 | Dismiss challenge | Math: numbers pop in one by one. Shake: a meter fills as you shake. Typing: letters turn green as they match |

---

## 7. Assets to design

| Asset | Type | Count (first version) |
| --- | --- | --- |
| Status stickers | Lottie, loop | 9 + custom emoji frame |
| Send effects | Lottie or Skia particles | 7 |
| Sealed envelope (seal, crack, open) | Lottie | 1 set |
| Checkmark, flame, done-together flip, celebration confetti | Lottie | 4 |
| Misbaha beads and ring | Skia (drawn in code) | 1 |
| Mood theme palettes | Color tokens (light and dark) | 10 |
| Ambient effects (hearts, rain, sparkles, stars, shimmer) | Skia particles | 5 |
| UI sounds (send, chime, nudge, celebrate) | Short audio files | 4–6 |

Free Lottie files from public libraries are fine only when their license allows commercial use and modification. Check each one, and keep the source and license in `assets/LICENSES.md`.

---

## 8. Open questions

- Should mood themes also tint the habits screens, or only the room?
- Do send effects play every time the room opens, or only the first time the message is seen (proposed)?
- Who designs the Lottie assets: you, a designer, or a licensed pack to start with?
