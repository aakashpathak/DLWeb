import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// A lattice that reacts to words. Praise blooms, an insult shatters, then the chain reaction.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 124, leading: 1.06 },
  CX = 540,
  CY = 930; // 96 bpm
const hash = (a, c = 0) => {
  const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const HIT1 = b(2.7),
  HIT2 = b(14),
  CHAIN = b(30.4);
export default {
  title: 'Nuclear words.',
  essay: '2026-08-26-nuclear-words',
  theme: 'dark',
  accent: 'orange',
  bpm: 96,
  setup() {
    const P = 42,
      cells = [];
    for (let j = 0; j < 23; j++)
      for (let i = -1; i < 27; i++) {
        const x = 3 + i * P + (j % 2 ? P / 2 : 0),
          y = 596 + j * P * 0.866;
        cells.push({ x, y, d: Math.hypot(x - CX, y - CY), a: Math.atan2(y - CY, x - CX), n: cells.length, i, j });
      }
    // 1, 2, 4, 8 ... every child remembers where its parent split
    const gaps = [1.5, 1.35, 1.15, 0.95, 0.78, 0.62, 0.5, 0.4, 0.32],
      r = rng(16),
      gens = [[{ x: CX, y: CY, p: null }]],
      at = [CHAIN];
    const phi = Math.PI * (3 - Math.sqrt(5));
    gaps.forEach((g, q) => {
      at.push(at[q] + b(g));
      const n = 2 ** (q + 1),
        spread = [90, 150, 205, 255, 305, 345, 385, 430, 640][q],
        pts = Array.from({ length: n }, (_, i) => {
          const R = spread * Math.sqrt((i + 0.5) / n),
            a = i * phi + q * 1.3;
          return q === 8
            ? { x: -10 + 1100 * ((i * 0.7548776662) % 1), y: 590 + 780 * ((i * 0.569840291) % 1) }
            : { x: CX + Math.cos(a) * R * 1.12, y: CY + Math.sin(a) * R * 0.92 };
        }); // pair every parent with its two nearest free places
      const free = new Set(pts),
        kids = [];
      for (let round = 0; round < 2; round++)
        for (const p of gens[q]) {
          let best = null,
            bd = 1e9;
          for (const f of free) {
            const d = (f.x - p.x) ** 2 + (f.y - p.y) ** 2;
            if (d < bd) {
              bd = d;
              best = f;
            }
          }
          free.delete(best);
          best.p = p;
          kids.push(best);
        }
      gens.push(kids);
    });
    return { cells, gens, at, hook: layout('Let’s say I call you a genius.', HOOK) };
  },
  draw(k, t, s) {
    const { cells, gens, at, hook } = s,
      c = k.c;
    const cold = seg(t, b(21), b(22.6), E.io2),
      flood = seg(t, at[9] - b(0.1), at[9] + b(1.5), E.in2),
      end = seg(t, END + 0.2, END + 1.6, E.io2);
    // ---- the lattice
    const h1 = t - HIT1,
      h2 = t - HIT2,
      bloom = seg(t, HIT1, b(6), E.io2) * (1 - seg(t, b(12.4), b(13.8), E.io2)),
      rage = seg(t, HIT2, HIT2 + 0.15, E.lin) * (1 - cold),
      step = Math.floor(t * 12);
    const type = t > b(25.2) && t < b(30.2) ? (t - b(25.2)) / b(4.2) : -1,
      dark = seg(t, b(29.4), b(31), E.io2);
    const idle = 0.62 * (1 - seg(t, HIT1 - 0.1, HIT1 + 0.5, E.io2));
    const lv = Array.from({ length: 14 }, () => []),
      wh = Array.from({ length: 14 }, () => []);
    if (flood < 1 || end > 0)
      for (const q of cells) {
        let x = q.x,
          y = q.y,
          hot = 0,
          r = 4.6,
          warm = idle * clamp((noise(q.x * 0.0036 + 9, q.y * 0.0036, t * 0.3) + 0.32) * 0.95);
        if (h1 > 0 && t < HIT2) {
          const u = h1 * 560 - q.d;
          if (u > 0) {
            warm += 1.05 * Math.exp(-u / 190) * (1 - smooth(h1 / 2.2));
            const n = noise(q.x * 0.0042 + 3, q.y * 0.0042, t * 0.38) * 0.5 + 0.5;
            warm += bloom * smooth((u - 40) / 300) * clamp((n - 0.36) * 3.1);
          }
          const push = Math.exp(-((h1 * 560 - q.d) ** 2) / 5200) * 16 * (1 - smooth(h1 / 2));
          x += Math.cos(q.a) * push;
          y += Math.sin(q.a) * push;
        }
        if (h2 > 0 && rage > 0) {
          const u = h2 * 1500 - q.d;
          if (u > 0) {
            const jag = hash(Math.round(q.a * 9), 5),
              f = Math.exp(-h2 * 1.1),
              amp = (90 + 150 * jag) * f * clamp(1.2 - q.d / 900) * smooth(u / 80);
            x += Math.cos(q.a + (jag - 0.5) * 0.8) * amp * rage;
            y += Math.sin(q.a + (jag - 0.5) * 0.8) * amp * rage;
            const n = hash(Math.round(q.x / 90) * 13 + Math.round(q.y / 90) * 71, step);
            hot = rage * clamp(1.2 * Math.exp(-u / 420) + (n > 0.56 ? 0.9 * n : 0.05) * lerp(1, 0.8, smooth(h2 / 4)));
            x += (hash(q.n, step) - 0.5) * 22 * rage;
            y += (hash(q.n, step + 9) - 0.5) * 22 * rage;
          }
        }
        if (type >= 0 && q.j > 1 && q.x > 80 && q.x < 1004) {
          const row = q.j - 2,
            ln = Math.floor(row / 2),
            pos = ln + (q.i + 1) / 27,
            now = type * 9;
          if (
            row % 2 === 0 &&
            pos < now &&
            hash(ln * 31 + Math.floor(q.i / (1 + Math.floor(hash(ln, 4) * 3) + 1)), 8) > 0.2 &&
            q.i < 23 - hash(ln, 2) * 9
          )
            hot = Math.max(hot, 0.75 + 0.25 * Math.exp(-(now - pos) * 4));
        }
        if (end > 0) {
          x = q.x;
          y = q.y;
          const g = Math.exp(-((q.d / 210) ** 2)) * (0.62 + 0.3 * Math.sin(t * 1.8 - q.d * 0.016));
          if (q.d > 262) continue;
          y -= 86;
          warm = g;
          hot = 0;
        }
        hot *= 1 - dark;
        const dim = end > 0 ? end : 1 - dark * 0.6;
        r = (4.6 + 11 * Math.max(warm, hot * 0.72)) * (end > 0 ? smooth(end * 1.6) : 1) * (1 - 0.35 * dark * (end > 0 ? 0 : 1));
        const L = Math.round(clamp(Math.max(warm, hot)) * 13);
        (hot > warm ? wh : lv)[L].push([x, y, r * (dim > 0 ? 1 : 0)]);
      }
    const base = '#3E3E47';
    lv.forEach((l, i) => k.dots(l, mix(base, k.A, i / 13)));
    wh.forEach((l, i) => k.dots(l, mix(base, '#F5F5F7', i / 13)));
    if (rage > 0 && end <= 0) k.veil(430, 580, rage);

    // ---- the dot, and what it does
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    let d = hop(t, [
      [b(1.5), p0.x, p0.y, p0.r],
      [HIT1, CX, CY, 34, E.in3, 60],
      [b(3.4), CX, CY, 52, E.out2],
      [b(11.6), CX, CY, 52],
      [b(13), CX, 620, 40, E.io2],
      [HIT2, CX, CY, 46, E.in3],
      [b(14.4), CX, CY, 34],
      [b(21), CX, CY, 34],
      [b(22.6), CX, CY, 28, E.io2],
    ]);
    if (t > HIT1 + 0.3 && t < b(12)) d.r += 5 * Math.sin((t - HIT1) * 3.2) * bloom;
    if (rage > 0) {
      d.x += (hash(step, 1) - 0.5) * 26 * rage * Math.exp(-h2 * 0.5);
      d.y += (hash(step, 2) - 0.5) * 26 * rage * Math.exp(-h2 * 0.5);
    }
    if (type >= 0) d.r *= 1 + 0.12 * Math.sin(t * 22) * (type < 1);
    if (t < CHAIN) {
      k.dot(d.x, d.y, d.r + 9, k.T.bg);
      k.dot(d.x, d.y, d.r);
    } else if (t < END) {
      let g = 0;
      while (g < 9 && t >= at[g + 1]) g++;
      const u = E.out3(inv(at[g], at[g] + Math.min(0.62, g < 9 ? (at[g + 1] - at[g]) * 0.92 : 0.5), t)),
        rad = [28, 27, 26, 24, 22, 19, 17, 15, 13, 12][g],
        list = [];
      if (flood < 1) {
        const boom = Math.exp(-(t - at[g]) * 7);
        for (const n of gens[g]) {
          const p = n.p ?? n;
          list.push([lerp(p.x, n.x, u), lerp(p.y, n.y, u), lerp(rad * 1.18, rad, u) * (1 + 0.25 * boom) + flood * 40]);
        }
        if (g < 6)
          gens[g].forEach((n) => {
            if (n.p) k.line(n.p.x, n.p.y, lerp(n.p.x, n.x, u), lerp(n.p.y, n.y, u), { w: 3, color: k.A, a: 0.5 * (1 - u) });
          });
        k.dots(list, k.A);
      }
      if (flood > 0) k.dot(CX, CY, 1130 * flood, k.A);
    }

    k.say(t, 'Let’s say I call you a genius.', { mode: 'still', out: b(4.9), noDot: true, ...HOOK });
    k.say(t, 'You will feel amazing.', { at: b(5.4), out: b(10.7), size: 124, leading: 1.06 });
    k.say(t, 'Then I say, “You are a stupid idiot.”', { at: b(11.2), out: b(15.9), size: 116, leading: 1.06 });
    k.say(t, 'You might want to come after me.', { at: b(16.4), out: b(21.3), size: 116, leading: 1.06 });
    k.say(t, 'LLMs don’t really feel anything, yet they generate some of the most powerful text.', {
      at: b(21.8),
      out: b(29.2),
      size: 88,
    });
    const last = 'We have put something more powerful than the nuclear bomb out in the world.',
      lo = { at: b(29.7), out: END - 0.15, size: 88 }; // white, and black wherever the blast has reached
    k.say(t, last, lo);
    if (flood > 0 && t < END) {
      c.save();
      c.beginPath();
      c.arc(CX, CY, 1130 * flood, 0, TAU);
      c.clip();
      k.dot(CX, CY, 1130 * flood, k.A);
      k.say(t, last, { ...lo, color: '#0B0B0D' });
      c.restore();
    }
    k.close(t, { at: END, title: this.title, from: { x: CX, y: CY, r: 1130 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Cm',
    feel: 'pulse',
    lead: 'glass',
    chords: [
      [0, 'Abmaj7'],
      [3, 'Ebadd9'],
      [7, 'Abmaj9'],
      [11, 'Fm9'],
      [14, 'Cm'],
      [18, 'Cm9'],
      [22, 'Abmaj7'],
      [26, 'Fm9'],
      [30.4, 'Cm9'],
    ],
    close: 'Cm9',
    energy: [
      [0, 0.12],
      [2.7, 0.3],
      [5, 0.42],
      [11, 0.3],
      [13.9, 0.34],
      [14.1, 0.12],
      [21, 0.2],
      [22, 0.3],
      [26, 0.36],
      [30.3, 0.3],
      [30.5, 0.2],
      [37, 0.45],
      [41, 0.6],
    ],
  },
  cues: [
    ['land', 2.7, { n: 1, v: 1 }],
    ['shimmer', 3, 10.5, { count: 26, v: 0.4 }],
    ['swell', 12.4, 14, { v: 0.8 }],
    ['boom', 14, { v: 0.9 }],
    ['hush', 14, 15.6, { v: 0.8 }],
    ['ticks', 14.1, 20.6, { count: 54, from: 0.9, to: 0.1, wide: 1, loose: 0.03 }],
    ['ticks', 25.2, 29.4, { count: 46, from: 0.5, to: 0.4, loose: 0.02 }],
    ['thud', 30.4, { v: 0.45 }],
    ['thud', 31.9, { v: 0.51 }],
    ['thud', 33.25, { v: 0.57 }],
    ['thud', 34.4, { v: 0.63 }],
    ['thud', 35.35, { v: 0.69 }],
    ['thud', 36.13, { v: 0.75 }],
    ['thud', 36.75, { v: 0.81 }],
    ['thud', 37.25, { v: 0.87 }],
    ['thud', 37.65, { v: 0.93 }],
    ['thud', 37.97, { v: 0.99 }],
    ['note', 30.4, { n: 0, v: 0.55, base: 60 }],
    ['note', 31.9, { n: 1, v: 0.59, base: 60 }],
    ['note', 33.25, { n: 2, v: 0.63, base: 60 }],
    ['note', 34.4, { n: 3, v: 0.67, base: 60 }],
    ['note', 35.35, { n: 4, v: 0.71, base: 60 }],
    ['note', 36.13, { n: 5, v: 0.75, base: 60 }],
    ['note', 36.75, { n: 6, v: 0.79, base: 60 }],
    ['note', 37.25, { n: 7, v: 0.83, base: 60 }],
    ['note', 37.65, { n: 8, v: 0.87, base: 60 }],
    ['note', 37.97, { n: 9, v: 0.91, base: 60 }],
    ['swell', 33.5, 39.5, { v: 1.3, f: [160, 2600] }],
    ['hush', 39.5, 40.95, { v: 0.92 }],
    ['boom', 41, { v: 0.8 }],
  ],
};
