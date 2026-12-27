// Renders the painted pieces of the memory forest (scripts/memory-forest/sprites.html) with a
// headless Edge or Chrome and saves them as WebP pictures in assets/memories. Run by hand after
// changing the art:
//   node scripts/render-memory-forest.js
// Another browser: set the BROWSER environment variable to its path.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const BROWSERS = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
];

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
  const picture = Buffer.from(url.split(',')[1], 'base64');
  fs.writeFileSync(path.join(out, `${name}.webp`), picture);
  console.log(`${name}.webp ${Math.round(picture.length / 1024)} KB`);
}
