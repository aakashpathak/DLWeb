import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, drop, mix, rng, W, H, M, layout } from '../lib/kit.mjs';

// Output climbs, growth stays flat. The line that forced a choice goes away, and the slop comes in.
const b = (n) => (n * 60) / 112,
  END = b(48),
  HOOK = { size: 106, leading: 1.06 };
const P = 52,
  S = 45,
  X0 = 98,
  BASE = 1262,
  NX = 17,
  LY = 862,
  BIG = 236,
  CXS = [206, 540, 874];
export default {
  title: 'The slop grenade economy.',
  essay: '2026-09-16-the-slop-grenade-economy',
  theme: 'light',
  accent: 'green',
  bpm: 112,
  setup() {
    const r = rng(18),
      blocks = [];
    for (let j = 0; j < NX; j++) {
      const h = Math.round(1 + 12 * (j / 16) ** 2.1);
      for (let i = 0; i < h; i++)
        blocks.push({ x: X0 + j * P, y: BASE - (i + 1) * P, at: lerp(-5.2, b(5.4), (j + i * 0.5) / 22) });
    }
    blocks.sort((p, q) => p.x - q.x || q.y - p.y);
    const per = Math.ceil(blocks.length / 3);
    blocks.forEach((q, i) => {
      q.g = Math.floor(i / per);
      const n = i % per;
      q.u = n % 5;
      q.v = Math.floor(n / 5);
      q.extra = q.v > 4;
    });
    const slop = [];
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 17; i++)
        slop.push({
          x: -12 + i * 69 + (r() - 0.5) * 26,
          y: 1330 - j * 51 + (r() - 0.5) * 20,
          rot: (r() - 0.5) * 0.75,
          at: j * 0.17 + r() * 0.5,
          k: r(),
          l: 'ABC'[Math.floor(r() * 3)],
        });
    const pick = slop.reduce((a, q) => (Math.hypot(q.x - 610, q.y - 900) < Math.hypot(a.x - 610, a.y - 900) ? q : a));
    pick.l = 'B';
    return { blocks, slop, pick, hook: layout('Everybody seems to be saying they are more productive.', HOOK) };
  },
  draw(k, t, s) {
    const { blocks, slop, pick, hook } = s,
      c = k.c;
    const fuse = (g) => seg(t, b(12) + g * 0.12, b(14.2) + g * 0.12, E.move),
      INK = '#1A1A1D';
    // where A, B and C sit, relative to the line
    const lift = [
      track(t, [
        [b(15.4), 0],
        [b(16.6), 1],
        [b(23.4), 1],
        [b(24.6), 0],
        [30, 0],
      ]),
      track(t, [
        [b(24.4), 0],
        [b(25.6), 1],
        [30, 1],
      ]),
      0,
    ];
    const level = seg(t, b(29), b(30.8), E.move),
      gone = seg(t, b(33.4), b(34.4), E.io2);
    const yb = (g) => lerp(lerp(LY + 46 + BIG / 2, LY - 34 - BIG / 2, lift[g]), LY + 30, level);
    if (gone < 1)
      blocks.forEach((q) => {
        const f = fuse(q.g),
          pop = E.emph((t - q.at) / 0.5);
        if (pop <= 0) return;
        const u = BIG / 5,
          tx = CXS[q.g] - BIG / 2 + q.u * u,
          ty = yb(q.g) - BIG / 2 + Math.min(4, q.v) * u,
          sz = lerp(S, u + 0.8, f) * lerp(0.3, 1, pop);
        if (f >= 1) return;
        const x = lerp(q.x, tx, f),
          y = lerp(q.y - (1 - pop) * 70, ty, f) - Math.sin(Math.PI * f) * 40;
        k.box(x + (S - Math.min(S, sz)) / 2, y, sz, sz, {
          r: lerp(11, 0, smooth(f * 1.3)),
          fill: INK,
          a: q.extra ? pop * (1 - f) : pop,
        });
      });
    CXS.forEach((x, g) => {
      if (fuse(g) < 1 || gone >= 1) return;
      const y = yb(g),
        chosen = g === 1 ? seg(t, b(24.8), b(25.8)) * (1 - level) : 0,
        out = 1 - gone;
      k.group(
        () => {
          k.box(x - BIG / 2, y - BIG / 2, BIG, BIG, { r: 34 * smooth((t - b(14.2)) * 3), fill: mix(INK, k.A, chosen) });
        },
        { a: out, s: lerp(1, 0.7, gone), ox: x, oy: y },
      );
      const la = seg(t, b(14.4) + g * 0.1, b(15.4) + g * 0.1) * out;
      k.text('ABC'[g], x, y - 50, { size: 140, weight: 600, align: 'center', color: '#FFFFFF', a: la, balance: false });
    });

    // ---- slop
    const rain = b(33.6),
      clear = seg(t, b(41.4), b(44.6), E.io2),
      sel = seg(t, b(42), b(43.6), E.move);
    if (t > rain)
      for (const q of slop) {
        if (q === pick) continue;
        const u = t - rain - q.at;
        if (u < 0) continue;
        const h = drop(u, 0.62, 0.16),
          y = q.y - h * 1250;
        const away = E.in2(clamp(clear * 1.7 - q.k * 0.7));
        if (away >= 1) continue;
        k.group(
          () => {
            k.box(-29, -29, 58, 58, { r: 13, fill: mix('#8E8E96', '#B9B9C0', q.k) });
            k.text(q.l, 0, -13, { size: 36, weight: 600, align: 'center', color: '#F5F5F7', balance: false });
          },
          { x: q.x, y: y + away * 500, rot: q.rot + h * 1.2 * (q.k - 0.5) + away * (q.k - 0.5), a: 1 - away },
        );
      }
    if (t > rain) k.veil(400, 560, 1 - clear);
    // ---- the one worth building
    const u = t - rain - pick.at;
    let B = null;
    if (u > 0) {
      const h = drop(u, 0.62, 0.16),
        up = seg(t, b(43.6), b(45.6), E.move),
        z = lerp(1, 3.6, up),
        x = lerp(pick.x, 540, up),
        y = lerp(pick.y - h * 1250, LY - 58 * 1.8 - 18, up);
      B = { x, y, z };
      k.group(
        () => {
          k.box(-29, -29, 58, 58, { r: 13, fill: mix('#A2A2AA', k.A, sel) });
          k.text('B', 0, -13, { size: 36, weight: 600, align: 'center', color: '#F5F5F7', balance: false });
        },
        { x, y, s: z, rot: pick.rot * (1 - sel), a: up > 0 ? 1 : clamp((y - 440) / 130) }, // stays out of the words on its way down
      );
    }

    // ---- growth, which becomes the line, which disappears, and comes back
    const g0 = b(6),
      g1 = b(9.8),
      gp = E.io2(inv(g0, g1, t)),
      gy = (x) => lerp(1196, 1160, (x - M) / 904),
      up = seg(t, b(12), b(13.8), E.move);
    const lx = lerp(M, W - M, gp),
      fade = seg(t, b(29.2), b(32.4), E.lin),
      again = seg(t, b(43.4), b(45.4), E.move);
    const ln = (x0, x1, yy0, yy1, a, col = k.A, w = 10) => k.line(x0, yy0, x1, yy1, { w, color: col, a });
    if (t > g0 && fade < 1) {
      const y0 = lerp(gy(M), LY, up),
        y1 = lerp(gy(lx), LY, up);
      if (up < 1) ln(M, lx, y0, y1, 1 - up, k.T.bg, 24);
      if (fade <= 0) ln(M, lx, y0, y1, 1);
      else
        for (let i = 0; i < 40; i++) {
          const z = clamp(fade * 2.1 - (((i * 7) % 40) / 40) * 1.1),
            w = 904 / 40;
          if (z < 1) ln(M + i * w + (w * z) / 2, M + (i + 1) * w - (w * z) / 2 - 0.1, LY, LY, 1 - z * 0.5);
        }
    }
    if (again > 0) ln(540 - 452 * again, 540 + 452 * again, LY, LY, 1);
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    let d = hop(t, [
      [b(4), p0.x, p0.y, p0.r],
      [g0, M, gy(M), 21, E.io3, 60],
    ]);
    if (t > g0) d = { x: lx, y: gy(lx), r: 21 };
    if (t > b(12)) d = { x: lerp(W - M, M, up), y: lerp(gy(W - M), LY, up), r: 21 };
    if (t > b(20.4))
      d = hop(t, [
        [b(20.4), M, LY, 21],
        [b(21.6), CXS[0], LY - 34 - BIG - 26, 21, E.io2, 60],
        [b(22), CXS[0], LY - 34 - BIG - 26, 21],
        [b(23.2), CXS[2], LY + 20, 21, E.io2, 160],
        [b(23.5), CXS[2], LY + 20, 21],
        [b(24.4), CXS[1], LY + 20, 21, E.io2, 60],
        [b(25.6), CXS[1], LY - 34 - BIG - 26, 21, E.emph],
      ]);
    if (t > b(29))
      d = hop(t, [
        [b(29), CXS[1], LY - 34 - BIG - 26, 21],
        [b(30.8), CXS[1], LY + 30 - BIG / 2 - 26, 21, E.move],
        [b(33.6), CXS[1], LY + 30 - BIG / 2 - 26, 21],
        [b(34.8), CXS[1], 1410, 21, E.in2],
      ]);
    if (t > b(40.2) && B)
      d = hop(t, [
        [b(40.2), 1130, 640, 21],
        [b(41.2), 330, 760, 26, E.io2, 30],
        [b(42.2), pick.x, pick.y - 58, 26, E.io2, 30],
        [b(43.6), pick.x, pick.y - 58, 26],
      ]);
    if (t > b(43.6) && B) d = { x: B.x, y: B.y - 29 * B.z - 34, r: 28 };
    if (t < END) {
      k.dot(d.x, d.y, d.r + 7, k.T.bg, t > g0 && t < b(12) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'Everybody seems to be saying they are more productive.', { mode: 'still', out: b(5.6), noDot: true, ...HOOK });
    k.say(t, 'But nobody’s claiming that they’re growing faster.', { at: b(6.2), out: b(12.8), size: 88 });
    k.say(t, 'If you could only build one of three things,', { at: b(13.5), out: b(20), size: 100 });
    k.say(t, 'you had to decide what mattered most.', { at: b(20.6), out: b(28.2), size: 100 });
    k.say(t, 'The line is disappearing.', { at: b(28.9), out: b(33), size: 104 });
    k.say(t, 'The leader urges:\n“You should use AI\nand build A, B, and C.”', { at: b(33.6), out: b(40), size: 92 });
    k.say(t, 'Previously, somebody had to believe pretty strongly that it should exist.', {
      at: b(40.6),
      out: END - 0.3,
      size: 88,
    });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: LY - 58 * 1.8 - 18 - 29 * 3.6 - 34, r: 28 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Bb',
    feel: 'drive',
    lead: 'marimba',
    chords: [
      [0, 'Gm9'],
      [6, 'Ebmaj7'],
      [10, 'Bb/D'],
      [13.5, 'Cm9'],
      [17, 'F'],
      [20.5, 'Gm7'],
      [25, 'Ebmaj9'],
      [29, 'D7sus4'],
      [33.5, 'Gm7'],
      [37, 'Ebmaj7'],
      [41, 'Bb/D'],
      [44, 'F7sus4'],
    ],
    close: 'Bbadd9',
    energy: [
      [0, 0.16],
      [5.8, 0.26],
      [6, 0.42],
      [13.5, 0.52],
      [20.5, 0.62],
      [25, 0.72],
      [28.8, 0.7],
      [29.5, 0.3],
      [33.4, 0.35],
      [33.8, 0.85],
      [38, 1],
      [41, 0.55],
      [44, 0.62],
      [47, 0.7],
      [48, 0.8],
    ],
  },
  cues: [
    ['ticks', 0.4, 5.4, { count: 44, pow: 1.2, from: 0.35, to: 0.5, wide: 1 }],
    ['land', 5.9, { n: 0 }],
    ['run', 6.2, 9.6, { n0: 0, n1: 2, count: 5, from: 0.6, to: 0.6 }],
    ['whoosh', 12, 13.9, { v: 0.7 }],
    ['tick', 14.4, { n: 0, v: 0.6 }],
    ['tick', 14.8, { n: 1, v: 0.6 }],
    ['tick', 15.2, { n: 2, v: 0.6 }],
    ['whoosh', 15.4, 16.6, { v: 0.4 }],
    ['note', 16.6, { n: 1, v: 0.6 }],
    ['note', 23.2, { n: 2, v: 0.6 }],
    ['note', 25.6, { n: 4, v: 1 }],
    ['run', 29, 31, { n0: 3, n1: -1, count: 5, from: 0.7, to: 0.3 }],
    ['swell', 31.5, 33.6, { v: 0.5 }],
    ['ticks', 33.8, 41, { count: 150, pow: 1.15, from: 0.5, to: 0.7, wide: 1, loose: 0.02 }],
    ['note', 42.2, { n: 3, v: 0.9 }],
    ['run', 43.6, 45.4, { n0: 3, n1: 7, count: 5, from: 0.6, to: 0.9 }],
  ],
};
