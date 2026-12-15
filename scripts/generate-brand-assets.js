// Generates the app icon PNGs from the brand mark (two overlapping circles on a deep-green tile).
// Pure Node (zlib only), no image dependency. Run: node scripts/generate-brand-assets.js
// Colors come from docs/DESIGN.md: primary #0F6B5C, onPrimary #FFFFFF, accentSoft #F6E8C8.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets', 'images');
const PRIMARY = [0x0f, 0x6b, 0x5c];
const WHITE = [0xff, 0xff, 0xff];
const SAND = [0xf6, 0xe8, 0xc8];
const SS = 4; // supersampling per axis

/** Circles of the mark in unit space (0..1) for a pair `span` wide, centered on (0.5, 0.5). */
function pair(span) {
  const dot = span / 1.65; // second circle overlaps the first by 35% of its diameter
  const r = dot / 2;
  const left = 0.5 - span / 2 + r;
  return [
    { cx: left, cy: 0.5, r, color: WHITE, alpha: 1 },
    { cx: left + dot * 0.65, cy: 0.5, r, color: SAND, alpha: 0.9 },
  ];
}

function crcTable() {
  const t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
}
const CRC = crcTable();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head[8] = 8;
  head[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', head),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Renders: opaque background (or none), then circles. `flat` paints every circle in one color
 * (the monochrome / notification silhouette).
 */
function render(size, { background, circles, flat }) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          let col = background ? [...background, 1] : [0, 0, 0, 0];
          for (const c of circles) {
            if ((x - c.cx) ** 2 + (y - c.cy) ** 2 <= c.r * c.r) {
              const src = flat ? WHITE : c.color;
              const al = flat ? 1 : c.alpha;
              const outA = al + col[3] * (1 - al);
              const mix = (s, d) => (s * al + d * col[3] * (1 - al)) / (outA || 1);
              col = [mix(src[0], col[0]), mix(src[1], col[1]), mix(src[2], col[2]), outA];
            }
          }
          r += col[0] * col[3];
          g += col[1] * col[3];
          b += col[2] * col[3];
          a += col[3];
        }
      }
      const n = SS * SS;
      const o = (py * size + px) * 4;
      rgba[o] = a ? Math.round(r / a) : 0;
      rgba[o + 1] = a ? Math.round(g / a) : 0;
      rgba[o + 2] = a ? Math.round(b / a) : 0;
      rgba[o + 3] = Math.round((a / n) * 255);
    }
  }
  return encodePng(size, rgba);
}

const files = {
  // Full-bleed square; the launcher / store applies its own mask.
  'icon.png': render(1024, { background: PRIMARY, circles: pair(0.66) }),
  // Android adaptive: transparent, the mark stays inside the 66% safe zone (the mask crops the rest).
  'android-icon-foreground.png': render(1024, { circles: pair(0.5) }),
  // Themed icon: single-color silhouette; Android tints it.
  'android-icon-monochrome.png': render(1024, { circles: pair(0.5), flat: true }),
  // Splash logo: transparent, sized for the Android 12 circular splash crop.
  'splash-icon.png': render(1024, { circles: pair(0.6) }),
  // Status-bar icon: white on transparent (Android uses only the alpha channel).
  'notification-icon.png': render(96, { circles: pair(0.8), flat: true }),
};
fs.mkdirSync(OUT, { recursive: true });
for (const [name, buf] of Object.entries(files)) {
  fs.writeFileSync(path.join(OUT, name), buf);
  console.log(`wrote assets/images/${name} (${buf.length} bytes)`);
}
