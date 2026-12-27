# Animation, sticker and sound assets (MA3-174, X11)

Rule: **nothing ships without a licence row.** We only use things we drew ourselves, or open-licence assets that allow commercial use and modification (decision Q3). No paid packs.

## Folders and names

| Folder | Holds | Format |
| --- | --- | --- |
| `assets/lottie/` | Lottie animations | `.json`, under 100 KB each |
| `assets/stickers/` | Sticker images and sticker Lottie files | `.png`, `.webp` or `.json` |
| `assets/memories/` | The memory forest's painted pieces, our own renders (`scripts/render-art.js`) | `.webp`, under 450 KB each |
| `assets/envelope/` | The one envelope, in layers, our own renders (`scripts/render-art.js`) | `.webp`, under 450 KB each |
| `assets/sounds/` | Short UI sounds | `.mp3`, `.m4a` or a small `.wav`, a second or two |

File names are lowercase kebab-case: `check-mark.json`, `soft-pop.mp3`. Skia effects drawn in code are not files; they need no row.

## Add an asset

1. Check the licence allows commercial use **and** modification. If unsure, do not use it.
2. Put the file in the right folder with a kebab-case name.
3. Add one row to `assets/LICENSES.md`: path under `assets/`, source URL, licence, commercial use `yes`, modifications `yes`, and a note (author, date, changes).
4. Register it in `src/lib/assetRegistry.ts` with a static `require(...)`, using the same kebab-case name as the key.
5. Run `npm run check:assets`. It fails if a file has no row, a row has no file, a permission is not `yes`, a Lottie or sticker is over 100 KB, or the bundled stickers together are over 3 MB. CI runs it too.

## Using a Lottie

Use `getAsset(assets, 'lottie', name)` and `lottiePlayback(entry, reducedMotion)` from `src/lib/assets.ts`. It plays once, does not loop, and rests on the last frame. With reduced motion it does not play and shows a poster frame (`posterProgress`, default last frame) instead. Do not put many Lottie views in long lists: show the poster frame and play only the visible item.

## Not yet done

The player component that wraps `lottie-react-native` with this behaviour is built with the first sticker story (MO2); this story provides the registry, rules and checks only. The `/design` smoke screen from MA3-165 also waits for the first licensed asset.
