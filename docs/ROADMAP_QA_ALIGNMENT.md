# Sprint 6 alignment with the QA issues log

Date: 2026-12-16 · Inputs: the QA session's log (22 items from phone testing) and [ROADMAP_PLAN.md](ROADMAP_PLAN.md). Status: **proposal, nothing in Jira has been changed for it.**

## The problem

The expansion plan puts new screens (the Room, special dates, status, alarm list) in Sprints 6–16. The QA log says the current screens feel like a tasks app: cards too big, warm couple-first tone missing, no theme switch, RTL padding bugs, home as one long stack. If the Room is built on today's cards and palette, it is redone after the redesign (issue #22).

So the redesign has to come first, and the expansion's design-dependent stories have to wait for it.

## What in the current Sprint 6 is affected

| Current Sprint 6 story | Effect of the QA log |
| --- | --- |
| X3 Motion and haptics tokens (MA3-166) | Colour, radius and motion values come from the new design direction; do it after the brief (R9) |
| X9 Privacy centre (MA3-172) | A settings screen; build it in the new settings layout (#17, #19) |
| X11 Asset licences (MA3-174) | Unaffected |
| X2, X4, X10, X13, X1, X5, AL1 | Unaffected (native build, spike, tests, decisions, channels, alarm rules) |
| MO1 Mood themes (MA3-232), MS2/MS5 Room UI, CP2 special dates | Must sit on the new palette and card system; wait for R10 |

## Disposition of each QA item

| QA # | What | Disposition |
| --- | --- | --- |
| 1 | Google picker skips account choice | Bug **B1**: clear the cached Google account before `signIn()` (QA session's candidate fix); 2 pts |
| 2, 4, 8 | Cards too big; tasks-app feel; full redesign | **R9** brief, **R10** system, **R12** space screen |
| 3 | Space background only on the header card | In **R12** (background across the whole space screen) |
| 5 | "Done together" shown when partner has not finished | Bug **B2**: likely the MA3-16 rule (member who joined today is not counted) showing a misleading label; needs owner info first; 3 pts |
| 6 | Copy sounds like a tasks app | **R14** warm copy pass, ar and en |
| 7, 11, 12, 14 | Add-habit form busy; sticky button; section chips; compact controls | **R13** |
| 9, 10 | Reminder time: typed minutes; 12h/24h | In **R13** (time picker) |
| 13 | Habit repeat schedule | **Existing MA3-40 (P4 Habit schedule)**, not a new story; `src/features/habits/schedule.ts` already exists, so check what is built first; scheduled-days-only counting for Today, streak and done-together |
| 15 | Couple space looks and feels different | Design rule in **R9**, applied in **R11/R12** |
| 16 | Missed-days view | In **R12** (tap a past day in the 7-day strip); full history stays in HB1 (MA3-227) |
| 17 | Light/dark switch | In **R10** (setting: light, dark, follow phone) |
| 18 | RTL padding and full RTL audit | **R15** audit story (do early; also a bug fix) |
| 19 | Nicknames inside the space | In **R12**: tap a member to open a sheet with photo, name and a private nickname field |
| 20 | No Google photo; no change-photo UI | Bug **B3** (read-only DB check first, then the trigger/backfill and a change-photo option); 3 pts |
| 21 | Home as one long stack | **R11**: spaces grouped by type, compact rows, sign out moved to profile, new/join placement |
| 22 | Align Sprint 6 | This document |

## Proposed new stories (not yet created in Jira)

| ID | Story | Points | Notes |
| --- | --- | --- | --- |
| R9 | Couple-first UX brief and design direction | 5 | Audience couples first, then friends and family. Home structure, personas per space type (couple, group, personal), palette, tone, copy rules, references. **Gate: owner approves before any building** |
| R10 | Design system refresh: palette, compact components, theme switch | 8 | Updates `theme.ts`, DESIGN.md and the contrast test; mood palettes (MO1) are built on it |
| R11 | Home and navigation redesign | 8 | Grouped spaces, compact rows, sign out to profile, new/join placement, couple-first home |
| R12 | Space screen redesign | 13 | Full-screen background, compact habit cards with a detail sheet, member sheet with private nickname, missed-days view, couple persona |
| R13 | Add-habit form redesign | 8 | Compact controls, sticky button, section chips with inline add, time picker with typed minutes and 12h/24h, repeat chips (with MA3-40) |
| R14 | Warm copy pass (ar and en) | 3 | After R9 tone rules |
| R15 | RTL audit and fixes | 5 | Inputs padding, alignment, mixed text, start/end, icons |
| B1, B2, B3 | Google picker, done-together label, profile photo | 2 + 3 + 3 | Small fixes, can start now |

Total about 58 points, plus MA3-40 (unestimated, about 5–8). That is roughly one and a half sprints.

## Proposed schedule

| Sprint | Contents | Why |
| --- | --- | --- |
| 6 | R9 (gate), B1, B2, B3, R15, plus the parts of the old Sprint 6 that do not depend on design: X1, X2, X4, X10, X11, X13 | Design brief and the native build run in parallel; native work and tests do not wait for the design |
| 7 | R10, R11, R13, MA3-40 | The system, home and form on the new design |
| 8 | R12, R14, then X3, X5, X9, AL1 | Space screen; tokens and settings screens on the new system |
| 9 onwards | The expansion shifts by **two sprints** (old Sprint 6–8 become 9–11; Release A ends in Sprint 11) | New features are built on the finished design |

Cost of the alignment: the first expansion release moves back by two sprints (about four weeks) in exchange for building the Room, special dates and status once.

An alternative with a smaller delay is to keep the old Sprint 6 and start the Room in Sprint 8 only after R10. I do not recommend it: R12 changes the space screen the Room attaches to.

## Needed from the owner

1. Approve this order (redesign first, expansion two sprints later), or choose the alternative.
2. Answer the QA questions that block B2 and B3: did the partner join today (B2), and was the account created with Google (answered: yes) plus where the missing photo option was looked for (B3).
3. Give references for R9: any app whose look he likes, even a screenshot, since none is named yet.

## Jira changes that would follow approval

- Create R9–R15 and B1–B3 under epic E7 (MA3-141) with points.
- Reassign sprints: move X3, X5, X9, AL1 to Sprint 8; shift every later expansion story by two sprints; add two sprint goals.
- Comment on MA3-40 (P4) with the QA scope for #13.

## Applied in Jira (2026-12-16)

- Created R9-R15, D1, D2, B1-B3 as MA3-260 to MA3-271 under epic E7 (MA3-141).
- Sprint order now: 6 brief and fixes (board sprint 8), 7 Redesign I (9), 8 Redesign II (10), 9 The Room (11), 10 Release A (12), 11 Native alarm (13), 12 Alarm groups and media (14), 13 Secret and media (15), 14 Plans (16), 15 Memories (17), 16 Widgets and stats (18), 17 Motion polish (19), 18 Tail (20).
- Open: the owner has not yet decided whether the personal alarm and alarm groups stay. AL1 (MA3-198) stays in Sprint 6 until then, and the alarm stories sit in Sprints 11 and 12.
- Jira sprints still carry the earlier sprint names for Sprints 1-5; the stories in `docs/roadmap/jira-import.json` show the pre-shift sprint numbers and are superseded by this list.

## Update: alarm removed

The owner removed all alarm work. See [DECISIONS.md](DECISIONS.md). AL1 (MA3-198) no longer sits in Sprint 6; Sprint 11 is "Media and Room extras" and Sprint 12 is spare capacity.

## Update: Sprint 12 filled (2026-12-16)

Sprint 12 "Notifications and design polish" now holds: P1 push when a member finishes a habit (MA3-37, 3 pts), P3 nudge button (MA3-39, 3 pts), LC6 custom theme from a photo (MA3-248), MO2 animated status stickers (MA3-233), MO7 habit motion (MA3-238), MO8 misbaha beads and ring (MA3-239), HB5 misbaha themes (MA3-231), MO11 UI sounds (MA3-242): about 35 points. P2 notification settings per space (MA3-38, 5 pts) went to Sprint 8 because the push-channels story X5 depends on it. P1, P2 and P3 had no estimate; the points are mine and can be changed.

## Final state in Jira (2026-12-16)

The owner confirmed again that there is no alarm feature (the alarm issues stay marked `[Removed]`, not deleted). Points per sprint (from Jira): 6 Brief and fixes 32; 7 Redesign I 32 (+MA3-40); 8 Redesign II 39 (+MA3-38, 5); 9 The Room 34; 10 Release A 42; 11 Media and Room extras 16; 12 Notifications and design polish 29 (+MA3-37 and MA3-39, 3 each); 13 Secret and media 41; 14 Plans 39; 15 Memories 39; 16 Widgets and stats 37; 17 Motion polish 16; 18 Tail 15.

The "Plan: Sprint N" line inside each story description still shows the original numbering; the Sprint field in Jira is the source of truth.

## Jira descriptions cleaned (2026-12-16)

The 76 non-removed expansion stories (MA3-164 to MA3-258) no longer carry the old "Plan: Sprint N" or "planned Sprint N" line; the Sprint field in Jira is the only place that says when a story is planned. Every short id in a description or "Depends on" line (for example X2, MS1, CP2) now has its Jira key next to it, such as `X2 (MA3-165)`, so a developer can open the dependency in one click. The alarm stories keep their old text and are marked `[Removed]`.
