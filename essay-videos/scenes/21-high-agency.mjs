import { E, clamp, lerp, inv, seg, smooth, track, spring, noise, rng, W, M, layout, Route } from '../lib/kit.mjs';

// A grid drifts out of order. One dot keeps putting it back.
const COLS = 16,
  ROWS = 12,
  G = 60.2,
  X0 = 88.5,
  Y0 = 566,
  b = (n) => n * 0.625; // 96 bpm
const HOOK = { size: 120, leading: 1.06 };
export default {
  title: 'High agency is the antidote to entropy.',
  essay: '2026-12-15-high-agency-is-the-antidote-to-entropy',
  theme: 'light',
  accent: 'orange',
  bpm: 96,
  setup() {
    const r = rng(21),
      cells = [];
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++)
        cells.push({
          x: X0 + i * G,
          y: Y0 + j * G,
          i,
          j,
          s: r() * 900,
          dx: r() - 0.5,
          dy: r() - 0.5,
          kids: Array.from({ length: 10 }, () => [r() * 1180 - 50, 520 + r() * 900]),
        });
    const pts = [[X0 + 7.5 * G, 420]];
    for (let p = 0; p < 4; p++) {
      const y = Y0 + 80 + p * 168,
        L = [X0 + 50, y],
        R = [X0 + 15 * G - 50, y],
        C = [540, y];
      pts.push(...(p % 2 ? [R, C, L] : [L, C, R]));
    }
    const route = Route.smooth(pts, 30),
      T0 = b(15.2),
      T1 = b(21.6);
    cells.forEach((c) => {
      c.fix = 99;
    });
    for (let n = 0; n <= 900; n++) {
      const u = n / 900,
        q = route.at(u),
        t = lerp(T0, T1, u);
      for (const c of cells) if (c.fix > 90 && Math.hypot(q.x - c.x, q.y - c.y) < 118) c.fix = t;
    }
    return { cells, route, T0, T1, hook: layout('Things tend to drift toward a mess.', HOOK) };
  },
  draw(k, t, s) {
    const { cells, route, T0, T1, hook } = s,
      END = b(41);
    const mess = track(t, [
      [0, 0.06],
      [b(4.8), 0.72, E.sine],
      [b(5.9), 0, E.move],
      [b(10), 0],
      [b(14.6), 1, E.io2],
      [30, 1],
    ]);
    const boom = seg(t, b(24.2), b(28), E.out3),
      flow = seg(t, b(33), b(35.6), E.io3),
      home = seg(t, END - 0.1, END + 1.3, E.move);
    const list = [];
    for (const c of cells) {
      const fixed = t > c.fix ? spring(t - c.fix, { f: 2.3, z: 0.55 }) : 0,
        m = mess * (1 - fixed),
        T = t * 0.22 + c.s;
      const x0 = c.x + (noise(T, 1.7) * 230 + c.dx * 70) * m,
        y0 = c.y + (noise(4.2, T) * 230 + c.dy * 70) * m;
      if (boom <= 0) {
        list.push([x0, y0, 10.5]);
        continue;
      }
      c.kids.forEach((q, n) => {
        // ten times the work, then one direction, then order
        const w = noise(t * 0.5 + c.s + n * 3.1, 7) * 70,
          v = noise(2, t * 0.5 + c.s + n * 5.3) * 70;
        let x = lerp(x0, q[0] + w, boom),
          y = lerp(y0, q[1] + v, boom),
          r = lerp(n ? 6.4 * smooth(boom * 3) : 10.5, 6.4, boom);
        if (flow > 0) {
          const id = c.j * 160 + c.i * 10 + n,
            row = Math.floor(id / 52),
            sp = 1240 / 52,
            lx = (((id % 52) * sp + 190 * (t - b(33)) + ((row % 2) * sp) / 2) % 1240) - 80,
            ly = 520 + row * 23.2;
          x = Math.abs(lx - x) > 700 ? lx : lerp(x, lx, flow);
          y = lerp(y, ly, flow);
        }
        if (home > 0) {
          if (n || c.j > 7) r *= 1 - home * 1.6;
          else {
            x = lerp(x, c.x, home);
            y = lerp(y, 640 + c.j * G, home);
            r = lerp(r, 10.5, home);
          }
        }
        if (r > 0.2) list.push([x, y, r]);
      });
    }
    k.dots(list);

    // the one dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      fall = seg(t, b(4.6), b(6.1), E.io3),
      seat = cells[6 * COLS + 9];
    let x = lerp(p0.x, seat.x + G / 2, fall),
      y = lerp(p0.y, seat.y + G / 2, fall) - Math.sin(Math.PI * fall) * 46,
      r = lerp(p0.r, 23, fall);
    const go = seg(t, b(14.4), T0, E.io2);
    if (go > 0) {
      const u = inv(T0, T1, t),
        q = route.at(lerp(u, E.io2(u), 0.3));
      x = lerp(x, q.x, go);
      y = lerp(y, q.y, go);
      r = lerp(23, 31, go);
    }
    const c2 = seg(t, b(21.7), b(23.4), E.move);
    x = lerp(x, W / 2, c2);
    y = lerp(y, 930, c2);
    const hz = boom * (1 - flow);
    x += noise(t * 0.7, 11) * 70 * hz;
    y += noise(12, t * 0.7) * 70 * hz;
    const lead = seg(t, b(33), b(35.8), E.move);
    x = lerp(x, 800, lead);
    r = lerp(r, 46, lead);
    if (t < END) {
      k.dot(x, y, r + 9, k.T.bg, clamp(fall * 3));
      k.dot(x, y, r);
    }

    // his words
    k.say(t, 'Things tend to drift toward a mess.', { mode: 'still', out: b(4.9), noDot: true, ...HOOK });
    k.say(t, 'You ever cleaned your house on a Sunday night?', { at: b(5.4), out: b(10), size: 90 });
    k.say(t, 'And then you look at it on Wednesday night.', { at: b(10.5), out: b(15), size: 90 });
    k.say(t, 'High-agency people constantly supply the energy to keep things in order.', { at: b(15.5), out: b(22), size: 82 });
    k.say(t, 'What if AI actually makes the entropy problem worse?', { at: b(22.6), out: b(27.2), size: 90 });
    ['Imagine everybody produces', '10x the documents,', '10x the prototypes,', '10x the code.'].forEach((q, i) =>
      k.say(t, q, { at: b(i ? 28 + i : 27.8), out: b(33), y: 132 + i * 94, size: 74, stagger: 0.03 }),
    );
    k.say(t, 'You still need to figure out what’s worth doing.', { at: b(33.5), out: END - 0.3, size: 100 });
    k.close(t, { at: END, title: this.title, from: { x: 800, y: 930, r: 46 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Bb',
    feel: 'pulse',
    lead: 'marimba',
    chords: [
      [0, 'Gm9'],
      [5, 'Ebmaj7'],
      [10.5, 'Cm9'],
      [15, 'Bb/D'],
      [19, 'Ebmaj9'],
      [22.5, 'Gm7'],
      [26, 'Cm7'],
      [28, 'Fsus4'],
      [33.5, 'Ebmaj9'],
      [36, 'Bb/D'],
      [38.5, 'Fsus4'],
    ],
    close: 'Bbadd9',
    energy: [
      [0, 0.13],
      [5, 0.3],
      [10.5, 0.36],
      [15, 0.58],
      [19, 0.72],
      [22.4, 0.75],
      [22.6, 0.45],
      [27.8, 0.55],
      [28.5, 0.95],
      [32.8, 1],
      [33.2, 0.5],
      [36, 0.75],
      [39, 0.9],
      [41, 0.8],
    ],
  },
  cues: [
    ['run', 5.1, 5.9, { n0: 0, n1: 4, count: 5, from: 0.6, to: 0.9 }],
    ['whoosh', 10, 14.4, { v: 0.4, f: [240, 520] }],
    ['land', 15.2, { n: 1 }],
    ['ticks', 15.3, 21.6, { count: 52, from: 0.5, to: 0.55 }],
    ['note', 16.1, { n: 1, v: 0.7 }],
    ['note', 17.9, { n: 2, v: 0.7 }],
    ['note', 19.8, { n: 3, v: 0.7 }],
    ['note', 21.6, { n: 5, v: 0.7 }],
    ['whoosh', 24.2, 28, { v: 0.9, f: [260, 1900], peak: 0.45 }],
    ['ticks', 27.8, 32.6, { count: 90, from: 0.4, to: 0.7, wide: 1, loose: 0.02 }],
    ['whoosh', 32.8, 35.8, { v: 0.7, f: [1500, 400] }],
    ['note', 35.6, { n: 3, v: 0.8 }],
  ],
};
