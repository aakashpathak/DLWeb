import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, W, H, M, layout, Route } from '../lib/kit.mjs';

// A straight row of steps folds into a board. A ladder up, a snake down, and the game goes on.
const b = (n) => (n * 60) / 112,
  END = b(48),
  HOOK = { size: 116, leading: 1.06 };
const P = 904 / 6,
  S = 137,
  INK = '#1A1A1D';
const cell = (n) => {
  const r = Math.floor(n / 6),
    c = r % 2 ? 5 - (n % 6) : n % 6;
  return [M + (c + 0.5) * P, 1266 - r * P];
};
const LAD = [
    [3, 16],
    [12, 25],
  ],
  SNK = [20, 9];
const snake = (u) => {
  const [x0, y0] = cell(SNK[0]),
    [x1, y1] = cell(SNK[1]),
    dx = x1 - x0,
    dy = y1 - y0,
    l = Math.hypot(dx, dy),
    w = Math.sin(u * TAU * 1.5) * 34 * Math.sin(Math.PI * u) ** 0.5;
  return [lerp(x0, x1, u) - (dy / l) * w, lerp(y0, y1, u) + (dx / l) * w];
};
export default {
  title: 'Become a better leader: conversation with Ibrahim Bashir.',
  essay: '2022-01-09-8-become-a-better-leader-conversation-with-ibrahim-bashir',
  theme: 'light',
  accent: 'green',
  bpm: 112,
  setup() {
    const pts = [0, 1, 2, 3, 16, 17, 18, 19].map(cell);
    for (let i = 0; i <= 40; i++) pts.push(snake(i / 40));
    [10, 11, 12, 25, 26, 27, 28, 29].forEach((n) => pts.push(cell(n)));
    return { trip: new Route(pts), hook: layout('Stop viewing your career in a linear fashion.', HOOK) };
  },
  draw(k, t, s) {
    const { trip, hook } = s,
      c = k.c,
      R = 30,
      LAND = b(3),
      end = seg(t, END - 0.1, END + 1.4, E.move),
      own = seg(t, b(39), b(41.4), E.io2);
    // ---- steps: a line, then a board
    const roll = track(t, [
        [LAND, 0],
        [b(3.6), 0],
        [b(4), P, E.io2],
        [b(4.6), P],
        [b(5), 2 * P, E.io2],
        [30, 2 * P],
      ]),
      pos = (n) => {
        const p = E.move(inv(b(7.2) + n * 0.022, b(9.4) + n * 0.022, t)),
          [bx, by] = cell(n),
          lx = M + (n + 0.5) * P - roll + (t < b(7) ? 0 : 0),
          ly = 965;
        return [lerp(lx, bx, p), lerp(ly, by, p) - Math.sin(Math.PI * p) * 30];
      };
    const em = lerp(1, 0.74, end),
      tr = (fn) => k.group(fn, { s: em, ox: 540, oy: 965, y: lerp(0, -92, end) });
    tr(() => {
      const ca = 1 - own * 0.72 - end * 0.28;
      for (let n = 0; n < 30; n++) {
        const [x, y] = pos(n);
        if (x < -90 || x > W + 90) continue;
        k.box(x - S / 2, y - S / 2, S, S, { r: 30, fill: '#FFFFFF', a: ca });
        k.text(String(n + 1), x - S / 2 + 20, y - S / 2 + 20, {
          size: 30,
          weight: 600,
          color: '#B4B4BA',
          a: ca * (1 - own),
          balance: false,
          tnum: true,
        });
      }
      // ladders and the snake
      const la = 1 - own * 0.84 - end * 0.16;
      LAD.forEach(([a, z], i) => {
        const p = seg(t, b(10 + i * 0.8), b(12 + i * 0.8), E.io2);
        if (p <= 0) return;
        const [x0, y0] = cell(a),
          [x1, y1] = cell(z),
          l = Math.hypot(x1 - x0, y1 - y0),
          nx = (-(y1 - y0) / l) * 21,
          ny = ((x1 - x0) / l) * 21;
        for (const q of [-1, 1]) k.line(x0 + nx * q, y0 + ny * q, x1 + nx * q, y1 + ny * q, { w: 8, color: INK, p, a: la });
        const m = Math.floor(l / 42);
        for (let j = 1; j < m; j++)
          if (j / m < p) {
            const x = lerp(x0, x1, j / m),
              y = lerp(y0, y1, j / m);
            k.line(x + nx, y + ny, x - nx, y - ny, { w: 6, color: INK, a: la });
          }
      });
      const sp = seg(t, b(11.4), b(14), E.io2);
      if (sp > 0) {
        const pts = [];
        for (let i = 0; i <= 60 * sp; i++) pts.push(snake(i / 60));
        if (pts.length > 1) k.poly(pts, { stroke: INK, sw: 24, close: false, a: la });
      }
      if (own > 0) trip.draw(k, 0, seg(t, b(40.6), b(45.4), E.io2), { w: 13, color: k.A });
    });

    // ---- the dot plays
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    let d;
    if (t < LAND)
      d = hop(t, [
        [b(1.3), p0.x, p0.y, p0.r],
        [LAND, M + P / 2, 965, R, E.in2, 40],
      ]);
    else if (t < b(7.2)) {
      const u = (n) => {
        const q = inv(b(n), b(n + 0.4), t);
        return 4 * q * (1 - q);
      };
      d = { x: M + P / 2, y: 965 - 74 * (u(3.6) + u(4.6)), r: R };
    } else {
      const [x2, y2] = pos(2),
        K = [
          [b(15.6), ...cell(2), R],
          [b(16.2), ...cell(3), R, E.io2, 60],
          [b(17), ...cell(3), R],
          [b(19.4), ...cell(16), R, E.io3, 0],
          [b(24.2), ...cell(16), R],
        ];
      [17, 18, 19, 20].forEach((n, i) => K.push([b(24.8 + i * 0.75), ...cell(n), R, E.io2, 46]));
      d = t < b(15.6) ? { x: x2, y: y2, r: R } : hop(t, K);
      const sl = seg(t, b(28), b(30.8), E.io2);
      if (sl > 0) {
        const q = snake(sl);
        d = { x: q[0], y: q[1], r: R };
      }
      const G = [[b(32.6), ...cell(9), R]];
      [
        [33.2, 10],
        [33.9, 11],
        [34.6, 12],
      ].forEach(([n, q]) => G.push([b(n), ...cell(q), R, E.io2, 46]));
      G.push([b(35.2), ...cell(12), R], [b(37.2), ...cell(25), R, E.io3]);
      [
        [38, 26],
        [38.8, 27],
        [39.6, 28],
        [40.4, 29],
      ].forEach(([n, q]) => G.push([b(n), ...cell(q), R, E.io2, 46]));
      if (t > b(32.6)) d = hop(t, G);
      const on = seg(t, b(16.6), b(17.6)) * (1 - seg(t, b(19.4), b(20.6), E.io2));
      if (t > b(19.4) && t < b(21))
        k.ring(d.x, d.y, lerp(R, 110, E.out3((t - b(19.4)) / b(1.6))), {
          w: 5 * (1 - (t - b(19.4)) / b(1.6)),
          color: k.A,
          a: 1 - (t - b(19.4)) / b(1.6),
        });
    }
    if (t < END) {
      k.dot(d.x, d.y, d.r + 8, own > 0.5 ? k.T.bg : '#FFFFFF', t > b(2.6) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'Stop viewing your career in a linear fashion.', { mode: 'still', out: b(7), noDot: true, ...HOOK });
    k.say(t, 'View it as a game of Snakes & Ladders.', { at: b(7.6), out: b(14.4), size: 108, leading: 1.06 });
    k.say(t, 'Sometimes you will get a ladder and fast track your way to the next step.', {
      at: b(14.9),
      out: b(23.4),
      size: 84,
    });
    k.say(t, 'Other times, you might get a snake and move a couple steps behind.', { at: b(23.9), out: b(31.9), size: 84 });
    k.say(t, 'The game continues.', { at: b(32.4), out: b(38.2), size: 108 });
    k.say(t, 'Focus on your own journey and do the best work.', { at: b(38.7), out: END - 0.3, size: 88 });
    const [ex, ey] = cell(29);
    k.close(t, { at: END, title: this.title, size: 92, from: { x: ex, y: ey, r: R }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'F',
    feel: 'drive',
    lead: 'marimba',
    chords: [
      [0, 'Fadd9'],
      [8, 'Dm9'],
      [12, 'Bbmaj7'],
      [15, 'C/E'],
      [19, 'F'],
      [24, 'Gm9'],
      [28, 'Dbmaj7'],
      [32, 'Dm7'],
      [35, 'Bbmaj7'],
      [39, 'Am7'],
      [43, 'C7sus4'],
    ],
    close: 'Fadd9',
    energy: [
      [0, 0.12],
      [7, 0.2],
      [8, 0.4],
      [15, 0.56],
      [19, 0.68],
      [24, 0.8],
      [28, 0.42],
      [31, 0.4],
      [32, 0.72],
      [35, 0.95],
      [43, 1],
      [46, 0.8],
      [48, 0.8],
    ],
  },
  cues: [
    ['land', 3, { n: 0 }],
    ['note', 3.6, { n: 1, v: 0.75 }],
    ['note', 4.6, { n: 2, v: 0.75 }],
    ['note', 16.2, { n: 1, v: 0.75 }],
    ['note', 24.8, { n: 3, v: 0.75 }],
    ['note', 25.55, { n: 4, v: 0.75 }],
    ['note', 26.3, { n: 5, v: 0.75 }],
    ['note', 27.05, { n: 6, v: 0.75 }],
    ['note', 33.2, { n: 1, v: 0.75 }],
    ['note', 33.9, { n: 2, v: 0.75 }],
    ['note', 34.6, { n: 3, v: 0.75 }],
    ['note', 38, { n: 4, v: 0.75 }],
    ['note', 38.8, { n: 5, v: 0.75 }],
    ['note', 39.6, { n: 6, v: 0.75 }],
    ['note', 40.4, { n: 7, v: 0.75 }],
    ['whoosh', 7.2, 9.9, { v: 0.7 }],
    ['ticks', 10, 13.8, { count: 20, from: 0.5, to: 0.6 }],
    ['run', 17, 19.4, { n0: 1, n1: 8, count: 8, from: 0.6, to: 0.8 }],
    ['run', 28, 30.7, { n0: 7, n1: 0, count: 9, pow: 0.85, from: 0.85, to: 0.5 }],
    ['thud', 30.9, { v: 0.8 }],
    ['run', 35.2, 37.2, { n0: 1, n1: 7, count: 7, from: 0.6, to: 0.8 }],
    ['whoosh', 40.6, 45.4, { v: 0.6, f: [300, 1400] }],
    ['swell', 44.5, 48, { v: 0.5 }],
  ],
};
