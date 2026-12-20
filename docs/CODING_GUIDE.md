# Coding guide

The rules for writing code in Ma3an. Where they are checked by a tool, the tool is named. Architecture first: [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Language and tooling

- **TypeScript, strict** (`tsconfig.json` has `"strict": true`). No `any` to silence an error; narrow the type or fix it at the source. Run `npm run typecheck`.
- **Function components and hooks.** No class components.
- **Expo Router** for navigation: a screen is a file in `src/app`.
- **ESLint** (`expo lint`, config `eslint.config.js`) and **Prettier** (`.prettierrc.json`: single quotes, trailing commas, 100 columns; `.editorconfig`: 2 spaces, LF). Format with `npm run format`; CI runs `npm run format:check`.
- The ESLint React rules are on: do not read a ref during render unless it is the intended "previous value" (see `useKeepPrevious`, which says why in a comment), and do not call `setState` synchronously in an effect. Data is loaded with TanStack Query, so there is no load-in-an-effect pattern to write.
- Import with the `@/` alias (`@/lib/date`), not long relative paths. Within one feature a relative `./x` is fine.

## 2. Where code goes

| What                               | Where                                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| A screen                           | `src/app/(app)/...` or `(auth)/...`. Thin: params, hooks, components                                                |
| A feature's data calls             | `src/features/<feature>/api.ts`                                                                                     |
| A rule or calculation              | A pure function in `src/features/<feature>/logic.ts` (or a named file such as `together.ts`) with a test next to it |
| A hook that loads or subscribes    | `src/features/<feature>/use-<name>.ts`                                                                              |
| A UI part used by one feature      | `src/features/<feature>/components/`                                                                                |
| A UI part used by several features | `src/components/ui/`, exported from `index.ts`, listed in `docs/DESIGN.md`                                          |
| A small helper with no React       | `src/lib/`                                                                                                          |
| A hook with no feature             | `src/hooks/`                                                                                                        |
| Text the user sees                 | `src/i18n/ar.ts` and `en.ts`                                                                                        |

### Supabase calls live in `api.ts` only

- No `supabase.from(...)` or `supabase.rpc(...)` in screens, components or hooks. Hooks call `api.ts` functions.
- An `api.ts` function returns `Result<T>`: `{ data, error: null }` or `{ data: null, error: string }`. It wraps its body in `try/catch` and never throws. The error string is already translated by the feature's error mapper.
- **Check-ins are written only through `bump_checkin()`** (`bumpCheckin` in `checkins/api.ts`). Never insert or update `checkins` from the client.
- Do not store anything the database can derive. "Done together", progress and streaks are computed from rows (`together.ts`, `logic.ts`).
- Security is the database's job (RLS, grants, `security definer` functions). The app may hide a button for convenience, but the rule must also hold on the server.
- Never put a secret in the app. Only `EXPO_PUBLIC_*` variables are readable by the app, and they are public.

### Hooks and the data cache

Data is read with **TanStack Query** (docs/DATA_LAYER.md). The rules:

- Name: `use-<thing>.ts`, exported function `useThing`. A data hook wraps `useQuery` and keeps a small return shape: the data, `loading` (**true only while there is nothing to show**), `error` (the translated message) and `reload`.
- The `queryFn` calls an `api.ts` function through `unwrap(await loadX())` (`src/lib/query/unwrap.ts`), which turns a failed `Result` into a thrown `Error` carrying the message.
- **Keys come from `queryKeys`** (`src/lib/query/keys.ts`), never typed inline. A key that holds a person's data has the user id as its second element. Options come from `cacheOptions(kind)` (`policy.ts`): add a new kind to `CACHE_POLICY` first, and decide there whether it may go to disk (`maxAge`) or must stay in memory (`null`).
- **Never persist** anything private or expiring: signed links, forms' source values, settings, and above all the Room's messages. The disk copy is an allowlist (`isPersistable`); a query can also be marked `meta: PRIVATE_META`.
- **Bump `CACHE_SCHEMA_VERSION`** (`src/lib/query/buster.ts`) whenever the data shape of a persisted query changes (a field added, renamed or removed in what the `api.ts` function returns). Dev builds keep the same app version, so without this a phone can read an old copy with the new code.
- Queries retry only network failures and 5xx (`shouldRetryQuery`); mutations never retry.
- After your own write, refresh the cache (`invalidateSpaceData`, `invalidateMyProfile`, `refreshSpaces`) instead of reloading the screen; leaving or deleting a space also calls `forgetSpaceLater`.
- Realtime never reloads a screen: it writes into the cache in `src/lib/realtime.ts`. Do not open a channel from a screen.
- Taps and other optimistic changes are **mutations** (`useMutation`) with `onMutate` (show it), `onError` (put it back, then refetch the server's value and show the message) and `onSuccess` (write the server's row). `bump_checkin` stays the only check-in write.
- Keep previous data on screen while refetching (the client keeps it by default; `loadState` and `useKeepPrevious` cover the rest). A first-ever visit shows one skeleton of the real size, never a half-drawn screen.
- Pure parts (keys, policy, allowlist, event-to-action mapping, optimistic helpers) are tested with Jest; the hooks themselves are checked on a phone.

## 3. Naming

| Thing                       | Style                                                   | Example                                                   |
| --------------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| Files and folders           | `kebab-case`                                            | `use-today.ts`, `habit-form.tsx`, `time-picker-sheet.tsx` |
| Components, types           | `PascalCase`                                            | `TodayHero`, `SpaceSummary`                               |
| Functions, variables, hooks | `camelCase`                                             | `loadToday`, `bumpCheckin`, `useSpaces`                   |
| Constants                   | `UPPER_SNAKE_CASE`                                      | `STREAK_WINDOW_DAYS`, `PHOTO_BUCKET`                      |
| Tests                       | next to the code, `<name>.test.ts`                      | `logic.test.ts`                                           |
| Database                    | `snake_case`; migrations `YYYYMMDDHHMMSS_verb_noun.sql` | `20261216210000_add_habit_days.sql`                       |
| i18n keys                   | `area.name`, camelCase after the dot                    | `common.cancel`, `today.settings`                         |

Names say what a thing is, not how it works. Prefer `sortMembers` to `doSort`.

## 4. Comments

- Every exported function, hook and shared component has a one-line JSDoc comment that says **what it is for**. Add more only for something non-obvious.
- Comment the **why** (a rule, a trade-off, a bug it prevents), not the **what**. Examples already in the code: why a subscription topic has a counter, why `checkins` is not filtered by space.
- No commented-out code, no debug `console.log`, no TODO without a Jira key.
- Comments and docs are in English; user-facing text is in the i18n files.

## 5. Translation keys

All user-facing text goes through `t()`; see [I18N.md](I18N.md).

1. Never write Arabic or English text in a screen, component or `api.ts`. Add a key.
2. Add the key to **`ar.ts` first** (the source) and to **`en.ts`** with the same key. A missing key is a compile error and `i18n.test.ts` fails.
3. Group keys by screen or feature with a dotted prefix (`today.`, `homeR5.`, `common.`). Reuse `common.*` for Save, Cancel, Retry and so on.
4. Use params, not string concatenation: `t('greeting', { name })`. Never build a sentence from pieces; word order differs between languages.
5. Plurals are an object (`zero`, `one`, `two`, `few`, `many`, `other`) with a `count` param. Arabic uses all six forms, English `one` and `other`.
6. Numbers and times go through `formatNumber()` and `formatClockTime()`, so Arabic shows Arabic-Indic digits and English shows Latin. Numbers passed as `t()` params are formatted for you.
7. Error messages from `api.ts` are keys too, mapped in the feature's `errors.ts`/`logic.ts`.
8. Warm, short, human copy; no jargon. Read both versions aloud.

## 6. RTL rules

Arabic is the default language, so build every screen right-to-left first. Full list: [DESIGN.md](DESIGN.md) section 9. The short version:

- **`start` / `end`, never `left` / `right`** (`paddingStart`, `marginEnd`, `start: 16`). `flexDirection: 'row'` mirrors by itself.
- **Never `textAlign: 'left'` or `'right'`.** Use `START_ALIGN` from `src/lib/rtl.ts`, or leave it unset.
- Only icons that point along the reading direction mirror (arrows, undo, logout); the list is in `src/lib/direction.ts`. Add a new directional icon there.
- Latin fields (email, password, URL, invite code) are `writingDirection: 'ltr'`; `TextField` does it for you.
- Do not reverse arrays by hand to fake RTL.
- Direction is read at startup. To test, switch the language and restart the app.
- Check every UI change in Arabic **and** English, light **and** dark.

## 7. UI and design

- Colors, spacing, radius and fonts come from `src/constants/theme.ts` through `useTheme()`; no hard-coded hex values in screens.
- Use the components in `src/components/ui` before writing a new one. A new shared component is added to `index.ts`, gets a one-line purpose comment and a row in `docs/DESIGN.md` section 8, and a block in the `/design` route.
- Touch targets are at least 48 dp (use `hitSlop` for small visuals). Icons never carry meaning alone: add an `accessibilityLabel`.
- Show a skeleton of the real size on first load, never a blank screen. Respect reduced motion (`useReducedMotion`).

## 8. Tests: pure logic first

- Put rules in pure functions (same input, same output, no network, no clock, no storage, no React) and test them with Jest. This is the cheapest test that catches the most.
- Time: pass the date or "now" **in** as an argument. A day is the phone's local calendar day (`toLocalDateString`). Test the day before and after midnight and month changes.
- A bug found on a phone gets a unit test (or a SQL test for a database rule) **before** the fix.
- Database rules (RLS, functions, constraints) are tested with `supabase/tests/*.sql` (see [DATABASE.md](DATABASE.md)). Every migration that changes access needs one.
- Screens, animations, push and Realtime are checked by hand on two phones: [TEST_STRATEGY.md](TEST_STRATEGY.md), [QA_CHECKLIST.md](QA_CHECKLIST.md).
- Before you open a PR: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`. CI runs the same.

## 9. Database changes

- Only through a migration: `supabase/migrations/<YYYYMMDDHHMMSS>_<snake_case_name>.sql`, one logical change per file. Never edit the live database by hand.
- Enable RLS on every new table in the same migration, with policies that check membership.
- Regenerate `src/types/database.ts` after a schema change; do not edit it by hand. Steps: [DATABASE.md](DATABASE.md) "Adding a migration".

## 10. Git: branches and commits

Full workflow: [GIT_WORKFLOW.md](GIT_WORKFLOW.md) and [CONTRIBUTING.md](CONTRIBUTING.md). The hooks in `.githooks/` (turned on by `npm install`) enforce:

| Hook         | What it checks                                                                                                                                                                                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `commit-msg` | Subject matches `MA3-<n>: <summary>`, at most 72 characters, no trailing period, blank line before the body. Merge, revert, fixup and squash messages are allowed                                                                                                                      |
| `pre-commit` | No commit on `main`/`master`. Blocks `.env*` (except `.env.example`), `google-services.json`, `GoogleService-Info.plist`, key and keystore files, service-account JSON, and added lines that look like secrets (Google client secrets, Supabase `sb_secret_` keys, private keys, JWTs) |
| `pre-push`   | No push to `main`/`master`, no deleting it                                                                                                                                                                                                                                             |

Rules of thumb:

- Branch `MA3-<n>-short-description` from an up-to-date `main`. One issue, one branch.
- Small atomic commits, one logical change each, the app still builds after each, in the order database, API, UI, tests.
- The subject is imperative ("add", "fix"), the body explains **why**.
- No debug code, no commented-out code, no secrets, ever. If a secret slips in, treat it as leaked: rotate it first.
- Merge with a merge commit (`--no-ff`), never squash a multi-commit branch.

## 11. Reviewing your own change

Before asking for review, check it against this list: acceptance criteria met one by one, strict types, no `any`, `api.ts` is the only place with Supabase calls, no text outside `t()`, no `left`/`right`, loading, error and empty states exist, new logic has tests, docs updated if behaviour or setup changed, and the PR says which parts were tested on a real device.
