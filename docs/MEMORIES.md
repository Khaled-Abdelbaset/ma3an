# Room: Memory Tree (first version)

Owner, 2026-12-25 (voice): build the Memory Tree in the style of `docs/mockups/memory-tree.png`,
"more lovely and visual and cards with like letters, ropes", "some realistic", in the app. Not in Jira.

## In this version

- A **Memory Tree** screen inside the Room, behind the date lock, reached from the Room home.
- **Memories:** a date, a title, an optional note and an optional photo. Kind: moment, date, trip,
  visit or anniversary. A future date is a plan and shows as a bud until its day.
- **Time (optional):** a memory, not a letter, may have a time of day. It is sealed with the words,
  so the server never sees it and no migration was needed. Version 6 ignores it, and drops it only
  if the maker edits that memory on version 6.
- **Letters:** words to open on a chosen day. A sealed envelope hangs on the tree until then.
- **The tree grows** in stages (seed, sprout, young, blooming, grand) from how many memories and
  letters exist. It never dries out or dies; a quiet couple just sees it resting.
- **Hanging keepsakes:** the newest memories hang as photo or note cards on ropes, letters as sealed
  envelopes, anniversaries as hearts. They sway gently (still when motion is reduced). Tap to open.
- **Timeline** by month and year, and **On this day** (same day and month, an earlier year).
- Both partners add and see everything; only the maker edits or deletes.

Later: places and a wish list, yearly recap, surprise leaf, both writing on the same memory.

## Rules

- RLS on every table; writes through functions, as elsewhere in the Room.
- Titles, notes, letters and photos are encrypted with the Room key or pair keys as the rest of the
  private Room is (`docs/PRIVACY_DESIGN.md`). The server may see dates, kind, sizes and who made it.
- A letter cannot be opened by the partner before its day: the server withholds its content until
  then (server date, so the phone's clock does not open it).
- Server cleanup never removes memories. Photos count toward the Room's storage budget.
- Backups include what a restore needs.
- Arabic and English, right to left, light and dark. The installed version 5 keeps working.

## The tree picture

`docs/mockups/memory-tree.html` draws it on a canvas. The app ships rendered pictures (transparent
background) per stage and draws ropes, cards and petals live on top, so no new native module is
needed and better art can replace the pictures later. Licence rows: our own work.

## Contract between the two builders

`src/features/memories/types.ts` (the data side owns it; the screen codes against it):

```ts
export type MemoryKind = 'moment' | 'date' | 'trip' | 'visit' | 'anniversary' | 'letter';
export type Memory = {
  id: string;
  kind: MemoryKind;
  day: string; // YYYY-MM-DD; for a letter, the day it opens
  title: string | null; // null while a letter is locked
  note: string | null;
  photoUri: string | null; // a local, decrypted file
  authorId: string;
  mine: boolean;
  locked: boolean; // a letter the partner cannot open yet
  createdAt: string;
};
export type NewMemory = {
  kind: MemoryKind;
  day: string;
  title: string;
  note?: string;
  photo?: { uri: string; width: number; height: number };
};
export type MemoriesData = {
  memories: Memory[]; // newest day first
  loading: boolean;
  error: string | null;
  add(input: NewMemory): Promise<boolean>;
  update(id: string, input: NewMemory): Promise<boolean>;
  remove(id: string): Promise<boolean>;
  reload(): void;
};
// use-memories.ts: export function useMemories(spaceId: string): MemoriesData
```

## How the data works

- `memories` holds what the server may see (kind, day, opening time, photo size, maker).
  `memory_bodies` holds the sealed title, note and the photo's key. Two tables because row level
  security hides rows, not columns. Written only by `add_memory`, `update_memory`,
  `delete_memory`.
- Sealed with the Room key only, so adding needs a Room that has switched to it (both phones, key
  shared). Before that the tree is empty and adding says why.
- A letter opens at midnight of its day on the writer's phone (`opens_at`), checked against the
  server's clock. Its photo is closed with it.
- Photos: bucket `room-memories`, one encrypted file per photo at most 400 KB, in the Room's
  budget. Files no memory keeps are removed nightly by `cleanup-room-media`.
- The phone keeps what it has opened (`memory:<id>` records and photos), for offline use and in
  the backup.
- As with dates and drawings, a later partner sees nothing made before they joined.
- Screens: `update` keeps the photo unless given a new one or `removePhoto`. Limits are
  `MEMORY_TITLE_MAX` (80), `MEMORY_NOTE_MAX` (3000) and `MEMORY_LETTER_MAX` (4000) in `logic.ts`.
- No push notification yet.
