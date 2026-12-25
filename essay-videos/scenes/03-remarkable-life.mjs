import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, W, H, M, layout, ACCENTS } from '../lib/kit.mjs';

// One line, never lifted: a car, a day, some people, a toothbrush, a page of writing. It closes into a small world, and the dot reads it once around.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 112, leading: 1.06 },
  PI = Math.PI; // 80 bpm
function life() {
  const P = [[0, 0]],
    at = {},
    go = (x, y) => P.push([x, y]),
    last = () => P[P.length - 1],
    mark = (n) => (at[n] = P.length - 1);
  const cb = (ax, ay, bx, by, x, y, n = 24) => {
    const [x0, y0] = last();
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        m = 1 - t;
      go(
        m * m * m * x0 + 3 * m * m * t * ax + 3 * m * t * t * bx + t * t * t * x,
        m * m * m * y0 + 3 * m * m * t * ay + 3 * m * t * t * by + t * t * t * y,
      );
    }
  };
  const ln = (x, y) => {
    const [x0, y0] = last(),
      n = Math.max(1, Math.round(Math.hypot(x - x0, y - y0) / 12));
    for (let i = 1; i <= n; i++) go(lerp(x0, x, i / n), lerp(y0, y, i / n));
  };
  const arc = (cx, cy, r, a0, a1) => {
    const n = Math.max(12, Math.round((Math.abs(a1 - a0) * r) / 7));
    for (let i = 1; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      go(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  // the car
  let x = 100;
  ln(x - 46, 0);
  mark('car0');
  cb(x - 14, 0, x - 8, -18, x - 6, -48);
  cb(x - 4, -88, x + 8, -112, x + 34, -122);
  cb(x + 96, -142, x + 150, -212, x + 268, -214);
  cb(x + 350, -214, x + 392, -166, x + 440, -136);
  cb(x + 520, -128, x + 594, -118, x + 620, -84);
  cb(x + 634, -64, x + 632, -42, x + 612, -38);
  ln(x + 553, -38);
  arc(x + 494, -38, 59, 0, -PI);
  ln(x + 197, -38);
  arc(x + 138, -38, 59, 0, -PI);
  ln(x + 26, -38);
  cb(x - 2, -38, x + 2, -4, x + 40, 0);
  ln(x + 138, 0);
  arc(x + 138, -42, 42, PI / 2, PI / 2 - TAU);
  ln(x + 494, 0);
  arc(x + 494, -42, 42, PI / 2, PI / 2 - TAU);
  mark('car1');
  // the day
  x += 780;
  at.day = x;
  ln(x, 0);
  mark('day0');
  arc(x + 185, 0, 185, PI, TAU);
  mark('day1');
  // the people
  x += 520;
  at.men = x;
  ln(x, 0);
  mark('men0');
  for (const [h, w] of [
    [158, 138],
    [204, 146],
    [132, 124],
  ]) {
    const cx = x + w / 2,
      r = 37;
    cb(x + 2, -h * 0.62, x + w * 0.02, -h * 0.92, cx - 16, -h + 2.6);
    arc(cx, -h - 30.7, r, PI / 2 + 0.45, PI / 2 - 0.45 + TAU);
    cb(x + w * 0.98, -h * 0.92, x + w - 2, -h * 0.62, x + w, 0);
    x += w + 20;
    ln(x, 0);
  }
  mark('men1');
  // the toothbrush
  x += 200;
  at.brush = x;
  ln(x - 130, 0);
  mark('br0');
  cb(x - 66, 0, x - 66, -116, x + 2, -116);
  mark('fill0');
  cb(x + 120, -122, x + 260, -124, x + 370, -108);
  cb(x + 410, -102, x + 440, -102, x + 474, -103);
  for (let i = 0; i < 7; i++) {
    const q = x + 480 + i * 19;
    ln(q, -103);
    ln(q, -158);
    ln(q + 9.5, -158);
    ln(q + 9.5, -103);
  }
  arc(x + 612, -90, 13, -PI / 2, PI / 2);
  ln(x + 474, -77);
  cb(x + 440, -79, x + 410, -80, x + 370, -76);
  cb(x + 260, -62, x + 120, -64, x + 2, -70);
  mark('fill1');
  cb(x - 46, -72, x - 46, 0, x + 26, 0);
  mark('br1');
  // the writing
  x += 760;
  ln(x, 0);
  mark('wr0');
  const from = x,
    PEN = { e: [50, 24, 78], l: [54, 27, 182], u: [38, 4, 60], n: [42, 7, 66], g: [54, 26, -92], t: [44, 9, 138] }; // width, swing, height
  for (const q of 'eul enlue gne lue euntl eg nule tenl eue lgne nu elune') {
    if (q === ' ') {
      x += 34;
      ln(x, 0);
      continue;
    }
    const [w, a, h] = PEN[q];
    for (let i = 1; i <= 26; i++) {
      const f = (i / 26) * TAU;
      go(x + (w * i) / 26 + a * Math.sin(f), (-(1 - Math.cos(f)) * h) / 2);
    }
    x += w;
  }
  mark('wr1');
  at.len = x - from;
  ln(x + 60, 0);
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const S = {};
  for (const q of ['car0', 'car1', 'day0', 'day1', 'men0', 'men1', 'br0', 'br1', 'wr0', 'wr1', 'fill0', 'fill1']) S[q] = L[at[q]];
  const X = x + 60,
    bins = Array(Math.ceil(X / 6) + 1).fill(0);
  for (const [px, py] of P) {
    const i = clamp(Math.round(px / 6), 0, bins.length - 1);
    bins[i] = Math.max(bins[i], -py);
  }
  const n = bins.length,
    hill = bins.map((_, i) => {
      let a = 0,
        w = 0;
      for (let j = -16; j <= 16; j++) {
        const q = Math.exp(-(j * j) / 90);
        a += Math.max(...[-6, -3, 0, 3, 6].map((e) => bins[(i + j + e + n * 2) % n])) * q;
        w += q;
      }
      return a / w;
    });
  return {
    P,
    L,
    S,
    at,
    X,
    total: L[L.length - 1],
    top: (px) => {
      const q = (((px % X) + X) % X) / 6,
        i = Math.floor(q);
      return lerp(hill[i % n], hill[(i + 1) % n], q - i);
    },
  };
}
export default {
  title: 'How to design a remarkable life.',
  essay: '2020-02-02-3-special-edition-how-to-design-a-remarkable-life',
  theme: 'light',
  accent: 'blue',
  bpm: 80,
  setup() {
    return { ...life(), hook: layout('What life would you be living if you didn’t fear failure?', HOOK) };
  },
  draw(k, t, s) {
    const { P, L, S, at, X, total, top, hook } = s,
      R0 = X / TAU,
      end = seg(t, END - 0.1, END + 1.4, E.move);
    const RZ = 0.36,
      rz = 0.25,
      MID = 962,
      MY = at.men + 224,
      SUN = at.day + 185,
      CAR = 410;
    const curl = track(t, [
        [b(3.2), 1],
        [b(7), 0, E.move],
        [b(27.2), 0],
        [b(30), 1, E.move],
        [30, 1],
      ]),
      K = curl / R0;
    const pen = track(t, [
      [b(3.4), 0],
      [b(9.3), S.car0, E.io2],
      [b(12.2), S.car1, E.io2],
      [b(12.9), S.day0, E.io2],
      [b(15.7), S.day1, E.sine],
      [b(16.4), S.men0, E.io2],
      [b(19), S.men1, E.io2],
      [b(20), S.br0, E.io2],
      [b(22.2), S.br1, E.io2],
      [b(23.4), S.wr0, E.io2],
      [b(27.4), S.wr1, E.io2],
      [b(27.9), total, E.out2],
      [30, total],
    ]);
    const read = seg(t, b(28.8), b(33.9), E.io2) * (X + CAR) + Math.max(0, t - b(33.9)) * 14,
      penX = (() => {
        let lo = 0,
          hi = L.length - 1;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          if (L[m] <= pen) lo = m;
          else hi = m;
        }
        const f = clamp((pen - L[lo]) / (L[hi] - L[lo] || 1));
        return { i: lo, x: lerp(P[lo][0], P[hi][0], f), y: lerp(P[lo][1], P[hi][1], f) };
      })();
    // ---- camera: which stretch of the line sits in the middle of the frame, and how round the world is
    const brX = at.brush + 285,
      xa =
        t < b(23.2)
          ? track(t, [
              [b(3.2), CAR],
              [b(12), CAR],
              [b(13.4), SUN, E.io2],
              [b(15.7), SUN],
              [b(17), MY, E.io2],
              [b(19), MY],
              [b(20.6), brX, E.io2],
              [30, brX],
            ])
          : t < b(27.2)
            ? lerp(brX, penX.x - 250, seg(t, b(22.9), b(24.6), E.io2))
            : lerp(penX.x - 250, X, seg(t, b(27.2), b(29.4), E.io2)) + read;
    const z = lerp(
        track(t, [
          [b(3.2), RZ],
          [b(7), 1.3, E.move],
          [b(12.2), 1.3],
          [b(13.4), 1.8, E.io2],
          [b(15.8), 1.8],
          [b(17), 1.55, E.io2],
          [b(19.2), 1.55],
          [b(20.6), 1.24, E.io2],
          [b(23), 1.24],
          [b(24.4), 1.05, E.io2],
          [b(27.2), 1.05],
          [b(30), RZ, E.move],
          [30, RZ],
        ]),
        rz,
        end,
      ),
      by = lerp(
        track(t, [
          [b(3.2), MID - R0 * RZ],
          [b(7), 1160, E.move],
          [b(27.2), 1160],
          [b(30), MID - R0 * RZ, E.move],
          [30, MID - R0 * RZ],
        ]),
        872 - R0 * rz,
        end,
      );
    const map = (x, h) => {
      if (K < 1e-6) return [540 + (x - xa) * z, by - h * z];
      const f = (x - xa) * K,
        q = 1 / K + h;
      return [540 + z * q * Math.sin(f), by + z / K - z * q * Math.cos(f)];
    };
    const round = curl > 0.5,
      seen = (x) => round || Math.abs(x - xa) < 760 / z;
    const run = (i0, i1, tip) => {
      const out = [[]];
      for (let i = i0; i <= i1; i++) {
        if (seen(P[i][0])) out[out.length - 1].push(map(P[i][0], -P[i][1]));
        else if (out[out.length - 1].length) out.push([]);
      }
      if (tip) out[out.length - 1].push(tip);
      return out;
    };
    // ---- the ground, which is a world
    if (round) {
      k.dot(540, by + z / K, R0 * z * Math.pow(1 / curl, 1), '#FFFFFF', smooth((curl - 0.97) / 0.03));
    }
    const G = [];
    for (let i = 0; i <= 260; i++) {
      const x = round ? (X * i) / 260 : xa + ((i / 260 - 0.5) * 1500) / z;
      if (!round && (x < 0 || x > X)) continue;
      G.push(map(x, 0));
    }
    if (G.length > 1) k.poly(G, { stroke: '#D2D2D8', sw: 3.4, close: curl > 0.999 });
    // ---- the life you could be living, as a faint plan
    const plan = 1 - seg(t, b(26.6), b(28), E.io2),
      lw = lerp(lerp(5.2, 4.2, end), 7, smooth((z - 0.36) / 0.7)),
      draw = (rs, col, w, a = 1) => rs.forEach((r) => r.length > 1 && k.poly(r, { stroke: col, sw: w, close: false, a }));
    if (plan > 0) draw(run(0, P.length - 1), mix('#CDCDD4', '#A3A3AD', curl), 4, plan * lerp(0.62, 1, curl));
    // ---- the toothbrush gets its colour
    const f0 = at.fill0,
      f1 = at.fill1,
      paint = [
        ['blue', 21.9],
        ['pink', 22.3],
        ['yellow', 22.7],
        ['green', 23.1],
        ['blue', 23.6],
      ];
    let pi = -1;
    paint.forEach((q, i) => {
      if (t >= b(q[1])) pi = i;
    });
    if (pi >= 0 && (round || Math.abs(brX - xa) < 1600)) {
      const pts = [];
      for (let i = f0; i <= f1; i++) pts.push(map(P[i][0], -P[i][1]));
      const cap = at.brush;
      for (let i = 1; i < 10; i++) {
        const a = PI / 2 + (PI * i) / 10;
        pts.push(map(cap + 2 + Math.cos(a) * 23, 93 - Math.sin(a) * 23));
      }
      const col = ACCENTS[paint[pi][0]].light,
        prev = pi ? ACCENTS[paint[pi - 1][0]].light : '#FFFFFF';
      k.poly(pts, { fill: mix(prev, col, smooth((t - b(paint[pi][1])) / 0.16)) });
    }
    // ---- the line you draw
    const tip = map(penX.x, -penX.y);
    if (pen > 0) draw(run(0, penX.i, tip), k.T.ink, lw);
    if (!round) k.veil(440, 590, 1);

    // ---- the dot is the pen, and for a while the sun
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      sun = seg(t, b(13), b(14), E.io2) * (1 - seg(t, b(15), b(15.8), E.io2)),
      rd = seg(t, b(28), b(29.2), E.io2);
    let d = { x: tip[0], y: tip[1], r: lerp(20, 46, sun) };
    if (t < b(3.2))
      d = hop(t, [
        [b(1.6), p0.x, p0.y, p0.r],
        [b(3.2), ...map(0, 0), 20, E.io3, 30],
      ]);
    if (rd > 0) {
      const h = top(xa),
        q = map(xa, h),
        r = 24;
      d = {
        x: lerp(tip[0], q[0], rd),
        y: lerp(tip[1], q[1] - r - 5, rd) - 60 * Math.sin(PI * rd) * (rd < 1 ? 1 : 0),
        r: lerp(20, r, rd),
      };
    }
    if (t < END) {
      k.dot(d.x, d.y, d.r + 7, k.T.bg, t > b(3) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'What life would you be living if you didn’t fear failure?', { mode: 'still', out: b(5.6), noDot: true, ...HOOK });
    k.say(t, 'I got this exercise\nfrom Debbie Millman.', { at: b(6), out: b(9), size: 96 });
    k.say(t, 'What kind of car do you drive?', { at: b(9.4), out: b(12.4), size: 116, leading: 1.06 });
    k.say(t, 'What does your day look like?', { at: b(12.8), out: b(15.8), size: 116, leading: 1.06 });
    k.say(t, 'Who are the people you are hanging out with?', { at: b(16.2), out: b(19.8), size: 104 });
    k.say(t, 'What color is your toothbrush?', { at: b(20.3), out: b(23.4), size: 116, leading: 1.06 });
    k.say(t, 'Write like there is no tomorrow.', { at: b(23.9), out: b(27.6), size: 116, leading: 1.06 });
    k.say(t, 'Read it once every year.', { at: b(28), out: END - 0.3, size: 116, leading: 1.06 });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: MID - R0 * RZ - top(CAR) * RZ - 29, r: 24 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'F',
    feel: 'felt',
    lead: 'glass',
    chords: [
      [0, 'Fadd9'],
      [6, 'C/E'],
      [9.5, 'Dm7'],
      [12.8, 'Bbmaj7'],
      [16, 'F/A'],
      [20, 'Gm9'],
      [24, 'Bbmaj9'],
      [28, 'F/A'],
      [31, 'Csus4'],
    ],
    close: 'Fadd9',
    energy: [
      [0, 0.13],
      [5.6, 0.2],
      [6, 0.36],
      [12.8, 0.48],
      [20, 0.6],
      [24, 0.72],
      [28, 0.9],
      [32, 0.7],
      [34, 0.75],
    ],
  },
  cues: [
    ['land', 3.2, { n: 0 }],
    ['whoosh', 3.3, 7, { v: 0.45, f: [300, 800] }],
    ['scribble', 9.4, 12.1, { v: 0.9 }],
    ['note', 12.2, { n: 2, v: 0.5 }],
    ['scribble', 13, 15.6, { v: 0.6, rate: 3 }],
    ['note', 13.5, { n: 4, v: 0.6 }],
    ['scribble', 16.4, 18.9, { v: 0.9 }],
    ['scribble', 20, 21.8, { v: 0.8 }],
    ['note', 21.9, { n: 1, v: 0.55 }],
    ['note', 22.3, { n: 3, v: 0.55 }],
    ['note', 22.7, { n: 2, v: 0.55 }],
    ['note', 23.1, { n: 4, v: 0.55 }],
    ['note', 23.6, { n: 5, v: 0.55 }],
    ['scribble', 23.7, 27.3, { v: 1, rate: 8 }],
    ['whoosh', 27.2, 30, { v: 0.6, f: [320, 1100] }],
    ['shimmer', 29, 33, { count: 12, v: 0.4 }],
  ],
};
