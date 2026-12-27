// Draws the memory forest to PNG files with the app's own model and painter, on the Node build of
// Skia, so a change of look can be seen without a phone:
//   node scripts/memory-forest/preview.js <folder to write into>
// The month chips, day numbers and buttons are the screen's own views and are not drawn. The photos
// are stand-ins.
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const Module = require('module');

const ROOT = path.join(__dirname, '..', '..');
const FOREST = path.join(ROOT, 'src', 'features', 'memories', 'forest');
const out = path.resolve(process.argv[2] ?? '.');

require.extensions['.ts'] = (module, file) => {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(code, file);
};

async function main() {
  const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit');
  global.CanvasKit = await CanvasKitInit();
  const lib = path.join(ROOT, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia');
  const { JsiSkApi } = require(path.join(lib, 'web', 'JsiSkia.js'));
  const Skia = JsiSkApi(global.CanvasKit);
  const enums = {};
  for (const file of [
    'ClipOp',
    'Paint/Paint',
    'Paint/BlendMode',
    'Shader',
    'Vertices',
    'Image/Image',
  ]) {
    try {
      Object.assign(enums, require(path.join(lib, 'types', ...file.split('/')) + '.js'));
    } catch {
      // Gathered below from the index instead.
    }
  }
  const shim = { ...require(path.join(lib, 'types', 'index.js')), ...enums, Skia };
  const load = Module._load;
  Module._load = (request, ...rest) =>
    request === '@shopify/react-native-skia' ? shim : load(request, ...rest);

  const { viewOf } = require(path.join(FOREST, 'camera.ts'));
  const { paintWorld, paintAir } = require(path.join(FOREST, 'paint.ts'));
  const model = require(path.join(FOREST, 'model.ts'));
  const scenes = require(path.join(FOREST, 'scene.ts'));

  const image = (file) =>
    Skia.Image.MakeImageFromEncoded(
      Skia.Data.fromBytes(fs.readFileSync(path.join(ROOT, 'assets', 'memories', file))),
    );
  const art = {
    sheet: image('forest-sprites.webp'),
    bark: image('forest-bark.webp'),
    ground: image('forest-ground.webp'),
  };

  /** A stand-in photo: an evening sky, a sun and two hills. */
  const photo = (hue) => {
    const surface = Skia.Surface.MakeOffscreen(200, 200);
    const canvas = surface.getCanvas();
    canvas.drawColor(Skia.Color(`hsl(${hue}, 45%, 62%)`));
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    for (const [x, y, r, color] of [
      [128, 78, 24, '#ffe9b0'],
      [55, 205, 95, `hsl(${hue + 40}, 30%, 34%)`],
      [165, 225, 100, `hsl(${hue + 70}, 30%, 24%)`],
    ]) {
      paint.setColor(Skia.Color(color));
      canvas.drawCircle(x, y, r, paint);
    }
    surface.flush();
    return surface.makeImageSnapshot().makeNonTextureImage();
  };

  const TODAY = '2026-12-27';
  const memory = (id, day, over) => ({
    id: String(id),
    kind: 'moment',
    day,
    time: null,
    title: '',
    note: null,
    photoUri: `p${id}`,
    authorId: 'me',
    mine: true,
    locked: false,
    createdAt: `${day}T10:00:0${id}Z`,
    ...over,
  });
  // The month the owner photographed.
  const memories = [
    memory(1, '2026-12-04'),
    memory(2, '2026-12-18'),
    memory(3, '2026-12-26'),
    memory(4, '2026-12-26'),
    memory(5, '2026-12-26'),
    memory(6, '2026-12-27', { kind: 'letter', photoUri: null }),
  ];

  const SIZE = { width: 390, height: 844 };
  const RATIO = 2;
  let seed = 5;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const { skyAt } = require(path.join(FOREST, 'sky.ts'));
  const look = {
    sky: skyAt(22 * 60),
    stars: Array.from({ length: 70 }, () => ({ x: next(), y: next(), r: 0.5 + next() })),
  };

  function shot(name, rig, scene, photos, season) {
    const surface = Skia.Surface.MakeOffscreen(SIZE.width * RATIO, SIZE.height * RATIO);
    const canvas = surface.getCanvas();
    canvas.scale(RATIO, RATIO);
    paintWorld(canvas, viewOf(rig, SIZE), rig[3], scene, art, photos, look, 1);
    paintAir(canvas, SIZE.width, SIZE.height, 4000, art.sheet, look, season);
    surface.flush();
    fs.writeFileSync(
      path.join(out, `${name}.png`),
      Buffer.from(surface.makeImageSnapshot().encodeToBytes()),
    );
  }

  fs.mkdirSync(out, { recursive: true });
  const bough = model.buildBough(2026, 12, memories, TODAY);
  const photos = scenes.photoLeaves(bough).map((l, i) => photo((i * 67 + 20) % 360));
  shot('month', scenes.boughRig(bough), scenes.boughScene(bough, TODAY), photos, 'winter');

  const spring = memories.map((m) => ({ ...m, day: m.day.replace('-12-', '-04-') }));
  const year = [...memories, ...spring.map((m) => ({ ...m, id: `s${m.id}` }))];
  const tree = model.buildTree(2026, year, TODAY);
  const angle = tree.branches[11].angle;
  shot('tree', scenes.treeRig(tree, angle), scenes.sceneOf([tree], TODAY), [], 'spring');

  // The December view through the day.
  const hours = [6.5, 12.25, 18, 22];
  hours.forEach((hour) => {
    look.sky = skyAt(Math.round(hour * 60));
    shot(`at-${hour}`, scenes.boughRig(bough), scenes.boughScene(bough, TODAY), photos, 'winter');
  });
  const strip = Skia.Surface.MakeOffscreen(
    (SIZE.width * RATIO + 24) * hours.length - 24,
    SIZE.height * RATIO,
  );
  strip.getCanvas().drawColor(Skia.Color('#ffffff'));
  hours.forEach((hour, i) => {
    const data = Skia.Data.fromBytes(fs.readFileSync(path.join(out, `at-${hour}.png`)));
    const picture = Skia.Image.MakeImageFromEncoded(data);
    strip.getCanvas().drawImage(picture, i * (SIZE.width * RATIO + 24), 0);
  });
  strip.flush();
  fs.writeFileSync(
    path.join(out, 'sky.png'),
    Buffer.from(strip.makeImageSnapshot().encodeToBytes()),
  );

  // Both in one picture: the month on the left, the year's tree on the right.
  const gap = 24;
  const wide = SIZE.width * RATIO;
  const both = Skia.Surface.MakeOffscreen(wide * 2 + gap, SIZE.height * RATIO);
  both.getCanvas().drawColor(Skia.Color('#ffffff'));
  ['month', 'tree'].forEach((name, i) => {
    const data = Skia.Data.fromBytes(fs.readFileSync(path.join(out, `${name}.png`)));
    both.getCanvas().drawImage(Skia.Image.MakeImageFromEncoded(data), i * (wide + gap), 0);
  });
  both.flush();
  fs.writeFileSync(
    path.join(out, 'sample.png'),
    Buffer.from(both.makeImageSnapshot().encodeToBytes()),
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
