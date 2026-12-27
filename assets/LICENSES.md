# Asset licences

**Rule: nothing ships without a row here.** Every file under `assets/lottie/`, `assets/stickers/` and `assets/sounds/` must have exactly one row in the table below, with its path relative to `assets/`. `npm run check:assets` fails (and so does CI) if a file has no row, or a row has no file.

Allowed: assets we drew ourselves, or open-licence assets whose licence allows **commercial use and modification**. Not allowed: paid packs, "personal use only", "no derivatives", or anything with an unclear licence (decision Q3 in `docs/DECISIONS.md`).

For assets drawn by us, write `own work` as the source URL and `Ma3an (own)` as the licence.

Art drawn in code has no file and so no row: the status stickers (`src/features/room/stickers/status-art.ts`) are own work, Ma3an (own), drawn 2026-12-24.

| Asset (path under `assets/`) | Source URL | Licence | Commercial use OK | Modifications OK | Notes (author, date added, changes made) |
| ---------------------------- | ---------- | ------- | ----------------- | ---------------- | ---------------------------------------- |
| stickers/noto-u2764.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u2764.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f970.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f970.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f60d.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f60d.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f618.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f618.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f617.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f617.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f917.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f917.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f602.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f602.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f923.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f923.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f60a.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f60a.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f642.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f642.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f622.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f622.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f62d.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f62d.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f621.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f621.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f97a.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f97a.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f634.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f634.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f914.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f914.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f44d.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f44d.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f44f.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f44f.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f64f.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f64f.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f389.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f389.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f525.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f525.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f339.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f339.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f495.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f495.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f48b.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f48b.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged |
| stickers/noto-u1f496.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f496.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f49e.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f49e.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f498.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f498.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f49d.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f49d.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f493.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f493.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f49b.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f49b.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f49a.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f49a.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f499.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f499.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u2615.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u2615.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f355.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f355.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f354.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f354.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f370.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f370.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f36b.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f36b.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f366.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f366.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f353.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f353.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f375.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f375.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f431.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f431.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f436.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f436.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f43c.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f43c.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f430.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f430.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f43b.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f43b.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f428.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f428.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f427.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f427.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |
| stickers/noto-u1f98b.png | https://raw.githubusercontent.com/googlefonts/noto-emoji/v2026-09-24-unicode18_0/2D/png/512/emoji_u1f98b.png | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), added 2026-12-23, unchanged; server pack |

## Server sticker packs

Packs downloaded from the `sticker-packs` bucket (docs/STICKERS.md, "Server packs"). Same rule: commercial use and modification must both be allowed. When a pack's files are kept in `assets/stickers/` (never `require()`d, so they stay out of the APK) each has a row above; otherwise the pack needs a row here.

| Pack id | Source URL | Licence | Commercial use OK | Modifications OK | Notes (author, date added) |
| ------- | ---------- | ------- | ----------------- | ---------------- | -------------------------- |
| hearts, food, animals | rows above | Apache-2.0 (project README); repository LICENSE: SIL OFL 1.1 | yes | yes | Google (Noto Emoji), 2026-12-23, unchanged |
| sounds/heartbeat.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| sounds/forest-night.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-26 |
| sounds/forest-day.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-26 |
| sounds/new-leaf.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-26 |
| sounds/kiss.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| sounds/chime.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| sounds/bird.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| sounds/secret-open.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| sounds/knock.wav | own work | Ma3an (own) | yes | yes | Drawn by scripts/make-sounds.js, added 2026-12-24 |
| memories/forest-sprites.webp | scripts/memory-forest/sprites.html | Our own work | yes | yes | Ma3an, added 2026-12-26, repainted 2026-12-27; rendered by scripts/render-art.js |
| memories/forest-bark.webp | scripts/memory-forest/sprites.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| memories/forest-ground.webp | scripts/memory-forest/sprites.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-closed.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-open.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-back.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-flap-up.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-inside.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-letter.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-pocket.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-flap.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
| envelope/envelope-seal.webp | scripts/envelope/art.html | Our own work | yes | yes | Ma3an, added 2026-12-27; rendered by scripts/render-art.js |
