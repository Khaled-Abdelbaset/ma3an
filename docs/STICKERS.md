# Stickers: research and design (MA3-181 MS4, MA3-249 LC7/M15)

Researched 2026-12-23. The research installed no package and changed no app code. The 24 Noto PNGs were downloaded after the owner approved the list (2026-12-23). Owner decision 2026-12-23: build **both** photo stickers and ready-made open-licence packs, plus large Noto emoji reactions.

"Not verified" below means the official source could not be read or did not say.

## 0. Recommendation in short

1. **Photo stickers:** our own small local Expo module (Kotlin) on **Google ML Kit Subject Segmentation**, doing cut-out, white outline and WebP encoding in one native step.
2. **Ready-made packs:** **no good open-licence couple sticker pack was found.** Ship the 24 Noto Emoji as large reactions, rely on photo stickers for the personal/couple feel, and draw our own small couple pack later. Open Doodles (CC0) is usable as an optional doodle pack but is not a couple pack.
3. Built-in stickers are bundled in the app. Photo stickers are uploaded once to a private per-space bucket, and messages carry only an id.

## a. Photo stickers

### Background removal options (Android, on device)

| Option | Maturity / last release | Licence / cost | App size and model | Fit |
| --- | --- | --- | --- | --- |
| **ML Kit Subject Segmentation**, called from our own Expo module (**recommended**) | Google beta, `16.0.0-beta1`, "not subject to any SLA or deprecation policy" | ML Kit terms; no fee, no API key | "~200 KB size increase"; "the model is dynamically downloaded using Google Play services". Model size not stated by Google (third-party READMEs say about 5 to 10 MB) | Any subject (people, pets, objects). Android 7+ (API 24). Needs Google Play services |
| `@rbayuokt/expo-background-removal` | One release, 0.1.0 (2026-09-11), 10 stars; example on Expo SDK 55 | MIT | Same ML Kit engine; 161 KB package | Expo Kotlin module. Does not use `ModuleInstallClient`, so the first use can fail. We would still need native outline and WebP |
| `react-native-removebg` (LordJayanta) | v0.1.1 (2026-10-12), 0 stars, not on npm (git install) | MIT | Same ML Kit engine plus selfie fallback | States Expo SDK 57 / RN 0.86. Too young to depend on |
| `rn-remove-image-bg` | 0.0.33 (2026-06-09), 0 stars | MIT | Same engine | Needs `react-native-nitro-modules` (a second native framework) |
| `@six33/react-native-bg-removal` | 1.3.4 (2026-01-09) | MIT | Same engine | Bare React Native library, no New Architecture statement |
| `react-native-background-remover` | 0.3.2 (2024-12-17) | MIT | ML Kit (variant not stated) | Stale |
| `expo-ai-kit` | 0.19.0 (2026-11-09) | MIT | `vision` option adds every ML Kit vision client and bundled model | Far more than we need |
| MediaPipe Interactive Segmenter (MagicTouch) | Google, `tasks-vision` | Model licence not verified | Model ships in the app; size not stated | No Play services. User must tap or stroke the subject. **Fallback candidate** |
| MediaPipe Selfie Segmenter | Google, `tasks-vision` | Apache 2.0 (per model card mirrors) | About 250 KB model in the app | People only |

No package above states New Architecture support. A local module written with the Expo Modules API runs under the New Architecture with SDK 58, and we control it.

**Why our own module:** every wrapper uses the same Google engine, adds a very young dependency, and returns only a PNG cut-out. Outline, crop, resize and WebP under 100 KB must be done natively anyway; it is roughly 150 lines of Kotlin, and a good learning piece.

**Model download.** Declare `<meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="subject_segment"/>` (config plugin) **and** call `ModuleInstallClient` when the user opens "make a sticker", showing progress. The install-time hint may only apply to Play Store installs (a third-party README says so, not verified), and we sideload. "Requests you make before the download has completed produce no results."

