# Jira sync, 2026-12-23

Jira project `MA3` was brought up to date with the app as it stands on `main` (up to `dbd353b`). No code was changed.

## What changed

- **Descriptions:** every epic and story has a current description. Built stories say what it is, how it works now, acceptance criteria, decisions, technical notes, related issues and QA history. Unbuilt stories keep their original text in the same layout with "Not built yet". Decision tasks MA3-15 to MA3-17 and sub-tasks were left as they were.
- **Removed scope:** the 20 alarm-module issues start with "REMOVED on 2026-12-16 by the owner" and are in no sprint.
- **New issues:** 38 (MA3-284 to MA3-321), with 29 issue links to the stories they fix.
- **Statuses:**
  - Done: MA3-40, 263, 264, 265, 266, 268, 269, 270, 271 (owner confirmations in the QA log).
  - In Review: everything built and merged but not confirmed, including 73 sub-tasks, MA3-14, MA3-151 and all new issues.
  - In Progress: MA3-35 and epics MA3-1 to 6, 141 and 152.
- **Sprints:** the goals of sprints 3 to 10 and 21 now record what each delivered. No sprint was started, closed or deleted.
- **Comments:** a short "Jira sync" comment on each changed issue.

## New sprint

**MA3 QA fixes and data layer (Dec 2026)** (id 21, not started): QA rounds 2 and 3 and the data layer.

## New issues

| Keys | Content |
| --- | --- |
| MA3-284 to MA3-300 | QA round 2, items #26 to #42 |
| MA3-301 to MA3-307 | QA round 3, items #43 to #49 |
| MA3-308 | EAS builds for arm64 only |
| MA3-309 | Expo patch updates |
| MA3-310 | Skia removed until needed |
| MA3-311 | Android auto backup off |
| MA3-312 | Firebase config from an EAS file variable |
| MA3-313 to MA3-320 | Data layer M1 to M8 (sub-tasks of MA3-267) |
| MA3-321 | Data layer, seven best-practice amendments (sub-task of MA3-267) |

## QA item to Jira key

Round 2 and 3 items are one issue each: item N is `MA3-(258+N)`.

| Items | Keys |
| --- | --- |
| #26 to #34 | MA3-284 to MA3-292, in order |
| #35 to #42 | MA3-293 to MA3-300, in order |
| #43 to #49 | MA3-301 to MA3-307, in order |

Round 1 items map to existing stories:

| Item | Keys | Item | Keys |
| --- | --- | --- | --- |
| 1 | MA3-269 | 14 | MA3-264 |
| 2 | MA3-261, 262, 263 | 15 | MA3-260, 263 |
| 3 | MA3-263 | 16 | MA3-263 |
| 4 | MA3-263 | 17 | MA3-261 |
| 5 | MA3-270 | 18 | MA3-266 |
| 6 | MA3-265 | 19 | MA3-263 |
| 7 | MA3-264 | 20 | MA3-271 |
| 8 | MA3-260, 261 | 21 | MA3-262 |
| 9 | MA3-264 | 22 | MA3-151 |
| 10 | MA3-264 | 23 | MA3-267 |
| 11 | MA3-264 | 24 | MA3-261 |
| 12 | MA3-264 | 25 | MA3-268 |
| 13 | MA3-40 | | |

## Not done

- **MA3-261 and MA3-262 are still In Review.** The QA log supports Done, but the session's permission check refused both changes. Move them by hand, or say so and allow the Jira transition tool.
- **MA3-272 to MA3-283** (the known duplicates) do not exist in Jira any more, so there was nothing to label.
- **Nothing was verified on a phone.** Acceptance criteria say so unless the QA log records the owner's confirmation.
- **The live database was not checked** for migration `20261223100000` (partner can read their nickname).

## Open questions for the owner

1. Mark MA3-261 (design system) and MA3-262 (home) Done?
2. MA3-267 (data layer): the only confirmation in the QA log (#23) is older than the build. It is In Review until you test it.
3. QA #33: the built status colours do not include a pure red. Do you still want one?
4. QA #42: is the new home screen lively enough, or is a follow-up needed?
5. QA #31: should the card say a new habit "starts tomorrow", so the unchanged count does not look like a bug?
6. MA3-40: it was given 5 points as an estimate, and choosing one specific date is not built. Is that still wanted?
7. Sprints 1 to 5 are still "future" although their work is built. Start and close them, or leave them?
8. Still open before release: the release APK, the regression pass and the two-week daily-use test (MA3-35), and the free-tier keep-alive job.
