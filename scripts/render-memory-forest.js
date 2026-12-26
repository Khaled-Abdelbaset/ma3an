// Renders the painted pieces of the memory forest (scripts/memory-forest/sprites.html) with a
// headless Edge or Chrome and saves them as a palette PNG in assets/memories. Run by hand after
// changing the art:
//   node scripts/render-memory-forest.js
// Another browser: set the BROWSER environment variable to its path.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { pathToFileURL } = require('url');

const BROWSERS = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

/** Decodes the 8-bit RGBA PNG a canvas writes. */
function decode(png) {
  let at = 8;
  let width = 0;
  let height = 0;
  const data = [];
  while (at < png.length) {
    const size = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6) throw new Error('expected an 8-bit RGBA PNG');
    } else if (type === 'IDAT') data.push(body);
    at += 12 + size;
  }
  const raw = zlib.inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const b = y ? pixels[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y ? pixels[(y - 1) * stride + x - 4] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  return { width, height, pixels };
}

/** Median cut over RGBA: at most 256 colours, each weighted by how many pixels use it. */
function palette(pixels) {
  const seen = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const key = pixels.readUInt32BE(i);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const all = [...seen].map(([key, n]) => ({
    v: [key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255, key & 255],
    n,
  }));
  const measure = (colors) => {
    let channel = 0;
    let range = -1;
    for (let c = 0; c < 4; c++) {
      let min = 255;
      let max = 0;
      for (const { v } of colors) {
        if (v[c] < min) min = v[c];
        if (v[c] > max) max = v[c];
      }
      if (max - min > range) [channel, range] = [c, max - min];
    }
    const count = colors.reduce((sum, color) => sum + color.n, 0);
    return { colors, channel, count, score: colors.length > 1 ? range * Math.sqrt(count) : -1 };
  };
  const boxes = [measure(all)];
  while (boxes.length < 255) {
    boxes.sort((a, b) => b.score - a.score);
    const box = boxes[0];
    if (box.score <= 0) break;
    box.colors.sort((a, b) => a.v[box.channel] - b.v[box.channel]);
    let cut = 0;
    for (let sum = 0; cut < box.colors.length - 1 && sum < box.count / 2; cut++) {
      sum += box.colors[cut].n;
    }
    boxes.splice(0, 1, measure(box.colors.slice(0, cut || 1)), measure(box.colors.slice(cut || 1)));
  }
  // Index 0 is fully clear.
  return [
    [0, 0, 0, 0],
    ...boxes.map(({ colors, count }) =>
      [0, 1, 2, 3].map((c) => Math.round(colors.reduce((s, x) => s + x.v[c] * x.n, 0) / count)),
    ),
  ];
}

function chunk(type, body) {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  body.copy(out, 8);
  out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

/** A palette PNG with alpha, with a light ordered dither so soft shades do not band. */
function quantise({ width, height, pixels }) {
  const colors = palette(pixels);
  const cache = new Map();
  const nearest = (r, g, b, a) => {
    const key = ((r >> 2) << 18) | ((g >> 2) << 12) | ((b >> 2) << 6) | (a >> 2);
    let best = cache.get(key);
    if (best !== undefined) return best;
    let distance = Infinity;
    for (let i = 1; i < colors.length; i++) {
      const c = colors[i];
      const d =
        (c[0] - r) ** 2 * 2 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 3 + (c[3] - a) ** 2 * 4;
      if (d < distance) [best, distance] = [i, d];
    }
    cache.set(key, best);
    return best;
  };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (pixels[i + 3] < 6) continue;
      const dither = (bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.47) * 9;
      const channel = (c) => Math.max(0, Math.min(255, Math.round(pixels[i + c] + dither)));
      const alpha = pixels[i + 3] === 255 ? 255 : channel(3);
      rows[y * (width + 1) + 1 + x] = nearest(channel(0), channel(1), channel(2), alpha);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits
  header[9] = 3; // palette
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('PLTE', Buffer.from(colors.flatMap((c) => c.slice(0, 3)))),
    chunk('tRNS', Buffer.from(colors.map((c) => c[3]))),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const browser = BROWSERS.find((file) => file && fs.existsSync(file));
if (!browser) throw new Error('No Edge or Chrome found; set BROWSER to its path');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-'));
const page = execFileSync(
  browser,
  [
    '--headless=new',
    '--disable-gpu',
    `--user-data-dir=${profile}`,
    '--virtual-time-budget=600000',
    '--dump-dom',
    pathToFileURL(path.join(__dirname, 'memory-forest', 'sprites.html')).href,
  ],
  { maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'], timeout: 600000 },
).toString('utf8');
try {
  fs.rmSync(profile, { recursive: true, force: true });
} catch {
  // The browser may still hold a file for a moment; the folder is in the temp directory.
}

const found = page.match(/@@(\{.*?\})@@/s);
if (!found)
  throw new Error('The page drew nothing; open scripts/memory-forest/sprites.html to see why');
const out = path.join(__dirname, '..', 'assets', 'memories');
fs.mkdirSync(out, { recursive: true });
for (const [name, url] of Object.entries(JSON.parse(found[1]))) {
  const png = quantise(decode(Buffer.from(url.split(',')[1], 'base64')));
  fs.writeFileSync(path.join(out, `${name}.png`), png);
  console.log(`${name}.png ${Math.round(png.length / 1024)} KB`);
}
