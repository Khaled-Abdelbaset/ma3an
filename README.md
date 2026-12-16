# Ma3an (معًا)

An Android app for shared daily routines. You keep habits alone, as a couple or in a group ("spaces"). Each member checks off their own part, or counts a dhikr with the misbaha counter, and sees everyone else's progress live. A habit counts as done only when every member has finished it. Reminders run on the phone and a push arrives when someone adds a habit. The interface is Arabic (right-to-left) by default, English is supported.

New here? Read [`docs/README.md`](docs/README.md) (the index of every document), then [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/CODING_GUIDE.md`](docs/CODING_GUIDE.md) and [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md).

- **Product requirements (source of truth):** [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md)
- **Instructions for Claude Code:** [`CLAUDE.md`](CLAUDE.md)
- **Jira project:** key `MA3`, Scrum board, 2-week sprints (see [Backlog and sprints](#backlog-and-sprints))

---

## Status

| Item            | State                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| Requirements    | MVP = 21 features (F1–F21), done; expansion scope in [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) § Expansion scope |
| Code            | MVP built and phone-tested; the redesign is under way (Sprints 7–8)                                                   |
| Current phase   | Sprint 8, Redesign II: space screen, warm copy, data layer design, motion tokens, push channels, privacy centre       |
| Release channel | APK first; Play Store later (needs testers)                                                                           |

## Tech stack

| Layer               | Choice                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| App                 | Expo SDK 58 (development build), React Native 0.88, React 19, TypeScript (strict), Expo Router                       |
| Backend             | Supabase: Postgres + Row Level Security, Auth, Realtime, Storage, Edge Functions, `pg_cron`                          |
| Auth                | Email + password, and Google through `@react-native-google-signin/google-signin` + `supabase.auth.signInWithIdToken` |
| Notifications       | `expo-notifications`: local reminders on the phone, and Expo Push through the Edge Function `notify-new-habit`       |
| Graphics and motion | `@shopify/react-native-skia`, `react-native-reanimated`, `lottie-react-native`                                       |
| Tests               | Jest (`jest-expo`) for pure logic, SQL files for the database                                                        |
| Builds              | EAS Build (the APK is the release channel for now)                                                                   |
| UI language         | Arabic (right-to-left) by default, English supported                                                                 |

Google sign-in and push notifications **do not run in Expo Go**. Use a development build.

## Folder structure (short)

```
src/app/            Expo Router screens: (auth)/ and (app)/ groups
src/features/<x>/   one folder per feature: api.ts, use-*.ts hooks, pure logic, components/
src/components/ui/  the shared design-system components
src/lib/            supabase client, dates, formatting, direction (RTL), loading helpers
src/i18n/           Arabic and English text (ar.ts, en.ts) and the t() function
supabase/           migrations/, functions/ (Edge Functions), tests/ (SQL)
docs/               all documentation; start at docs/README.md
```

The full picture, with the data flow, is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Run, test and build

Commands are for **Windows PowerShell**, from the project folder. Use `npx.cmd` instead of `npx` because PowerShell can block `npx.ps1` scripts.

First time:

```powershell
npm install                       # also turns on the git hooks (core.hooksPath .githooks)
Copy-Item .env.example .env       # then fill in the three values below
npx.cmd supabase login
npx.cmd supabase link --project-ref <ref>
npx.cmd supabase db push          # apply the migrations
```

Build the development client once and install it on the phone (rebuild only when a native dependency changes):

```powershell
npx.cmd eas-cli build --profile development --platform android
```

Everyday:

```powershell
npx.cmd expo start --dev-client   # run against the installed dev build
npm run typecheck                 # tsc --noEmit
npm run lint
npm test                          # Jest
npm run format:check              # Prettier (npm run format fixes)
npm run check:assets              # licence and file check of assets/
```

Release APK for a tester:

```powershell
npx.cmd eas-cli build --profile apk --platform android
```

EAS profiles in `eas.json`: `development` (dev client, internal APK, arm64), `apk` (internal APK, arm64), `production` (app bundle for the Play Store, auto-increment).

Environment variables (never commit `.env`; names only):

| Variable                           | Where it comes from                                                  |
| ---------------------------------- | -------------------------------------------------------------------- |
| `EXPO_PUBLIC_SUPABASE_URL`         | Supabase → Project Settings → API                                    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY`    | Supabase → Project Settings → API                                    |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google Cloud → Credentials → OAuth client (Web)                      |
| `GOOGLE_SERVICES_JSON`             | EAS file variable (Firebase config for push); never a committed file |

The first three are public by design (inlined in the app). A service-role key must never be put in an `EXPO_PUBLIC_` variable. Full setup of Supabase, Google, Firebase and EAS: [`docs/SETUP.md`](docs/SETUP.md).

## Documentation

Everything is indexed in [`docs/README.md`](docs/README.md). The four to start with: [Architecture](docs/ARCHITECTURE.md), [Coding guide](docs/CODING_GUIDE.md), [Contributing](docs/CONTRIBUTING.md) and the [Design system](docs/DESIGN.md).

---

## Backlog and sprints

The project runs as a small professional team would: epics hold user stories, stories hold sub-tasks, and work is planned in 2-week sprints. Story points are initial estimates; re-estimate them in each sprint planning.

### Epics

| Epic                          | Scope                                                            | Stories         |
| ----------------------------- | ---------------------------------------------------------------- | --------------- |
| E1 Foundation and release     | Repo, tooling, Supabase project, dev build, CI, EAS, QA          | T1–T5           |
| E2 Accounts and sync          | Sign-in, session, restore after reinstall, profile               | F1–F4, F21      |
| E3 Spaces                     | Create, invite, join, switch, leave/remove, title and background | F5–F8, F16, F17 |
| E4 Habits and sections        | Add, edit, delete, presets, sections                             | F9–F11, F18     |
| E5 Daily tracking and misbaha | Check, misbaha counter, members' status, streak                  | F12–F15         |
| E6 Notifications              | Task-time reminders, new-task push                               | F19, F20        |

### Technical stories (E1)

| ID  | Story                            | Acceptance criteria                                                                                        |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| T1  | Project setup                    | Expo + TypeScript + Expo Router + ESLint + Prettier; RTL enabled; runs on an Android dev build             |
| T2  | Supabase project and base schema | Migrations for all tables in REQUIREMENTS § Data model; RLS on every table; tested with 3 accounts         |
| T3  | Google Cloud and Firebase setup  | Android OAuth client (debug + release SHA-1), Web client ID, Firebase project for push (FCM) linked to EAS |
| T4  | CI                               | Typecheck, lint and unit tests on every pull request                                                       |
| T5  | Release build and QA             | EAS APK installed on 2 phones; full regression pass against all acceptance criteria                        |

### User stories

Every story is written in Jira as _"As a [user], I want [goal] so that [reason]"_. Its acceptance criteria are copied from the matching row in `docs/REQUIREMENTS.md`.

| ID  | Story                                    | Epic | Points |
| --- | ---------------------------------------- | ---- | ------ |
| F1  | Email sign up / sign in                  | E2   | 3      |
| F2  | Continue with Google                     | E2   | 5      |
| F3  | Session and sign-out                     | E2   | 2      |
| F4  | Cloud sync and restore                   | E2   | 3      |
| F5  | Create space (personal / couple / group) | E3   | 5      |
| F6  | Invite code and share                    | E3   | 3      |
| F7  | Join space by code                       | E3   | 3      |
| F8  | Space list and switcher                  | E3   | 3      |
| F9  | Add habit (check or counter, presets)    | E4   | 3      |
| F10 | Edit habit                               | E4   | 2      |
| F11 | Delete habit                             | E4   | 1      |
| F12 | Daily check                              | E5   | 2      |
| F13 | Misbaha counter                          | E5   | 5      |
| F14 | Members' status with completion time     | E5   | 3      |
| F15 | Done together and streak                 | E5   | 5      |
| F16 | Leave space / remove member              | E3   | 3      |
| F17 | Space title and background               | E3   | 5      |
| F18 | Sections                                 | E4   | 5      |
| F19 | Task time and reminder                   | E6   | 5      |
| F20 | New-task push notification               | E6   | 5      |
| F21 | Profile and private nicknames            | E2   | 3      |

### Sub-task template

Create these under each story, skipping any that don't apply:

1. **DB**: migration (table, columns, RLS policy, function)
2. **API**: Supabase query or RPC wrapper + types
3. **UI**: screen or component, Arabic RTL, loading and error states
4. **Tests**: unit tests for logic; manual test on 2 phones for anything shared
5. **Review**: PR reviewed and merged; acceptance criteria checked one by one

### Sprint plan (Phase 1)

| Sprint   | Goal                                                                      | Issues                                |
| -------- | ------------------------------------------------------------------------- | ------------------------------------- |
| Sprint 1 | Sign in with Google or email on a dev build; data survives a reinstall    | T1, T2, T3, T4, F1, F2, F3, F4        |
| Sprint 2 | Create and join personal, couple and group spaces; profile and nicknames  | F5, F6, F7, F8, F16, F17, F21         |
| Sprint 3 | The full daily loop works live between two phones                         | F9, F10, F11, F18, F12, F13, F14, F15 |
| Sprint 4 | Reminders and push work; APK on both phones; 2-week daily-use test starts | F19, F20, T5                          |

Phase 2 items (Adhkar section, P1–P10 in REQUIREMENTS) go to the backlog with no sprint, labelled `phase-2`. The ones scheduled later (P1–P4) are listed in the expansion plan below.

### Expansion (Sprints 6–18)

After phone testing the owner chose: **redesign first, expansion later**, APK first (Play Store later), everything on free tiers, **no alarm module**, **no daily question**. The Room (messages) is for couple spaces only. Full scope, privacy rules, retention and the sprint table are in [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) § Expansion scope; the order is from [`docs/ROADMAP_QA_ALIGNMENT.md`](docs/ROADMAP_QA_ALIGNMENT.md); the Jira Sprint field is the source of truth.

| Sprint            | Goal                                                                                                |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| 6 Brief and fixes | Couple-first brief approved, bug fixes B1–B3, RTL audit, native build, test strategy, decisions     |
| 7 Redesign I      | Design system and theme switch, home, add-habit form, habit schedule, scheduled jobs                |
| 8 Redesign II     | Space screen, warm copy, data layer, motion tokens, push channels, privacy centre                   |
| 9 The Room        | Private messages for couples: text, stickers, status, pings                                         |
| 10 Release A      | Scheduled messages, special dates, mood themes, account deletion coverage; APK and two weeks of use |
| 11–18             | Media, notifications, secret messages and photos, plans, memories, widgets, motion polish, tail     |

Tests and the two-phone scenarios: [`docs/TEST_STRATEGY.md`](docs/TEST_STRATEGY.md).

### Working agreement

- **Jira statuses:** To Do → In Progress → In Review → Done.
- **Definition of Ready:** the story has acceptance criteria, an estimate and no open blocking question.
- **Definition of Done:** acceptance criteria met on a real Android device, typecheck/lint/tests green, PR merged, Jira issue moved to Done.
- **Branches:** `MA3-<number>-short-description`, e.g. `MA3-14-misbaha-counter`.
- **Commits and PRs:** start with the issue key, e.g. `MA3-14: add vibration at every 33`.
- **Labels:** see [`docs/CONTRIBUTING.md`](docs/CONTRIBUTING.md#jira).

## Open questions

These are tracked in `docs/REQUIREMENTS.md` § Risks and open questions. The three that blocked Sprints 2–3 were decided on 2026-12-15:

- Group member limit: 10 (MA3-15).
- A habit added today, or a member who joins mid-day, counts from the next day (MA3-16).
- When the owner leaves a group, the member who joined earliest becomes the owner (MA3-17).
