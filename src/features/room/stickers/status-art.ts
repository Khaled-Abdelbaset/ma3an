/**
 * The drawing of the status stickers (our own work): every friend and thing as plain SVG paths.
 * Colours are fixed, not the theme's: a sticker carries its own white edge and reads on light
 * and dark alike.
 */
import type { Eyes, Friend, Item, Mouth, PropKind, Tone } from './status-catalog';

export type Shape = { d: string; fill?: string; stroke?: string; width?: number };

/** Shapes drawn together, placed with an SVG transform. `scale` keeps the white edge even. */
export type Layer = { transform: string; scale: number; shapes: Shape[] };

const INK = '#4A2C3A';
const WHITE = '#FFFFFF';

const TONES: Record<Tone, [fill: string, shade: string]> = {
  peach: ['#FFC2A8', '#E58F6E'],
  lilac: ['#D9C4F5', '#A98BD9'],
  butter: ['#FFE08A', '#E0AE3C'],
  sky: ['#BBDDF7', '#7FAFDB'],
  coral: ['#FF9C94', '#DD655F'],
  mint: ['#BDE8CC', '#79BE93'],
};

const RED = '#F25C7A';
const RED_DARK = '#C93A5B';
const YELLOW = '#FFCB47';
const YELLOW_DARK = '#D99A12';
const BLUE = '#6FB6EE';
const BLUE_DARK = '#3D83BF';
const GREEN = '#6DBE7C';
const BROWN = '#B9805A';
const BROWN_DARK = '#8A5A3B';
const GREY = '#C9CEDA';
const GREY_DARK = '#8D94A8';
const PURPLE = '#9B86D8';

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const oval = (x: number, y: number, rx: number, ry: number) =>
  `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}` +
  `h${2 * r - w}q${-r} 0 ${-r} ${-r}v${2 * r - h}q0 ${-r} ${r} ${-r}Z`;

const fill = (d: string, color: string, edge?: string): Shape => ({
  d,
  fill: color,
  ...(edge ? { stroke: edge, width: 1 } : {}),
});

const line = (d: string, color = INK, width = 2.6): Shape => ({ d, stroke: color, width });

/** A heart about 24 wide, centred on 0 0. */
const HEART = 'M0 10C-7 5-12 0-12-5a6.4 6.4 0 0 1 12-3a6.4 6.4 0 0 1 12 3C12 0 7 5 0 10Z';

