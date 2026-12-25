# Data layer and caching design (MA3-267, D1)

> **APPROVED on 2026-12-21 and implemented (MA3-267, milestones M1 to M8).** The owner answered yes to all five questions in [§12](#12-questions-for-the-owner). §1 to §15 are the design as approved; **[§16](#16-what-was-built-and-where-it-differs) records what was built and where it differs from the plan.**

Why this exists: phone testing (QA item #23) showed screens that jump and flash when they open, and nothing is kept on the phone between visits. This note describes how data loads today (read from the code), what should be cached and what must stay live, which tool to use, and how to migrate screen by screen.

## 1. Summary

- Every screen fetches its own data in `useEffect` and keeps it in `useState`. Nothing is shared between screens and nothing survives a screen being closed, so each visit starts from "nothing" and draws skeletons, then content, then re-layouts when the second and third request arrive.
- The same data is fetched several times: the full spaces list is loaded by Home, Settings and Invite; `useToday` is loaded by Today and again by the Misbaha screen, each with its own Realtime channel.
- **Recommendation:** adopt **TanStack Query v5** (stale-while-revalidate) with its **AsyncStorage persister**. No native module, `@react-native-async-storage/async-storage` is already installed, React 19 is supported. Realtime events write straight into the cache. Migrate in 8 small stories (23 points), home and space screens first.
- Not in scope here: changing the database, RLS or the Realtime publication. Security stays in the database.

## 2. How data loads today

Pattern everywhere: `loadX()` in the feature's `api.ts` returns `Result<T>` (never throws), a hook calls it from `setTimeout(reload, 0)` in an effect, state starts as `null`/`[]`/`loading = true`. Realtime callbacks are debounced (300 or 400 ms) and call the same reload. There is no cache, no request sharing and no retry.

### 2.1 Hooks and queries

| Hook (file) | Query (`api.ts`) | Tables read | Realtime channel | What it does on events |
| --- | --- | --- | --- | --- |
| `useSpaces` (`spaces/use-spaces.ts`) | `listSpaces` | `spaces`, `space_members`, `habits`, `checkins` (today), then `loadFinishHistory` (`checkins`, up to 20 pages of 1000) and `profiles`: **6 requests, 3 of them sequential** | `spaces-list-N`: `space_members`, `habits`, `checkins`, all unfiltered (RLS limits them) | Reload the whole list after 400 ms. Every check-in by anyone in any of my spaces triggers all 6 requests again |
| `useToday` (`checkins/use-today.ts`) | `loadToday` | `sections`, `habits`, `space_members` in parallel, then `checkins` for the day (2 round trips) | `today-<space>-N`: `checkins` unfiltered, `habits` and `space_members` filtered by space | Check-in event: patched into state with no request (good). Habit or member change: full reload after 300 ms |
| `useSpaceMembers` (`spaces/use-members.ts`) | `listMembers` | `space_members` | `space-members-<space>-N` | Reload after 300 ms |
| `useSpaceAppearance` (`spaces/use-appearance.ts`) | `getAppearance`, then `getPhotoUrl` (signed Storage URL) | `spaces`, Storage | `space-row-<space>-N`: `spaces` row | Reload after 300 ms; the photo URL is refetched when the path changes |
| `usePeople` (`checkins/use-people.ts`) | `loadPeople` (my nicknames for this space) | `profiles`, `nicknames` | none | none; keyed by the sorted list of ids and the space |
| `useStreak` (`checkins/use-streak.ts`) | `loadFinishHistory` | `checkins` (past days, window of `STREAK_WINDOW_DAYS`) | none (today's part comes from `useToday`) | Re-fetched when the habit set or the day changes |
| `useMyProfileName`, `useMyAvatarUrl` (`profile/use-my-profile.ts`) | `loadMyProfile` (called **twice**, once per hook), `resolveAvatarUrl` | `profiles`, Storage | none | none |
| `useHomeCollapsed` (`spaces/use-home-collapsed.ts`) | none (AsyncStorage `ma3an.home.collapsed`) | local | none | local write |
| Profile screen (`app/(app)/profile.tsx`) | `loadMyProfile` in its own `load()` | `profiles` | none | none |
| Sections screen (`spaces/[id]/sections.tsx`) | `listSections` in its own `load()` | `sections` | none | none |
| Habit edit (`habit/[habitId].tsx`) | `getHabit` | `habits` | none | none |
| Reminders (`reminders/sync.ts`, `RemindersGate`) | `loadReminderSource` | habits and spaces for local notifications | none | re-synced on request (`requestReminderSync`) |

Every subscription gets its own topic name (`-N` counter) because supabase-js returns the already-open channel for a repeated topic and adding callbacks to it throws. The cost is that two screens that need the same data open two channels.

### 2.2 Screen by screen: what flashes or jumps and why

| Screen | What the person sees | Cause in the code |
| --- | --- | --- |
| **Home** (`(app)/index.tsx`) | Skeleton, then the list; the greeting changes from the anonymous form to "Hello, name"; the avatar pops in from initials; the summary line appears under the greeting only after load | `useSpaces` starts at `[]`/`loading`. `useMyProfileName` and `useMyAvatarUrl` are separate, later requests (`loadMyProfile` twice). Opening Home again after Profile or a space shows skeleton again because the hook state lives in the screen. `loadState` already keeps content while refreshing, but only within one mount |
| **Today / space** (`spaces/[id].tsx`) | Skeleton, then the list, then the hero changes: the title falls back to a default until `getAppearance` answers, the background changes from the default to the chosen colour or photo (photo needs a second request for the signed URL), names show "عضو" until `loadPeople` returns, and the streak and the "together" badges appear when `loadFinishHistory` returns. Rows move when the header height changes | Five independent hooks with five independent latencies: `useToday` (2 round trips), `useSpaceAppearance` (+1 for the photo), `usePeople`, `useStreak`. `loading` from `useToday` only covers the first. `shared` is `null` until `data` exists, then `ready` flips later |
| **Misbaha** (`spaces/[id]/misbaha/[habitId].tsx`) | Skeleton ring, then the counter, although the person has just tapped it from Today | Calls `useToday(id)` again: a second full load and a second Realtime channel, even though Today already holds the data |
| **Space settings** (`spaces/[id]/settings.tsx`) | Three skeleton blocks, names and photo arrive separately | `useSpaces` (the whole 6-request list, just to find one space), `useSpaceMembers`, `usePeople`, `useSpaceAppearance`: four hooks, four loads |
| **Invite** (`spaces/[id]/invite.tsx`) | Skeleton while the list loads just to read one invite code | `useSpaces` again |
| **Sections** | Skeleton, then the list | Own `load()`; reloaded after each change |
| **Habit edit** | Skeleton form, then the form is filled | `getHabit` on mount |
| **Profile** | Skeleton name, then the name, avatar and contacts | Own `load()`, then `resolveAvatarUrl` as a third step |
| **Cold start** | Splash until fonts, language and session are ready (no flash, by design in `_layout.tsx`); after that every screen above starts empty | No persisted data. The session is the only thing kept (AsyncStorage, `lib/supabase.ts`) |

Two further sources of jumping that are layout and not data: skeleton sizes that differ from the final content (R10 work), and the header of the space screen whose height depends on whether a photo or title exists.

### 2.3 What already works and must be kept

- `bump_checkin` is the only write path for check-ins; the optimistic tap in `useToday.bump` applies the change locally, counts pending taps per habit so server echoes do not flicker the UI, and **on any error reloads from the server** and shows the error.
- Realtime check-in events patch state without a request.
- The day is the phone's local calendar day; `useToday` switches day at midnight and when the app returns to the foreground.
- `loadState` / `keepPrevious` (`src/lib/loading.ts`) and `useKeepPrevious` already express "never blank the screen while reloading". D1 supplies the data flags they were written for.

## 3. Principles

1. **Show what we have, then check.** A screen opens with the cached value at once and refreshes in the background (stale-while-revalidate). The skeleton shows only when there is nothing cached at all (first ever visit).
2. **One source per fact.** The spaces list, a space's Today data, members, appearance and profile each have one cache entry, shared by every screen that needs it.
3. **The database stays the authority.** The cache is a copy for speed. On any doubt (failed write, reconnect, sign-in change) the server value replaces it.
4. **Never invent data on the client.** "Done together", streaks and progress stay derived from member rows, never stored (CLAUDE.md rule).
5. **Nothing new is sensitive.** The cache holds only what the signed-in session could already fetch under RLS.

## 4. What to cache, and for how long

`staleTime` = how long the cached value is shown without a background check. `gcTime` = how long it stays in memory after the last screen stops using it. `maxAge` = how long the copy on disk is trusted after a restart.

| Data | Cache key | Cache on phone? | staleTime | maxAge on disk | Notes |
| --- | --- | --- | --- | --- | --- |
| Spaces list with progress | `['spaces', userId]` | Yes | 30 s | 7 days | Progress numbers are today-dependent: refetched on focus and on Realtime. Disk copy shown instantly on cold start |
| Today data for a space (sections, habits, members, check-ins of the day) | `['today', spaceId, day]` | Yes, **only today's day key** | 0 (always revalidate on open) | 24 h, and discarded when the local day changes | Check-ins are what the partner changed seconds ago: show the copy instantly but always revalidate. Realtime keeps it fresh while open |
| Finish history for the streak | `['history', spaceId, fromDay]` | Yes | 5 min | 24 h | Past days never change; only the window start moves. Today's part always comes from the live Today entry |
| Space appearance (title, colour, photo path) | `['space', spaceId, 'appearance']` | Yes | 5 min | 7 days | Changes by Realtime on `spaces` |
| Signed photo URL | `['photo', path]` | Memory only | until 5 min before it expires | not persisted | Signed URLs expire; persisting one would show a broken image later |
| Members of a space | `['members', spaceId]` | Yes | 1 min | 7 days | Also drives the "I was removed" check, see §8 |
| Names of people (`profiles`) | `['people', sortedIds]` | Yes | 10 min | 7 days | Names rarely change |
| My nicknames | inside `['people', …]` | Yes | 10 min | 7 days | Cleared at sign-out like everything else |
| What my couple partner calls me | `['nicknameForMe', userId, spaceId, otherId]` | Memory only | 0 | not persisted | Theirs, and they can change it any time: refetched on sheet open, on focus and every 30 s while the sheet is open (no Realtime on `nicknames`) |
| My profile (name, avatar path) | `['profile', userId]` | Yes | 10 min | 7 days | Fetched **once** and shared by Home, Profile and the avatar |
| Sections of a space | `['sections', spaceId]` | Yes | 1 min | 7 days | Invalidated by Realtime on `habits`/sections writes |
| One habit (edit form) | `['habit', habitId]` | Memory only | 0 | not persisted | Edit forms must start from the server value |
| UI preferences (collapsed groups, theme, language, time format) | n/a | Already in AsyncStorage | n/a | n/a | Unchanged; not part of the query cache |

## 5. What must always be read live

- **Writes and their results:** `bump_checkin`, `create_space`, `join_space`, `leave_space`, `remove_member`, `renew_invite_code` always go to the server. Never queued and replayed offline (see §6).
- **Invite code check and join:** the server validates the code, the member limit and duplicates.
- **Today's check-ins right after a tap or reconnect:** the server row replaces the optimistic one once the last pending tap is answered (kept from today's `useToday`).
- **Membership and access:** whether I am still a member is decided by RLS on every request; a cached copy must never be the reason a screen stays open (§8).
- **Anything the person edits** (habit edit form, name, space settings) loads fresh when the form opens, with the cached value shown only as a placeholder if it exists.
- **Auth session:** stays in supabase-js with its own storage.

## 6. Offline behaviour and reconnect

- **Open offline:** cached screens open with their last data, with a quiet "last updated" or "offline" banner (new copy via `t()` in both languages). A screen with no cache shows the existing error state with Retry.
- **Reads:** a failed refetch keeps the old data on screen and shows a small banner; it never blanks the screen. TanStack Query retries with backoff and refetches on reconnect.
- **Writes offline:** a tap on a check-in fails fast with the existing error message, and the screen reloads truth (§7). **No offline write queue in this phase**: a queued check-in could land on a different day or after the person was removed, and `bump_checkin` is the single source of truth. Revisit only if the owner asks (question 4).
- **Reconnect detection:** without a native module (`@react-native-community/netinfo` is native), "online again" is inferred from the app returning to the foreground (`AppState`, already used in `useToday` and `lib/supabase.ts`) and from the next successful request. Realtime re-joins its channels on its own after a drop; on a successful re-join we invalidate the open screens' queries to catch events missed during the gap (Realtime does not replay).

## 7. Failed optimistic writes reload truth

The rule that exists today is kept and made explicit:

1. `onMutate`: cancel in-flight reads of the key, apply the change to the cache (today's `applyDelta`), remember the previous value.
2. `onError`: **do not just roll back**: invalidate the key so the server's value is fetched and shown, then show the error banner. (Today's code does the same with `await reload()`.)
3. `onSuccess`: write the row the RPC returned (`bump_checkin` returns the clamped row) into the cache, but only when no other tap on the same habit is still pending (today's `pending` counter).
4. `onSettled`: nothing else; Realtime echoes of my own rows are ignored while taps are pending, as now.

The pure helpers (`applyDelta`, `upsertCheckin`, `removeCheckin`) are already unit-tested in `checkins/logic.test.ts` and stay unchanged.

## 8. Cache invalidation by Realtime

Realtime events become cache writes, in one place (`src/lib/realtime.ts`, new):

| Event | Action |
| --- | --- |
| `checkins` INSERT/UPDATE/DELETE for a habit of an open space and today | `setQueryData(['today', spaceId, day])` with `upsertCheckin` / `removeCheckin` (as now, no request). Also mark `['spaces', userId]` stale (progress changed) with the existing 400 ms debounce |
| `habits` change in a space | Invalidate `['today', spaceId, *]`, `['sections', spaceId]`, `['spaces', userId]` |
| `space_members` change | Invalidate `['members', spaceId]`, `['today', spaceId, *]`, `['spaces', userId]`, `['people', *]`. If the **server** answer no longer lists me, remove every key of that space and step away (today's `loaded` flag logic in `useSpaceMembers`) |
| `spaces` row change | Invalidate `['space', spaceId, 'appearance']` and `['spaces', userId]` |

Channels: one channel per open space plus one for the spaces list, created by a small manager that **ref-counts** subscribers, so Today and Misbaha share one channel instead of opening two. The `-N` topic counter stays as the way to avoid the "add callbacks after subscribe" error.

A cache entry is never trusted over an event: events win, and a reconnect re-validates everything on screen.

## 9. Sign-out, account switch and security

- **Sign-out** (`signOut()` in `features/auth/api.ts`, which already calls `clearReminders()` first) additionally: `queryClient.clear()`, remove the persisted cache key from AsyncStorage, and remove the Realtime channels. Done **before** `supabase.auth.signOut()` resolves so a failed network call cannot leave another person's data behind.
- **Account switch / session loss:** every key contains `userId`. On `onAuthChange` with a different user id (or none) the cache is cleared. The persister uses a `buster` string (app version + user id), so a different user or an incompatible app version drops the disk copy instead of reading it.
- **What is stored:** exactly the rows the session can already read through RLS: space titles, member ids and names, habit titles, check-in counts, my own nicknames. Nothing the person could not already see. No tokens, no passwords, no keys, no service-role key are ever cached. The session token already lives in the same AsyncStorage (`lib/supabase.ts`), so the cache does not widen the trust boundary.
- **At rest:** AsyncStorage is unencrypted app-private storage (the same as the session). Private messages (the Room, sprint 9) are **not** cached on disk in this design; if they are cached later they need their own decision (question 5).
- **Account deletion** must clear the cache the same way as sign-out (coordinate with the privacy-centre story).
- **Logs:** never log cached payloads.

## 10. Tool options compared

Checked on 2026-12-16 (package metadata from the npm registry and web search; the sizes are third-party figures for a synthetic browser bundle, so real Metro output will differ). The app runs Expo SDK 58, React Native 0.88, React 19.3.

| | **A. TanStack Query v5 + AsyncStorage persister** | **B. Own tiny cache over AsyncStorage** | **C. SQLite (`expo-sqlite`)** |
| --- | --- | --- | --- |
| What it gives | Dedup, stale-while-revalidate, retries, focus refetch, optimistic-update helpers, disk persistence of the whole cache | Exactly what we write: a keyed in-memory map, `getItem/setItem`, a `useCached(key, fetcher)` hook | A real local database; queries and joins offline |
| Size (min+gzip) | About 13 kB for `@tanstack/react-query` (v5.108, third-party figure), plus the small persister packages (not measured here) | Under 1 kB of our own code | The native library is bundled with the app; JS wrapper is small |
| Native module needed | **No** (pure JS). `@react-native-async-storage/async-storage` is already installed | **No** | Yes (native), though `expo-sqlite` ships with Expo and is listed as included in Expo Go for SDK 55 and later docs |
| React 19 | `@tanstack/react-query` peer dependency: `react ^18 \|\| ^19`; v5 uses `useSyncExternalStore`. Works with 19.3 | n/a | n/a |
| Expo SDK 58 / RN 0.88 | No Expo-specific code needed; no known incompatibility found. To be confirmed by the first story on a real build before the migration continues | n/a | Maintained by Expo for each SDK |
| Complexity for us | Low to medium: one provider, query keys, a Realtime bridge. Well documented; the team can search for answers | Medium over time: we would re-implement dedup, retries, cancellation, gc, races, refetch on focus, and test it all | High: schema, migrations of the local schema, sync logic, conflict handling, partial invalidation. This is a local-first architecture |
| Fit for this app | Good: the data is small, per-space, and revalidated by Realtime | Works for 3 or 4 queries, then grows into a worse copy of option A | Overkill: the server is the authority and there is no offline editing |
| Offline writes | Supported (paused mutations) but we do not enable them | Would be hand-made | Natural, but needs sync and conflict rules we do not want |
| Risk | One more dependency (about 13 kB), a learning curve for query keys | Bugs in our own cache (race conditions between Realtime and fetch) | Large, hard to reverse; sync bugs corrupt trust in the data |

Other options considered and left out: **SWR** (smaller, but weaker mutation and persistence support), **MMKV** (v4 is a Nitro native module and cannot run in Expo Go, so it fails the "no native module" requirement; AsyncStorage is enough at this data size), **Redux / Zustand** (state containers, not data fetching).

The experimental `experimental_createQueryPersister` (per-query storage) and the whole-client `PersistQueryClientProvider` both work with AsyncStorage; the whole-client persister is simpler and enough here. TanStack's docs advise `gcTime` to be at least the persister's `maxAge`, so we set `gcTime` to the `maxAge` of the data in §4 only for persisted keys.

## 11. Recommendation

**Option A: TanStack Query v5 with the AsyncStorage persister**, because:

- no native module (rule), so no new dev build is forced by it;
- most of the code we would otherwise write by hand (dedup, SWR, retries, cancel, gc) is solved and widely understood;
- it matches the pattern already in the code: `Result<T>` functions in `api.ts` become `queryFn`s; the optimistic tap and "reload on error" map directly to `useMutation`;
- the cost is small (about 13 kB gzipped) next to Skia, Reanimated and Lottie, which are already in the bundle.

What does **not** change: `api.ts` files stay the only place with Supabase calls; features keep their folders; `bump_checkin` stays the only check-in write; pure logic keeps its unit tests.

Where the code lives after the migration: `src/lib/query-client.ts` (client, persister, buster, clear on sign-out), `src/lib/realtime.ts` (ref-counted channels and cache writes), one `use-*.ts` per feature that wraps `useQuery`. The hooks keep their current return shapes (`{ data, loading, error, reload }`) while the migration is under way so screens change one at a time.

## 12. Questions for the owner

**Changed 2026-12-25 (PB2):** answer 5 no longer holds. The Room is now saved on the phone, outside the query cache: see [ROOM_STORAGE.md](ROOM_STORAGE.md).

**Answers (2026-12-21): all five yes.** (1) TanStack Query v5 with the AsyncStorage persister; (2) a copy of space data on the phone for up to 7 days, today's check-ins 24 h, cleared at sign-out; (3) a screen opened offline shows the last copy with an offline banner; (4) check-ins stay impossible offline for now; (5) private Room messages stay out of the disk cache.

**Exception (MS8, 2026-12-24, to be confirmed):** messages not yet sent are kept on disk by `src/lib/offline-queue.ts` (not the query cache) until sent, at most 7 days, removed at sign-out.

1. **Approve option A (TanStack Query + AsyncStorage persister) and the one new dependency?** *Recommended: yes.* It is pure JavaScript, about 13 kB, and avoids a hand-made cache.
2. **May the phone keep a copy of space data (titles, member names, habits, check-in counts, my nicknames) on disk for up to 7 days, cleared at sign-out?** *Recommended: yes.* It is the same data the session already reads, in the same app-private storage as the sign-in token. Today's check-ins expire after 24 h.
3. **Should a screen opened offline show the last copy with an "offline" banner?** *Recommended: yes*, with the existing Retry on screens that have nothing cached.
4. **Offline check-ins: keep "not allowed offline" for now?** *Recommended: yes.* A queued tap could land on the wrong day or after being removed. Revisit after the daily-use test.
5. **Do private Room messages (sprint 9) stay out of the disk cache for now?** *Recommended: yes*, and decide separately with the privacy centre, because chats are more sensitive than habit counts.

## 13. Migration plan

Small stories, each one screen group, each mergeable alone, using the sub-task template (UI, tests). Points are initial estimates (1 = a few hours).

| # | Story | Points | Done when |
| --- | --- | --- | --- |
| M1 | **Foundation:** add `@tanstack/react-query` and the persister, `QueryClientProvider` in the root layout, `src/lib/query-client.ts` (defaults from §4, buster, `maxAge`), sign-out and account-switch clearing, a build on a phone proving it runs on SDK 58 | 3 | The app starts, a test query persists across a restart, sign-out empties both memory and disk |
| M2 | **Home:** `useSpaces`, `useMyProfileName`, `useMyAvatarUrl` on queries with one shared profile query; Home opens from cache with no skeleton on the second visit | 3 | Home opens without flashing; greeting and avatar do not pop in after the first visit |
| M3 | **Realtime bridge:** `src/lib/realtime.ts`, ref-counted channels, cache writes from §8, tests for the pure parts | 3 | Two phones: a tap on one updates the other and Home's progress, with one channel per space |
| M4 | **Space screen:** `useToday`, `useSpaceAppearance`, `usePeople`, `useStreak` on queries; the hero (title, background, names) renders from one consistent snapshot so the layout does not jump | 5 | Today opens without flashing or row movement from cache; first ever visit shows one skeleton of the right size |
| M5 | **Taps as mutations:** `bump` as `useMutation` with the §7 rules; Misbaha shares the Today entry | 3 | A failed tap reloads truth and shows the error; opening Misbaha shows the counter at once |
| M6 | **Secondary screens:** settings, invite, sections, habit edit, profile read from the shared entries (no more `useSpaces` just to read one invite code) | 3 | Each opens from cache; edit forms still start from fresh server data |
| M7 | **Offline and reconnect:** offline banner, `AppState` refetch, re-validation after Realtime re-join, copy in Arabic and English | 2 | Airplane-mode test on the checklist passes: cached screens open, writes fail with a clear message, reconnect refreshes |
| M8 | **Docs and cleanup:** remove the old hooks' manual timers, update `ARCHITECTURE.md`, `CODING_GUIDE.md`, QA checklist | 1 | No `setTimeout(reload, 0)` pattern left; docs describe the new data flow |

Total: **23 points**. M1 → M2 → M3 → M4 → M5 can ship in this order; M6 and M7 can follow in either order; each step leaves the app working because the hooks keep their return shapes.

Also needed in M2/M4: reduce the cost of `listSpaces` (6 requests, 3 sequential). That is a separate database story (one RPC returning the list with progress) and is **not** part of this plan unless the owner asks; the cache hides most of the cost.

## 14. Risks

| Risk | Mitigation |
| --- | --- |
| A stale copy shown as truth (for example a partner's tap) | Today's check-ins use `staleTime: 0` and Realtime; the screen always revalidates on open; "updated" banner when offline |
| A removed member sees a cached space | Space-level queries are keyed per user and cleared when the members query says I am out; RLS blocks the next fetch anyway |
| Another person's data after account switch | Keys include `userId`, `buster` includes it, cache cleared on any auth change |
| Realtime events missed while offline | Invalidate open queries after a successful re-join and on foreground |
| Disk cache grows | Only today's day key is persisted; history is bounded by the streak window; `maxAge` limits everything |
| Peer dependency or Metro problem on SDK 58 | M1 proves it on a real build before any screen moves; the plan stops there if it fails and option B is the fallback |
| Two copies of truth during the migration | Hooks keep their return shapes; one feature at a time; the old and new never both fetch the same key |
| Race between an optimistic tap and a Realtime echo | Keep the pending-tap counter from `useToday`; cover with unit tests on the pure helpers |

## 15. Out of scope

- Database changes (RLS, publication, a single RPC for the spaces list).
- Offline write queue, conflict resolution, SQLite.
- Caching images (`expo-image` already caches files on disk).
- Push notification and reminder data flow (`reminders/sync.ts` stays as it is).

## Sources

- [TanStack Query: persistQueryClient](https://tanstack.com/query/v5/docs/framework/react/plugins/persistQueryClient) and [createAsyncStoragePersister](https://tanstack.com/query/v5/docs/framework/react/plugins/createAsyncStoragePersister)
- [TanStack Query: createPersister (experimental)](https://tanstack.com/query/v5/docs/framework/react/plugins/createPersister)
- npm registry metadata for `@tanstack/react-query` 5.108.7 (peer dependency `react ^18 || ^19`)
- [Expo SQLite reference](https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/)
- [react-native-mmkv README (V4 is a Nitro module)](https://raw.githubusercontent.com/mrousavy/react-native-mmkv/main/README.md)

## 16. What was built and where it differs

Stacked branches `MA3-267-m1-foundation` to `MA3-267-m8-cleanup`; each milestone ended with typecheck, lint, format check and the full test suite green.

### 16.1 Dependencies

Pure JavaScript, no native module, no change to `app.json`, and no new dev build is forced by them.

| Package | Version | Why it fits |
| --- | --- | --- |
| `@tanstack/react-query` | 5.108.9 | Peer dependencies `react ^18 \|\| ^19` (the app has React 19.3); built on `useSyncExternalStore`; no DOM or native API used |
| `@tanstack/react-query-persist-client` | 5.108.9 | Provider that restores the cache before screens subscribe |
| `@tanstack/query-async-storage-persister` | 5.108.9 | Writes to the already installed `@react-native-async-storage/async-storage` 2.2.0 |

`npx expo install --check` reports "Dependencies are up to date" and `npx expo-doctor` passes 20/20 with them. `@react-native-community/netinfo` is **not** installed, so connectivity is inferred (§16.3).

### 16.2 Where things live

| Piece | File |
| --- | --- |
| Key factory (user id in every personal key) | `src/lib/query/keys.ts` |
| `staleTime`, `gcTime`, `maxAge` per kind, the disk allowlist, `PRIVATE_META` | `src/lib/query/policy.ts` |
| What may be written to disk and what is pruned on read, signed links stripped | `src/lib/query/disk.ts` |
| Cache buster (app version + user id) | `src/lib/query/buster.ts` |
| Client defaults, persister, `clearQueryCache`, foreground focus | `src/lib/query/client.ts` |
| Provider (one client per user id, restore before the splash hides, clear on account change) | `src/lib/query/provider.tsx` |
| Online state, request tracking, offline probe | `src/lib/query/connectivity.ts` |
| `unwrap` (Result → query result), refresh helpers | `src/lib/query/unwrap.ts`, `invalidate.ts` |
| Realtime bridge (event → cache action) | `src/lib/realtime.ts`, channel in `src/features/sync/api.ts` |
| Tap mutation and pending-tap counter | `src/features/checkins/tap-mutation.ts`, `pending-taps.ts` |

### 16.3 Differences from the plan

- **One Realtime channel for the whole app** (`app-changes-N`) instead of "one per open space, ref-counted". It listens to the four tables unfiltered (RLS limits events to my spaces, as the old list channel already did), so Today and the Misbaha share data by sharing the query entry and no ref-counting is needed. Habit and member events carry `space_id` in the old row too (replica identity full), so a delete still targets one space. The channel name keeps its counter.
- **Keys have the user id second** (`['today', userId, spaceId, day]`), as §9 requires, not `['today', spaceId, day]` as the §4 table shows.
- **Nicknames are not a separate key.** `loadPeople` returns names and my nicknames for one space together, so the key is `['people', userId, spaceId, idsKey]` (nicknames stay private per space). Saving a nickname writes into that entry and refreshes the spaces list.
- **No `netinfo`.** The Supabase client's `fetch` is wrapped: a request that cannot reach the server marks the app offline, any answer marks it online (`onlineManager` carries the value). While offline a health request to the server runs every 12 s and when the app returns to the foreground; the first answer flips the app online and refetches the open screens. Queries and mutations use `networkMode: 'always'` (they are tried and fail fast) because the app cannot know it is offline before trying.
- **Signed links never reach the disk.** `avatarUrl` values of Storage links are replaced by null when the copy is written (the face shows initials until the next fetch signs a fresh link); plain Google photo links stay. The background photo's signed link is a memory-only entry.
- **The streak keeps the previous history rows** while a new habit set loads (the old code dropped to "today only" for a moment), so the number does not fall and come back.
- **Hero snapshot:** the space header waits for appearance, names and history before it draws (one skeleton, first visit only).
- **Memory-only kinds** (not in §4): notification settings and consents (`['settings', userId]`, `['consents', userId]`), and the habit edit form (`gcTime: 0`, refetch on mount: the form fields are filled once, so they always start from the server).
- **Check-in taps are blocked while the app looks offline** with a friendly message (owner decision 4) before anything changes on screen; a tap made just before the app noticed it was offline fails fast, is put back, and the day is refetched.
- Not done (out of scope, as in §15): a single RPC for the spaces list, an offline write queue, image caching.

### 16.4 Sign-out and account switch

`signOut()` calls `clearQueryCache()` first (memory and the AsyncStorage key), before reminders, push token and the network sign-out. The provider creates one `QueryClient` per user id and also clears the previous one when the user id changes (session expiry, another account). The disk copy carries the buster `<app version>:<user id>`, so a copy from another account or another app version is dropped when read. After the copy is removed a late write by the old persister is ignored.

### 16.5 Known limits

- The disk copy of the spaces list holds progress from when it was written, so the first frame after a restart on a new day can show yesterday's counts for a moment until the refetch lands.
- Cold start: a space's background photo and stored avatar photos appear after their signed links are fetched (the title, colour, names and Google photos are there at once).
- The Realtime check-in patch finds the Today entry by habit id, so it only updates a space whose Today entry is already in the cache (an open or recently opened space); anything else refreshes when opened (`staleTime` 0).

## 17. Amendments 2026-12-21

From the lead's review against mobile caching practice. Code on branch `MA3-267-m9-amendments` (on top of M8, so the stacked branches stay untouched).

1. **AsyncStorage size.** The whole-client persister is kept, but the payload is bounded: only allowlisted queries with `status === 'success'` are written (never errors or pending); if the serialized copy passes 1 MB (`MAX_DISK_BYTES`, Android reads at most about 2 MB per row) the largest entry of the next kind in the drop order (history, people, sections, appearance, members, today, profile, spaces) is removed until it fits, and one line with the kinds is logged. Restoring is wrapped: bad JSON, a wrong shape or a storage error discards the disk copy and the app starts empty. Tested (`disk.test.ts`, `client.test.ts`).
2. **No flash on cold start.** Already so since M1: the splash stays up until fonts, language, session **and** the disk restore are done (`useIsRestoring`), and queries wait for the restore.
3. **React Native managers.** `setupQueryManagers()` (`src/lib/query/client.ts`; the plan's `src/lib/query-client.ts` is this folder) sets `focusManager` from `AppState` and `onlineManager` from the app's inferred state: offline after a network-type fetch failure, online on the next answer, the offline probe or the foreground. Tested.
4. **Retry policy.** `shouldRetryQuery` (`retry.ts`, pure, tested): up to 2 retries for network failures and 5xx; never for 401/403, 42501, PGRST3xx or other 4xx; mutations never retry. Because `api.ts` returns translated messages, a failure without a status or code is retried only when the connectivity wrapper has already marked the request as never reaching the server.
5. **Schema versioning.** `CACHE_SCHEMA_VERSION` (`buster.ts`) is part of the buster (`v<schema>:<app version>:<user id>`). Bump it whenever the shape of a persisted query's data changes (rule added to CODING_GUIDE.md).
6. **Day rollover and key changes.** Unchanged and confirmed: `useToday` recomputes the day on foreground and every minute, the client default is `placeholderData: keepPreviousData`, and only the current day's Today entry is written to disk and older ones are pruned when read, so yesterday's key does not stay on disk.
7. **Logs.** The size guard and the restore failure log only kinds, sizes and an error name, never a payload (asserted in tests).

Decided by the owner on 2026-12-21: Android Auto Backup is off (`android.allowBackup: false` in `app.json`, merged separately under MA3-172), so neither the session nor this cache is copied to a Google backup. After a reinstall the user signs in again and the data comes back from Supabase.
