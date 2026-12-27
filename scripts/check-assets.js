// Fails when an asset file has no row in assets/LICENSES.md (and vice versa), or when a
// Lottie or sticker file is over the size budget. Run by CI through `npm run check:assets`.
const fs = require('fs');
const path = require('path');
const { packFiles } = require('./upload-sticker-packs');

const ASSETS = path.join(__dirname, '..', 'assets');
const FOLDERS = ['lottie', 'stickers', 'sounds', 'memories', 'envelope'];
const IGNORED = new Set(['.gitkeep', 'README.md']);
const LOTTIE_BUDGET_BYTES = 100 * 1024;
const STICKER_BUDGET_BYTES = 100 * 1024;
// All bundled sticker art together (docs/STICKERS.md, performance rules). Server pack files are
// kept in the repo too but never ship in the app, so they do not count.
const STICKERS_TOTAL_BYTES = 3 * 1024 * 1024;
// Each rendered picture: the memory forest and the envelope.
const PICTURE_BUDGET_BYTES = 450 * 1024;

function listFiles(folder) {
  const dir = path.join(ASSETS, folder);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && !IGNORED.has(e.name))
    .map((e) => `${folder}/${e.name}`);
}

function listedAssets() {
  const text = fs.readFileSync(path.join(ASSETS, 'LICENSES.md'), 'utf8');
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    // Header, separator and empty template rows have no path-like first cell.
    if (cells.length >= 5 && /^(lottie|stickers|sounds|memories|envelope)\//.test(cells[0]))
      rows.push(cells);
  }
  return rows;
}

const errors = [];
const rows = listedAssets();
const listed = new Set(rows.map((r) => r[0]));
const files = FOLDERS.flatMap(listFiles);

for (const f of files) {
  if (!listed.has(f)) errors.push(`${f}: no row in assets/LICENSES.md`);
}
for (const r of rows) {
  if (!files.includes(r[0]))
    errors.push(`${r[0]}: listed in LICENSES.md but the file does not exist`);
  if (r.slice(1, 5).some((c) => c === ''))
    errors.push(`${r[0]}: source, licence and permissions must all be filled in`);
  if (!/^yes$/i.test(r[3]) || !/^yes$/i.test(r[4]))
    errors.push(`${r[0]}: commercial use and modifications must both be "yes"`);
}
for (const f of files.filter((x) => x.startsWith('lottie/'))) {
  const size = fs.statSync(path.join(ASSETS, f)).size;
  if (size > LOTTIE_BUDGET_BYTES)
    errors.push(`${f}: ${size} bytes is over the ${LOTTIE_BUDGET_BYTES} byte Lottie budget`);
}

for (const f of files.filter((x) => /^(memories|envelope)\//.test(x))) {
  const size = fs.statSync(path.join(ASSETS, f)).size;
  if (size > PICTURE_BUDGET_BYTES)
    errors.push(`${f}: ${size} bytes is over the ${PICTURE_BUDGET_BYTES} byte picture budget`);
}

const serverFiles = new Set(packFiles().map((f) => f.local.replace('assets/', '')));
let stickerTotal = 0;
for (const f of files.filter((x) => x.startsWith('stickers/'))) {
  const size = fs.statSync(path.join(ASSETS, f)).size;
  if (!serverFiles.has(f)) stickerTotal += size;
  if (size > STICKER_BUDGET_BYTES)
    errors.push(`${f}: ${size} bytes is over the ${STICKER_BUDGET_BYTES} byte sticker budget`);
}
if (stickerTotal > STICKERS_TOTAL_BYTES)
  errors.push(
    `stickers/: ${stickerTotal} bytes together is over the ${STICKERS_TOTAL_BYTES} byte budget`,
  );

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`check:assets ok (${files.length} asset file(s), ${rows.length} licence row(s))`);
