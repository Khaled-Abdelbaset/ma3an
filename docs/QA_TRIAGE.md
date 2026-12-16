# QA triage: Sprint 1-5 phone testing (2026-12-16)

Source: the owner's phone test of the dev build (25 items, voice reports). Raw log: `QA_ISSUES.md` in the QA session's notes folder; device test list: [QA_CHECKLIST.md](QA_CHECKLIST.md).
The roadmap session mapped items 1-22 to new stories in [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md) (branch `MA3-151-roadmap-analysis`). This file adds items 23-25 and separates the work into what must be done before Sprint 6 and what comes after.

Product direction (from the owner): Ma3an is a warm habits app for **couples first, then friends and family**. It must not feel like a tasks app (Jira / Slack) or like generic AI-made UI.

## A. Bugs in the Sprints 1-5 MVP (fix before Sprint 6 features)

| # | Bug | Story it belongs to | Status |
|---|-----|--------------------|--------|
| 1 | Google sign-in sometimes skips the account picker | MA3-12 | Cause found (account is cleared only on sign-out); fix: clear before `signIn()`. Roadmap id B1 |
| 5 | "Done together" shown while the partner has not finished | MA3-32 | Probably the MA3-16 rule (a member counts from the day after joining). Needs owner answer: did the partner join today? Roadmap id B2 |
| 20 | Google photo not on profile, no change-photo option | MA3-24 | Account was made with Google, so real bug. Needs read-only DB check of `profiles.avatar_url`. Roadmap id B3 |
| 18 | Arabic (RTL): input text touches the border | MA3-143 | Bug plus full RTL audit (roadmap R15) |
| 3 | Space background only on the header card, not the whole space screen | MA3-23 | Bug against F17; included in R12 |

## B. MVP enhancements (design and UX, before new features)

All of these make the existing screens couple-first. They share one design direction (R9) and one system (R10).

| # | Enhancement | Roadmap id |
|---|-------------|-----------|
| 2, 4, 8, 15 | Warm couple-first redesign; compact cards with a detail sheet; Couple space looks different from Group and Personal | R9, R10, R12 |
| 24 | Buttons and cards too big: one compact size scale in the design system, documented in `docs/DESIGN.md` | R10 |
| 17 | Light / dark / follow-phone switch in settings | R10 |
| 21 | Home: spaces grouped by type, compact rows, sign out moved to profile, new/join placement | R11 |
| 7, 9, 10, 11, 12, 14 | Add-habit form: compact controls, sticky Add button, section chips with inline add, typed minutes, 12h/24h | R13 |
| 6 | Warm copy in Arabic and English | R14 |
| 19 | Nicknames live inside the space: tap a member, sheet with photo, name, private nickname | R12 |
| 16 | Tap a past day to see missed habits (mine and partner's) | R12 |
| 23 | Screens flash while loading; no caching plan. Needs skeleton loaders and a data-layer design: what is cached on the phone (query cache, maybe local storage) and what stays on the server. **New, not yet in the roadmap doc** | add to R10 (skeletons) and a new story D1 (data layer and caching design) |
| 25 | Documentation: architecture notes, coding and design rules, comments on non-obvious code. **New** | new story D2 |

## C. New features (Sprint 6 onwards)

- 13 Habit repeat schedule (only Fridays, chosen weekdays, a date): existing story **MA3-40 (P4)**. Needs a DB change, so it follows the design work and the owner's OK.
- The expansion features (Room, special dates, status, alarm list, mood themes) from `ROADMAP_PLAN.md` are built **on the new design**, so they move two sprints later.

Proposed order: Sprint 6 = R9 (owner approves the brief), B1, B2, B3, R15, plus work that does not depend on design; Sprint 7 = R10, R11, R13, MA3-40; Sprint 8 = R12, R14, D1, D2; expansion from Sprint 9.

## D. Test cases

- Every item above needs a device test when fixed; the checklist in [QA_CHECKLIST.md](QA_CHECKLIST.md) is the base list.
- Add these to the checklist when their stories land: Google sign-in always shows the picker (B1); couple space with a partner who joined today shows no "done together" for the owner alone (B2); a Google account shows its photo and can change it (B3); RTL inputs have padding on every screen (R15); theme switch persists across restarts (R10); no layout jump when a screen opens (D1); repeat schedule only counts scheduled days (MA3-40); missed-days list matches the 7-day strip (R12).
- Pure logic fixes (done-together, repeat schedule, streaks) get unit tests first.

## E. What is needed from the owner to update Jira

1. Approve the order in section C (or choose the alternative in the roadmap doc).
2. Answer for B2: did your partner join the space today, or earlier?
3. Say where you looked for the change-photo option (B3).
4. Give a reference for R9: any app whose look you like, even a screenshot. None is named yet.
5. Say yes to the Jira changes: create R9-R15, D1, D2 and B1-B3 under epic E7 (MA3-141) with a short description, acceptance criteria and a link to this file (written so a product designer can read them without explanation); move sprints; comment on MA3-40. Nothing in Jira has been changed yet.

## F. Owner answers (2026-12-16)

- Order approved: redesign first, expansion two sprints later.
- B2: the partner joined the space today. So the "done together" label follows the MA3-16 rule (a member counts from the next day); the fix is the label/wording, not the counting.
- B3: the change-photo option was looked for in the user profile and is not there.
- R9 reference: Love Canvas (couples app); the owner did not name another.
- Jira creation of the new stories: still waiting for the owner's explicit go-ahead on the full list.

## G. Jira (created 2026-12-16)

Label `qa-2026-12` on every item. Epic E7 (MA3-141) unless noted.

| Sprint | Stories |
|--------|---------|
| Sprint 6 (id 8) | R9 MA3-260 (brief, owner gate), R15 MA3-266 (RTL audit), B1 MA3-269 (Google picker, E2), B2 MA3-270 (done-together label, E5), B3 MA3-271 (profile photo, E2) |
| Sprint 7 (id 9) | R10 MA3-261 (design system, theme switch), R11 MA3-262 (home), R13 MA3-264 (add-habit form), MA3-40 (habit schedule, moved here) |
| Sprint 8 (id 10) | R12 MA3-263 (space screen), R14 MA3-265 (copy), D1 MA3-267 (data layer, caching), D2 MA3-268 (docs, E1) |

These are the roadmap session's keys. The QA session first created a second set (MA3-272 to MA3-283) by mistake; those are labelled `duplicate`, sit in the backlog and are to be deleted in Jira.

Comments added on MA3-12, MA3-23, MA3-24, MA3-32 and MA3-40.
