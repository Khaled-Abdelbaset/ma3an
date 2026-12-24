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
function wav(samples, loudest = 0.7) {
  const peak = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0) || 1;
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * loudest * 32767), i * 2));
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
  // A secret opening: a slow warm chord that swells in, with four soft bells climbing over it.
  'secret-open': render(3.4, (t) => {
    const swell = Math.sin(Math.PI * Math.min(1, t / 3.4)) ** 2;
    const chord = [220, 277.18, 329.63].reduce(
      (sum, hz) => sum + sine(t, hz) + sine(t, hz + 0.7),
      0,
    );
    const bells = [659.25, 830.61, 987.77, 1318.51].reduce((sum, hz, i) => {
      const s = t - 0.25 - i * 0.3;
      if (s < 0) return sum;
      // A rounded start, so it sounds breathed rather than struck.
      return (
        sum + Math.min(1, s / 0.05) * Math.exp(-s / 0.7) * (sine(s, hz) + 0.12 * sine(s, hz * 2))
      );
    }, 0);
    return (0.1 * swell * chord + 0.5 * bells) * Math.min(1, (3.4 - t) / 0.4);
  }),
};
const QUIETER = { 'secret-open': 0.4 };

fs.mkdirSync(OUT, { recursive: true });
for (const [name, samples] of Object.entries(SOUNDS)) {
  fs.writeFileSync(path.join(OUT, `${name}.wav`), wav(samples, QUIETER[name]));
  console.log(`${name}.wav`);
}