**Privacy.** The photo is processed on the phone and ML Kit does not send input or output to Google. It **does** send performance and usage metrics (device model, app version, per-install id, latency, errors), and the terms say we must tell users. Add one line to `docs/PRIVACY_POLICY.md` (Arabic and English).

**Device limits.** API 24+, Google Play services (no Huawei phones without them), input of at least 512×512 for good results. Only still images.

### Make-a-sticker flow

1. Pick a photo with `expo-image-picker` (already installed).
2. `StickerMaker.ensureModel()` (first time only, with progress; needs internet once).
3. `StickerMaker.make(uri)` in Kotlin, off the main thread: decode downscaled (longest side about 1024, apply EXIF rotation), segment, crop to the subject, draw a white outline (dilate the alpha mask, about 8 px at output size), centre on a transparent 512×512 canvas with about 16 px margin, encode lossy WebP and lower quality until the file is at most 100 KB.
4. Preview on light and dark chat backgrounds. Buttons: save and send, save only, try another photo.
5. Nothing found: offer "use the whole photo" (rounded square with the same outline). Never fail with a blank sticker.
6. Upload the file once, call `add_sticker()`, delete the temporary file.

### Storage and data design

- Private bucket `space-stickers`: 100 KB file limit, `image/webp` only, path `<space_id>/<sticker_id>.webp`. Policies reuse `private.is_space_file_member(name)` for select and insert, narrowed to couple spaces. No update policy (files never change, so caching is safe).
- Table `space_stickers (id uuid pk, space_id, created_by, bytes int, created_at, deleted_at)`. RLS: members read. **Writes only through functions** (`add_sticker`, `remove_sticker`), like `send_message`: they check membership, that the object exists, the 100 KB limit and a cap of **200 stickers per space**.
- Message: `kind = 'sticker'`, `item_id` = `u:<uuid>` for a photo sticker or `<pack>:<name>` (for example `noto:1f970`) for a bundled one. Both fit the 1 to 64 character column from MA3-178. `send_message` must be replaced to accept `sticker` and reject a `u:` id from another space or a removed sticker.
- **Deletion:** removing a sticker hides it from the tray (`deleted_at`) and keeps the file while old messages use it, so history does not break. A nightly job calls an Edge Function that removes unreferenced files through the Storage API (deleting rows in `storage.objects` with SQL leaves the file behind). Deleting a space or account must remove the folder too.
- **Quota:** 200 × 100 KB = 20 MB per couple at most, 2 % of the 1 GB free tier. The existing free-tier report already sums storage.
- **Egress:** each phone downloads a sticker once. Cache by storage path, never by signed URL.
- Favourites and recents stay on the phone (AsyncStorage). No table needed.

### Dev-build impact

New native module plus manifest entry means **one new EAS dev build** (and a new release APK). Put it in the next native batch (`docs/NATIVE_BATCH.md`). Expected growth about 200 KB. Builds are arm64-only and have failed on memory before, so build once early. Until the new build is installed, hide the "make a sticker" button when the module is missing, so bundled stickers still work.

### As built (MA3-181, MA3-249)

- Message ids are `noto/<code>` and `u/<uuid>`: the merged column constraint allows `/`, not `:`.
- `send_message` asks `private.sticker_sendable`, which lists the bundled ids and the room's live photo stickers. A new pack needs a migration.
- Owner decisions: no Open Doodles, no own pack for now, either partner may remove a sticker.
- A newcomer to a space does not see stickers made before they joined, like the messages.
- Cleanup: `cleanup_sticker_files` (nightly) calls the Edge Function of the same purpose, `cleanup-sticker-files`.

### Keyboard stickers (MA3-249, docs/ROOM_PLAN.md section 5)

- The chat box sets an Android "receive content" listener (`KeyboardImages.kt`), which tells the keyboard it takes `image/*`. Only what the keyboard sends is taken; pasted text is untouched.
- The picture is not cut out or outlined: longest side at most 512 px (never enlarged, not padded), lossy WebP with transparency, at most 100 KB. A GIF or animated WebP keeps its first frame.
- It is then an ordinary photo sticker: same bucket, `add_sticker()`, 200 per room. No migration.
- The phone remembers which keyboard pictures it already saved (a hash, per account and room), so sending one again reuses the sticker while it is still in the tray.

