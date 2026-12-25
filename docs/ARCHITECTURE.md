# Architecture

How Ma3an is put together, so a new developer can find where things live and how data moves. Product rules are in [REQUIREMENTS.md](REQUIREMENTS.md); the database in [DATABASE.md](DATABASE.md); how to write code here in [CODING_GUIDE.md](CODING_GUIDE.md).

## 1. The big picture

```mermaid
flowchart LR
  subgraph Phone["Android phone (Expo / React Native)"]
    Screens["Screens<br/>src/app (Expo Router)"]
    Hooks["Hooks<br/>use-*.ts"]
    Api["api.ts per feature<br/>(only place that calls Supabase)"]
    Logic["Pure logic<br/>logic.ts, together.ts, ..."]
    Local["AsyncStorage<br/>session, language, theme, prefs"]
    Notif["expo-notifications<br/>local reminders"]
    Screens --> Hooks --> Api
    Hooks --> Logic
    Screens --> Local
    Hooks --> Notif
  end
  subgraph Supabase
    Auth["Auth<br/>email, Google"]
    PG[("Postgres + RLS<br/>tables and functions")]
    RT["Realtime<br/>postgres_changes"]
    Store["Storage<br/>photos"]
    Cron["pg_cron + pg_net"]
    Edge["Edge Function<br/>notify-new-habit"]
  end
  Expo["Expo Push service"]
  Api -- "select / rpc (anon key + user JWT)" --> PG
  Api --> Auth
  Api --> Store
  PG -- "row events (RLS applied)" --> RT --> Hooks
  PG -- "trigger on new habit" --> Edge --> Expo --> Phone
  Cron --> PG
```

In words: the app talks directly to Supabase with the public anon key and the signed-in person's token. **Row Level Security in Postgres is the security boundary**, not the app. There is no custom backend server; the only server code is SQL (migrations, functions, jobs) and one Edge Function.

## 2. Folder structure

```
src/
  app/                    Expo Router: file = route
    _layout.tsx           root: fonts, language, theme, session, auth guard (Stack.Protected)
    (auth)/               sign-in, sign-up
    (app)/                signed-in screens
      index.tsx           home: my spaces
      profile.tsx
      spaces/[id].tsx     the Today screen of one space
      spaces/[id]/        invite, settings, sections, misbaha/[habitId]
      spaces/new.tsx, join.tsx
      habit/new.tsx, [habitId].tsx
      design.tsx          dev-only gallery of the design system
  features/<feature>/     see section 3
  components/
    ui/                   shared design-system components (index.ts re-exports them)
    theme-provider.tsx, theme-switch.tsx, language-switch.tsx
  constants/theme.ts      colors, spacing, radius, fonts (tokens)
  hooks/                  cross-feature hooks: use-theme, use-color-scheme, use-keep-previous, use-reduced-motion, ...
  i18n/                   ar.ts (source), en.ts, core.ts (t()), storage, device language
  lib/                    supabase.ts and small pure helpers: date, format, direction, rtl, loading, contrast
  types/database.ts       generated from the database (do not edit by hand)
supabase/
  migrations/             one SQL file per change (timestamp_name.sql)
  functions/              Edge Functions (notify-new-habit)
  tests/                  SQL tests that end in ROLLBACK
docs/                     documentation (index: docs/README.md)
scripts/                  small Node/SQL helpers (asset check, free-tier report)
.githooks/                commit-msg, pre-commit, pre-push (see CONTRIBUTING.md)
.github/                  CI workflow and the pull request template
```

Import alias: `@/` means `src/` (and `@/assets/` means `assets/`).

## 3. Feature folders

Each feature is a folder in `src/features/` with the same shape (not every feature has every part):

