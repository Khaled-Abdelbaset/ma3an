# QA checklist (device test, Sprints 1-5)

Tick each line on a real phone with the dev build. "Expected" is the acceptance criterion from Jira.
Use two accounts (A = owner, B = member) on two phones, or one phone plus a second sign-in, where marked **2 accounts**.
Repeat the visual lines in light and dark, Arabic and English (see the last section).

How this list fits the rest of the testing, the test-account rules and the scripted two-phone scenarios: [TEST_STRATEGY.md](TEST_STRATEGY.md). The scenarios map to the sections below:

| Scenario (TEST_STRATEGY § 3) | Checklist section |
| --- | --- |
| [S1 Invite and join](TEST_STRATEGY.md#s1-invite-and-join) | 2. Spaces, invite and join |
| [S2 Live updates](TEST_STRATEGY.md#s2-live-updates) | 3. Habits and Today, 4. Misbaha |
| [S3 Done together](TEST_STRATEGY.md#s3-done-together) | 3. Habits and Today |
| [S4 Push and reminders](TEST_STRATEGY.md#s4-push-and-reminders) | 9. Reminders, 10. Push notifications |
| [S5 Nickname privacy](TEST_STRATEGY.md#s5-nickname-privacy) | 7. Profile and nicknames |
| [S6 Leaving and removal](TEST_STRATEGY.md#s6-leaving-and-removal) | 2. Spaces, invite and join |
| [S7 Offline, then reconnect](TEST_STRATEGY.md#s7-offline-then-reconnect) | 3. Habits and Today (airplane-mode line) |
| [S8 Language switch and RTL](TEST_STRATEGY.md#s8-language-switch-and-rtl) | 8. Language switch, 11. Design |

Never write passwords or tokens in this file or in a results table.

## 1. Sign-in and Google (MA3-11, 12, 13, 14, 144)

- [ ] Sign up with name, email, password (6+ chars). Expected: account created, lands on home.
- [ ] Sign up with a 5-character password. Expected: clear Arabic error, no account.
- [ ] Sign up again with the same email. Expected: clear Arabic "duplicate email" error.
- [ ] Sign in with a wrong password. Expected: clear Arabic error.
- [ ] Show/hide password toggle. Expected: text toggles; focus, error and loading states look right on inputs.
- [ ] Continue with Google (new Google account). Expected: account created, name and email come from Google.
- [ ] Continue with Google using the same email as an email account. Expected: opens the same account, no second one.
- [ ] Welcome screen. Expected: logo, value line, Google primary button, email as secondary path.
- [ ] Close and reopen the app. Expected: still signed in, goes straight to the last space.
- [ ] Sign out. Expected: asks to confirm first, then returns to sign-in.
- [ ] Uninstall/reinstall (or new phone), sign in again. Expected: spaces, habits, history and streaks are back.

## 2. Spaces, invite and join (MA3-18, 19, 20, 21, 22, 145) **2 accounts**

- [ ] Create a Personal space. Expected: ready at once, no invite code.
- [ ] Create a Couple space. Expected: shows a 6-character invite code.
- [ ] Create a Group space. Expected: shows an invite code.
- [ ] Share the code (share sheet / copy button). Expected: Android share sheet opens; copy puts the code on the clipboard.
- [ ] B joins A's couple space with the code. Expected: B is a member; A sees B appear.
- [ ] A third person tries to join the couple space. Expected: "space full" error.
- [ ] B enters a wrong code. Expected: "wrong code" error.
- [ ] B enters the code of a space B is already in. Expected: "already a member" error.
- [ ] Group with 10 members, an 11th tries to join. Expected: "space full" error.
- [ ] A creates a new invite code. Expected: new code shown; the old code no longer works.
- [ ] Home shows all spaces as cards. Expected: progress ring, streak, member avatars, space color/background.
- [ ] Home with no spaces. Expected: friendly empty state with create / join buttons.
- [ ] B leaves the space (confirm dialog first). Expected: A's list/members update without restart.
- [ ] A removes B (confirm dialog first). Expected: B loses access at once, B's list updates.
- [ ] Owner of a group leaves. Expected: member who joined earliest becomes owner.
- [ ] A deletes a space (confirm first). Expected: gone for every member.
- [ ] After leaving, past check-ins remain in the space history for others.

## 3. Habits and Today (MA3-25, 26, 27, 28, 29, 31, 32, 146)

- [ ] Add a Check habit with an empty title. Expected: blocked with an error.
- [ ] Add a Check habit. Expected: appears for every member (B sees it live).
- [ ] Add a Counter habit with target 1, 100001, then 100. Expected: 1 and 100001 rejected; 100 accepted (range 2 to 100,000).
- [ ] Add each preset chip (سبحان الله، الحمد لله، الله أكبر = 33 each, لا إله إلا الله، الاستغفار، الصلاة على النبي). Expected: title and target filled in.
- [ ] Edit a habit's title, type, target. Expected: past check-ins stay.
- [ ] Lower a counter's target below today's count. Expected: today's count capped at the new target.
- [ ] Delete a habit. Expected: dialog warns it is deleted for every member; gone for B too.
- [ ] Tap a Check habit. Expected: checks instantly; tap again unchecks.
- [ ] Check a habit and close the app right away, reopen. Expected: it was saved.
- [ ] Turn on airplane mode, tap a habit. Expected: on failure the screen reloads the true state.
- [ ] B checks a habit. Expected: A sees B's check and finish time (e.g. خلّصها 7:40 ص) within a few seconds, no pull to refresh.
- [ ] Both finish a habit. Expected: it turns green (done together) with a subtle celebration.
- [ ] Header. Expected: streak, done-together ring and 7-day strip.
- [ ] Streak with today unfinished. Expected: streak is not broken.
- [ ] Phone date passes local midnight. Expected: new day starts with fresh counts.
- [ ] Habit added today / member who joins mid-day. Expected: counts for done-together from the next day.
- [ ] Habit cards. Expected: large tap targets, animations, haptics, avatars and finish times.

## 4. Misbaha (MA3-30, 147)

- [ ] Open a Counter habit. Expected: full-screen misbaha with dhikr text, count and target large in the middle.
- [ ] Tap anywhere. Expected: +1 with light vibration.
- [ ] Reach 33 (and 66, 99) and the target. Expected: stronger vibration.
- [ ] Undo 1. Expected: count goes down by 1, never below 0.
- [ ] +10 and +100. Expected: count rises; never above the target.
- [ ] Leave while counting, reopen. Expected: count saved.
- [ ] Other member's Today view. Expected: shows the updated count live.
- [ ] Use one-handed in light and dark. Expected: circular progress, controls reachable, readable Arabic typography.

## 5. Sections (MA3-28)

- [ ] Add a section (e.g. الصباح). Expected: appears as a heading on Today with its own progress.
- [ ] Rename and reorder sections. Expected: change shows for B too.
- [ ] Move a habit to another section. Expected: habit appears under the new heading.
- [ ] Delete a section with habits. Expected: asks whether to delete its habits or move them to another section; both options work.

## 6. Space settings and photo (MA3-23, 148)

- [ ] Change the space title. Expected: shows on every member's phone.
- [ ] Choose a background color. Expected: applies everywhere the space shows; text stays readable.
- [ ] Choose a background photo from the gallery. Expected: resized before upload, shown on every member's phone, text stays readable.
- [ ] Open the photo URL as a non-member (or sign in as an outsider). Expected: not readable.
- [ ] Settings, members list, destructive actions. Expected: consistent headers, spacing, red destructive styling, confirm dialogs.

## 7. Profile and nicknames (MA3-24, 148)

- [ ] First Google sign-in. Expected: name and photo come from Google.
- [ ] Edit own name and photo. Expected: others see the new name/photo.
- [ ] A sets a nickname for B. Expected: A sees the nickname everywhere (Today, members, notifications).
- [ ] B's view in a group space. Expected: B never sees A's nickname for B (private).
- [ ] B's view in a couple space: open A's member sheet. Expected: B sees what A calls B, read-only; a change by A shows within about 30 s with "Updated just now".
- [ ] Remove a nickname. Expected: B's own name shows again.

## 8. Language switch (MA3-143)

- [ ] Toggle in profile/settings Arabic to English. Expected: clear prompt, app restarts, LTR layout and English text.
- [ ] Toggle back. Expected: RTL and Arabic after restart.
- [ ] Close and reopen. Expected: the choice is remembered.
- [ ] First install with phone language English / Arabic / other. Expected: follows phone language, falls back to Arabic.
- [ ] Browse every screen. Expected: no hardcoded or missing strings in either language.
- [ ] Numbers, dates, times. Expected: Arabic-Indic digits in Arabic, Latin digits in English.

## 9. Reminders (MA3-33)

- [ ] Add a habit with a time (e.g. 9:00 ص). Expected: every member gets a reminder at that time.
- [ ] Close the app fully before the time. Expected: reminder still fires.
- [ ] Member already finished the habit today. Expected: no reminder for them.
- [ ] Change the time. Expected: new time applies on every member's phone, old one does not fire.
- [ ] Remove the time. Expected: no more reminders.

## 10. Push notifications (MA3-34) **2 accounts**

- [ ] A adds a habit. Expected: B gets a push within seconds, e.g. "[nickname] ضاف: الاستغفار 1000".
- [ ] Sender check. Expected: A gets no push for their own habit.
- [ ] B has a nickname for A. Expected: the push uses B's nickname for A (A's own name if none).
- [ ] Tap the push (app closed, then app in background). Expected: opens that space.
- [ ] Copy button on the invite screen. Expected: copies the code.

## 11. Design, light/dark, Arabic/English (MA3-142, 144-149)

- [ ] Switch phone to dark mode. Expected: all screens readable (WCAG AA contrast), no white flashes.
- [ ] Switch back to light. Expected: same.
- [ ] Walk every screen in Arabic (RTL). Expected: icons, arrows and alignment flipped correctly.
- [ ] Walk every screen in English (LTR). Expected: same.
- [ ] Arabic: tap into every input (sign-in, sign-up, create space, join code, habit name, nickname, section name). Expected: typed and placeholder text has padding on both sides and never touches the border; empty and filled both checked.
- [ ] Arabic: email and password fields. Expected: Latin text starts at the right edge, in line with the label; the eye icon sits at the left end.
- [ ] Arabic: back arrow, row chevrons and logout icon. Expected: the back arrow points right, row chevrons point left; plus, minus, check and chevrons up/down unchanged.
- [ ] Arabic: mixed text (a Latin nickname or habit name next to Arabic, numbers with units). Expected: reads in the right order, no clipped or reversed characters.
- [ ] Arabic: invite code, join code and reminder time. Expected: code stays left-to-right and centered; time reads naturally.
- [ ] Arabic: member badges, overflow menu, week strip. Expected: sit at the correct edge; week strip runs oldest on the right to today on the left.
- [ ] Steppers, Arabic and English (DESIGN.md 9.3): add-habit goal and the habit sheet counter. Expected: minus on the LEFT, plus on the RIGHT in both languages; tapping plus raises the number.
- [ ] Reminder time picker, Arabic and English: Expected: hour on the left, ":" then minute on the right, plus above and minus below each; the chosen time reads the same on the reminder field (for example ٩:٠٥ م / 9:05 PM).
- [ ] Misbaha keys, Arabic and English: Expected: −1 on the left, then +10, then +100; the sign sits before the digits (+١٠, not ١٠+); no "Undo" word or arrow; keys are easy to hit with the right thumb; tapping the disc still adds one.
- [ ] Tabs and segmented controls (kind, language, theme, clock, AM/PM) in Arabic. Expected: the first option on the right.
- [ ] One hand, Arabic, right thumb: check a habit, count a counter, finish the misbaha, pick a reminder time and save. Expected: every one of these is reachable without shifting the grip; only rare actions (back, menu, profile) sit in the top corners.
- [ ] Arabic with largest font size on sign-in, sign-up and home. Expected: no text touches a border.
- [ ] App icon (adaptive) and splash. Expected: new brand style.
- [ ] Loading, empty and error states. Expected: skeleton loaders, empty states, friendly error with retry.
- [ ] Largest system font size. Expected: nothing cut off.
- [ ] Touch targets. Expected: at least 48dp, screen-reader labels present.
- [ ] Toasts, buttons, inputs, cards. Expected: consistent look from `src/components/ui/`.

## 12. Data cache, offline and sign-out (MA3-267) **2 accounts**

- [ ] Open Home, go into a space, go back, open it again. Expected: no skeleton and no jump on the second visit; the greeting and your photo are there from the first frame.
- [ ] Open a space you have not opened since the app started. Expected: the header (title, background, faces, streak) appears together, with no "member" names that change and no rows that move.
- [ ] Open "add habit". Expected: the section picker is there at once.
- [ ] Close the app completely (swipe it away) and open it again. Expected: Home and the space open with the last copy, then update quietly.
- [ ] Turn on airplane mode, open Home and a space. Expected: both open with the last copy and a yellow "you're offline" banner; no red error banner.
- [ ] In airplane mode, tap a check-in or the misbaha. Expected: nothing changes and a friendly message says check-ins need a connection.
- [ ] Turn airplane mode off. Expected: within about 15 seconds the banner disappears and the data refreshes (also after your partner checked something meanwhile).
- [ ] A taps a check-in on phone A. Expected: phone B (space open) and B's Home progress update without a pull-to-refresh.
- [ ] Sign out, then sign in as a different account. Expected: no space, name or nickname of the first account appears, not even for a moment. Repeat after force-closing the app between the two.
- [ ] Change your name and photo in Profile, go back. Expected: Home shows them at once, and your partner sees them in the space.
- [ ] Remove or leave a space from another phone while this one has it open. Expected: this phone steps back to Home; the space is gone from the list.

## 13. The couple Room (MA3-179) **2 phones**

- [ ] (MA3-322) Only the home's Room card (and a push tap) opens the Room: a couple space screen and its menu have no Room entry, status or mood, and its home tile has no mood badge.
- [ ] (MA3-322) Card with no Room: create (question and date required) and join by code; waiting shows the code; paired opens the board. A couple space code is refused by the Room join and a Room code by the space join.
- [ ] (MA3-322) Paired card with dates shown on home: "N days of us" with that date's name, and one line for the next date, all inside the card. A date not shown on home never appears; with none there is no gap. On the day itself the card celebrates it. Tapping opens the Room home.
- [ ] (MA3-322) **2 phones** Card marks: a chat message, a scheduled message and a secret message each add their own icon, also while the Room is locked and after coming back to the app. Opening each one removes only its mark.
- [ ] (MA3-322) Paired card in Arabic and English, light and dark, largest text size, long nickname and long date name: nothing overlaps, the days and the time left stay readable, and TalkBack reads all of it.
- [ ] (MA3-322) A new Room is empty; couple spaces in Tasks have no chat, board or statuses, and a person can have several of them.
- [ ] (MA3-322) Date lock: one right answer lasts until the next 9:00 phone time, also after closing the app and restarting the phone; after 9:00 it asks again, also with the Room left on screen; a tapped push obeys the same rule; signing out and leaving the Room forget it; a question or only the date changed on the other phone asks again (needs migration 20261226000000); 5 wrong tries start a wait.
- [ ] (MA3-322) Forgot: one asks, the other chooses a new question on their phone. Alone in the Room, the lock screen offers to leave.
- [ ] (MA3-322) Room settings show rows only. Question: current date, pick or write a question, pick its date. Answer: current date, new date (no question step). Nickname: tap a suggestion or type, save, the partner sees it; go back to their own name. Phone back goes one step back. Calendar and clock open over the steps, in Arabic and English, light and dark. Leave the Room; the other phone goes back to waiting.
- [ ] Room settings, in order: room name, date lock, nickname, safety code, notification sounds, leave. The Room sound picked there is the one Profile shows, and the next message plays it.
- [ ] A message appears on the other phone within a few seconds, both directions, in order.
- [ ] Ticks: clock, one (sent), two (delivered, once the other phone is open), coloured only when the reader has «قراءة الرسائل» on in the privacy screen; switching it off removes the colour.
- [ ] Airplane mode: a message shows «لم تُرسل», retry sends it once; history read before stays; after restarting offline there is no history.
- [ ] Scroll back past 30 messages: older ones load; a new message does not jump the list while reading.
- [ ] Keyboard open: the box and send button sit just above it, send is on the right in Arabic and English.
- [ ] Push with the app closed: generic text by default, message text after turning previews on; tapping opens the Room; no banner while the Room is open; none with the «رسائل الغرفة» switch off or in quiet hours.
- [ ] Leave the Room and let a third account join: it sees no earlier message.
- [ ] TalkBack reads each bubble with sender, time and state.
- [ ] (MA3-180) Long press a message and use delete: "for everyone" (own, under 15 minutes) and "for me"; TalkBack can reach both.
- [ ] Unsend: both phones show «حُذفت هذه الرسالة» at once, and after restarting the app.
- [ ] Delete for me: gone on this phone, still there on the partner's, still gone after restarting and after scrolling back.
- [ ] "Delete for everyone" on a message older than 15 minutes is not offered; airplane mode: unsend and delete say they failed and the message comes back.

## 14. Pings (MA3-183) **2 phones**

- [ ] Room header heart: thinking of you, gentle nudge, long nudge; none of them appears in the chat on either phone, and old ping lines are gone.
- [ ] Receiver with the app closed: one push per ping (never also "new message"), with your nickname for the sender; the gentle nudge vibrates about 3 s, the long one 5 s, thinking of you 7 s (check on the Samsung); tapping opens the Room.
- [ ] Receiver with that Room open: the phone still vibrates.
- [ ] The phone's notification settings list four ping channels; the «التنبيهات الخفيفة» switch off, or quiet hours, stops the push.
- [ ] "Sent in the last 24 hours" counts up; the 4th ping to the partner within 5 minutes is refused with a message.
- [ ] Couple and group: tapping the face of someone with habits left today offers «تذكير بالعادات»; not for yourself, not once they finished; the 4th in a day to the same person is refused; tapping the push opens the space.
- [ ] TalkBack reads the heart button and each option.

## Tap a quote to reach the original (MA3-322) **2 phones**

- [ ] Tap the quote inside a reply whose original is close: the chat scrolls to it and marks it for about two seconds. A quoted text, photo, voice note, sound and sticker all work.
- [ ] Reply to a message more than 30 back, reopen the chat and tap the quote: a small spinner, then the chat arrives at the original.
- [ ] Original unsent, or deleted for me: a kind notice, no scrolling. In airplane mode with an unloaded original: the notice asks to check the connection.
- [ ] While a message is selected, tapping a quote moves the selection instead. Swipe to reply still works on a message with a quote.
- [ ] Arabic and English, large text and TalkBack: the quote reads as a button.
- [ ] The «replying to» bar above the message box is full width, with its close button at the far edge: right in English, left in Arabic, also with a short and a very long quote.

## 14. Status and daily mood (MA3-182) **2 phones**

- [ ] A status circle each shows on the board and in the chat header, and nowhere in Tasks. Theirs is at the start edge, mine at the end edge; an empty one is dashed. Tapping mine opens the picker, and drawing right beside and under a circle still works.
- [ ] First use with «مشاركة مزاجك» off: the picker explains it, the buttons are off, and allowing it in the picker enables them.
- [ ] Set each of a preset and a custom status: the other phone shows it within a few seconds in the Room; no message appears in the chat.
- [ ] (MA3-322, needs the migration and `notify-status`) The picker has one save button. The partner gets one «المزاج» notification: generic text with push previews off, the status with them on; tapping it opens the Room. No message appears in either chat.
- [ ] (MA3-322) With «المزاج» switched off, or in quiet hours, the circles still change and no notification comes. No notification for your own status.
- [ ] (MA3-322) Status messages sent by an older build are gone from the chat, pins and search, and the Room card shows no «new message» mark for them.
- [ ] Set one for an hour (or «اليوم» just before midnight): it disappears by itself on both phones without a refresh.
- [ ] With no status my circle is a dashed «+» with «حدّد حالتك»; theirs is a dashed circle with «بدون حالة».
- [ ] Switch «مشاركة مزاجك» off: my status disappears from the other phone.
- [ ] Airplane mode: saving shows an error in the picker; trying again after reconnecting saves it once.
- [ ] Arabic and English, large text, dark mode and TalkBack: chips and picker read and fit.

## 14. Stickers (MA3-181, MA3-249) **2 phones**

- [ ] The sticker button opens the panel in place of the keyboard; the back button closes it; tapping the text box closes it.
- [ ] A sticker shows large, without a bubble, on both phones, with time and ticks; the closed app gets a push «ملصق» (previews on).
- [ ] Recent and favourite (long press) stickers are still there after closing the app. Bundled stickers work offline.
- [ ] Profile > licences shows the Noto notice and both licence texts.
- [ ] With no server pack, the Packs tab shows only «حالاتنا» and «الرموز». After adding one (docs/STICKERS.md): it appears without a new APK, downloads on first view, and still draws in airplane mode.
- [ ] Fresh install: make a sticker from a photo; the model download shows progress; preview on light and dark; "save and send" and "save only".
- [ ] A photo with no clear subject offers the whole photo with an outline; first use offline gives a clear message.
- [ ] The partner sees the sticker in the chat and under «صورنا»; either phone can remove it (long press); old messages still show it.
- [ ] «حالاتنا» shows 36 stickers under nine status headings; scrolling is smooth; TalkBack reads each heading and name.
- [ ] A status sticker moves briefly in the chat then rests, never clipped; with "remove animations" on it stays still. It looks good on light and dark.

## The Room board (MA3-322) **2 phones**, new build on both

- [ ] The board is dark in light and dark mode. Top: back, nickname, Chat, Settings; a status circle each floats over the board's top corners (theirs on the left in English, on the right in Arabic). Bottom: pen, eraser, colour, undo; a pink heart for the nudge. Arabic and English.
- [ ] Pen, brush, marker and glow look different, in five sizes, and look the same on the other phone, live and after reopening.
- [ ] Drawings made before the redesign are still there; black ink shows light.
- [ ] + opens the colour picker; a picked colour stays in the row after closing the app.
- [ ] The eraser rubs out only what it touches, the partner's ink too, in five sizes, on both phones.
- [ ] Undo removes only your own last action; undoing an erase brings the ink back.
- [ ] Clear the board (eraser panel) asks first, then empties both phones.
- [ ] One phone offline: draw and erase, reconnect. Both show the same picture; nothing of the partner's is lost.
- [ ] Drawing is smooth on a mid-range phone, also with a few hundred strokes.
- [ ] Drawing sends no notification. A message push opens the chat, a ping push opens the board.

## Reactions and moods (MA3-10) **2 phones**

- [ ] Long-press the partner's message: six emojis float by it. The pick shows under the bubble on both phones; picking it again, or tapping my chip, removes it.
- [ ] (MA3-322, after migration 20261230100100) My own messages offer them too, floating on my side; the "+" sheet works; both people's chips show on both phones; reacting to my own message notifies nobody.
- [ ] Tap the partner's mood in the chat: react. It shows on their mood chip on both phones.
- [ ] First reaction on a message or mood sends one push; changing or removing sends none. Muting Room messages mutes it; with previews off the text is generic.
- [ ] Unsending a message removes its reaction on both phones.

## Message actions (MA3-322) **2 phones**, after migration 20261229120000

- [ ] Long press a text, a sticker, a photo, a voice note (also on its play button), a sound and a status: a light tap, the message is marked, the header turns into the bar. A normal tap still plays, opens or retries.
- [ ] With one selected: tap another (moves), tap the same one or empty space (ends), the bar's close button, phone back (ends the selection, stays in the chat). Swipe to reply still works.
- [ ] The emojis sit right by the message: above it; below it for the newest one at the top of the screen; over a very long message. Never under the header, composer or keyboard. Check with the keyboard open, while scrolling, and when a new message arrives.
- [ ] My own message offers no emojis. The bar offers edit and info only on mine, copy only where there is text.
- [ ] On a 360 dp phone all icons fit; in split screen the rest are under "more".
- [ ] Copy says "Copied" once. Delete asks one question; cancel changes nothing.
- [ ] Info: sent time; delivered and seen without times; with the partner's read receipts off it does not claim "not read".
- [ ] Edit: the composer shows "Editing" and the old text; cancel and phone back keep the message and any half-typed new one. Save: both phones show the new text and "Edited", with no push.
- [ ] After an edit, the pinned bar and list, a quote of it, search and an open search result show the new text.
- [ ] After 15 minutes edit is gone; an edit started before and saved after says it is too late. Airplane mode: a kind message, the words stay, nothing is sent later.
- [ ] An older APK shows the new text, without "Edited".
- [ ] Light and dark, Arabic (mirrored bar and reply arrow) and English, largest font, "remove animations", TalkBack (hears "Message selected"; every icon has a name; the old header is skipped).

## Chat screen redesign (MA3-322) **2 phones**, new build on both (camera permission)

- [ ] Header: partner's status emoji and words; tap it to react. No status, or it expired: their picture and name. It changes live, and truncates a long one.
- [ ] Message bar: sticker at the left, camera inside at the right, round button beside it (mic when empty, send with words), in Arabic too. No nudge heart, plus or paperclip.
- [ ] Photo quality: a sent photo is sharp in the bubble on both phones (also one sent before this build) and stays sharp when zoomed 2.5x.
- [ ] Camera: take a photo (first time asks permission; refusing shows the kind message) and choose a photo. Both send as before.
- [ ] Hold the mic: it records at once with a light buzz, the time runs, letting go sends. First time it asks for the microphone, then says to hold again.
- [ ] A tap says "hold to record"; under a second is thrown away with a hint. Nothing is sent.
- [ ] Slide left: thrown away. Slide up: locked. In the locked bar: pause, resume (one message, both parts), listen, delete, send. Arabic and English.
- [ ] Locked or holding, press Home, take a call, pull the notification shade: nothing is sent, the recording waits paused (or locked) and does not restart by itself.
- [ ] Two minutes: it stops and offers send or delete. With the keyboard open and with stickers open, holding still works and the list does not scroll.
- [ ] TalkBack: a double tap on the mic starts recording; every button is read and works. With "remove animations" nothing pulses or grows.
- [ ] Panel tabs Emoji / Stickers / Sounds: send a built-in and an own sound, "Make your own" opens, back closes the panel. Three dots: search, moods, space used.
- [ ] The panel is a drawer: a swipe up (handle or content) makes it taller, then its list scrolls; a swipe down from the top brings it back, then closes it. The message box stays in view at both heights.
- [ ] With the panel open, the keyboard icon swaps straight to the keyboard; the message box does not drop first. Also after a search inside the panel.
- [ ] Emoji tab: emojis go in at the cursor, backspace takes a whole one (👨‍👩‍👧, 🇪🇬), recents first, the bottom icons jump to each group, search works with the keyboard up.
- [ ] Packs > "Search more": search and categories inside the panel, sending keeps it open, back returns to the packs; no separate screen.
- [ ] Reaction pill > more: one long list, recents first, group tabs at the bottom; swipe up opens it taller, swipe down or a tap outside closes it; search stays above the keyboard.
- [ ] Looks: rose and white bubbles, white voice pill, gold round sound with rings while playing (still with "remove animations"), tilted photo frame (straight with animations removed), bare sticker.
- [ ] Picking a reaction from the row or "+" sheet bursts a few hearts. The "+" sheet shows recent first.

## Reply and pin (MA3-11, SM5) **2 phones**

- [ ] Swipe a message left to right, in English and in Arabic (Arabic also right to left): one light tap at the threshold, the quote appears above the composer and the keyboard opens, also after the keyboard was closed with back. Try text, photo, voice note, sound, sticker, mine and theirs, a short swipe and a slow one. Scrolling the chat does not trigger it.
- [ ] A reply has clear space above and below, and its quote sits on its own message: mine and theirs, every type, large text, Arabic.
- [ ] Pin three messages: taps on the bar go to the latest pin, then the one before, then the oldest, then round again, and the bar shows the next one with its place. The list button opens the pins; tapping one returns to the chat at that message.
- [ ] Send a text and a sticker as replies; both phones show the quote. The × drops the reply.
- [ ] Long press: Reply, Pin or Unpin, and Copy in the top bar (paste it somewhere).
- [ ] A pin shows on both phones without reopening the chat; the bar opens the pinned list; unpin from there.
- [ ] Unsend a quoted and pinned message: the quote says it was deleted and the pin goes. Delete for me: it leaves my pinned list only.
- [ ] The pinned list asks for the Room lock like the chat.
- [ ] Each of the nine moods and a custom one colours the chat in light and dark, Arabic and English; text stays readable. The ground fades; with "remove animations" on, only a short fade.
- [ ] The latest mood wins; when it expires or is removed the other one, then the default, returns.
- [ ] The board and every Tasks screen look as before, whatever the mood.
## Scheduled and offline messages (MS7, MS8) **2 phones**, after the three MS7 migrations

- [ ] The chat composer has no clock button; Room home menu > "Scheduled love notes" > the four questions; after saving it is under Pending
- [ ] A delivered one is under Received (and the sender's Sent), and nowhere in the chat, its search or pinned list
- [ ] Tapping its push opens the Received tab
- [ ] "Seen" reaches the sender only after the Received tab is opened with read receipts on; reading the chat does not do it
- [ ] Room home side pills hang under the header, clear of its banners on a small phone. Messages (chat, secret, scheduled) at one edge; the two of us (nudge, our dates, settings) at the other. The toggle is on top and the icons open downwards
- [ ] A dot for a new chat, secret and scheduled message, gone after opening each; folded, the messages toggle keeps the dot
- [ ] With no partner in the Room, our dates and settings are still there and only the nudge is gone
- [ ] Room home in Arabic and English: the bars swap sides in Arabic; bars fold smoothly and at once with "remove animations"; small screen: nothing overlaps; the board fills the screen and drawing stays smooth
- [ ] Stars never block drawing; the eraser leaves the night colour
- [ ] Rename the Room on one phone (title and settings); the other sees it; "Use our two names" brings back the default
- [ ] With a "days together" date the line counts years and days; without one it invites adding it
- [ ] A message set 2 minutes ahead arrives with a push while the sender's phone is off; the partner sees nothing before
- [ ] Repeat on chosen days, with an end day; pause, resume, edit, delete
- [ ] The date and time pickers, and the phone's back button (one question back)
- [ ] Airplane mode: send three messages (clock icon), close the app, reopen, turn internet on: they arrive once each, in order
- [ ] Airplane mode: cancel a waiting message; it never arrives
- [ ] Sign out with a message waiting, sign in again: it is gone
- [ ] Arabic and English, light and dark
## Permissions and seen ticks (MA3-322) **2 phones**

- [ ] Fresh install and sign in (Android 13+): one screen each for notifications, mood and message text. "Turn on" on notifications shows the Android dialog; "Not now" changes nothing.
- [ ] After closing and reopening, no answered question comes back. Updating over an older build asks only for what is still off.
- [ ] Profile shows the card with what is still off; each "Turn on" removes its row; a blocked notification permission opens phone settings, and coming back updates the card. The card is gone when all are on.
- [ ] Voice note at the ear: while it plays, holding the phone to the ear moves it to the earpiece and darkens the screen; moving away brings the loudspeaker and the screen back. With headphones or Bluetooth nothing changes. After it ends, or after leaving the app, the screen no longer darkens.
- [ ] Voice secret at the ear: same earpiece and dark screen; the secret stays open, plays to its end once and uses one listen only, also when the phone stays at the ear past the end.
- [ ] A new account has read receipts on; switching them off shows the warm message, "Keep it on" (or Back) leaves it on, "Turn it off" switches it off (Arabic and English).
- [ ] With read receipts on for the reader, the two ticks turn blue on the sender's phone, on text and stickers, in light and dark.
- [ ] Arabic and English, large text and TalkBack: the question screens and the card read and fit.
## Search, typing and mood history (MA3-11) **2 phones**, new build on both

- [ ] With "Show when you are online or typing" off (the default), the other phone never shows "typing" or "here".
- [ ] Switch it on: the partner sees "is here with you" in the chat, and dots while you type; both go when you leave the chat.
- [ ] Switch it off with the partner in the chat: your line disappears.
- [ ] More (chat header) opens search and moods; both ask the lock question after leaving the Room.
- [ ] Search finds Arabic words typed without harakat or hamza; unsent and deleted-for-me messages never appear.
- [ ] A result opens at that message, marked; back returns to the results.
- [ ] Our moods: both faces on the right days, earlier months, a tapped day lists every mood of it. Right to left in Arabic.

## Our own little sounds (MA3-11, R3-6) **2 phones**, new build on both

- [ ] Plus, "A little sound", "Make our own", "Record it now": the time counts, it stops by itself at 30 seconds, and the phone's back button goes one step back.
- [ ] Listen, try again, keep, name (or tap an idea), pick a picture, save. "Send it now" puts it in the chat; "Later" only keeps it.
- [ ] The other phone finds the sound in the picker, hears it with one tap, stops it with another, and sends it with the arrow.
- [ ] Choose a file: a short mp3, an m4a and a WhatsApp voice note (ogg) work. A whole song gets a kind message asking for a shorter one; a video or a PDF renamed to .mp3 is refused.
- [ ] While the file picker is open the Room does not lock, and coming back lands on the same step.
- [ ] Hold a sound I made: confirm, and it leaves both pickers. Old messages say it was deleted, on both phones. Holding my partner's sound does nothing.
- [ ] With 20 sounds the picker says the music box is full instead of offering a new one.
- [ ] Flight mode while saving: an error, then saving again works and makes one sound, not two.
- [ ] The notification says only "A sound", also with previews on; never the name.
- [ ] "Space used" shows a line for sounds that grows after saving.
- [ ] Voice notes still record, play and send as before.
- [ ] Arabic and English, light and dark, large font, TalkBack reads each picture's name.

## Rough edges found

Add anything not covered above here, then report it in the QA session.

## Secret messages (MA3-11) **2 phones**, new build on both, after migrations 20261229100000, 20261229100100 and 20261229100200

- [ ] The chat has no secret button and no envelopes. A secret sealed before the update waits in the Secret screen and still opens.
- [ ] Room home > Secret icon > "Write a secret": the words, how it vanishes, then "Sealed with a heart". A's history says "Not opened yet".
- [ ] B's notification says only that it is a secret message (generic text with previews off). No words anywhere.
- [ ] Tap the push with the Room locked: the date question first, then the Room home with that secret over it. The same from a closed app.
- [ ] Two waiting: each push opens its own; the Secret screen lists both, and the dot stays until both are opened.
- [ ] After closing the pop-up, leave the Room home and come back: it does not open again.
- [ ] Push of one already opened or taken back: "This message is gone".
- [ ] B is on the Room home while A sends: only the dot appears, no banner, the drawing goes on. In the chat the banner does show.
- [ ] Hold the heart: letting go early keeps it sealed; then the flap lifts, the letter rises, the words fade in, hearts float up. It looks the same in light and dark. "Open without holding" and TalkBack work too.
- [ ] The soft sound plays once; on silent or vibrate there is none; music that is playing goes on.
- [ ] Timer 3 s and 10 s: the ring appears once the words are fully there and gives them the whole time.
- [ ] While it is open, a screenshot and a screen recording on B show nothing (also in recent apps).
- [ ] Close: the words dissolve; B cannot open it again, also after restarting the app. A sees "Opened" with the time; neither sees the words.
- [ ] Home button, back key and a phone call while it is open: it closes and cannot be reopened.
- [ ] Airplane mode on before opening: an error with Retry; after reconnecting it opens.
- [ ] A takes back a sealed one: it leaves both lists and B's dot goes. Taking back one just opened says it is too late.
- [ ] A long secret (1000 characters) scrolls; large font does not clip; a narrow phone fits.
- [ ] "Remove animations" on: no hearts, no movement, short fades only.
- [ ] Voice: "Write a secret" > "In your voice". The microphone is asked for only on the record button; refusing shows how to allow it. Recording stops by itself at 10 seconds; listen back, record again, seal.
- [ ] B holds the heart: envelope and chime first, then the voice plays once and the letter dissolves. Neither phone can play it again, also after restarting.
- [ ] B on silent: no chime, the voice is still heard. B with no internet on opening: Retry, and the note is not lost.
- [ ] Home button or a call while it plays: the sound stops and it cannot be reopened. Home button while recording: the recording is thrown away.
- [ ] A takes back a voice note before it is opened. The lists show "Voice note"; the push says only that it is a secret message.
- [ ] After recording, sending and playing, the app cache holds no `.m4a` of the secret.
- [ ] Arabic and English: the Secret screen, the two questions and the pop-up.

## The soft Room (MA3-322)

- [ ] Chat: round bubbles with no outlines; a failed one is tinted red and can still be retried. Replying opens one rounded panel with the quote inside and the close button at the far edge. Long press: round buttons, the reaction pill by the message, a soft glow with no outline (check the glow shows on the phone). Light, dark, Arabic, largest text.
- [ ] Scheduled messages: "Write for later" floats only on Pending; the last card scrolls clear of it. Pending cards are amber (paused ones quiet), Sent cards blue, delivered purple, seen green, each with its word and icon. Edit, pause, resume and delete work from the small buttons.
- [ ] Other Room screens (dates, moods, pins, search, settings, lock, sticker maker, sounds): soft buttons and cards with no hard borders, fields still show focus and errors. Secret screens and Tasks look as before.
## Partner page and starred messages (MA3-322) **2 phones**, after migration 20261231200000

- [ ] In the chat header, tapping the words (or the picture and name) opens the partner's page; tapping the status emoji still offers reactions, also on the page.
- [ ] The page shows my nickname, their own name when it differs, their status, days together, and each row opens its screen and back returns.
- [ ] Long-press a message: star it (a 360 dp phone has info and pin under "more"). A small star shows under it on my phone only; the partner's phone shows nothing.
- [ ] Starred list: latest star first; a tap returns to the chat at the message, also an old one; the star button removes it. The same from the pinned list opened from the partner's page.
- [ ] Photos: a grid of the chat's photos, more load on scrolling, a tap opens one full screen; a deleted photo is not there.
- [ ] Arabic, large text, dark mode and TalkBack on the page, the lists and the grid.
- [ ] (after migration 20261231300000) Sticker: "Write a secret" > "With a sticker": the panel fills the screen (no "make" tile), back goes one step, the chosen sticker shows above "how it vanishes". The sender's recent list does not gain it.
- [ ] B opens it: envelope, sound, the sticker pops and bounces, hearts float. Try one of ours, an emoji, a server pack and a photo sticker (also one removed after sealing). Timer: the ring starts once the picture is there.
- [ ] A phone with the older app taps a sticker secret: "That did not work", and it still opens after updating.
- [ ] "Remove animations": the sticker is just there. The secret screens look soft and round in light and dark, Arabic and English.
