// MA3-322 (V10-17): the one envelope of the app, from our own code only: cream paper folds, a rose
// lining and a red wax seal. Shared by scripts/envelope/art.html (the app's pictures) and
// scripts/memory-forest/sprites.html (the envelopes on the memory tree).
// The body is 720 x 460 units with its top left at (0, 0); the lifted flap stands above it.
const envelopePainter = (() => {
  const TAU = Math.PI * 2;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const R = (a, b) => a + rnd() * (b - a);
  const make = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  function grain(g, w, h) {
    g.save();
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < (w * h) / 14; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(120,88,50,.10)' : 'rgba(255,255,255,.13)';
      g.fillRect(R(0, w), R(0, h), R(0.6, 2.2), R(0.6, 1.4));
    }
    for (let i = 0; i < w / 3; i++) {
      g.strokeStyle = 'rgba(140,105,70,.10)';
      g.lineWidth = 0.6;
      const x = R(0, w),
        y = R(0, h);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + R(-6, 6), y + R(-4, 4), x + R(-14, 14), y + R(-5, 5));
      g.stroke();
    }
    g.restore();
  }
  /* The envelope is 720 x 460 in its own units; `lift` 0 closed .. 1 flap fully up; `rise` letter 0..1. */
  const W = 720,
    H = 460,
    PAD = 330;
  function path(g, pts) {
    g.beginPath();
    g.moveTo(...pts[0]);
    for (const p of pts.slice(1)) {
      if (p.length === 4) g.quadraticCurveTo(...p);
      else g.lineTo(...p);
    }
    g.closePath();
  }
  function piece(pts, fill, { shadow = 0, dy = 0, edge = true } = {}) {
    const c = make(W + 80, H + PAD + 80),
      g = c.getContext('2d');
    g.translate(40, PAD + 40);
    path(g, pts);
    g.fillStyle = fill(g);
    g.fill();
    grain(g, W, H + PAD);
    if (edge) {
      g.save();
      g.setTransform(1, 0, 0, 1, 40, PAD + 40);
      path(g, pts);
      g.clip();
      path(g, pts);
      g.strokeStyle = 'rgba(255,252,240,.85)';
      g.lineWidth = 4;
      g.stroke();
      g.restore();
      path(g, pts);
      g.strokeStyle = 'rgba(120,85,50,.28)';
      g.lineWidth = 1.2;
      g.stroke();
    }
    return { c, shadow, dy };
  }
  function put(g, p) {
    g.save();
    if (p.shadow) {
      g.shadowColor = 'rgba(60,30,10,.34)';
      g.shadowBlur = p.shadow;
      g.shadowOffsetY = p.dy * g.getTransform().a;
      g.shadowBlur = p.shadow * g.getTransform().a;
    }
    g.drawImage(p.c, -40, -PAD - 40);
    g.restore();
  }
  const lg =
    (x0, y0, x1, y1, ...stops) =>
    (g) => {
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
      return gr;
    };
  function lining(pts) {
    const p = piece(pts, lg(0, -300, 0, H, '#a8435a', '#6d2236'), { edge: false });
    const g = p.c.getContext('2d');
    g.save();
    g.setTransform(1, 0, 0, 1, 40, PAD + 40);
    path(g, pts);
    g.clip();
    g.fillStyle = 'rgba(240,205,140,.42)';
    for (let y = -PAD; y < H; y += 44)
      for (let x = ((y / 44) & 1) * 26; x < W; x += 52) {
        heart(g, x, y, 8);
        g.fill();
      }
    g.restore();
    return p;
  }
  function heart(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.2, x, y - s * 0.45);
    g.bezierCurveTo(x + s * 0.8, y - s * 1.2, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
    g.closePath();
  }
  function seal(g, x, y, r, broken) {
    g.save();
    g.translate(x, y);
    const blob = () => {
      g.beginPath();
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TAU,
          k =
            r *
            (1 +
              0.07 * Math.sin(a * 3 + 1) +
              0.045 * Math.sin(a * 7 + 2) +
              0.025 * Math.sin(a * 13));
        g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
      }
      g.closePath();
    };
    g.shadowColor = 'rgba(50,0,0,.5)';
    g.shadowBlur = 18 * g.getTransform().a;
    g.shadowOffsetY = 8 * g.getTransform().a;
    let gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.08, 0, 0, r * 1.15);
    gr.addColorStop(0, '#d8495a');
    gr.addColorStop(0.5, '#a3182c');
    gr.addColorStop(1, '#5e0716');
    g.fillStyle = gr;
    blob();
    g.fill();
    g.shadowColor = 'transparent';
    g.beginPath();
    g.arc(0, 0, r * 0.68, 0, TAU);
    gr = g.createLinearGradient(-r, -r, r, r);
    gr.addColorStop(0, '#6e0a19');
    gr.addColorStop(1, '#d65563');
    g.fillStyle = gr;
    g.fill();
    g.beginPath();
    g.arc(0, 0, r * 0.6, 0, TAU);
    gr = g.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r * 0.65);
    gr.addColorStop(0, '#b92a3d');
    gr.addColorStop(1, '#8c1023');
    g.fillStyle = gr;
    g.fill();
    for (const [d, c] of [
      [-2.5, 'rgba(255,150,150,.75)'],
      [3, 'rgba(50,0,8,.65)'],
      [0, '#a81e32'],
    ]) {
      heart(g, d, d + r * 0.03, r * 0.34);
      g.fillStyle = c;
      g.fill();
    }
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = r * 0.05;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 0, r * 0.85, 3.5, 4.4);
    g.stroke();
    g.restore();
  }
  const BODY = [
    [0, 14],
    [0, 0, 14, 0],
    [W - 14, 0],
    [W, 0, W, 14],
    [W, H - 14],
    [W, H, W - 14, H],
    [14, H],
    [0, H, 0, H - 14],
  ];
  const back = piece(BODY, lg(0, 0, 0, H, '#e2cdac', '#d5bb96'), { shadow: 46, dy: 22 });
  const inside = lining([
    [16, 16],
    [W - 16, 16],
    [W / 2, 330],
  ]);
  const left = piece(
    [
      [0, 8],
      [W * 0.47, H * 0.55],
      [W * 0.5, H * 0.6, W * 0.47, H * 0.65],
      [0, H - 8],
    ],
    lg(0, 0, W * 0.5, H * 0.5, '#f6e9d2', '#e9d5b4'),
    { shadow: 12, dy: 3 },
  );
  const right = piece(
    [
      [W, 8],
      [W * 0.53, H * 0.55],
      [W * 0.5, H * 0.6, W * 0.53, H * 0.65],
      [W, H - 8],
    ],
    lg(W, 0, W * 0.5, H * 0.5, '#efdfc2', '#e2cba6'),
    { shadow: 12, dy: 3 },
  );
  const bottom = piece(
    [
      [6, H],
      [W * 0.45, H * 0.46],
      [W * 0.5, H * 0.41, W * 0.55, H * 0.46],
      [W - 6, H],
    ],
    lg(0, H * 0.42, 0, H, '#fbf0dc', '#ecdab9'),
    { shadow: 18, dy: -3 },
  );
  const flapShape = [
    [4, 4],
    [14, 0, 26, 0],
    [W - 26, 0],
    [W - 14, 0, W - 4, 4],
    [W * 0.55, H * 0.57],
    [W * 0.5, H * 0.63, W * 0.45, H * 0.57],
  ];
  const flap = piece(flapShape, lg(0, 0, 0, H * 0.62, '#f0e0c2', '#f9eed8', '#e9d4b0'), {
    shadow: 20,
    dy: 8,
  });
  const openShape = flapShape.map((p) => p.map((v, i) => (i % 2 ? -v * 0.86 : v)));
  const flapUp = piece(openShape, lg(0, -H * 0.55, 0, 0, '#f4e6cd', '#ddc6a0'), {
    shadow: 14,
    dy: -2,
  });
  const flapUpLining = lining([
    [34, -6],
    [W - 34, -6],
    [W * 0.54, -H * 0.45],
    [W * 0.5, -H * 0.485, W * 0.46, -H * 0.45],
  ]);
  function letter(g, rise) {
    const y = 40 - rise * 250;
    g.save();
    g.shadowColor = 'rgba(40,10,10,.3)';
    g.shadowBlur = 16 * g.getTransform().a;
    const gr = g.createLinearGradient(0, y, 0, y + 380);
    gr.addColorStop(0, '#fffdf8');
    gr.addColorStop(1, '#f3ead9');
    g.fillStyle = gr;
    g.fillRect(46, y, W - 92, H - 70);
    g.shadowColor = 'transparent';
    g.fillStyle = '#b92a3d';
    heart(g, W / 2, y + 52, 20);
    g.fill();
    g.strokeStyle = 'rgba(120,90,70,.35)';
    g.lineWidth = 5;
    g.lineCap = 'round';
    [380, 460, 320, 240].forEach((l, i) => {
      g.beginPath();
      g.moveTo(W / 2 - l / 2, y + 112 + i * 42);
      g.lineTo(W / 2 + l / 2, y + 112 + i * 42);
      g.stroke();
    });
    g.restore();
  }
  /** Draws the envelope with its top left at (x,y), `width` wide. */
  function envelope(g, x, y, width, { lift = 0, rise = 0 } = {}) {
    g.save();
    g.translate(x, y);
    g.scale(width / W, width / W);
    put(g, back);
    if (lift > 0.5) {
      const k = (lift - 0.5) * 2;
      g.save();
      g.scale(1, k);
      put(g, flapUp);
      put(g, flapUpLining);
      g.restore();
    }
    if (lift > 0) put(g, inside);
    if (rise > 0 || lift >= 1) {
      g.save();
      g.beginPath();
      g.rect(0, -900, W, 900 + H - 10);
      g.clip();
      letter(g, rise);
      g.restore();
    }
    put(g, left);
    put(g, right);
    put(g, bottom);
    if (lift < 0.5) {
      g.save();
      g.scale(1, 1 - lift * 2);
      put(g, flap);
      g.restore();
    }
    if (lift === 0) seal(g, W / 2, H * 0.58, 66);
    g.restore();
  }

  /** Each layer of the envelope, drawn where it lies; stacked, they make the whole. */
  const layers = {
    back: (g) => put(g, back),
    'flap-up': (g) => {
      put(g, flapUp);
      put(g, flapUpLining);
    },
    inside: (g) => put(g, inside),
    letter: (g) => letter(g, 0),
    pocket: (g) => {
      put(g, left);
      put(g, right);
      put(g, bottom);
    },
    flap: (g) => put(g, flap),
  };
  return { envelope, seal, layers };
})();
