/**
 * MA3-322 (V10-16): the sky over the forest follows the phone's clock, not its light or dark
 * theme. The sun rises on the left, is high at midday and sets on the right; then the moon does the
 * same. Everything here is worked out from the minute of the day.
 */

/** Without the phone's place, sunrise and sunset are the same all year. */
export const SUNRISE = 6 * 60;
export const SUNSET = 18 * 60 + 30;
const DAY = 24 * 60;

export type Sky = {
  /** From the top of the screen to the horizon. */
  top: string;
  bottom: string;
  /** The two lines of far woods. */
  woods: [string, string];
  /** The land under the horizon, farthest first. */
  land: [string, string, string];
  /** What the meadow picture is multiplied by, as "r,g,b". */
  meadow: string;
  clouds: string;
  /** 0..1. */
  stars: number;
  /** The sun by day, the moon by night. `across` 0..1 left to right, `height` 0..1. */
  body: { sun: boolean; across: number; height: number; color: string; glow: string };
  night: boolean;
  /** Text laid on the sky has to be light. */
  lightText: boolean;
};

type Key = [
  minute: number,
  top: string,
  bottom: string,
  woodsFar: string,
  woodsNear: string,
  landFar: string,
  landMiddle: string,
  landNear: string,
  meadow: string,
  clouds: string,
  stars: number,
];

const NIGHT = [
  '#140c1f',
  '#4a2246',
  '#2b1a38',
  '#1d1a28',
  '#1d1a28',
  '#1f2a1a',
  '#0f170c',
  '#696e8c',
  '#8a7aa8',
  1,
] as const;

const KEYS: readonly Key[] = [
  [0, ...NIGHT],
  [5 * 60, ...NIGHT],
  // Sunrise
  [
    SUNRISE + 10,
    '#5d6cab',
    '#ffb48a',
    '#8a6f96',
    '#5d5a6e',
    '#6a6472',
    '#5b7040',
    '#3c5228',
    '#c9aa9c',
    '#ffd6c4',
    0.15,
  ],
  // Morning
  [
    8 * 60 + 30,
    '#72aee6',
    '#ffe6c6',
    '#a9bfc4',
    '#7d9c7a',
    '#8fa878',
    '#7fa04e',
    '#587a34',
    '#e6edcc',
    '#ffffff',
    0,
  ],
  // Midday
  [
    12 * 60 + 15,
    '#4f98e0',
    '#d3ecfb',
    '#9dbfd2',
    '#6f9a78',
    '#8caf74',
    '#80a84a',
    '#567c30',
    '#f4f8e2',
    '#ffffff',
    0,
  ],
  // Late afternoon
  [
    16 * 60,
    '#639fda',
    '#f6e2bd',
    '#a9b5be',
    '#7c9068',
    '#97a066',
    '#849a44',
    '#586f2c',
    '#f0e4c2',
    '#fff3dc',
    0,
  ],
  // Sunset
  [
    SUNSET - 30,
    '#54417f',
    '#ff9457',
    '#8d5478',
    '#4e3452',
    '#624358',
    '#55572f',
    '#31391c',
    '#cf9a80',
    '#ffb27a',
    0.1,
  ],
  // Dusk
  [
    SUNSET + 30,
    '#241a48',
    '#94507a',
    '#46285a',
    '#2a2038',
    '#2e2438',
    '#2a3220',
    '#161e10',
    '#8b7690',
    '#b87aa0',
    0.6,
  ],
  [20 * 60, ...NIGHT],
  [DAY, ...NIGHT],
];

function channels(color: string): number[] {
  return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
}

function blend(a: string, b: string, t: number): string {
  const to = channels(b);
  return `#${channels(a)
    .map((v, i) =>
      Math.round(v + (to[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** 0 (black) to 1 (white), as the eye judges it. */
function brightness(color: string): number {
  const [r, g, b] = channels(color);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** The sky at a minute of the day, 0..1439. */
export function skyAt(minute: number): Sky {
  const next = KEYS.findIndex((key) => key[0] > minute);
  const [a, b] = [KEYS[next - 1], KEYS[next]];
  const t = (minute - a[0]) / (b[0] - a[0]);
  const at = (i: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9) => blend(a[i], b[i], t);

  const sun = minute >= SUNRISE && minute < SUNSET;
  // How far through its own half of the day the sun or the moon is.
  const gone = sun
    ? (minute - SUNRISE) / (SUNSET - SUNRISE)
    : ((minute - SUNSET + DAY) % DAY) / (DAY - SUNSET + SUNRISE);
  const height = Math.sin(Math.PI * gone);
  // A low sun is orange, a high one nearly white.
  const color = sun ? blend('#ffa24a', '#fff7d6', Math.min(1, height * 1.4)) : '#fdeecb';
  const meadow = channels(at(8)).join(',');
  const top = at(1);
  return {
    top,
    bottom: at(2),
    woods: [at(3), at(4)],
    land: [at(5), at(6), at(7)],
    meadow,
    clouds: at(9),
    stars: a[10] + (b[10] - a[10]) * t,
    body: {
      sun,
      across: 0.12 + 0.76 * gone,
      height,
      color,
      glow: sun ? color : '#ffe6c8',
    },
    night: a[10] + (b[10] - a[10]) * t > 0.5,
    lightText: brightness(top) < 0.5,
  };
}

/** The minute of the day on the phone's clock. */
export function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}
