// MA3-11: draws the Room's built-in sounds from sine waves and noise, so they are our own work
// (assets/LICENSES.md). Run `node scripts/make-sounds.js` to make them again.
const fs = require('fs');
const path = require('path');

const RATE = 16000;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

/** A sound of `seconds`; `at(t)` gives the loudness from -1 to 1. */
function render(seconds, at) {
  const count = Math.round(seconds * RATE);
  const samples = new Float64Array(count);
  for (let i = 0; i < count; i++) samples[i] = at(i / RATE);
  return samples;
}

/** 16-bit mono WAV, scaled to a gentle peak. */
function wav(samples) {
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0) || 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.7 * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const sine = (t, hz) => Math.sin(2 * Math.PI * hz * t);
/** A note that starts at `start`, rises in a few milliseconds and fades away. */
const hit = (t, start, decay, tone) => {
  const s = t - start;
  return s < 0 ? 0 : Math.min(1, s / 0.004) * Math.exp(-s / decay) * tone(s);
};
// The same noise on every run.
let seed = 7;
const noise = () => {
  seed = (seed * 48271) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};

const SOUNDS = {
  heartbeat: render(1.4, (t) =>
    [0, 0.22, 0.75, 0.97].reduce(
      (sum, start, i) =>
        sum + (i % 2 ? 0.7 : 1) * hit(t, start, 0.07, (s) => sine(s, 70) + 0.4 * sine(s, 140)),
      0,
    ),
  ),
  kiss: render(0.45, (t) => hit(t, 0.05, 0.05, (s) => sine(s, 700 + 5000 * s) + 0.25 * noise())),
  chime: render(1.6, (t) =>
    [523.25, 659.25, 783.99].reduce(
      (sum, hz, i) => sum + hit(t, i * 0.14, 0.45, (s) => sine(s, hz) + 0.3 * sine(s, hz * 2.76)),
      0,
    ),
  ),
  bird: render(1.0, (t) =>
    [0, 0.18, 0.5, 0.68].reduce(
      (sum, start, i) =>
        sum + hit(t, start, 0.05, (s) => sine(s, (i % 2 ? 3200 : 2500) + 6000 * s)),
      0,
    ),
  ),
  knock: render(0.8, (t) =>
    [0, 0.25].reduce(
      (sum, start) => sum + hit(t, start, 0.04, (s) => sine(s, 180) + 0.5 * noise() * sine(s, 90)),
      0,
    ),
  ),
};

fs.mkdirSync(OUT, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  fs.writeFileSync(path.join(OUT, `${name}.wav`), wav(samples));
  console.log(`${name}.wav`);
}
