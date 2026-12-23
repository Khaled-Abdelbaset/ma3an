# CLAUDE.md: Ma3an (معًا)

## What this project is

An Android app (Expo + Supabase) for shared daily routines: personal, couple and group "spaces", with check and counter (misbaha) habits, live progress from every member, reminders and push notifications. Arabic RTL UI.

- Product requirements (source of truth): `docs/REQUIREMENTS.md`
- Stack, folder structure, backlog, sprints and working agreement: `README.md`

When the code and the requirements disagree, follow `docs/REQUIREMENTS.md` and point out the mismatch.

## First session checklist

1. Connect Jira: `claude mcp add --transport http atlassian https://mcp.atlassian.com/v2/mcp`, then run `/mcp` and sign in.
2. Create the Jira Scrum project **Ma3an**, key **MA3**, using README § Backlog and sprints:
   - 6 epics (E1–E6), technical stories T1–T5, user stories F1–F21 with the user-story wording and acceptance criteria from REQUIREMENTS, story points from the README table, sub-tasks from the template.
   - Sprints 1–4 with the goals and issues from the sprint plan; phase 2 items in the backlog with label `phase-2`.
   - Show Khaled the full list of what will be created and wait for his OK before creating it in bulk.
3. Start Sprint 1 with T1 (project setup).

## How to work on an issue

Follow `docs/GIT_WORKFLOW.md` for everything about git. In short:

1. Read the Jira issue and the matching row in `docs/REQUIREMENTS.md`.
2. Move the issue to In Progress, then branch from an up-to-date `main` as `MA3-<n>-short-description`. Never commit to `main`.
3. Do the sub-tasks in order: DB → API → UI → tests.
4. Make small atomic commits, one logical change each, always `MA3-<n>: <imperative summary>` (max 72 chars). Never put a whole story in one commit, and never commit `.env`, `google-services.json` or keys (hooks block them).
5. Check every acceptance criterion and say which ones were tested on a device and which weren't.
6. Open a PR titled `MA3-<n>: <summary>` using the PR template, and move the issue to In Review. Merge with a merge commit (`--no-ff`) so atomic commits stay in history.
7. Don't mark an issue Done until Khaled confirms.

## Rules that must not break

- **Security lives in the database:** every table has RLS. A user only reads spaces they belong to.
- **Check-ins are written only through `bump_checkin()`**, which checks membership and clamps the count to 0..target. Never insert into `checkins` from the client.
- **"Done together" is derived, never stored.** It comes from each member's own row for the day.
- **A day is the phone's local calendar day**, stored as `YYYY-MM-DD`.
- **Nicknames are private to the person who set them**, except in a couple space, where the partner it is for can also see it. Only the setter writes it.
- **Never commit secrets.** Use `.env` and EAS environment variables.
- **Schema changes go through migrations** in `supabase/migrations`, one per change. Never edit the database by hand.

## Commands

```bash
npx expo start --dev-client      # run against the installed dev build
npx tsc --noEmit                 # typecheck
npm run lint
npm test
npx supabase db push             # apply migrations
eas build --profile development --platform android
eas build --profile apk --platform android
```

## Conventions

- TypeScript strict, function components and hooks, Expo Router for navigation.
- Feature folders in `src/features/<feature>`; Supabase calls stay in the feature's `api.ts`.
- UI text in Arabic; numbers shown with `toLocaleString('ar-EG')`.
- Optimistic UI for taps; on error, reload from the server.
- Explain the reasoning behind non-obvious design choices in the PR description. Khaled uses this project to learn backend and mobile.
