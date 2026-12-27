/**
 * MA3-322 (V6-2): paints the forest with Skia. Marked as worklets: it runs on the screen's own
 * thread, so the trees keep turning under the finger however busy the app is.
 */
import {
  BlendMode,
  ClipOp,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  VertexMode,
  type SkCanvas,
  type SkImage,
  type SkPaint,
  type SkPoint,
  type SkRect,
  type SkRSXform,
} from '@shopify/react-native-skia';

import { horizonY, project, type View } from './camera';
import { frame, type Scene } from './frame';
import type { Foot, Season } from './model';
import { CELL, COLUMNS, SPRITE } from './sheet';
import type { Sky } from './sky';

export type Look = { sky: Sky; stars: { x: number; y: number; r: number }[] };

/** The painted pictures: the sheet of sprites, the bark and the meadow ground. */
export type Art = { sheet: SkImage; bark: SkImage; ground: SkImage };

/** Tree units that one length of the bark picture, and one of the ground picture, cover. */
const BARK_SPAN = 4.5;
const GROUND_SPAN = 5;
/** The meadow is laid as squares of this side, this many each way. */
const TILE = 2.5;
const TILES = 20;

function repeated(image: SkImage) {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    image.makeShaderOptions(TileMode.Repeat, TileMode.Repeat, FilterMode.Linear, MipmapMode.None),
  );
  return paint;
}

function fill(canvas: SkCanvas, width: number, top: number, bottom: number, colors: string[]) {
  'worklet';
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: top },
      { x: 0, y: Math.max(bottom, top + 1) },
      colors.map((c) => Skia.Color(c)),
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, top, width, Math.max(bottom - top, 0)), paint);
}

/** A soft bank of cloud: a few pale round puffs. */
function cloud(canvas: SkCanvas, x: number, y: number, size: number, color: string) {
  'worklet';
  const puffs = [
    [-1.1, 0.15, 0.7],
    [-0.35, -0.2, 0.95],
    [0.45, -0.05, 0.85],
    [1.2, 0.2, 0.6],
  ];
  for (let i = 0; i < puffs.length; i++) {
    const [dx, dy, r] = puffs[i];
    const paint = Skia.Paint();
    const centre = { x: x + dx * size, y: y + dy * size };
    const tint = Skia.Color(color);
    const clear = Skia.Color(color);
    tint[3] = 0.42;
    clear[3] = 0;
    paint.setShader(
      Skia.Shader.MakeRadialGradient(centre, r * size, [tint, clear], null, TileMode.Clamp),
    );
    canvas.drawCircle(centre.x, centre.y, r * size, paint);
  }
}

function heavens(canvas: SkCanvas, view: View, angle: number, look: Look) {
  'worklet';
  const width = view.cx * 2;
  const height = view.cy / 0.46;
  const horizon = Math.max(0, Math.min(height, horizonY(view)));
  const { sky } = look;
  fill(canvas, width, 0, horizon, [sky.top, sky.bottom]);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  // Stars and clouds slide as the eye turns, which is what says it is turning.
  const wrap = (x: number) => (((x - angle * 220) % (width * 2)) + width * 2) % (width * 2);
  if (sky.stars > 0) {
    paint.setColor(Skia.Color('#fff0e1'));
    paint.setAlphaf(0.75 * sky.stars);
    for (let i = 0; i < look.stars.length; i++) {
      const star = look.stars[i];
      canvas.drawCircle(wrap(star.x * width * 2), star.y * horizon, star.r, paint);
    }
  }
  // The sun or the moon keeps its place for the hour, only leaning a little as the eye turns, so
  // it is never turned out of sight.
  const { body } = sky;
  const bodyX = width * (body.across - 0.07 * Math.sin(angle));
  const bodyY = horizon * (0.94 - 0.58 * body.height);
  const reach = body.sun ? 130 : 90;
  const inner = Skia.Color(body.glow);
  const outer = Skia.Color(body.glow);
  inner[3] = body.sun ? 0.75 : 0.35;
  outer[3] = 0;
  const halo = Skia.Paint();
  halo.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: bodyX, y: bodyY },
      reach,
      [inner, outer],
      null,
      TileMode.Clamp,
    ),
  );
  canvas.drawCircle(bodyX, bodyY, reach, halo);
  paint.setColor(Skia.Color(body.color));
  canvas.drawCircle(bodyX, bodyY, body.sun ? 25 : 21, paint);
  if (!body.sun) {
    paint.setColor(Skia.Color('rgba(190,160,150,0.28)'));
    canvas.drawCircle(bodyX - 6, bodyY - 4, 6, paint);
    canvas.drawCircle(bodyX + 7, bodyY + 6, 4, paint);
    canvas.drawCircle(bodyX + 2, bodyY - 10, 2.5, paint);
  }
  // By night the clouds are only a faint veil.
  if (sky.stars < 0.5) {
    cloud(canvas, wrap(width * 0.25), horizon * 0.52, 34, sky.clouds);
    cloud(canvas, wrap(width * 0.95), horizon * 0.34, 27, sky.clouds);
    cloud(canvas, wrap(width * 1.6), horizon * 0.62, 40, sky.clouds);
  }
  // Two lines of far woods, the nearer one darker.
  const far = sky.woods;
  for (let line = 0; line < 2; line++) {
    const step = 26 + line * 8;
    const span = width * 2;
    const slide = (((angle * (260 + line * 90)) % span) + span) % span;
    const path = Skia.PathBuilder.Make().moveTo(0, horizon + 2);
    for (let i = -1; i * step <= width + step; i++) {
      // The same crowns come round again once the eye has turned all the way.
      const n = (((i + Math.floor(slide / step)) % 97) + 97) % 97;
      const x = i * step - (slide % step);
      const tall = 14 + ((n * 37 + line * 11) % 29) - line * 6;
      path.quadTo(x + step * 0.1, horizon - tall * 1.25, x + step * 0.5, horizon - tall);
      path.quadTo(x + step * 0.95, horizon - tall * 0.9, x + step, horizon - tall * 0.45);
    }
    paint.setColor(Skia.Color(far[line]));
    canvas.drawPath(
      path
        .lineTo(width + step, horizon + 2)
        .close()
        .detach(),
      paint,
    );
  }
  fill(canvas, width, horizon, height, sky.land);
}