/** Each thing around 24 units wide, centred on 0 0. */
const PROPS: Record<PropKind, Shape[]> = {
  heart: [fill(HEART, RED, RED_DARK), line('M-8-5q1-3 4-3', WHITE, 1.6)],
  flower: [
    line('M0 2q2 8-1 17', GREEN, 2.4),
    fill('M0 12q8-6 11-1q-6 6-11 1Z', GREEN),
    ...[0, 72, 144, 216, 288].map((a) =>
      fill(
        circle(
          Math.round(Math.sin((a * Math.PI) / 180) * 6),
          -4 - Math.round(Math.cos((a * Math.PI) / 180) * 6),
          5,
        ),
        RED,
        RED_DARK,
      ),
    ),
    fill(circle(0, -4, 4), YELLOW),
  ],
  envelope: [
    fill(box(-13, -9, 26, 18, 2), WHITE, GREY_DARK),
    line('M-13-8L0 2L13-8', GREY_DARK, 1.2),
    fill('M0 8c-4-3-6-4-6-7a3 3 0 0 1 6-1a3 3 0 0 1 6 1c0 3-2 4-6 7Z', RED),
  ],
  thought: [
    fill(oval(0, 0, 17, 13), WHITE, GREY_DARK),
    fill(circle(-13, 15, 3.5), WHITE, GREY_DARK),
    fill(circle(-18, 22, 2), WHITE, GREY_DARK),
  ],
  sun: [
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const [s, c] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      const at = (r: number) => `${(s * r).toFixed(1)} ${(-c * r).toFixed(1)}`;
      return line(`M${at(10)}L${at(13)}`, YELLOW_DARK);
    }),
    fill(circle(0, 0, 8), YELLOW, YELLOW_DARK),
  ],
  confetti: [
    fill(box(-13, -6, 4, 4, 1), RED),
    fill(box(9, -9, 4, 4, 1), BLUE),
    fill(box(-3, -12, 3, 5, 1), GREEN),
    fill(box(12, 2, 3, 5, 1), YELLOW_DARK),
    fill(box(-14, 5, 5, 3, 1), PURPLE),
    fill(circle(3, -6, 1.6), YELLOW_DARK),
  ],
  balloon: [
    line('M0 8q-5 8 0 18', GREY_DARK, 1.2),
    fill(oval(0, -4, 10, 12), RED, RED_DARK),
    fill('M0 7l-3 4h6Z', RED_DARK),
    line('M-6-8q2-4 5-5', WHITE, 1.6),
  ],
  note: [line('M3 6v-16q6 1 7 7', PURPLE, 2.6), fill(oval(-1, 6, 5, 4), PURPLE)],
  cloud: [
    fill('M-13 8a7 7 0 0 1-1-13a9 9 0 0 1 15-4a8 8 0 0 1 11 6a6 6 0 0 1-1 11Z', GREY, GREY_DARK),
  ],
  drop: [fill('M0-9C4-3 7 1 7 4a7 7 0 0 1-14 0C-7 1-4-3 0-9Z', BLUE, BLUE_DARK)],
  bolt: [fill('M2-12L-7 2h6l-3 11L8-3H2l4-9Z', YELLOW, YELLOW_DARK)],
  puff: [
    fill(circle(-5, 2, 5), WHITE, GREY_DARK),
    fill(circle(3, -3, 6), WHITE, GREY_DARK),
    fill(circle(6, 4, 4), WHITE, GREY_DARK),
  ],
  hourglass: [
    fill('M-8-11h16c0 6-5 8-5 11s5 5 5 11h-16c0-6 5-8 5-11s-5-5-5-11Z', WHITE, GREY_DARK),
    fill('M-4-5h8l-4 4Z', YELLOW),
    fill('M-6 10q6-9 12 0Z', YELLOW),
    line('M-10-12h20M-10 12h20', BROWN, 3),
  ],
  clock: [
    fill(circle(0, 0, 12), WHITE, RED_DARK),
    line('M0-7v7l5 3', INK, 2),
    line('M-11-9l4-4M11-9l-4-4', RED, 3),
  ],
  phone: [
    fill(box(-9, -13, 18, 26, 4), PURPLE, INK),
    fill(box(-6, -9, 12, 17, 1), WHITE),
    fill('M0 4c-3-2-5-4-5-6a2.6 2.6 0 0 1 5-1a2.6 2.6 0 0 1 5 1c0 2-2 4-5 6Z', RED),
  ],
  mug: [
    line('M7-3q7-1 6 5t-7 5', BLUE_DARK, 3),
    fill('M-10-7h18v13q0 5-5 5h-8q-5 0-5-5Z', BLUE, BLUE_DARK),
    fill(oval(-1, -7, 9, 2.4), BROWN_DARK),
    fill('M-1 5c-3-2-4-3-4-5a2 2 0 0 1 4-1a2 2 0 0 1 4 1c0 2-1 3-4 5Z', WHITE),
  ],
  laptop: [
    fill(box(-13, -10, 26, 17, 2), GREY, GREY_DARK),
    fill('M0 2c-3-2-5-4-5-6a2.6 2.6 0 0 1 5-1a2.6 2.6 0 0 1 5 1c0 2-2 4-5 6Z', RED),
    fill(box(-17, 7, 34, 4, 2), GREY_DARK),
  ],
  briefcase: [
    line('M-5-7v-4h10v4', BROWN_DARK, 2.6),
    fill(box(-13, -7, 26, 18, 3), BROWN, BROWN_DARK),
    line('M-13 0h26', BROWN_DARK, 1.4),
    fill(box(-3, -3, 6, 6, 1), YELLOW),
  ],
  papers: [
    fill(box(-10, -8, 18, 20, 1), WHITE, GREY_DARK),
    fill(box(-6, -12, 18, 20, 1), WHITE, GREY_DARK),
    line('M-2-7h10M-2-3h10M-2 1h6', GREY_DARK, 1.2),
  ],
  book: [
    fill('M0-7q-7-4-15-1v16q8-3 15 1q7-4 15-1v-16q-8-3-15 1Z', WHITE, BLUE_DARK),
    line('M0-7v16', BLUE_DARK, 1.4),
    line('M-11-3h7M-11 1h7M4-3h7M4 1h7', GREY_DARK, 1),
    line('M-15 11q8-3 15 1q7-4 15-1', BLUE, 3),
  ],
  pencil: [
    fill('M5-13l6 5L-4 9l-8 4l2-9Z', YELLOW, YELLOW_DARK),
    fill('M-10 4l6 5l-8 4Z', BROWN),
    fill('M5-13l6 5l3-3q1-2-1-4l-2-1q-2-1-3 0Z', RED),
  ],
  bulb: [
    line('M-14-4h-4M14-4h4M-10-14l-3-3M10-14l3-3', YELLOW_DARK, 2),
    fill('M-5 6c0-4-5-5-5-11a10 10 0 0 1 20 0c0 6-5 7-5 11Z', YELLOW, YELLOW_DARK),
    fill(box(-5, 6, 10, 6, 2), GREY, GREY_DARK),
  ],
  star: [fill('M0-11L3-4l8 1l-6 5l2 8L0 6l-7 4l2-8l-6-5l8-1Z', YELLOW, YELLOW_DARK)],
  moon: [fill('M4-12A12 12 0 1 0 12 7A10 10 0 0 1 4-12Z', YELLOW, YELLOW_DARK)],
  zed: [line('M-6-7h12L-6 7h12', PURPLE, 3)],
  blanket: [
    fill('M-15-2q7-4 15 0t15 0l2 9q-17 5-34 0Z', PURPLE, INK),
    line('M-15 1q7-3 15 0t15 0', WHITE, 1.2),
  ],
};

