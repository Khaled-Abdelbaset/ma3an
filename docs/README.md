# Documentation index

Every document in `docs/`, one line each. New to the project? Read the first group in order.

## Start here

| Document                           | What it is                                                                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| [../README.md](../README.md)       | What the app is, the stack, and the exact commands to run, test and build on Windows PowerShell                                         |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Folder structure, feature folders, data flow (Supabase, RLS, `bump_checkin`, Realtime), i18n, theme, notifications, jobs, with diagrams |
| [CODING_GUIDE.md](CODING_GUIDE.md) | How to write code here: TypeScript, hooks, naming, where Supabase calls live, translation keys, RTL, tests, commit rules                |
| [CONTRIBUTING.md](CONTRIBUTING.md) | From a Jira issue to `main`: loop, pull requests, Jira epics, statuses, sprints and labels                                              |
| [../CLAUDE.md](../CLAUDE.md)       | Instructions and hard rules for Claude Code in this repository                                                                          |

## Product

| Document                                             | What it is                                                                                                |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [REQUIREMENTS.md](REQUIREMENTS.md)                   | Source of truth: features F1–F21, expansion scope, acceptance criteria, data model                        |
| [DECISIONS.md](DECISIONS.md)                         | The owner's answers to the expansion questions, with dates                                                |
| [NEW_FEATURES.md](NEW_FEATURES.md)                   | The original proposal for the Couple hub, Messages and Alarm modules (superseded where DECISIONS says so) |
| [ROADMAP_ANALYSIS.md](ROADMAP_ANALYSIS.md)           | Analysis of the expansion features against the existing code and free tiers                               |
| [ROADMAP_PLAN.md](ROADMAP_PLAN.md)                   | The Jira plan: epics, stories, sprints and estimates for the expansion                                    |
| [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md)   | How the QA findings from phone testing reordered the plan (redesign first)                                |
| [roadmap/jira-import.json](roadmap/jira-import.json) | The plan as data, with the Jira key of each story                                                         |

## Design

| Document                                               | What it is                                                                        |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- |
| [DESIGN.md](DESIGN.md)                                 | The design system: colors, type, shape, motion, every shared component, RTL rules |
| [DESIGN_BRIEF_COUPLE.md](DESIGN_BRIEF_COUPLE.md)       | The approved couple-first brief behind the redesign                               |
| [DESIGN_AND_ANIMATIONS.md](DESIGN_AND_ANIMATIONS.md)   | Look, motion, haptic and sound for each feature                                   |
| [UI_POLISH.md](UI_POLISH.md)                           | What the UI polish pass changed and what could not be checked without a device    |
| [ASSETS.md](ASSETS.md)                                 | Rules and licence rows for animation, sticker and sound assets                    |
| [I18N.md](I18N.md)                                     | Arabic and English text, plurals, numbers, direction and language choice          |
| [mockups/couple-first.html](mockups/couple-first.html) | Visual mockup of the couple-first design                                          |

## Backend and operations

| Document                                   | What it is                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| [DATABASE.md](DATABASE.md)                 | Tables, security model, functions, Realtime, migrations and how to run the SQL tests                                                 |
| [JOBS.md](JOBS.md)                         | Scheduled jobs: runner, queue, retry, monitoring                                                                                     |
| [SETUP.md](SETUP.md)                       | Supabase, Google Cloud, Firebase and EAS setup, and how to rebuild it from scratch                                                   |
| [FREE_TIER_HEALTH.md](FREE_TIER_HEALTH.md) | Free-plan limits, weekly health routine, keep-alive and backup                                                                       |
| [NATIVE_BATCH.md](NATIVE_BATCH.md)         | The native modules in the development build and how to build it on Windows                                                           |
| [DATA_LAYER.md](DATA_LAYER.md)             | Draft design for caching and loading data without screen flashes (MA3-267, waiting for the owner's approval; lands with that branch) |

## Quality and process

| Document                             | What it is                                           |
| ------------------------------------ | ---------------------------------------------------- |
| [GIT_WORKFLOW.md](GIT_WORKFLOW.md)   | Branches, commits, pull requests, hooks and releases |
| [TEST_STRATEGY.md](TEST_STRATEGY.md) | The four test layers and the two-phone scenarios     |
| [QA_CHECKLIST.md](QA_CHECKLIST.md)   | Device test list against every acceptance criterion  |
| [QA_TRIAGE.md](QA_TRIAGE.md)         | Triage of the first phone-test findings              |

## Release

| Document                               | What it is                                                                 |
| -------------------------------------- | -------------------------------------------------------------------------- |
| [PLAY_STORE.md](PLAY_STORE.md)         | Play Store release checklist (prepared, not submitted)                     |
| [PRIVACY_POLICY.md](PRIVACY_POLICY.md) | Privacy policy draft (date and contact still to fill in before publishing) |

## Keeping this index true

When you add, rename or remove a document, update this list in the same pull request. A document that is not listed here does not exist for a new developer.