/** The meadow, laid flat and seen in perspective, fading out with distance. */
function ground(canvas: SkCanvas, view: View, image: SkImage, meadow: string) {
  'worklet';
  // Centred ahead of the eye, and snapped so that the pattern stays still on the ground.
  const midX = Math.round((view.x + view.sin * 16) / TILE) * TILE;
  const midZ = Math.round((view.z + view.cos * 16) / TILE) * TILE;
  const reach = (TILES / 2) * TILE;
  const px = image.width() / GROUND_SPAN;
  const points: (SkPoint | null)[] = [];
  const faded: number[] = [];
  for (let row = 0; row <= TILES; row++) {
    for (let col = 0; col <= TILES; col++) {
      const x = midX - reach + col * TILE;
      const z = midZ - reach + row * TILE;
      const p = project(view, { x, y: 0, z });
      points.push(p ? { x: p.x, y: p.y } : null);
      const away = Math.hypot(x - midX, z - midZ) / reach;
      faded.push(Math.round(Math.max(0, Math.min(1, (1 - away) * 2.2)) * 8) / 8);
    }
  }
  const places: SkPoint[] = [];
  const texture: SkPoint[] = [];
  const colors: ReturnType<typeof Skia.Color>[] = [];
  const shades: ReturnType<typeof Skia.Color>[] = [];
  const shade = (alpha: number) => (shades[alpha * 8] ??= Skia.Color(`rgba(${meadow},${alpha})`));
  const corners = [0, 1, TILES + 2, 0, TILES + 2, TILES + 1];
  for (let row = 0; row < TILES; row++) {
    for (let col = 0; col < TILES; col++) {
      const first = row * (TILES + 1) + col;
      for (let t = 0; t < 6; t += 3) {
        const a = first + corners[t];
        const b = first + corners[t + 1];
        const c = first + corners[t + 2];
        if (!points[a] || !points[b] || !points[c] || faded[a] + faded[b] + faded[c] === 0) {
          continue;
        }
        for (const i of [a, b, c]) {
          places.push(points[i]!);
          texture.push({
            x: (midX - reach + (i % (TILES + 1)) * TILE) * px,
            y: (midZ - reach + Math.floor(i / (TILES + 1)) * TILE) * px,
          });
          colors.push(shade(faded[i]));
        }
      }
    }
  }
  if (places.length === 0) return;
  canvas.drawVertices(
    Skia.MakeVertices(VertexMode.Triangles, places, texture, colors),
    BlendMode.Modulate,
    repeated(image),
  );
}

