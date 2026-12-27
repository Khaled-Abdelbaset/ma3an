/**
 * MA3-322 (V6-2): paints the forest with Skia. Marked as worklets: it runs on the screen's own
 * thread, so the trees keep turning under the finger however busy the app is.
 */
import {
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkPaint,
  type SkRect,
  type SkRSXform,
} from '@shopify/react-native-skia';

import { horizonY, type View } from './camera';
import { frame, type Scene } from './frame';
import type { Season } from './model';
import { CELL, COLUMNS, SPRITE } from './sheet';

export type Look = { dark: boolean; stars: { x: number; y: number; r: number }[] };

/** Bark: the base, then a shadow and two lights running along it (colour, width, offset). */
const BARK: readonly (readonly [string, number, number])[] = [
  ['#5f3a2d', 1, 0],
  ['#452a24', 0.34, -0.27],
  ['#855843', 0.3, 0.17],
  ['#a87654', 0.08, 0.24],
];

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

function sky(canvas: SkCanvas, view: View, angle: number, look: Look) {
  'worklet';
  const width = view.cx * 2;
  const height = view.cy / 0.46;
  const horizon = Math.max(0, Math.min(height, horizonY(view)));
  fill(canvas, width, 0, horizon, look.dark ? ['#140c1f', '#4a2246'] : ['#cfe0f5', '#fbe3e0']);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  // Stars and the moon slide as the eye turns, which is what says it is turning.
  const wrap = (x: number) => (((x - angle * 220) % (width * 2)) + width * 2) % (width * 2);
  if (look.dark) {
    paint.setColor(Skia.Color('rgba(255,240,225,0.75)'));
    for (let i = 0; i < look.stars.length; i++) {
      const star = look.stars[i];
      canvas.drawCircle(wrap(star.x * width * 2), star.y * horizon, star.r, paint);
    }
  }
  paint.setColor(Skia.Color(look.dark ? '#fdeecb' : '#fff6d8'));
  canvas.drawCircle(wrap(width * 0.8), horizon * 0.3, 22, paint);
  fill(
    canvas,
    width,
    horizon,
    height,
    look.dark ? ['#35223c', '#263322', '#111a10'] : ['#e9cdd0', '#a9c089', '#7d9a63'],
  );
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
  line.setColor(Skia.Color('#6d7f3c'));
  line.setAlphaf(fog);
  line.setStrokeWidth(width);
  canvas.drawPath(path, line);
  line.setStrokeWidth(width * 1.9);
  canvas.drawLine(x, y, x, y + 0.01, line);
}

export function paintWorld(
  canvas: SkCanvas,
  view: View,
  angle: number,
  scene: Scene,
  sheet: SkImage,
  photos: readonly (SkImage | null)[],
  look: Look,
  grow: number,
) {
  'worklet';
  sky(canvas, view, angle, look);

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
  const bark = BARK.map(([color]) => Skia.Color(color));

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
      fog = next;
      smooth.setAlphaf(fog);
    }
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
      for (let pass = 0; pass < BARK.length; pass++) {
        const [, part, offset] = BARK[pass];
        line.setColor(bark[pass]);
        line.setAlphaf(fog);
        line.setStrokeWidth(item.width * part);
        const dx = item.width * offset;
        canvas.drawLine(item.x + dx, item.y, item.x2 + dx, item.y2, line);
      }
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
    season === 'winter' ? SPRITE.snow : season === 'autumn' ? SPRITE.autumn : SPRITE.petal;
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
    const size = 12 + (i % 4) * 2;
    canvas.save();
    canvas.translate(x, fall - 20);
    canvas.rotate((time / 14 + i * 40) % 360, 0, 0);
    canvas.drawImageRect(sheet, source, Skia.XYWHRect(-size / 2, -size / 2, size, size), paint);
    canvas.restore();
  }
  // No fireflies in the cold.
  if (!look.dark || season === 'winter') return;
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
