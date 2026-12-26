/**
 * The cells of assets/memories/forest-sprites.png, drawn by scripts/memory-forest/sprites.html.
 * The two files must agree on this order.
 */
export const CELL = 96;
export const COLUMNS = 8;

export const SPRITE = {
  /** 0..8, deep to pale. */
  blossom: 0,
  /** 9..17, the same shades seen at an angle. */
  blossomTurned: 9,
  /** 18..21, dark to light. */
  leaf: 18,
  /** A memory: a fresh leaf. */
  memory: 22,
  today: 23,
  bud: 24,
  heart: 25,
  sealed: 26,
  letter: 27,
  grass: 28,
  daisy: 29,
  petal: 30,
  glow: 31,
  /** 32..34: amber, orange, red. */
  autumn: 32,
  snow: 35,
} as const;
