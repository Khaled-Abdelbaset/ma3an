/**
 * The pure rules of the shared board (MA3-322). A stroke is a list of x,y pairs on a fixed
 * BOARD_WIDTH x BOARD_HEIGHT board, so two phones of different sizes show the same drawing. The
 * board is a picture, so it is never mirrored in right-to-left.
 */
export const BOARD_WIDTH = 1000;
/** Tall, to fill a phone screen. Boards drawn before the redesign used the upper 1400. */
export const BOARD_HEIGHT = 1900;
/** The database's limit: 500 points. */
export const MAX_VALUES = 1000;
/** Points closer than this to the last one add nothing to the line. */
const MIN_STEP = 4;

export const PENS = ['pen', 'brush', 'marker', 'glow'] as const;
export type Pen = (typeof PENS)[number];
export type StrokeTool = Pen | 'eraser';

/** Five sizes, as line widths in board units. */
export const PEN_SIZES = [5, 9, 14, 22, 34];
export const ERASER_SIZES = [24, 44, 70, 110, 170];
/** Strokes drawn before there were sizes. */
const LEGACY_WIDTH = 10;
const PEN_FACTOR: Record<Pen, number> = { pen: 1, brush: 2, marker: 3, glow: 1 };
/** A glow reaches this many times its line's width. */
export const GLOW_SPREAD = 4;

export function widthOf(tool: StrokeTool, size: number | null): number {
  if (tool === 'eraser') return ERASER_SIZES[size ?? 2];
  return (size === null ? LEGACY_WIDTH : PEN_SIZES[size]) * PEN_FACTOR[tool];
}

export type Stroke = {
  id: string;
  authorId: string;
  color: number;
  /** Set for strokes drawn since there is a free choice of colour. */
  rgb: number | null;
  tool: StrokeTool;
  size: number | null;
  points: number[];
  createdAt: string;
  erased: boolean;
};

export type StrokeRow = {
  id: string;
  author_id: string;
  color: number;
  rgb: number | null;
  tool: string;
  size: number | null;
  points: number[] | null;
  created_at: string;
  erased_at: string | null;
};

export function fromRow(row: StrokeRow): Stroke {
  return {
    id: row.id,
    authorId: row.author_id,
    color: row.color,
    rgb: row.rgb,
    tool:
      row.tool === 'eraser' || PENS.includes(row.tool as Pen) ? (row.tool as StrokeTool) : 'pen',
    size: row.size,
    points: row.points ?? [],
    createdAt: row.created_at,
    erased: row.erased_at !== null,
  };
}

/** Oldest first: later strokes are painted on top. */
function byAge(a: Stroke, b: Stroke): number {
  return Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id);
}

/** Adds or replaces one stroke. An erased stroke never comes back, whatever order news arrives. */
export function upsert(list: Stroke[], stroke: Stroke): Stroke[] {
  const old = list.find((s) => s.id === stroke.id);
  if (old?.erased && !stroke.erased) return list;
  return [...list.filter((s) => s.id !== stroke.id), stroke].sort(byAge);
}

/**
 * Merges a freshly loaded board (live strokes only) into what is on screen, after the first load
 * and after every reconnection. `before` is what was known when the load started, `now` when it
 * ended. A stroke that arrived while loading stays; one that was known before and is no longer on
 * the server was erased while we were away.
 */
export function reconcile(before: Stroke[], now: Stroke[], fetched: Stroke[]): Stroke[] {
  const known = new Set(before.map((s) => s.id));
  const result = new Map(fetched.map((s) => [s.id, s]));
  for (const s of now) {
    if (s.erased || (!result.has(s.id) && !known.has(s.id))) result.set(s.id, s);
  }
  return [...result.values()].sort(byAge);
}

/** What to paint: the server's strokes, then mine still on their way, minus those being erased. */
export function visibleStrokes(saved: Stroke[], pending: Stroke[], hiding: string[]): Stroke[] {
  const gone = new Set(hiding);
  const stored = new Set(saved.map((s) => s.id));
  return [
    ...saved.filter((s) => !s.erased && !gone.has(s.id)),
    ...pending.filter((s) => !stored.has(s.id) && !gone.has(s.id)),
  ];
}

/** What undo removes: only my own last stroke. */
export function myLastStroke(strokes: Stroke[], userId: string): Stroke | undefined {
  return [...strokes].reverse().find((s) => s.authorId === userId);
}

/**
 * Adds a touch point to the line being drawn. A line too long for the database loses every other
 * point, which keeps its shape, instead of being cut.
 */