/** The soft shade a tree casts about its trunk. */
function shadeUnder(canvas: SkCanvas, view: View, foot: Foot) {
  'worklet';
  const p = project(view, { x: foot.x, y: 0, z: foot.z });
  if (!p) return;
  const radius = foot.r * p.k;
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: 0, y: 0 },
      radius,
      [Skia.Color('rgba(8,6,4,0.55)'), Skia.Color('rgba(8,6,4,0)')],
      null,
      TileMode.Clamp,
    ),
  );
  canvas.save();
  canvas.translate(p.x, p.y);
  // Flattened as the ground is seen: the more from above, the rounder.
  canvas.scale(1, Math.max(0.16, Math.min(1, view.sinPitch * 1.6)));
  canvas.drawCircle(0, 0, radius, paint);
  canvas.restore();
}

/** A green stalk with a knot where it grows out of the wood. */
function stalk(
  canvas: SkCanvas,
  item: { x: number; y: number; x2: number; y2: number; width: number },
  line: SkPaint,
  fog: number,
) {
  'worklet';
  const { x, y, x2, y2 } = item;
  const width = Math.max(1.4, item.width);
  const path = Skia.PathBuilder.Make()
    .moveTo(x, y)
    .quadTo(x2, y + (y2 - y) * 0.25, x2, y2)
    .detach();
  line.setColor(Skia.Color('#556331'));
  line.setAlphaf(fog);
  line.setStrokeWidth(width * 0.75);
  canvas.drawPath(path, line);
  // Thicker where it leaves the wood.
  line.setColor(Skia.Color('#4d3a27'));
  line.setAlphaf(fog);
  line.setStrokeWidth(width * 1.25);
  canvas.drawLine(x, y, x + (x2 - x) * 0.05, y + Math.min((y2 - y) * 0.12, width * 1.5), line);
}

export function paintWorld(
  canvas: SkCanvas,
  view: View,
  angle: number,
  scene: Scene,
  art: Art,
  photos: readonly (SkImage | null)[],
  look: Look,
  grow: number,
) {
  'worklet';
  const { sheet } = art;
  heavens(canvas, view, angle, look);
  ground(canvas, view, art.ground, look.sky.meadow);
  for (let i = 0; i < scene.feet.length; i++) shadeUnder(canvas, view, scene.feet[i]);

  const smooth = Skia.Paint();
  smooth.setAntiAlias(true);
  const line = Skia.Paint();
  line.setAntiAlias(true);
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeCap(StrokeCap.Round);
  // The edge of a photo leaf.
  const rim = Skia.Paint();
  rim.setAntiAlias(true);
  rim.setStyle(PaintStyle.Stroke);
  rim.setColor(Skia.Color('#8fbb63'));
  rim.setStrokeWidth(3);
  const barkPaint = repeated(art.bark);
  const barkWide = art.bark.width();
  const barkLong = art.bark.height() / BARK_SPAN;
  // Lengths of wood that follow one another in the list are drawn at once.
  let woodPlaces: SkPoint[] = [];
  let woodBark: SkPoint[] = [];
  const timber = () => {
    if (woodPlaces.length === 0) return;
    canvas.drawVertices(
      Skia.MakeVertices(VertexMode.Triangles, woodPlaces, woodBark),
      BlendMode.SrcOver,
      barkPaint,
    );
    woodPlaces = [];
    woodBark = [];
  };

  const cells: SkRect[] = [];
  let sources: SkRect[] = [];
  let places: SkRSXform[] = [];
  const flush = () => {
    if (sources.length === 0) return;
    canvas.drawAtlas(sheet, sources, places, smooth);
    sources = [];
    places = [];
  };

  const list = frame(view, scene, grow);
  let fog = 1;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    // Farther things are fainter, in steps so that they can still be drawn together.
    const next = Math.round(Math.max(0.35, Math.min(1, 1.25 - (item.depth - 20) / 90)) * 8) / 8;
    if (next !== fog) {
      flush();
      timber();
      fog = next;
      smooth.setAlphaf(fog);
      barkPaint.setAlphaf(fog);
    }
    if (item.kind !== 1) timber();
    if (item.kind === 0) {
      let cell = cells[item.cell];
      if (!cell) {
        cell = Skia.XYWHRect(
          (item.cell % COLUMNS) * CELL,
          Math.floor(item.cell / COLUMNS) * CELL,
          CELL,
          CELL,
        );
        cells[item.cell] = cell;
      }
      const scale = (item.half * 2) / CELL;
      const cos = scale * Math.cos(item.turn);
      const sin = scale * Math.sin(item.turn);
      const mid = CELL / 2;
      sources.push(cell);
      places.push(
        Skia.RSXform(cos, sin, item.x - cos * mid + sin * mid, item.y - sin * mid - cos * mid),
      );
    } else if (item.kind === 1) {
      flush();
      const dx = item.x2 - item.x;
      const dy = item.y2 - item.y;
      const long = Math.hypot(dx, dy) || 1;
      // Across the wood, turned so that the lit side of the bark is towards the upper left.
      let nx = -dy / long;
      let ny = dx / long;
      if (nx + ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      // A little past each end, so a bend has no gap.
      const overX = (dx / long) * item.width2 * 0.2;
      const overY = (dy / long) * item.width2 * 0.2;
      const a = item.width / 2;
      const b = item.width2 / 2;
      const left = { x: item.x - overX + nx * a, y: item.y - overY + ny * a };
      const right = { x: item.x - overX - nx * a, y: item.y - overY - ny * a };
      const farLeft = { x: item.x2 + overX + nx * b, y: item.y2 + overY + ny * b };
      const farRight = { x: item.x2 + overX - nx * b, y: item.y2 + overY - ny * b };
      const v = item.v * barkLong;
      const v2 = item.v2 * barkLong;
      woodPlaces.push(left, right, farRight, left, farRight, farLeft);
      woodBark.push(
        { x: 0, y: v },
        { x: barkWide - 1, y: v },
        { x: barkWide - 1, y: v2 },
        { x: 0, y: v },
        { x: barkWide - 1, y: v2 },
        { x: 0, y: v2 },
      );
    } else if (item.kind === 3) {
      flush();
      stalk(canvas, item, line, fog);
    } else {
      flush();
      // A photo in the shape of a leaf: pointed at both ends, with its stalk and middle vein.
      const { x, y, half } = item;
      const tall = half * 1.25;
      const wide = half * 1.7;
      const leaf = Skia.PathBuilder.Make()
        .moveTo(x, y - tall)
        .quadTo(x + wide, y - half * 0.15, x, y + tall)
        .quadTo(x - wide, y - half * 0.15, x, y - tall)
        .close()
        .detach();
      smooth.setColor(Skia.Color('#6f9a4c'));
      smooth.setAlphaf(fog);
      canvas.drawPath(leaf, smooth);
      const photo = photos[item.image];
      if (photo) {
        const side = Math.min(photo.width(), photo.height());
        canvas.save();
        canvas.clipPath(leaf, ClipOp.Intersect, true);
        canvas.drawImageRect(
          photo,
          Skia.XYWHRect((photo.width() - side) / 2, (photo.height() - side) / 2, side, side),
          Skia.XYWHRect(x - tall, y - tall, tall * 2, tall * 2),
          smooth,
        );
        canvas.restore();
      }
      rim.setAlphaf(fog);
      canvas.drawPath(leaf, rim);
    }
  }
  flush();
  timber();
}