### Status stickers (MA3-322)

36 stickers of our own, four for each of the nine status presets: two round friends with a little leaf sprout. They are not files. The scene of each is data in `src/features/room/stickers/status-catalog.ts` (ids, preset, Arabic and English names; no React, so other features can reuse it), the SVG paths are in `status-art.ts`, and `status-sticker-art.tsx` draws them with `react-native-svg`. No download, no new native module.

- Message ids are `st/<name>`, like `st/love-hug`. No server pack may be called `st`.
- In the panel they are the first group of the Packs tab, "Our moods", under one heading per status.
- In the chat a sticker moves for about 4 seconds and then rests; at most 3 move at once; still with reduced motion. In the panel they are always still.
- To add one: add it to `status-catalog.ts` and write a migration that replaces `private.sticker_sendable` with the whole list (`status-catalog.test.ts` compares them).
- A sticker can also be sealed in a secret message (MA3-11): any sendable one. It is shown from memory, is never added to the sender's recent list, and only the sending is wiped; the picture stays in the panel.
- An older app shows the empty sticker placeholder for these ids; its push and reply preview still say "Sticker".
- Apply `20261231100000_accept_status_stickers.sql` **before** handing out the new APK: without it, sending one fails. `supabase/tests/status_stickers.sql` checks it.

### Server packs (added 2026-12-23)

The 24 Noto emoji stay bundled. Other packs are downloaded from our Supabase project, so **a new pack needs no new APK**. Tables `sticker_packs` and `pack_stickers` are the catalog (signed-in users read, no client writes); the private bucket `sticker-packs` holds the files (WebP or PNG, at most 100 KB, no client uploads). The app keeps the catalog in the persisted query cache, downloads a file when it is first shown, and keeps it on disk by path, so it then draws offline. The disk copy can be cleared by Android; the file is fetched again. The first packs (owner approved, 2026-12-23) are Noto Emoji: `hearts`, `food` and `animals`, 8 each, seeded by `20261223160400_seed_noto_sticker_packs.sql`. Their files sit in `assets/stickers/` for uploading only; the app never `require()`s them.

Message ids are `pack/name`, like `noto/2764`. The story text wrote `pack:name`; the database column allows `/` only.

#### Add a server pack

1. **Licence first.** Only art we drew, or art whose licence allows commercial use and modification (docs/ASSETS.md). Add one row per pack to the "Server sticker packs" table of `assets/LICENSES.md`. The files themselves do not go in the repo.
2. **Files.** 512×512, transparent, `.webp` or `.png`, at most 100 KB each. Pack id and file names: `a-z`, `0-9`, `-`, `_`, at most 30 characters. The pack id cannot be `noto` or `u`. A file never changes once published (phones keep it): new art gets a new name.
3. **Upload** to the bucket `sticker-packs`, in a folder named as the pack id: in the Supabase dashboard (Storage), or, when the files are in `assets/stickers/` and the catalog migration is written, with your own CLI login:

```powershell
npx supabase login
npx supabase link --project-ref <project ref>
node scripts/upload-sticker-packs.js
```

   No key is copied into the repo or a chat.
4. **Catalog migration**, after the upload, in `supabase/migrations`:

```sql
insert into public.sticker_packs (id, title_ar, title_en, credit, position)
values ('cats', 'قطط', 'Cats', 'Cats by <author>, CC BY 4.0', 1);

insert into public.pack_stickers (pack_id, name, format, label_ar, label_en, position) values
  ('cats', 'hug', 'webp', 'حضن', 'Hug', 1),
  ('cats', 'sleepy', 'webp', 'نعسان', 'Sleepy', 2);
```

5. Upload first, then apply it with `npx supabase db push`. Phones show the pack within a few minutes of opening the sticker panel.

