# Contributing

How to take a piece of work from Jira to `main`. Short on purpose: the details are in [GIT_WORKFLOW.md](GIT_WORKFLOW.md) (git), [CODING_GUIDE.md](CODING_GUIDE.md) (code) and [TEST_STRATEGY.md](TEST_STRATEGY.md) (tests).

## 1. Set up once

Follow the commands in the [README](../README.md#run-test-and-build) (Windows PowerShell, `npx.cmd`). `npm install` turns on the git hooks (`git config core.hooksPath .githooks`). Never commit `.env`, `google-services.json`, keys or keystores; the hooks block them.

## 2. The loop

1. **Read the Jira issue** and the matching row in [REQUIREMENTS.md](REQUIREMENTS.md). If they disagree, REQUIREMENTS wins; say so on the issue.
2. **Move the issue to In Progress.**
3. **Branch from an up-to-date `main`:** `git switch main; git pull; git switch -c MA3-<n>-short-description`. One issue, one branch. Never commit to `main`.
4. **Work the sub-tasks in order:** database → API → UI → tests. Schema changes are migrations only.
5. **Commit small and often.** One logical change per commit, `MA3-<n>: <imperative summary>`, at most 72 characters, no trailing period. The `commit-msg` hook rejects anything else.
6. **Check every acceptance criterion** and write down which ones were tested on a real device and which were not.
7. **Run the checks:** `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.
8. **Open a pull request** titled `MA3-<n>: <summary>` with the template and **move the issue to In Review.**
9. **Review, fix, merge** with a merge commit (`--no-ff`). Delete the branch.
10. **The owner moves the issue to Done** after confirming it. Nobody else does.

## 3. Git in four lines

- Branch: `MA3-<n>-short-description` (hotfix: `hotfix/MA3-<n>-...`).
- Commit: `MA3-14: add vibration at every 33 taps`, body explains why.
- No pushes to `main`, no force-push to shared branches, no squashing a multi-commit branch.
- Hooks: `commit-msg` (format), `pre-commit` (no commits on `main`, no secrets or key files), `pre-push` (no pushes to `main`). Details in [CODING_GUIDE.md](CODING_GUIDE.md#10-git-branches-and-commits).

## 4. Pull requests

The template is `.github/pull_request_template.md`. Fill in every section:

| Section             | What to write                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Summary             | 2–4 sentences: what changed and why. Explain non-obvious design choices (the owner uses the project to learn backend and mobile)                         |
| Jira                | The issue key, e.g. `MA3-14`                                                                                                                             |
| Changes             | A short bullet list                                                                                                                                      |
| How to test         | Steps a reviewer can follow, and which parts were tested on a real Android device                                                                        |
| Acceptance criteria | Copied from the issue, each ticked; mark what was not tested on a device                                                                                 |
| Checklist           | Small commits with the key; branch up to date; typecheck, lint, tests pass; migrations with RLS; no secrets; Arabic and RTL checked for UI; docs updated |

CI (`.github/workflows/ci.yml`) must pass: install, typecheck, lint, format check, asset check, tests. Someone other than the author reviews. Answer every comment with a commit or a reply.

## 5. Jira

**Project:** `MA3` ("ma3an app"), Scrum board, two-week sprints.

### Issue types

| Type     | Use                                                                                                                                                                                                                                       |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Epic     | A big area of the product (list below). Stories hang under an epic                                                                                                                                                                        |
| Story    | A piece of user-visible or technical work with acceptance criteria and a point estimate. Written as "As a ..., I want ... so that ..." (user stories) or "What the person sees today / What we want / Done when / Why" (redesign stories) |
| Sub-task | A step of a story: DB, API, UI, Tests, Review (the template in the README)                                                                                                                                                                |
| Bug      | Something that works against its acceptance criteria. Label `bug`; always say how to reproduce                                                                                                                                            |

### Epics

| Epic                          | Scope                                                                                                                                          |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| E1 Foundation and release     | Repo, tooling, Supabase project, dev build, CI, EAS, QA                                                                                        |
| E2 Accounts and sync          | Sign-in, session, restore, profile                                                                                                             |
| E3 Spaces                     | Create, invite, join, switch, leave/remove, title and background                                                                               |
| E4 Habits and sections        | Add, edit, delete, presets, sections                                                                                                           |
| E5 Daily tracking and misbaha | Check, counter, members' status, streak                                                                                                        |
| E6 Notifications              | Task-time reminders, new-task push                                                                                                             |
| E7 Redesign and branding      | The couple-first redesign, design system, data layer, docs                                                                                     |
| E8–E19 Expansion              | Foundation, the Room (messages), couple hub, plans, memories, widgets, habit extras, motion, later ideas. E12 and E13 (alarms) are `[Removed]` |

### Statuses

`To Do → In Progress → In Review → Done`.

- **In Progress** when you start; **In Review** when the PR is open or the work is merge-ready; **Done** only after the owner confirms.
- **Definition of Ready:** acceptance criteria, an estimate, no open blocking question.
- **Definition of Done:** criteria met on a real Android device, typecheck/lint/tests green, PR merged, owner confirmed.

### Sprints and estimates

- Sprints run two weeks; the **Sprint field in Jira is the source of truth** (the plan inside a story description may show older numbering). The current plan by sprint is in the [README](../README.md#expansion-sprints-618) and [ROADMAP_QA_ALIGNMENT.md](ROADMAP_QA_ALIGNMENT.md).
- Story points are initial estimates: 1 is a few hours, 2 about half a day, 3 about a day, 5 two or three days, 8 is too big and should be split. Re-estimate at planning.
- Stories that need an owner decision first (for example D1, the data layer note) have a **gate**: the design note is approved before any implementation.

### Labels

| Label                                                                          | Meaning                                                                                                                |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `backend`                                                                      | Database, functions, Edge Functions                                                                                    |
| `mobile`                                                                       | App code and UI                                                                                                        |
| `notifications`                                                                | Reminders and push                                                                                                     |
| `technical`                                                                    | Tooling, docs, architecture (no user-visible change)                                                                   |
| `bug`                                                                          | A defect                                                                                                               |
| `phase-2`                                                                      | Planned for after the MVP; no sprint yet                                                                               |
| `expansion`                                                                    | Part of the expansion scope (sprints 9 and later)                                                                      |
| `couple-only`, `couple-hub`, `messages`, `media`, `motion`, `design`, `native` | Area tags for the expansion work (`native` = needs a new development build)                                            |
| `backlog-deferred`                                                             | Decided to wait                                                                                                        |
| `descoped`                                                                     | Removed from the plan on purpose; the issue title starts with `[Removed]` and it is not deleted, so it can be restored |

### Writing a good issue

- The title says the result, not the activity ("Space screen opens without flashing", not "Fix loading").
- It has acceptance criteria that someone else can check, and a **Why** that points at the requirement, QA item or decision behind it.
- Link related issues. If you find a problem outside your story, create a new issue instead of widening the PR.

## 6. Documentation rules

- If your change alters behaviour, setup or a rule, update the matching doc in the same PR. The index is [README.md](README.md).
- A new shared UI component gets a row in [DESIGN.md](DESIGN.md) section 8.
- A new database object or migration gets a line in [DATABASE.md](DATABASE.md).
- Decisions the owner makes go in [DECISIONS.md](DECISIONS.md) with the date.
- Docs are formatted with Prettier (`npx.cmd prettier --write docs README.md`) and `npm run format:check` must stay clean.
