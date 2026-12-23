# Test strategy

Last updated: 2026-12-16 · Story: MA3-173 (X10) · Owner: Khaled

How Ma3an is tested, from the cheapest check to the most expensive one. The rule behind it: **everything that can be checked without two people and two phones must be checked by a machine**, so the two-phone pass only covers what only a phone can show.

| Layer | What it proves | Where | When it runs |
| --- | --- | --- | --- |
| 1. Unit tests (Jest) | Pure logic is right: counts, days, streaks, validation, state machines | `src/**/*.test.ts` | Every pull request (CI) and before every commit you push |
| 2. Database tests (SQL) | Security and data rules hold on the server: RLS, functions, constraints | `supabase/tests/*.sql` | Every migration, before the PR |
| 3. Two-phone scenarios | Shared features work live between real people on real phones | This file, section 3 | Before a story that touches shared behaviour moves to In Review |
| 4. QA checklist | The whole app against every acceptance criterion | [QA_CHECKLIST.md](QA_CHECKLIST.md) | Release candidates (T5) and after big changes |

Nothing here is a replacement for the layer below it. A bug found on a phone gets a unit or SQL test first, so it stays fixed.

## 1. Unit tests (Jest)

Run:

```powershell
npm test
npx tsc --noEmit
npm run lint
npm run format:check
```

CI runs the same four (`.github/workflows/ci.yml`), so the new tests are run on every pull request without any extra setup. A new test file only needs the name `*.test.ts` next to the code it tests (as `src/features/checkins/logic.test.ts` does).

### What must be pure logic

A function is **pure** when the same input always gives the same output and it touches no network, clock, storage or React. Jest can test only these cheaply, so rules that matter are written as pure functions in a plain `.ts` file and the screen or hook only calls them:

