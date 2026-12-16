# Asset licences

**Rule: nothing ships without a row here.** Every file under `assets/lottie/`, `assets/stickers/` and `assets/sounds/` must have exactly one row in the table below, with its path relative to `assets/`. `npm run check:assets` fails (and so does CI) if a file has no row, or a row has no file.

Allowed: assets we drew ourselves, or open-licence assets whose licence allows **commercial use and modification**. Not allowed: paid packs, "personal use only", "no derivatives", or anything with an unclear licence (decision Q3 in `docs/DECISIONS.md`).

For assets drawn by us, write `own work` as the source URL and `Ma3an (own)` as the licence.

| Asset (path under `assets/`) | Source URL | Licence | Commercial use OK | Modifications OK | Notes (author, date added, changes made) |
| ---------------------------- | ---------- | ------- | ----------------- | ---------------- | ---------------------------------------- |