export function addPoint(points: number[], x: number, y: number): number[] {
  if (points.length >= 2) {
    const dx = x - points[points.length - 2];
    const dy = y - points[points.length - 1];
    if (dx * dx + dy * dy < MIN_STEP * MIN_STEP) return points;
  }
  let base = points;
  if (base.length + 2 > MAX_VALUES) base = base.filter((_, i) => Math.floor(i / 2) % 2 === 0);
  return [...base, x, y];
}

/** SVG path data. A single tap becomes a dot (with round line caps). */
export function toPath(points: number[]): string {
  if (points.length < 2) return '';
  let path = `M${points[0]} ${points[1]}`;
  if (points.length === 2) return `${path}l0.1 0`;
  for (let i = 2; i < points.length; i += 2) path += `L${points[i]} ${points[i + 1]}`;
  return path;
}

type Point = { x: number; y: number };

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const k =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length));
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
}

function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const side = (p: Point, q: Point, r: Point) =>
    Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** The segments of a line; a single point is one segment of no length. */
function segments(points: number[]): [Point, Point][] {
  const at = (i: number) => ({ x: points[i], y: points[i + 1] });
  if (points.length === 2) return [[at(0), at(0)]];
  const result: [Point, Point][] = [];
  for (let i = 0; i + 2 < points.length; i += 2) result.push([at(i), at(i + 2)]);
  return result;
}

/**
 * Would an eraser line of this width rub out any ink? One that touches nothing is not worth
 * saving, and undo must not seem to do nothing.
 */
export function touchesInk(strokes: Stroke[], eraser: number[], width: number): boolean {
  const path = segments(eraser);
  return strokes.some((s) => {
    if (s.tool === 'eraser') return false;
    const spread = s.tool === 'glow' ? GLOW_SPREAD : 1;
    const reach = (width + widthOf(s.tool, s.size) * spread) / 2;
    return segments(s.points).some(([a, b]) =>
      path.some(
        ([from, to]) =>
          crosses(from, to, a, b) ||
          distanceToSegment(a, from, to) <= reach ||
          distanceToSegment(b, from, to) <= reach ||
          distanceToSegment(from, a, b) <= reach ||
          distanceToSegment(to, a, b) <= reach,
      ),
    );
  });
}

/**
 * The outline of a brush stroke, thin where it starts and ends. Worked out from the stored points
 * only, so both phones paint the same shape. A tap is a round dot.
 */
export function brushPath(points: number[], width: number): string {
  const r = width / 2;
  if (points.length < 4) {
    const [x, y] = points;
    return `M${x - r} ${y}a${r} ${r} 0 1 0 ${width} 0a${r} ${r} 0 1 0 ${-width} 0Z`;
  }
  const count = points.length / 2;
  const along = [0];
  for (let i = 1; i < count; i++) {
    const dx = points[i * 2] - points[i * 2 - 2];
    const dy = points[i * 2 + 1] - points[i * 2 - 1];
    along.push(along[i - 1] + Math.hypot(dx, dy));
  }
  const length = along[count - 1] || 1;
  const taper = Math.min(length / 2, width * 4);
  const left: string[] = [];
  const right: string[] = [];
  const round = (n: number) => Math.round(n * 10) / 10;
  for (let i = 0; i < count; i++) {
    const before = Math.max(0, i - 1) * 2;
    const after = Math.min(count - 1, i + 1) * 2;
    const dx = points[after] - points[before];
    const dy = points[after + 1] - points[before + 1];
    const size = Math.hypot(dx, dy) || 1;
    const end = Math.min(along[i], length - along[i]);
    const half = r * (0.15 + 0.85 * Math.min(1, taper === 0 ? 1 : end / taper));
    const nx = (-dy / size) * half;
    const ny = (dx / size) * half;
    left.push(`${round(points[i * 2] + nx)} ${round(points[i * 2 + 1] + ny)}`);
    right.unshift(`${round(points[i * 2] - nx)} ${round(points[i * 2 + 1] - ny)}`);
  }
  return `M${[...left, ...right].join('L')}Z`;
}

/** The largest board that fits the space, keeping its shape. */
export function fitBoard(width: number, height: number): { width: number; height: number } {
  const scale = Math.max(0, Math.min(width / BOARD_WIDTH, height / BOARD_HEIGHT));
  return { width: BOARD_WIDTH * scale, height: BOARD_HEIGHT * scale };
}

/** A touch on the drawn board, in board units, kept inside it. */
export function toBoard(x: number, y: number, size: { width: number; height: number }): Point {
  const clamp = (value: number, max: number) => Math.round(Math.max(0, Math.min(max, value)));
  return {
    x: clamp((x / size.width) * BOARD_WIDTH, BOARD_WIDTH),
    y: clamp((y / size.height) * BOARD_HEIGHT, BOARD_HEIGHT),
  };
}