| Part                                                                  | Purpose                                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api.ts`                                                              | **All Supabase calls of the feature.** Each function returns `Result<T>` (`{ data, error: null }` or `{ data: null, error: '<message>' }`) and never throws. Errors are mapped to translated messages in `errors.ts` or `logic.ts` |
| `use-*.ts`                                                            | Hooks that load data, subscribe to Realtime and expose it to screens (`useSpaces`, `useToday`, `useSpaceMembers`, ...)                                                                                                             |
| `logic.ts` and friends (`together.ts`, `schedule.ts`, `plan.ts`, ...) | **Pure functions** with the rules: counting, streaks, schedule, validation. Unit-tested next to them (`*.test.ts`)                                                                                                                 |
| `types.ts`                                                            | Types for the feature, usually derived from `src/types/database.ts`                                                                                                                                                                |
| `components/`                                                         | UI parts that belong to the feature (not shared)                                                                                                                                                                                   |

| Feature     | What it owns                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| `backup` | App-wide backup to the person's own Google Drive: connection, settings and the Drive file calls ([BACKUP_SETUP.md](BACKUP_SETUP.md)) |
| `auth`      | Sign-in, sign-up, Google, sign-out, the `SessionProvider` and `useSession()`                                   |
| `spaces`    | Spaces list, create/join/leave/remove, members, invite code, title and background, home grouping               |
| `habits`    | Add, edit, delete a habit; presets; the repeat-day schedule; the form                                          |
| `sections`  | Sections of a space: add, rename, reorder, delete (with move)                                                  |
| `checkins`  | The Today screen data, check and counter taps (`bump_checkin`), misbaha, done together, streaks, member status |
| `profile`   | My profile name and avatar, private nicknames, contacts                                                        |
| `reminders` | Local reminders: the plan, scheduling with `expo-notifications`, time format, sync                             |
| `push`      | Push token registration and routing a tapped notification to its space                                         |

A screen file in `src/app` should be thin: read route params, call hooks, compose components. Rules that matter go into pure logic, not into a screen.

## 4. Data flow

### 4.1 Reads

1. A screen calls a hook (`useToday(spaceId)`).
2. The hook is a TanStack Query `useQuery` whose `queryFn` calls `loadToday()` in the feature's `api.ts` (`supabase.from(...).select(...)`) through `unwrap()`. The cache key comes from `src/lib/query/keys.ts`, the freshness from `src/lib/query/policy.ts`.
3. Postgres applies **RLS**: a person gets rows only from spaces they belong to (`private.is_space_member`). The app never filters for security, only for convenience.
4. The result lives in the **query cache**, one entry per fact, shared by every screen that needs it. A screen opens with the last copy at once (memory, or the copy on the phone's disk after a restart) and the hook revalidates it in the background; the skeleton shows only when nothing is cached (first ever visit).
5. The Realtime bridge (`src/lib/realtime.ts`) writes events into the same cache, so screens never subscribe or reload by themselves.

The cache, the disk copy, sign-out clearing and offline behaviour: [DATA_LAYER.md](DATA_LAYER.md).

### 4.2 Check-ins

```mermaid
sequenceDiagram
  participant U as Person A
  participant H as useToday + tap mutation (A's phone)
  participant DB as bump_checkin() in Postgres
  participant RT as Realtime
  participant H2 as Realtime bridge → cache (B's phone)
  U->>H: tap
  H->>H: onMutate: optimistic update (applyDelta)
  H->>DB: rpc bump_checkin(habit, day, delta)
  DB->>DB: check membership, clamp 0..target, set completed_at
  DB-->>H: the row (truth)
  DB-->>RT: row event (RLS applied)
  RT-->>H2: checkin event
  H2->>H2: setQueryData(today) with upsertCheckin
  Note over H: on error: put my row back, refetch the day from the server, show the message
```

- **`checkins` is written only through `bump_checkin()`**, which checks membership and clamps the count. Clients have no insert/update privilege on the table.
- **"Done together" is never stored.** It is derived on the phone from each member's own row for the day (`together.ts`), so it can never disagree with the rows.
- **A day is the phone's local calendar day**, stored as `YYYY-MM-DD` (`src/lib/date.ts`). `useToday` switches day at midnight and when the app returns to the foreground.
- Optimistic UI: a tap is a mutation (`tap-mutation.ts`): it updates the cache at once, pending taps are counted per habit (`pending-taps.ts`) so a server echo does not flicker the screen, and a failure puts my row back and refetches the day from the server. A tap needs a connection: offline it shows a friendly message and changes nothing.

### 4.3 Other writes

Writes that need rules go through `security definer` functions called with `supabase.rpc`: `create_space`, `join_space`, `renew_invite_code`, `leave_space`, `remove_member`, `register_push_token`. Plain tables (habits, sections, profile name, space title and background, nicknames) are written with `insert`/`update`/`delete` and protected by RLS policies and column grants. Full list: [DATABASE.md](DATABASE.md).

### 4.4 Realtime

There is **one channel for the whole signed-in app** (`subscribeToAppChanges` in `features/sync/api.ts`, started by `useRealtimeBridge()` in the `(app)` layout) and it uses `postgres_changes`:

- Tables in the `supabase_realtime` publication: `checkins`, `habits`, `space_members`, `spaces` (replica identity full, so deletes carry the old row). All four are listened to unfiltered; RLS limits the events to my spaces.
- `src/lib/realtime.ts` turns each event into cache actions (`actionsForChange`, pure and tested): a check-in is patched into the open Today entry with no request (my own echo is ignored while my tap is pending); habit, member and space-row events invalidate what depends on them after a short pause (350 ms, one refetch for a burst); a check-in also refreshes the Home progress.
- After the channel reconnects, every open screen's data is refetched, because Realtime does not replay what was missed.
- `onDataChange(listener)` lets non-screen code (the reminder sync in `RemindersGate`) react to the same events without its own channel.
- Each subscription gets its own channel name with a counter, because supabase-js hands back an open channel for a repeated name and adding callbacks to a subscribed channel throws. The bridge returns its unsubscribe function from the effect.

### 4.5 Supabase client

`src/lib/supabase.ts` creates the one client with the anon key. The session is stored in AsyncStorage and refreshed only while the app is in the foreground (`AppState`). The service-role key never appears in the app.

## 5. Navigation and auth

Expo Router builds routes from `src/app`. The root layout waits for fonts, the saved language and the stored session (the splash screen stays up), then renders two groups guarded by `Stack.Protected`: `(app)` when there is a session, `(auth)` when there is not. This avoids a flash of the sign-in screen for a signed-in person. `(app)/_layout.tsx` also mounts `RemindersGate` and `PushGate`.

## 6. Internationalisation (i18n)

Arabic is the source language, English must have the same keys. Text is always `t('key', params)` or `useTranslation()`. The language is read once at startup; direction changes after a restart. Details, plurals and number formats: [I18N.md](I18N.md).

## 7. Theme and design system

Tokens (colors for light and dark, spacing, radius, fonts) live in `src/constants/theme.ts`. `AppThemeProvider` stores the choice (light, dark, follow the phone) and `useTheme()` returns the active colors. Components in `src/components/ui` use only tokens, `start`/`end` sides and 48 dp touch targets. Every component is listed in [DESIGN.md](DESIGN.md) section 8, and the `/design` route shows them all in a dev build.

## 8. Notifications

| Kind                     | How                                                                                                                                                                                                                        | Where                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Reminders** (F19)      | Local notifications scheduled on each phone from the synced habits. `buildReminderPlan` (pure) decides what to schedule, honouring each habit's repeat days; `syncReminders` replaces the scheduled set, one run at a time | `src/features/reminders`, mounted by `RemindersGate`. Cleared at sign-out                                                            |
| **New-habit push** (F20) | A trigger on `habits` calls the Edge Function `notify-new-habit` through `pg_net`; it sends through the Expo Push service to the other members' tokens, once per habit (`habit_push_log`)                                  | `supabase/functions/notify-new-habit`; the phone registers its token with `register_push_token()` in `src/features/push/register.ts` |
| **Tapped notification**  | `push-gate.tsx` reads the data and `routing.ts` opens the right space                                                                                                                                                      | `src/features/push`                                                                                                                  |

Notifications and Google sign-in need a development build; they do not run in Expo Go. The external setup (FCM, EAS) is in [SETUP.md](SETUP.md).

## 9. Scheduled jobs

`pg_cron` runs timed work inside Postgres; queue jobs call an Edge Function only when something is due. Runner, queue, retry and monitoring: [JOBS.md](JOBS.md). Free-tier limits and weekly health routine: [FREE_TIER_HEALTH.md](FREE_TIER_HEALTH.md).

## 10. Testing

| Layer                                    | Where                                                                    | Run                            |
| ---------------------------------------- | ------------------------------------------------------------------------ | ------------------------------ |
| Unit tests for pure logic                | `src/**/*.test.ts`                                                       | `npm test`                     |
| Database tests (RLS, functions)          | `supabase/tests/*.sql`                                                   | see [DATABASE.md](DATABASE.md) |
| Two-phone scenarios and the QA checklist | [TEST_STRATEGY.md](TEST_STRATEGY.md), [QA_CHECKLIST.md](QA_CHECKLIST.md) | by hand                        |

CI (`.github/workflows/ci.yml`) runs install, typecheck, lint, format check, asset check and tests on every pull request.

## 11. Decisions worth knowing

- **Security lives in the database.** Every table has RLS; clients cannot write `checkins`, `space_members` or insert `spaces`.
- **Nicknames are private** to the person who set them (RLS on `nicknames`).
- **No offline write queue.** A failed tap reloads truth from the server.
- **Free tiers only** (Supabase, EAS, Firebase). Costs and limits: [FREE_TIER_HEALTH.md](FREE_TIER_HEALTH.md).
- Product decisions: [DECISIONS.md](DECISIONS.md).
