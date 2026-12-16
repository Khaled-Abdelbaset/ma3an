// Contrast check for the couple-first palette proposed in docs/DESIGN_BRIEF_COUPLE.md (MA3-260).
// Run: node scripts/design-brief-contrast.js  (exit code 1 if any pair is below its target)
const lum = (h) => {
  const c = [1, 3, 5]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const P = {
  light: {
    background: '#FBF6EF',
    surface: '#FFFDF9',
    surfaceSoft: '#F4ECE1',
    border: '#E6DACB',
    text: '#2B211B',
    textSecondary: '#64564D',
    primary: '#0F6B5C',
    onPrimary: '#FFFFFF',
    primaryText: '#0B5246',
    primarySoft: '#DDEFE9',
    couple: '#A63D4F',
    coupleSoft: '#F8E2E0',
    coupleText: '#8C2F40',
    group: '#8A5A00',
    groupSoft: '#F6E8C8',
    personal: '#2F6B8A',
    personalSoft: '#DEEBF2',
    success: '#1E7A3C',
    error: '#B3261E',
    streak: '#A34A00',
    streakSoft: '#FDE6D0',
  },
  dark: {
    background: '#15110F',
    surface: '#201A17',
    surfaceSoft: '#2A2320',
    border: '#3A312C',
    text: '#F5EDE5',
    textSecondary: '#BDAEA2',
    primary: '#4FC3A7',
    onPrimary: '#06241E',
    primaryText: '#8FE0CB',
    primarySoft: '#1C3B33',
    couple: '#F28C9B',
    coupleSoft: '#3E2328',
    coupleText: '#F7A8B3',
    group: '#E3B04B',
    groupSoft: '#3A2F14',
    personal: '#7FC0E0',
    personalSoft: '#1B3140',
    success: '#5FD18A',
    error: '#FF8A80',
    streak: '#FF9A3D',
    streakSoft: '#40250F',
  },
};
// [fg, bg, minimum, label]
const pairs = (m) => [
  ['text', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surfaceSoft', 4.5],
  ['textSecondary', 'background', 4.5],
  ['textSecondary', 'surface', 4.5],
  ['textSecondary', 'surfaceSoft', 4.5],
  ['primary', 'surface', 4.5],
  ['primary', 'background', 4.5],
  ['onPrimary', 'primary', 4.5],
  ['primaryText', 'primarySoft', 4.5],
  ['couple', 'surface', 4.5],
  ['couple', 'background', 4.5],
  ['coupleText', 'coupleSoft', 4.5],
  ['group', 'surface', 4.5],
  ['group', 'groupSoft', 4.5],
  ['personal', 'surface', 4.5],
  ['personal', 'personalSoft', 4.5],
  ['success', 'surface', 4.5],
  ['error', 'surface', 4.5],
  ['streak', 'streakSoft', 4.5],
  ['border', 'background', 1.2], // hairline: decorative, not a text pair
];
let fail = 0;
for (const mode of ['light', 'dark']) {
  console.log(`\n${mode}`);
  for (const [f, b, min] of pairs(mode)) {
    const r = ratio(P[mode][f], P[mode][b]);
    const ok = r >= min;
    if (!ok) fail++;
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${f.padEnd(14)} on ${b.padEnd(12)} ${r.toFixed(2)}:1 (min ${min})`,
    );
  }
}
process.exit(fail ? 1 : 0);