/**
 * What falls in this season (petals, leaves or snow), and at night fireflies. `time` is in
 * milliseconds.
 */
export function paintAir(
  canvas: SkCanvas,
  width: number,
  height: number,
  time: number,
  sheet: SkImage,
  look: Look,
  season: Season,
) {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const falls =
    season === 'winter' ? SPRITE.snow : season === 'autumn' ? SPRITE.fallLeaf : SPRITE.petal;
  const source = Skia.XYWHRect(
    (falls % COLUMNS) * CELL,
    Math.floor(falls / COLUMNS) * CELL,
    CELL,
    CELL,
  );
  // Snow is slow and there is more of it.
  const slow = season === 'winter' ? 1.6 : 1;
  for (let i = 0; i < (season === 'winter' ? 34 : 18); i++) {
    const fall = (time / ((38 + (i % 5) * 9) * slow) + i * 97) % (height + 40);
    const x = ((i * 137) % width) + Math.sin(time / 900 + i) * 22;
    const size = (12 + (i % 4) * 2) * (season === 'winter' ? 0.55 : 1);
    canvas.save();
    canvas.translate(x, fall - 20);
    canvas.rotate((time / 14 + i * 40) % 360, 0, 0);
    canvas.drawImageRect(sheet, source, Skia.XYWHRect(-size / 2, -size / 2, size, size), paint);
    canvas.restore();
  }
  // No fireflies in the cold.
  if (!look.sky.night || season === 'winter') return;
  paint.setColor(Skia.Color('#ffe9a8'));
  for (let i = 0; i < 16; i++) {
    paint.setAlphaf(0.35 + 0.5 * Math.abs(Math.sin(time / 700 + i)));
    canvas.drawCircle(
      ((i * 211) % width) + Math.sin(time / 1500 + i) * 18,
      height * 0.45 + ((i * 89) % (height * 0.4)) + Math.cos(time / 1100 + i) * 14,
      1.8,
      paint,
    );
  }
}