To retire a pack, a migration sets `hidden = true`: it leaves the panel and can no longer be sent, and old messages still draw it. Do not delete its rows or files.

## b. Ready-made packs

### Result

**Nothing found is a good couple sticker pack with a clear licence.** Searched for illustrated couple/love sticker sets under CC0, CC BY, MIT and Apache; results were single clip-art pieces, site-specific "free" licences or emoji.

| Source | Licence (quoted from the official page) | Verdict |
| --- | --- | --- |
| [Noto Emoji](https://github.com/googlefonts/noto-emoji) | README: "Tools and most image resources are under the Apache license, version 2.0." | **Use** for large reactions (see licence note) |
| [Animated Noto Emoji](https://googlefonts.github.io/noto-emoji-files/) | "Animated Noto Emoji is licensed under CC BY 4.0." | Allowed. For MO2, not v1 (size, below) |
| [Open Doodles](https://www.opendoodles.com/about) | "copy, edit, remix, share, or redraw these images for any purpose without restriction" (CC0) | **Optional.** 33 single-figure drawings; only "loving" is love-themed; no couples |
| [Open Peeps](https://www.openpeeps.com/) | "The library is in the public domain under the CC0 License." | Parts kit, no couple art. Raw material for drawing our own. Download terms (Gumroad) not verified |
| [Humaaans](https://www.humaaans.com/) | "Free for commercial or personal use." with a CC0 link | Same as Open Peeps |
| [OpenClipart](https://openclipart.org/share) | "Every clipart on Openclipart is released under the Creative Commons Zero 1.0 Public Domain Dedication." | Single items in mixed styles; no consistent couple set on the first result page (1 of 23) |
| [OpenMoji](https://github.com/hfg-gmuend/openmoji) | CC BY-SA 4.0 | Rejected: share-alike on anything we change, and plain emoji. MA3-181 mentioned it; remove |
| [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) | Repository says "MIT license" (LICENSE text not read) | Emoji, not stickers. Not needed |
| [Blobmoji](https://github.com/C1710/blobmoji) | Same text as Noto | Rejected: emoji, archived |
| [LottieFiles](https://lottiefiles.com/page/license) | "does not include the right to collect or compile Files from LottieFiles" | Rejected: unclear for building a pack |
| [unDraw](https://undraw.co/license) | No right to "distribute the assets in packs or otherwise" | Rejected |
| [Pepper&Carrot](https://www.peppercarrot.com/en/license/index.html) | CC BY 4.0 | No sticker set found |
| Kenney, Mutant Standard | Pages refused or empty | Not verified, so rejected |
| Freepik and similar | Site's own terms, not an open licence | Rejected |

**Best alternative:** photo stickers give the couple their own content, and we draw an original pack of two characters (hug, kiss, miss you, sorry, good morning, good night, angry, sleepy, celebrate, coffee, studying, at work) recorded as `own work`. This matches decision Q3 and doubles as the M4 status stickers. Art quality is the risk, so show 3 samples before drawing all 12.

### Downloads

**1. Noto Emoji, 24 PNG, 512×512, about 801 KB total.** **Approved and added on 2026-12-23** (not yet registered in `src/lib/assetRegistry.ts`; that is part of MA3-181).

URL pattern: `https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u<code>.png` (all 24 answered 200; sizes from a header request).

| Code | Emoji | Bytes | Code | Emoji | Bytes |
| --- | --- | --- | --- | --- | --- |
| 2764 | ❤️ | 12,382 | 1f62d | 😭 | 36,208 |
| 1f970 | 🥰 | 47,260 | 1f621 | 😡 | 49,368 |
| 1f60d | 😍 | 37,004 | 1f97a | 🥺 | 39,261 |
| 1f618 | 😘 | 37,515 | 1f634 | 😴 | 36,109 |
| 1f617 | 😗 | 34,342 | 1f914 | 🤔 | 42,466 |
| 1f917 | 🤗 | 68,260 | 1f44d | 👍 | 18,534 |
| 1f602 | 😂 | 37,996 | 1f44f | 👏 | 22,952 |
| 1f923 | 🤣 | 41,443 | 1f64f | 🙏 | 16,933 |
| 1f60a | 😊 | 41,220 | 1f389 | 🎉 | 31,568 |
| 1f642 | 🙂 | 34,059 | 1f525 | 🔥 | 35,332 |
| 1f622 | 😢 | 39,452 | 1f339 | 🌹 | 15,493 |
| 1f495 | 💕 | 16,789 | 1f48b | 💋 | 9,319 |

Save as `assets/stickers/noto-u<code>.png`, unchanged. All are under 100 KB.

**Licence note.** At that tag the README says images are Apache 2.0 and links the root `LICENSE`, but the root `LICENSE` file contains the **SIL Open Font License 1.1**, and there is no licence file in `2D/png/`. Both licences allow commercial use, modification and bundling in an app, so the risk is low. Ship both notices: "Noto Emoji © Google LLC. Images: Apache License 2.0 (per the project README); repository LICENSE: SIL OFL 1.1." Include both licence texts on an in-app licences screen.

**2. Optional: Open Doodles, 8 PNG, about 1.6 MB before conversion** (`https://opendoodles.s3-us-west-1.amazonaws.com/<name>.png`): `loving` 144,375; `selfie` 181,944; `coffee` 199,279; `dancing` 260,277; `chilling` 187,326; `laying` 162,970; `reading-side` 231,073; `zombieing` 176,393. They would need converting to 512 WebP under 100 KB. Licence CC0, no attribution required (we would still credit Pablo Stanley). Recommendation: **skip** unless you like the look after seeing the site.

Every added file gets a row in `assets/LICENSES.md` and an entry in `src/lib/assetRegistry.ts`.

## c. Performance rules

- **Bundled vs downloaded:** built-in packs are bundled (offline, no egress); keep all bundled sticker art under 3 MB. Photo stickers are downloaded once.
- **Formats:** static WebP or PNG, 512×512, at most 100 KB. Animated at most 500 KB. `scripts/check-assets.js` checks only Lottie size today; add the sticker limit.
- **Animated Noto WebP files often break the limit** (header sizes: 🥺 1.03 MB, 😂 624 KB, 🤗 588 KB; ❤️ 294 KB). MO2 (MA3-233) must use a smaller size or Lottie, checked file by file.
- **expo-image:** `contentFit="contain"`, `cachePolicy="memory-disk"`, `recyclingKey={itemId}`, keep downscaling on (the default), `transition={0}` in lists. For photo stickers use `source={{ uri: signedUrl, cacheKey: storagePath }}`. Show a fixed-size placeholder so the list does not jump. The disk cache can be cleared by the system; the file is fetched again.
- **Display size:** about 140 to 160 dp in the chat, about 72 dp in the tray.
- **Lists:** `FlatList` for chat and tray (`numColumns={4}`, `getItemLayout` in the tray, small `windowSize`, memoised cells). No new list library unless profiling shows a need.
- **Animation:** only visible items animate, at most 3 at once, play once then rest on the poster; reduced motion shows the poster (ASSETS.md).

## d. Stories

| # | Story | Points | Depends on |
| --- | --- | --- | --- |
| 1 | MA3-181 Stickers v1: send and receive, tray, Noto large emoji | 5 | MA3-178/179, MA3-174 |
| 2 | MA3-249 Photo stickers | 8 | story 1, new dev build |
| 3 | Own couple sticker pack (**proposed, not created**) | 3 | story 1 |
| - | MA3-233 animated status stickers (existing, sprint 12) | 5 | story 1 |

**MA3-181 acceptance criteria**

- `send_message` accepts `sticker`; unknown or other-space ids are rejected (SQL tests).
- Tray opens from the composer; recents and favourites survive an app restart.
- A sticker shows large without a bubble, in both directions, with push text "ملصق".
- 24 Noto files bundled, work offline, each with a licence row; notices visible in the app.
- An unknown id (older app version) shows a placeholder, not a crash.
- Sticker files over 100 KB fail `npm run check:assets`.

**MA3-249 acceptance criteria**

- Cut-out runs on the phone; the photo itself is never uploaded.
- Result is 512×512 WebP with transparency and white outline, at most 100 KB.
- First-use model download shows progress; offline or no Play services gives a clear Arabic message.
- No subject found offers the whole photo with an outline.
- Stored once in the private space bucket; only the two partners can read it (RLS tests with a third user).
- Remove hides it from the tray; old messages still show it.
- 200-sticker limit enforced by the server.
- Privacy policy mentions ML Kit metrics.
- Tested on both phones with a fresh install.

Sub-tasks: DB (bucket, table, functions, tests), native module and config plugin, make-a-sticker screen, tray and rendering, cleanup job, tests.

## Risks

- ML Kit segmentation is beta: the API may change or be withdrawn. Fallback: MediaPipe interactive segmenter.
- First use needs internet and Play services.
- Cut-out quality on hair, low light and group photos varies; test with real photos before polishing the UI.
- Sprint 9 grows by 8 points and needs a new native build.
- Own drawn pack may look amateur.

## Questions for the owner

1. Open Doodles: skip (recommended) or include the 8 files?
2. Should we draw our own couple pack (story 3)?
3. May either partner remove a shared photo sticker (recommended), or only its creator?
4. Photo stickers in this sprint, or move to the next native batch if Sprint 9 is tight?
5. Do both phones have Google Play services?

## Online library (V7-12, researched 2026-12-27)

### Services

| Service | Today | Keep files on the phone? | Price and limits | Verdict |
| --- | --- | --- | --- | --- |
| Tenor | API closed 2026-06-30 (news reports) | - | - | Gone |
| [KLIPY](https://docs.klipy.com/integration-requirements) | Works, has stickers | **No**, unless KLIPY approves it in writing before it is built | Test key 100 calls/hour; production "unlimited" on request; no public price | Not built. Terms also require requests straight from the phone, their order kept, no mixing with other stickers in one grid, "Search KLIPY" in the search box; their privacy policy lists IP, search history and advertising use |
| [GIPHY](https://developers.giphy.com/docs/api/) | Works, has stickers | **No** ("Do not cache ... or store copies") | Beta key 100 calls/hour; production price by email | Not built. "Powered By GIPHY" required. The legal terms page refused our read |
| [Animated Noto Emoji](https://googlefonts.github.io/noto-emoji-files/) | Works: 881 stickers, 9 categories | Yes, CC BY 4.0 | Free, no key, no published limit | **Built** |

The download address (`fonts.gstatic.com/s/e/notoemoji/latest/<code>/512.webp` and `128.png`) and the
list (`googlefonts.github.io/noto-emoji-animation/data/api.json`) are the ones Google's own page
uses, but Google publishes no promise to keep them. If they change, stickers already on a phone
still draw and others show the placeholder; the fix is in `online/noto.ts`, in an app update.

### How it works

- "Search more" in the Packs tab shows the library inside the panel: search (Arabic and English) and
  categories over the online stickers and our server packs.
- A message stores `na/<code points>`. The file address comes from the id, so the receiving phone
  needs no catalog.
- Grids load the 128 px still (a few KB); the chat loads the moving 512 px file (about 300 KB).
  expo-image keeps both on disk, so each is downloaded once, until Android or the image cache
  clears it.
- An app without this shows the placeholder for an `na/` id.

### Another library

Add a `StickerProvider` (`src/features/room/stickers/online/provider.ts`) to `registry.ts` with its
own prefix, a migration that lets `private.sticker_sendable` accept it, and a row in
PRIVACY_DESIGN.md §16. A provider whose terms forbid keeping files sets `keepsOnDisk: false`. A
search service that answers queries itself (KLIPY) would also need a `search` on the interface and
a key read from `EXPO_PUBLIC_...`; a key shipped in an app can be read out of the APK.

Our own art does not need any of this: a server pack ("Add a server pack") reaches phones without a
new APK.
