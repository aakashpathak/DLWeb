import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, ACCENTS, layout } from '../lib/kit.mjs';

// The same 36 shapes become a calendar, a chat, a map and a crowd. The full stop slowly takes their colour.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 114, leading: 1.06 },
  CX = 540,
  CY = 920; // 80 bpm
const HOOKT = 'You will become your environment.';
export default {
  title: HOOKT,
  essay: '2026-08-19-you-will-become-your-environment',
  theme: 'light',
  accent: 'teal',
  bpm: 80,
  setup(k) {
    const r = rng(15),
      A = k.A,
      soft = '#E3E3E8',
      white = '#FFFFFF',
      it = Array.from({ length: 36 }, (_, i) => ({ i, s: r() * 50, k: r() }));
    // crowd: three hexagonal rings around a gap
    const crowd = [];
    for (let g = 1; g <= 3; g++)
      for (let q = 0; q < 6; q++)
        for (let n = 0; n < g; n++) {
          const a0 = (q * TAU) / 6,
            a1 = ((q + 2) * TAU) / 6;
          crowd.push({ x: 122 * (Math.cos(a0) * g + Math.cos(a1) * n), y: 122 * (Math.sin(a0) * g + Math.sin(a1) * n) });
        }
    const byAng = crowd.map((p, i) => ({ ...p, i })).sort((p, q) => p.y - q.y || p.x - q.x); // reading order, so nothing crosses the frame
    const F = { crowd: byAng.map((p) => ({ x: CX + p.x, y: CY + p.y, w: 92, h: 92, r: 46, rot: 0, c: A })) };
    const X0 = M + 56,
      PX = 132,
      Y0 = 760,
      PY = 124;
    F.cal = it.map((o) =>
      o.i === 0
        ? { x: M + 130, y: 648, w: 260, h: 44, r: 22, rot: 0, c: '#C9C9D0' }
        : { x: X0 + ((o.i - 1) % 7) * PX, y: Y0 + Math.floor((o.i - 1) / 7) * PY, w: 112, h: 106, r: 26, rot: 0, c: white },
    );
    const order = [10, 17, 24, 13, 20, 5, 27, 31, 11, 18, 33, 25, 7, 14, 21, 28, 35, 12, 19, 26];
    F.calHit = order.map((i, n) => ({ i, n }));
    const bub = [
      [0, 470, 100],
      [0, 330, 100],
      [1, 420, 100],
      [0, 560, 156],
      [1, 300, 100],
      [0, 400, 100],
    ];
    let y = 608;
    F.bub = bub.map(([side, w, h]) => {
      const q = { side, x: side ? W - M - w / 2 : M + w / 2, y: y + h / 2, w, h, r: 46, rot: 0 };
      y += h + 18;
      return q;
    });
    F.chat = it.map((o) => {
      const n = Math.floor(o.i / 6),
        q = F.bub[n];
      return { ...q, c: q.side ? white : A };
    });
    const cw = [0, 215, 385, 640, 790, 1010, 1240],
      rh = [0, 190, 330, 545, 690, 880, 1060],
      rot = -0.21,
      R = (x, y) => ({ x: CX + x * Math.cos(rot) - y * Math.sin(rot), y: CY + 30 + x * Math.sin(rot) + y * Math.cos(rot) });
    F.R = R;
    F.cw = cw;
    F.rh = rh;
    F.map = it.map((o) => {
      const i = o.i % 6,
        j = Math.floor(o.i / 6),
        w = cw[i + 1] - cw[i] - 34,
        h = rh[j + 1] - rh[j] - 34,
        p = R((cw[i] + cw[i + 1]) / 2 - 620, (rh[j] + rh[j + 1]) / 2 - 530);
      return { ...p, w, h, r: 24, rot, c: soft };
    });
    F.places = [
      [8, 0],
      [15, 1],
      [21, 2],
      [27, 3],
    ];
    // four environments
    const C = [
      ['orange', 270, 735],
      ['violet', 810, 735],
      ['blue', 270, 1115],
      ['teal', 810, 1115],
    ];
    F.C = C.map(([n, x, y]) => ({ c: ACCENTS[n].light, x, y }));
    const q9 = it.map((o) => {
        const p = byAng[o.i];
        return (p.y > 1 ? 2 : p.y < -1 ? 0 : (o.i % 2) * 2) + (p.x > 0 ? 1 : 0);
      }),
      used = [0, 0, 0, 0];
    const slot = it.map((o) => {
      let g = q9[o.i];
      while (used[g] >= 9) g = (g + 1) % 4;
      return [g, used[g]++];
    });
    F.four = it.map((o) => {
      const [g, n] = slot[o.i],
        a = (TAU * n) / 9 - Math.PI / 2;
      return { x: F.C[g].x + Math.cos(a) * 118, y: F.C[g].y + Math.sin(a) * 118, w: 60, h: 60, r: 30, rot: 0, c: F.C[g].c, g };
    });
    F.last = it.map((o) => {
      const n = o.i % 18,
        big = n < 18,
        a = (TAU * n) / 18 - Math.PI / 2;
      return { x: CX + Math.cos(a) * 210, y: 850 + Math.sin(a) * 210, w: 52, h: 52, r: 26, rot: 0, c: A };
    });
    return { it, F, hook: layout(HOOKT, HOOK) };
  },
  draw(k, t, s) {
    const { it, F, hook } = s;
    const seq = [
      [F.cal, b(8.1), 1.15],
      [F.chat, b(12.9), 1.1],
      [F.map, b(17.7), 1.15],
      [F.crowd, b(22.5), 1.2],
      [F.four, b(27.4), 1.3],
      [F.last, END - 0.1, 1.3],
    ];
    const near = (x, y) => (e) => Math.hypot(e.x - x, e.y - y);
    const list = it.map((o) => {
      const breathe = 1 - seg(t, b(8.1), b(8.8), E.io2),
        g0 = F.crowd[o.i],
        an = t * 0.12 * breathe;
      let e = { ...g0 };
      const settle = (q) => {
        const dx = q.x - CX,
          dy = q.y - CY,
          n = 1 + 0.035 * Math.sin(t * 1.5 - Math.hypot(dx, dy) * 0.012);
        return { ...q, x: CX + dx * n, y: CY + dy * n };
      };
      e = settle(e);
      for (const [f, at, d] of seq) {
        const p = E.move(inv(at + o.k * 0.22, at + o.k * 0.22 + d, t));
        if (p <= 0) break;
        let q = f[o.i];
        if (f === F.crowd) q = settle(q);
        if (f === F.four || f === F.last) {
          const cx = f === F.four ? F.C[q.g].x : CX,
            cy = f === F.four ? F.C[q.g].y : 850,
            a = (t - at) * 0.22,
            dx = q.x - cx,
            dy = q.y - cy;
          q = { ...q, x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
        }
        e = {
          x: lerp(e.x, q.x, p),
          y: lerp(e.y, q.y, p),
          w: lerp(e.w, q.w, p),
          h: lerp(e.h, q.h, p),
          r: lerp(e.r, q.r, p),
          rot: lerp(e.rot, q.rot, p),
          c: mix(e.c, q.c, f === F.four ? smooth((p - 0.3) / 0.3) : p),
        };
      }
      return e;
    });
    // days fill up with what the people around you do
    const calOut = seg(t, b(12.9), b(13.6), E.io2);
    F.calHit.forEach(({ i, n }) => {
      const q = E.emph((t - b(9.4) - n * 0.115 * lerp(1.4, 0.8, n / 20)) / 0.5) * (1 - calOut);
      if (q > 0) list[i].c = mix(list[i].c, k.A, q);
    });
    // the places you go
    const legs = [b(18.9), b(19.7), b(20.5), b(21.3)],
      mapOut = seg(t, b(22.5), b(23.2), E.io2);
    F.places.forEach(([i, n]) => {
      const q = E.emph((t - legs[n] - 0.28) / 0.45) * (1 - mapOut);
      if (q > 0) list[i].c = mix(list[i].c, k.A, q);
    });
    list.forEach((e) =>
      k.group(() => k.box(-e.w / 2, -e.h / 2, e.w, e.h, { r: e.r, fill: e.c }), { x: e.x, y: e.y, rot: e.rot }),
    );
    // words inside the bubbles
    const talk = seg(t, b(13.9), b(14.6)) * (1 - seg(t, b(17.4), b(17.8), E.io2));
    if (talk > 0)
      F.bub.forEach((q, n) => {
        const lines = q.h > 120 ? 2 : 1,
          on = seg(t, b(13.9 + n * 0.35), b(14.6 + n * 0.35)) * (1 - seg(t, b(17.4), b(17.8), E.io2));
        for (let l = 0; l < lines; l++) {
          const w = (q.w - 96) * (l ? 0.55 : 1);
          k.box(q.x - q.w / 2 + 48, q.y - 9 + (lines > 1 ? (l - 0.5) * 50 : 0), w * on, 18, {
            r: 9,
            fill: q.side ? '#C9C9D0' : '#FFFFFF',
            a: (q.side ? 1 : 0.55) * on,
          });
        }
      });
    k.veil(470, 590, seg(t, b(17.7), b(18.6)) * (1 - seg(t, b(22.5), b(23.4))));

    // ---- you
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      day = (n) => F.cal[n],
      g = F.cw,
      h = F.rh,
      st = (i, j) => F.R(g[i] - 620, h[j] - 530),
      own = F.bub[5];
    const keys = [
      [b(2), p0.x, p0.y, p0.r],
      [b(3.8), CX, CY, 30, E.move, 60],
      [b(8.1), CX, CY, 30],
      [b(9.2), day(9).x, day(9).y, 24, E.move],
    ];
    [10, 17, 13, 20, 27, 31, 33].forEach((n, i) => keys.push([b(9.9 + i * 0.42), day(n).x, day(n).y, 24, E.io2, 10]));
    keys.push([b(12.9), day(33).x, day(33).y, 24]);
    keys.push([b(14), W - M - 330 - 74, F.bub[2].y, 26, E.move]);
    keys.push([b(14), W - M - F.bub[2].w - 52, F.bub[2].y, 26]);
    keys.push([b(15.4), W - M - F.bub[2].w - 52, F.bub[2].y, 26]);
    keys.push([b(16.2), W - M - F.bub[4].w - 52, F.bub[4].y, 26, E.io2]);
    keys.push([b(17.6), W - M - F.bub[4].w - 52, F.bub[4].y, 26]);
    const s0 = st(1, 1),
      s1 = st(3, 1),
      s2 = st(3, 3),
      s3 = st(2, 3),
      s4 = st(2, 5),
      s5 = st(4, 5);
    [
      [18.7, s0],
      [19.5, s1],
      [20.3, s2],
      [20.7, s3],
      [21.5, s4],
      [22.3, s5],
    ].forEach(([n, p], i) => keys.push([b(n), p.x, p.y, 27, i ? E.io2 : E.move]));
    keys.push([b(24), CX, CY, 46, E.move], [b(27.4), CX, CY, 46], [b(28.4), CX, 925, 34, E.io2]);
    F.C.forEach((q, i) => keys.push([b(29.4 + i * 1.05), q.x, q.y, 34, E.io2, 0], [b(29.8 + i * 1.05), q.x, q.y, 34]));
    const d = hop(t, keys);
    let col = mix(
      '#111113',
      k.A,
      track(t, [
        [0, 0],
        [b(5), 0],
        [b(8), 0.12, E.lin],
        [b(12.9), 0.36, E.lin],
        [b(17.7), 0.58, E.lin],
        [b(22.5), 0.78, E.lin],
        [b(25.4), 1, E.lin],
        [30, 1],
      ]),
    );
    F.C.forEach((q, i) => {
      col = mix(col, q.c, seg(t, b(28.7 + i * 1.05), b(29.4 + i * 1.05), E.io2));
    });
    if (t < END) {
      const halo = 1 - seg(t, b(23.4), b(24), E.io2) * (1 - seg(t, b(27.4), b(28), E.io2));
      k.dot(d.x, d.y, d.r + 9, k.T.bg, clamp((t - b(3)) * 3) * halo);
      k.dot(d.x, d.y, d.r, col);
    }

    k.say(t, HOOKT, { mode: 'still', out: b(4.7), noDot: true, ...HOOK });
    k.say(t, 'It happens slowly.', { at: b(5.1), out: b(8), size: 114 });
    k.say(t, 'Your calendar changes first.', { at: b(8.5), out: b(12.8), size: 114, leading: 1.06 });
    k.say(t, 'Your conversations change.', { at: b(13.3), out: b(17.6), size: 114, leading: 1.06 });
    k.say(t, 'The places you go change.', { at: b(18.1), out: b(22.4), size: 114, leading: 1.06 });
    k.say(t, 'And eventually, you change.', { at: b(22.9), out: b(27.3), size: 114, leading: 1.06 });
    k.say(t, 'So choose your environment carefully.', { at: b(27.8), out: END - 0.3, size: 98, leading: 1.06 });
    k.close(t, { at: END, title: this.title, size: 114, from: { x: F.C[3].x, y: F.C[3].y, r: 34 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Ab',
    feel: 'felt',
    lead: 'marimba',
    chords: [
      [0, 'Abadd9'],
      [5, 'Dbmaj9'],
      [8.5, 'Fm7'],
      [11, 'Ebsus4'],
      [13.5, 'Dbmaj7'],
      [16, 'Ab/C'],
      [18, 'Bbm9'],
      [20.5, 'Eb'],
      [23, 'Fm7'],
      [25.5, 'Dbmaj7'],
      [28, 'Ab/C'],
      [30, 'Bbm7'],
      [32, 'Ebsus4'],
    ],
    close: 'Abadd9',
    energy: [
      [0, 0.13],
      [4.7, 0.18],
      [5, 0.32],
      [13.5, 0.5],
      [18, 0.62],
      [23, 0.72],
      [28, 0.8],
      [32, 0.75],
      [34, 0.75],
    ],
  },
  cues: [
    ['land', 3.8, { n: 0 }],
    ['whoosh', 8.1, 9.9, { v: 0.5 }],
    ['note', 9.9, { n: 1, v: 0.5 }],
    ['note', 10.32, { n: 3, v: 0.5 }],
    ['note', 10.74, { n: 2, v: 0.5 }],
    ['note', 11.16, { n: 4, v: 0.5 }],
    ['note', 11.58, { n: 1, v: 0.5 }],
    ['note', 12, { n: 3, v: 0.5 }],
    ['note', 12.42, { n: 2, v: 0.5 }],
    ['whoosh', 12.9, 14.4, { v: 0.5 }],
    ['ticks', 13.9, 15.7, { count: 6, wide: 1 }],
    ['whoosh', 17.7, 19.2, { v: 0.5 }],
    ['note', 19.5, { n: 0, v: 0.55 }],
    ['note', 20.3, { n: 1, v: 0.55 }],
    ['note', 20.9, { n: 2, v: 0.55 }],
    ['note', 21.5, { n: 3, v: 0.55 }],
    ['note', 22.3, { n: 4, v: 0.55 }],
    ['whoosh', 22.5, 24.3, { v: 0.6 }],
    ['note', 24, { n: 2, v: 0.8 }],
    ['whoosh', 27.4, 29, { v: 0.5 }],
    ['note', 29.4, { n: 1, v: 0.75 }],
    ['note', 30.45, { n: 3, v: 0.75 }],
    ['note', 31.5, { n: 2, v: 0.75 }],
    ['note', 32.55, { n: 5, v: 0.75 }],
  ],
};