- Counting and clamping (`checkins/logic.ts`, `misbaha.ts`), "done together" and streaks (`together.ts`, `today-view.ts`), the repeat schedule (`habits/schedule.ts`), validation (`validation.ts`), error mapping (`errors.ts`).
- Date and time handling: take the date or "now" **as an argument**, never read the clock inside. A day is the phone's local calendar day (`src/lib/date.ts`). Tests pass fixed dates, including the day before and after midnight, and a month or year change.
- Anything with states: write it as `(state, event) => state`. New ones in the expansion: the **secret-message state machine** (sealed, opened, expired, wiped, lost), **scheduled-message due selection** (given rows and a "now", which are due, claimed once, next occurrence of a repeat with the sender's time zone), the **unsend window** (15 minutes), **rate-limit windows**, and **storage budget** thresholds (80 % warning, 100 % refusal).
- The server stays the source of truth for security. A pure function mirrors a server rule only to give instant feedback; the SQL tests prove the real rule.

What does **not** go in Jest: screens, animations, push delivery, Realtime, RLS. Those are layers 2 and 3.

### How to write one

- Name the test after the rule, in plain words: `it('does not count a member who joined today')`.
- Cover the boundary on both sides: 0, 1, target, target + 1; 23:59 and 00:00; first and last member.
- Arabic text and numbers: test the formatted output, not only the raw value (`toLocaleString('ar-EG')`).
- No snapshots of whole screens. No mocks of the logic under test. Mock only the boundary (the Supabase client).
- A bug fix starts with a failing test.

## 2. Database tests (SQL files under `supabase/tests`)

Security lives in the database (CLAUDE.md), so it is tested there. Each file runs in **one transaction that ends in `ROLLBACK`**, so nothing is saved and it can be run any number of times, also against the real project.

| File | Covers |
| --- | --- |
| `rls_and_checkins.sql` | Profile trigger, nobody reads a space they are not in, direct check-in writes denied, `bump_checkin` clamping and `completed_at`, habit constraints, nicknames, push tokens, RLS and Realtime present |
| `space_functions.sql` | `create_space`, every `join_space` error, code renewal, `remove_member`, `leave_space`, owner transfer |

### How to run

- **Supabase MCP:** pass the whole text of the file to `execute_sql`. The result has one row per check (`name`, `ok`). **Every `ok` must be `true`.** A setup error stops the file with an error message.
- **psql** as the `postgres` user: `psql "$DATABASE_URL" -f supabase/tests/<file>.sql`.
- After any migration also run `get_advisors` (security and performance) and regenerate `src/types/database.ts` ([DATABASE.md](DATABASE.md) § Running the tests).

### Template for a new table (copy this)

Every new table or function gets a test file `supabase/tests/<name>.sql` copied from the existing ones. The skeleton is always the same:

1. `begin;` and the temp helpers at the top of `rls_and_checkins.sql`: `results`, `check_()`, `act(uid)` (sets `role authenticated` and the JWT claims, like PostgREST), `act_admin()`, `throws(sql, text)`, `affected(sql)`.
2. **Three users:** `a` and `b` are members of the space under test, `c` is an outsider. Create spaces through the real functions (`create_space`, `join_space`), not by inserting rows.
3. **The standard checks** for each new table, named so a failure reads like a sentence:
   - a member reads it; the outsider reads **zero** rows;
   - the outsider cannot insert, update or delete (`throws(...,'row-level security')` or `affected(...) = 0`);
   - a member cannot write as someone else (`created_by` / `sender_id` different from the caller);
   - column grants: nobody changes owner, type or keys directly from the client;
   - constraints reject bad values (length, range, enum), at both edges;
   - for the Room: the policy also checks `spaces.type = 'couple'`, so a group space gets nothing;
   - for hidden rows (scheduled messages, secret bodies, locked letters): the recipient sees **nothing** before the time or before the open function, and the body is read **once**;
   - rate-limited functions raise `rate_limited` at the limit and not before;
   - the table is (or is deliberately not) in the Realtime publication;
   - **deletion and export coverage:** deleting the account or space leaves no row and no storage object of that user (the checklist line every later database story carries, X12).
4. End with `select pg_temp.act_admin(); select name, ok from results order by ok, name; rollback;`.

## 3. Two-phone scenarios

Run these with two real phones (or one phone and one emulator) and two accounts. Each scenario is short and repeatable: **same steps, same expected result, every time.**

### Test accounts: rules

- **Never commit credentials.** Not in the repo, not in a Jira comment, not in a screenshot, not in a results table. Hooks block `.env` and keys; passwords in docs are not caught, so do not write them.
- Use **two dedicated test accounts**, not your real ones, so test data never lands in the real couple space:
  - **Account A (owner):** an email account made with the "plus" form of an address you control (for example `yourname+ma3an-a@gmail.com`) and a throwaway password kept in your password manager.
  - **Account B (member):** the same with `+ma3an-b`. Optionally one Google account made only for testing, to cover "Continue with Google".
  - A third account **C** (outsider) is needed only for the privacy scenarios.
- Create them in the app with Sign up (email and password of 6+ characters). Google test accounts need the address added under Google Cloud → Audience → Test users while the app is in testing ([SETUP.md](SETUP.md)).
- Test spaces are named with a prefix, `TEST ...`, and deleted at the end of the pass. Test data goes to the real Supabase project, so keep it small (free-tier limits, [REQUIREMENTS.md](REQUIREMENTS.md)).
- Never test with a space that holds real habits or messages.
- If a pass needs a clean start, sign both accounts out, delete the `TEST` spaces, and begin again from S1.

### Setup for every pass

- The same build installed on both phones (write its version or EAS build id in the results table).
- Both phones: automatic date and time, network on, notifications allowed, battery saver off.
- Phone A language Arabic, phone B English, unless a scenario says otherwise (this also exercises both layouts).
- Screen-record or screenshot every failure and note the step number.

### Scenarios

Each step is `Who: action`. **Expect** lists what must be true. Mark the result in the results table below.

#### S1 Invite and join

Covers F5, F6, F7.

1. A: create a Couple space `TEST couple`. **Expect:** a 6-character invite code is shown.
2. A: share the code (share sheet or copy). **Expect:** the share sheet opens; copy puts the code on the clipboard.
3. B: Join with a wrong code. **Expect:** "wrong code" error, no space joined.
4. B: join with the right code. **Expect:** B is a member; **A sees B appear without restarting** within a few seconds.
5. C (a third account or a third install): join with the same code. **Expect:** "space full" error (a couple holds two).
6. B: join the same code again. **Expect:** "already a member" error.
7. A: renew the invite code. **Expect:** a new code; the old code no longer works for C.
8. Repeat steps 1-4 with a Group space (3 members), then try an 11th member if you can; **expect** "space full" at 10.

#### S2 Live updates

Covers F9, F12, F14, NFR Realtime.

1. A and B both have `TEST couple` open on Today.
2. A: add a Check habit `Water`. **Expect:** it appears on B within a few seconds, with no pull to refresh.
3. A: add a Counter habit `Istighfar`, target 10. **Expect:** appears on B.
4. B: check `Water`. **Expect:** A sees B's check and the finish time (for example "خلّصها 7:40 ص") within a few seconds.
5. A: open the misbaha, tap to 4. **Expect:** B sees 4 of 10 update live, without leaving the screen.
6. A: edit the target to 3. **Expect:** today's count is capped at 3 on both phones; past days keep their counts.
   - A: first lower the target of a counter with today's count 4 to 3. **Expect:** a warning says today's count of 4 will drop to 3 and a later raise will not bring it back. "Keep my target" saves nothing; "Lower it anyway" saves and caps. Raising the target, or lowering it to 4 or more, shows no warning; neither does a Check habit.
7. A: delete `Water` (confirm dialog). **Expect:** gone on B as well.

#### S3 Done together

Covers F15 and the MA3-16 rule.

1. Use `TEST couple` where both members joined **before today** (join with a fresh account the day before, or reuse a space from an earlier pass). Add a Check habit **yesterday or earlier**, or accept that a habit added today counts from tomorrow (step 6).
2. A: check the habit. **Expect:** on both phones it is **not** green; the header says "1 of 2".
3. B: check the habit. **Expect:** it turns green on both phones with the done-together celebration; the streak counts today.
4. B: uncheck. **Expect:** green goes away on both; A still shows checked.
5. Leave today unfinished by B. **Expect:** the streak is not broken until the day passes.
6. A: add a new habit now and check it, B checks it. **Expect:** it **does not count** toward done-together or the streak today and counts from tomorrow; the screen must not claim "done together" misleadingly (bug B2).
7. Move the phones' date past local midnight (or wait). **Expect:** fresh counts, yesterday's streak preserved if both finished.

#### S4 Push and reminders

Covers F19, F20, P1/P3 when built, notification rules.

1. B: sign in on phone B, allow notifications, then **close the app fully** (swipe it away).
2. A: add a habit. **Expect:** B gets a push within seconds; the text uses **B's own nickname for A**, or A's real name if B set none; **A gets no push** for their own action.
3. B: tap the push (app closed). **Expect:** the app opens on that space. Repeat with the app in the background.
4. A: add a habit with a time 2 minutes from now. **Expect:** both phones get the reminder at that time, with the app closed.
5. B: finish that habit before the time. **Expect:** B gets **no** reminder; A still does.
6. A: change the time, then remove it. **Expect:** the old time does not fire; after removal nothing fires, on both phones.
7. When built (P1, P3, the Room): a habit finished by A pushes B once; a nudge arrives with its own vibration; a muted category or quiet hour gives no push; no push preview shows secret content.

#### S5 Nickname privacy

Covers F21.

1. A: give B the nickname `Habibi` (tap B in the space; nicknames are per space and are no longer in Profile). In a second shared space, give B another nickname: each space shows its own.
2. **Expect on A:** `Habibi` shows everywhere B appears: Today, members list, push text.
3. **Expect on B (group space):** B's own name shows everywhere; B **never** sees `Habibi`, not on Today, not in the member sheet, not in any push.
4. In a **couple** space, A gives B the nickname `Amar`. B opens A's member sheet. **Expect:** B sees "A's name for you: Amar", read-only, with "Updated just now". Names elsewhere on B's phone do not change.
5. With B's sheet still open, A changes it to `Qamar`. **Expect:** B sees `Qamar` within about 30 seconds; also after closing and reopening the sheet, and after returning to the app.
6. B gives A a nickname. **Expect:** A's sheet shows both directions; B cannot edit what A calls B.
7. A removes the nickname. **Expect:** B's own name shows again on A, and the line disappears on B.
8. Outsider check (C, or the SQL test `nicknames.sql`): C cannot read A's or B's nicknames.

#### S6 Leaving and removal

Covers F16, MA3-17.

1. B: leave `TEST couple` (confirm dialog). **Expect:** A's members list and space list update without restart; B's past check-ins stay in A's history.
2. B: join again with the code, then A: remove B (confirm dialog). **Expect:** B loses access **at once** (the space disappears from B's list; opening it fails cleanly, no crash).
3. Group of three: A (owner) leaves. **Expect:** the member who joined earliest becomes owner.
4. A: delete a space (confirm). **Expect:** gone for every member.
5. When account deletion exists (MA3-150, X12): B deletes the account. **Expect:** B's profile, memberships, tokens and (once built) messages and files are gone; the partner sees the choice shown before deletion (REQUIREMENTS § Retention).

#### S7 Offline, then reconnect

Covers NFR Offline and Responsiveness; the offline outbox when built (MS8, P7).

1. B: turn on airplane mode, then open Home and the space. **Expect:** both open from the last saved copy with the "you're offline" banner (no red error). Tap a Check habit. **Expect:** no crash, no change of the count, and a friendly message that check-ins need a connection (owner decision: no offline check-ins yet).
2. B: turn the network back on. **Expect:** the app recovers without restart within about 15 seconds; the banner goes and A's changes made meanwhile appear on B (the app probes the server while offline, refetches the open screens on reconnect, and the Realtime channel's re-join also refetches).
3. A: change things while B is offline (check a habit, add a habit). B comes back. **Expect:** B sees all of it.
4. Poor connection: switch the network on and off during a misbaha count. **Expect:** no count above the target or below zero; the final number matches on both phones.
5. When the outbox is built: B sends three messages offline. **Expect:** they show as pending, send once on reconnect, in order, **no duplicates**.
6. Secret and locked content is **never** available offline.

#### S8 Language switch and RTL

Covers R2, F-all, the RTL audit (R15).

1. Phone A in Arabic: walk Sign in, Home, Today, Habits, Space settings, Profile, Misbaha. **Expect:** layout is right-to-left; arrows, icons and back buttons flip; input text does not touch the border; numbers are Arabic-Indic.
2. Phone B in English: the same walk. **Expect:** left-to-right, Latin digits, no missing or hardcoded strings (no key names, no mixed languages).
3. A: switch Arabic to English in Profile. **Expect:** a clear prompt, the app restarts, English and LTR. Switch back: Arabic and RTL after restart. **Expect:** the choice is remembered after closing the app.
4. A (Arabic) and B (English) in the **same space**: a habit with Arabic text appears on B correctly; a habit with English text appears on A correctly (mixed text does not scramble).
5. Light and dark: repeat steps 1-2 in dark. **Expect:** readable contrast, no white flashes.
6. Largest system font size: **expect** nothing cut off.

#### Room scenarios (added as the Room is built)

These start when Sprint 9 begins. Add each one to this file in the story that builds the feature, in the same format, before the story goes to In Review.

- **S9 Messages:** text delivered live with ticks; a push when the app is closed; reply and react when built; unsend within 15 minutes shows "message deleted" to both and fails after 15 minutes; delete for me never affects the other side.
- **S10 Scheduled message:** A schedules a message 2 minutes ahead and closes the app and turns the phone off; B receives it at the time; B sees nothing before; A sees it as "scheduled" and can edit or cancel; a repeat sends the next occurrence once.
- **S11 Status, mood and pings:** setting a status shows on both phones and expires; a ping and a nudge arrive with the right channel; the rate limit stops the sixth ping in a minute (proposed).
- **S12 Secret message:** B sees a sealed bubble and no content in the push; opening shows the content once; closing or the timer removes it for good; A sees "opened" and the time; reopening is impossible; screenshots are blocked; a third account cannot read it.
- **S13 Photos and voice:** a photo is compressed before upload and shows on the other phone; a non-member cannot open its URL; the storage budget warns at 80 % and refuses at 100 %.

### Results table template

Copy this table into the PR description or a note, one per pass. **Do not write passwords or tokens in it.**

```
Build: <version or EAS build id>      Date: <YYYY-MM-DD>      Tester: <name>
Phone A: <model, Android version, language>      Phone B: <model, Android version, language>
Accounts: A = test account A, B = test account B (no credentials here)
```

| Scenario | Step | Expected (short) | Result (pass / fail / not run) | Device(s) | Notes, screenshot, issue key |
| --- | --- | --- | --- | --- | --- |
| S1 Invite and join | 1-8 | Code works; "full", "wrong code" and "already a member" errors; new code invalidates the old | | A + B | |
| S2 Live updates | 1-7 | Changes appear on the other phone within seconds | | A + B | |
| S3 Done together | 1-7 | Green only when everyone finished; new habit counts from tomorrow | | A + B | |
| S4 Push and reminders | 1-7 | Push to the other member only; nickname in text; reminders with the app closed | | A + B | |
| S5 Nickname privacy | 1-8 | Seen only by who set it; in a couple space also by the partner | | A + B | |
| S6 Leaving and removal | 1-5 | Access lost at once; owner transfer; delete for all | | A + B | |
| S7 Offline, then reconnect | 1-6 | No crash, no wrong count, state recovers | | B | |
| S8 Language and RTL | 1-6 | RTL/LTR correct, no missing strings, choice remembered | | A + B | |

A story's PR says **which acceptance criteria were tested on a device and which were not**, and links this table.

## 4. Definition of Done for a story that needs two phones

A story that changes anything two people share (a space, a habit, a check-in, a message, a push, a reminder, a nickname, a setting that affects the other member) is **not** ready for In Review until:

1. **Unit tests** for every new pure rule are written and `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run format:check` are green.
2. **SQL test** added or extended for every new table, function or policy (three users: two members and an outsider), run, and every row `ok = true`; `get_advisors` run; types regenerated; the deletion and export checklist line ticked.
3. **The relevant scenarios** (S1-S8 and the Room scenarios) were run on **two real phones** with two test accounts, and the results table is in the PR. If a scenario could not run, the PR says which and why.
4. Both languages and both layouts checked (S8) on the screens the story touches; 48 dp targets; accessibility labels; reduced-motion path.
5. No credentials, tokens or `.env` content in the diff, the screenshots or the table.
6. Free-tier impact noted in the PR (rows, bytes, Realtime messages, Edge Function calls).
7. A new scenario is added to this file when the story brings behaviour no scenario covers.
8. The Jira issue moves to **In Review** with the PR link. It moves to **Done** only after the owner confirms.

## 5. What is not covered yet

- No automated end-to-end test on a device (Detox, Maestro). Two-phone passes are manual until the habit loop and the Room are stable; then one flow (S1 + S2) is the candidate to automate.
- Realtime and push are tested by hand (S2, S4), because they depend on the network and on Google and Expo delivery.
- Android alarm testing is out: the alarm module was removed (2026-12-16).
- Load and free-tier limits are checked by the free-tier health queries (X14), not by a test.

Related: [QA_CHECKLIST.md](QA_CHECKLIST.md) · [DATABASE.md](DATABASE.md) · [GIT_WORKFLOW.md](GIT_WORKFLOW.md) · [REQUIREMENTS.md](REQUIREMENTS.md).