/** Both eyes, for a friend of half-width 36 centred on 0 0. */
const EYES: Record<Eyes, Shape[]> = {
  dot: [-13, 13].flatMap((x) => [
    fill(circle(x, -4, 4), INK),
    fill(circle(x - 1.4, -5.6, 1.4), WHITE),
  ]),
  wide: [-13, 13].flatMap((x) => [
    fill(circle(x, -4, 6), INK),
    fill(circle(x - 1.8, -6.4, 2.4), WHITE),
    fill(circle(x + 2, -1.6, 1), WHITE),
  ]),
  happy: [line('M-18-3q5-7 10 0M8-3q5-7 10 0')],
  closed: [line('M-18-5q5 6 10 0M8-5q5 6 10 0')],
  sad: [
    line('M-19-10l9-4M19-10l-9-4', INK, 2),
    fill(circle(-13, -2, 3.6), INK),
    fill(circle(13, -2, 3.6), INK),
  ],
  angry: [
    line('M-19-13l11 5M19-13l-11 5'),
    fill(circle(-12, -2, 3.6), INK),
    fill(circle(12, -2, 3.6), INK),
  ],
  heart: [
    fill('M-13 2c-5-3-7-5-7-8a3.6 3.6 0 0 1 7-1.6a3.6 3.6 0 0 1 7 1.6c0 3-2 5-7 8Z', RED_DARK),
    fill('M13 2c-5-3-7-5-7-8a3.6 3.6 0 0 1 7-1.6a3.6 3.6 0 0 1 7 1.6c0 3-2 5-7 8Z', RED_DARK),
  ],
  wink: [
    fill(circle(-13, -4, 4), INK),
    fill(circle(-14.4, -5.6, 1.4), WHITE),
    line('M8-3q5-7 10 0'),
  ],
};

const MOUTHS: Record<Mouth, Shape[]> = {
  smile: [line('M-6 7q6 6 12 0')],
  grin: [fill('M-9 6h18q-1 11-9 11T-9 6Z', INK), fill('M-4 14q4-3 8 0q-4 4-8 0Z', RED)],
  frown: [line('M-6 13q6-6 12 0')],
  oh: [fill(oval(0, 11, 4, 5), INK)],
  flat: [line('M-6 10h12')],
  kiss: [line('M-2 6q6 2 0 5q6 3 0 5', RED_DARK)],
  wavy: [line('M-9 11q3-4 6 0t6 0t6 0', INK, 2.2)],
};

/** Our friends: a soft round body with a little two-leaf sprout, which is ours alone. */
const BODY = 'M0-32C23-32 36-15 36 5C36 25 21 33 0 33S-36 25-36 5C-36-15-23-32 0-32Z';

const ARMS = {
  out: [oval(-37, 8, 8, 5.5), oval(37, 8, 8, 5.5)],
  up: [oval(-34, -14, 5.5, 9), oval(34, -14, 5.5, 9)],
  hold: [oval(-22, 24, 9, 6), oval(22, 24, 9, 6)],
};

function friendLayers(friend: Friend): Layer[] {
  const scale = friend.r / 36;
  const transform =
    `translate(${friend.x} ${friend.y}) rotate(${friend.tilt ?? 0}) ` + `scale(${scale})`;
  const [body, shade] = TONES[friend.tone];
  const sprout: Shape[] = [
    line('M0-31v-8', GREEN, 3),
    fill('M0-37q-12 1-13-9q12-2 13 9Z', GREEN),
    fill('M0-37q12 1 13-9q-12-2-13 9Z', GREEN),
  ];
  const arms = friend.arms ? ARMS[friend.arms].map((d) => fill(d, body, shade)) : [];
  const layers: Layer[] = [
    {
      transform,
      scale,
      shapes: [
        ...sprout,
        ...(friend.arms === 'hold' ? [] : arms),
        fill(BODY, body, shade),
        fill(oval(-23, 6, 6, 3.6), '#FF7F95'),
        fill(oval(23, 6, 6, 3.6), '#FF7F95'),
        ...EYES[friend.eyes],
        ...MOUTHS[friend.mouth],
        ...(friend.tears
          ? [-20, 20].map((x) => fill(`M${x} 2q5 8 0 11q-5-3 0-11Z`, BLUE, BLUE_DARK))
          : []),
      ],
    },
  ];
  // Holding arms go over the body, around whatever is in front of it.
  if (friend.arms === 'hold') layers.push({ transform, scale, shapes: arms });
  return layers;
}

export function itemLayer([kind, x, y, size = 1]: Item): Layer {
  return { transform: `translate(${x} ${y}) scale(${size})`, scale: size, shapes: PROPS[kind] };
}

/** Back to front: the bodies, then the things in front of them, then holding arms. */
export function sceneLayers(friends: readonly Friend[], props: readonly Item[] = []): Layer[] {
  const drawn = friends.map(friendLayers);
  return [
    ...drawn.map((layers) => layers[0]),
    ...props.map(itemLayer),
    ...drawn.flatMap((layers) => layers.slice(1)),
  ];
}
