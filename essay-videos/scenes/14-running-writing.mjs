import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, W, H, M, layout } from '../lib/kit.mjs';

// One line: it is a trail, then a road, then handwriting, then a running track made of handwriting.
const b = (n) => n * 0.5,
  END = b(51),
  HOOK = { size: 104, leading: 1.06 },
  GY = 1030,
  LAND = b(3); // 120 bpm
const hash = (a, c = 0) => {
  const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// cursive: each letter is one loop with its own width, swing and height, joined into words
const LETTERS = [
  [50, 24, 78],
  [50, 24, 78],
  [54, 27, 182],
  [38, 4, 60],
  [42, 7, 66],
  [42, 7, 66],
  [54, 26, -92],
  [44, 9, 138],
];
const TEXT = (() => {
  const out = [];
  let x = 0;
  for (let w = 0; x < 2e5; w++) {
    const n = 2 + Math.floor(hash(w, 1) * 6);
    for (let j = 0; j < n; j++) {
      const q = LETTERS[Math.floor(hash(w * 9 + j, 3) * LETTERS.length)];
      out.push([x, ...q]);
      x += q[0];
    }
    out.push([x, 34, 0, 0]);
    x += 34;
  }
  return out;
})();
function pen(u, z) {
  const q = u / z;
  let lo = 0,
    hi = TEXT.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (TEXT[m][0] <= q) lo = m;
    else hi = m;
  }
  const [x, w, a, h] = TEXT[lo],
    f = clamp((q - x) / w) * TAU;
  return { dx: a * Math.sin(f) * z, up: ((h * (1 - Math.cos(f))) / 2) * z };
}
const TX = 540,
  TY = 925,
  TL = 152,
  R0 = 104,
  LANE = 23,
  LAPS = 10,
  STEP = 0.75;
function stadium(R, s) {
  const P = 4 * TL + TAU * R;
  let d = (s % 1) * P;
  if (d < TL) return [d, -R, 0, -1];
  d -= TL;
  if (d < Math.PI * R) {
    const a = -Math.PI / 2 + d / R;
    return [TL + Math.cos(a) * R, Math.sin(a) * R, Math.cos(a), Math.sin(a)];
  }
  d -= Math.PI * R;
  if (d < 2 * TL) return [TL - d, R, 0, 1];
  d -= 2 * TL;
  if (d < Math.PI * R) {
    const a = Math.PI / 2 + d / R;
    return [-TL + Math.cos(a) * R, Math.sin(a) * R, Math.cos(a), Math.sin(a)];
  }
  d -= Math.PI * R;
  return [-TL + d, -R, 0, -1];
}
export default {
  title: 'Running 12 miles & writing as a sport.',
  essay: '2026-08-10-running-12-miles-and-writing-as-a-sport',
  theme: 'light',
  accent: 'red',
  bpm: 120,
  setup() {
    const dt = 1 / 240,
      a = [0];
    for (let i = 1; i <= 30 / dt; i++)
      a.push(
        a[i - 1] +
          dt *
            track(i * dt, [
              [0, 0],
              [LAND, 0],
              [b(4.6), 330, E.io2],
              [b(9), 350],
              [b(11.6), 640, E.io2],
              [b(15), 640],
              [b(16.4), 360, E.io2],
              [b(22), 360],
              [b(24.6), 0, E.io2],
              [30, 0],
            ]),
      );
    const U = (t) => {
      const q = clamp(t, 0, 30) / dt,
        i = Math.min(a.length - 2, Math.floor(q));
      return lerp(a[i], a[i + 1], q - i);
    };
    const HA = U(b(8.4)),
      HB = U(b(11.4)),
      WA = U(b(15.8)),
      WB = U(b(22.2));
    const hill = (u) => {
      const e = lerp(0.35, 1, smooth((u + 260) / 700)) * (1 - smooth((u - HA) / (HB - HA)));
      return e <= 0
        ? 0
        : e *
            (330 * clamp(0.46 + 0.85 * noise(u * 0.0029 + 4.1, 3.3)) ** 1.25 +
              40 * noise(u * 0.0115, 1.2) +
              13 * noise(u * 0.041, 2.4));
    };
    const amp = (u) => smooth((u - WA) / 70) * (1 - smooth((u - (WB - 190)) / 190));
    const lineAt = (u) => {
      if (u < WA) return [u, GY - hill(u)];
      const p = pen(Math.max(0, u - WA), 0.92),
        m = amp(u);
      return [u + p.dx * m, GY - p.up * m];
    };
    // the track: ten laps of handwriting, one lap further out each time
    const pts = [],
      mark = [0];
    for (let n = 0; n < LAPS; n++) {
      const R = R0 + n * LANE,
        P = 4 * TL + TAU * R,
        N = Math.round(P / STEP);
      for (let i = 0; i < N; i++) {
        const f = i / N,
          r = R + LANE * smooth((f - 0.93) / 0.07),
          d = pts.length * STEP,
          w = pen(d + 900, 0.125),
          q = stadium(r, f + w.dx / P);
        pts.push([q[0] + q[2] * w.up, q[1] + q[3] * w.up]);
      }
      mark.push(pts.length);
    }
    return {
      U,
      HB,
      WA,
      WB,
      hill,
      lineAt,
      pts,
      mark,
      hook: layout('In five to ten years, writing would actually become a sport.', HOOK),
    };
  },
  draw(k, t, s) {
    const { U, HB, WA, hill, lineAt, pts, mark, hook } = s,
      c = k.c;
    const u = U(t),
      X = lerp(210, 470, seg(t, LAND, b(9), E.io2)),
      sx = (x) => x - u + X,
      out = seg(t, b(23.6), b(25.2), E.io2);
    // ---- trail and road
    if (out < 1)
      k.group(
        () => {
          const x0 = u - X - 20,
            x1 = u - X + W + 20,
            area = [];
          for (let x = x0; x <= x1; x += 6) area.push([sx(x), GY - hill(x)]);
          const flat = 1 - smooth((u - HB + 500) / 700);
          if (flat > 0) k.poly([...area, [W + 20, H], [-20, H]], { fill: '#E9E9ED', a: flat });
          const ahead = [];
          for (let x = u; x <= Math.min(x1, WA); x += 6) ahead.push([sx(x), GY - hill(x)]);
          k.poly(ahead, { stroke: '#BDBDC4', sw: 6, close: false });
          if (t >= LAND) {
            const done = [];
            for (let q = Math.max(x0, 0) - 0; q < u; q += q < WA ? 6 : 2.4) {
              const p = lineAt(q);
              done.push([sx(p[0]), p[1]]);
            }
            const e = lineAt(u);
            done.push([sx(e[0]), e[1]]);
            k.poly(done, { stroke: k.A, sw: 9, close: false });
          }
          const back = [];
          for (let x = x0; x <= 0; x += 6) back.push([sx(x), GY - hill(x)]);
          if (back.length > 1) k.poly(back, { stroke: '#BDBDC4', sw: 6, close: false });
          if (t < LAND) k.poly(area, { stroke: '#BDBDC4', sw: 6, close: false });
        },
        { a: 1 - out },
      );
    // ---- miles
    const ma = seg(t, b(4), b(5)) * (1 - seg(t, b(14), b(15), E.io2));
    if (ma > 0) {
      const mi = k.hold(t, 'miles', (12 * clamp(u / HB)).toFixed(1)),
        l = k.text(mi, M, 1204, { size: 92, weight: 600, tnum: true, tracking: -0.03, a: ma, balance: false });
      k.text('miles', M + l.w + 20, 1204 + l.cap - 27, { size: 38, weight: 500, color: k.T.sub, a: ma, balance: false });
    }
    // ---- the track
    const on = seg(t, b(23.6), b(25.6)),
      laps = track(t, [
        [b(25), 0],
        [b(31.4), 1.6667, E.io2],
        [b(32.4), 1.6667],
        [b(34.4), 2.5, E.io2],
        [b(35.2), 2.5],
        [b(40.4), 10, E.io2],
        [30, 10],
      ]),
      end = seg(t, END + 0.1, END + 1.4, E.move);
    const vict = seg(t, b(42), b(48.6), E.io2),
      RO = R0 + LAPS * LANE + 26,
      ts = lerp(1, 0.66, end),
      ty = lerp(TY, 868, end);
    let tip = null;
    if (on > 0)
      k.group(
        () => {
          for (let n = 0; n <= LAPS; n++) {
            const R = R0 + n * LANE - 7;
            c.save();
            c.globalAlpha *= 1;
            c.strokeStyle = '#DCDCE1';
            c.lineWidth = 1.5;
            c.beginPath();
            c.roundRect(TX - TL - R, TY - R, 2 * (TL + R), 2 * R, R);
            c.stroke();
            c.restore();
          }
          const n = Math.min(LAPS - 1, Math.floor(laps)),
            last = Math.floor(lerp(mark[n], mark[n + 1], laps - n)) - 1;
          if (last > 1) {
            c.save();
            c.strokeStyle = k.T.ink;
            c.lineWidth = 2.1;
            c.lineJoin = 'round';
            c.lineCap = 'round';
            for (let a = 0; a < last; a += 160) {
              c.beginPath();
              c.moveTo(TX + pts[a][0], TY + pts[a][1]);
              for (let i = a + 1; i <= Math.min(last, a + 160); i++) c.lineTo(TX + pts[i][0], TY + pts[i][1]);
              c.stroke();
            }
            c.restore();
          }
          if (vict > 0) {
            const e = [];
            for (let i = 0; i <= 200 * vict; i++) {
              const q = stadium(RO, i / 200);
              e.push([TX + q[0], TY + q[1]]);
            }
            const q = stadium(RO, Math.min(0.9999, vict));
            e.push([TX + q[0], TY + q[1]]);
            k.poly(e, { stroke: k.A, sw: 8, close: false });
          }
          const p = pts[Math.max(0, last)] ?? pts[0];
          tip = { x: TX + p[0], y: TY + p[1] };
          const hr = laps * 2.4,
            hh = Math.floor(hr + 0.001),
            mm = Math.floor((hr - hh) * 60 + 0.01),
            clock = k.hold(t, 'hours', `${hh}:${String(Math.max(0, mm)).padStart(2, '0')}`),
            na = seg(t, b(26), b(27));
          k.text(clock, TX, TY - 50, {
            size: 88,
            weight: 600,
            align: 'center',
            tnum: true,
            tracking: -0.03,
            a: na,
            balance: false,
          });
          k.text('hours', TX, TY + 36, { size: 36, weight: 500, align: 'center', color: k.T.sub, a: na, balance: false });
        },
        { a: on, s: ts * lerp(0.94, 1, on), ox: TX, oy: TY, y: ty - TY },
      );

    // ---- the dot runs, glides, writes
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      R = 26;
    let d;
    if (t < LAND)
      d = hop(t, [
        [b(1.3), p0.x, p0.y, p0.r],
        [LAND, sx(0), GY - hill(0) - R - 3, R, E.in2, 0, 0.3],
      ]);
    else {
      const e = lineAt(u),
        run = (1 - smooth((u - HB + 200) / 500)) * smooth((t - LAND) * 3),
        wr = smooth((u - WA + 60) / 120),
        hopY = Math.abs(Math.sin((t - LAND) * Math.PI * 2)) * 34 * run;
      d = { x: sx(e[0]), y: lerp(GY - hill(u) - R - 3 - hopY, e[1], wr), r: lerp(R, 21, wr) };
    }
    if (tip) {
      const q = stadium(R0, 0),
        go = seg(t, b(23.8), b(25), E.io2);
      d = {
        x: lerp(d.x, t < b(25) ? TX + q[0] : tip.x, go),
        y: lerp(d.y, t < b(25) ? TY + q[1] : tip.y, go),
        r: lerp(d.r, 17, go),
      };
    }
    if (t > b(40.8)) {
      const q = stadium(RO, Math.min(0.9999, vict)),
        go = seg(t, b(40.8), b(42), E.io2);
      d = { x: lerp(d.x, TX + q[0], go), y: lerp(d.y, TY + q[1], go), r: lerp(17, 28, go) };
    }
    if (t < END) {
      k.dot(d.x, d.y, d.r + 7, k.T.bg, t > b(25) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'In five to ten years, writing would actually become a sport.', { mode: 'still', out: b(8), noDot: true, ...HOOK });
    k.say(t, 'Walking and running became optional.', { at: b(8.6), out: b(14.8), size: 108, leading: 1.06 });
    k.say(t, 'I think writing is becoming optional, and even reading too.', { at: b(15.4), out: b(23), size: 96 });
    k.say(t, 'People will come to ultra-writing marathons and write continuously,', { at: b(23.9), out: b(30.1), size: 88 });
    ['for four hours straight,', 'six hours straight,', 'one day straight.'].forEach((q, i) =>
      k.say(t, q, { at: b([30.8, 33.4, 36.4][i]), out: b(41), y: 132 + i * 110, size: 98, stagger: 0.05 }),
    );
    k.say(t, 'I still want to write when I have something worth writing about.', { at: b(41.6), out: END - 0.3, size: 88 });
    k.close(t, {
      at: END,
      title: 'Running 12 miles\n& writing as a sport.',
      size: 104,
      from: { x: TX, y: TY - RO, r: 28 },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'Eb',
    feel: 'drive',
    lead: 'marimba',
    chords: [
      [0, 'Cm9'],
      [4, 'Abmaj7'],
      [8, 'Eb/G'],
      [12, 'Bb'],
      [16, 'Cm7'],
      [20, 'Abmaj7'],
      [24, 'Eb'],
      [28, 'Bb/D'],
      [31, 'Cm7'],
      [34, 'Abmaj7'],
      [37, 'Eb/G'],
      [41, 'Abmaj9'],
      [45, 'Bbsus4'],
      [48, 'Bb'],
    ],
    close: 'Ebadd9',
    energy: [
      [0, 0.12],
      [3, 0.3],
      [4, 0.56],
      [8, 0.72],
      [11.4, 0.5],
      [15, 0.38],
      [23.5, 0.42],
      [24, 0.6],
      [31, 0.78],
      [37, 1],
      [41, 0.72],
      [46, 0.9],
      [49, 0.8],
      [51, 0.8],
    ],
  },
  cues: [
    ['land', 3, { n: 0 }],
    ['tick', 4, { n: 4, v: 0.55 }],
    ['tick', 5, { n: 5, v: 0.55 }],
    ['tick', 6, { n: 6, v: 0.55 }],
    ['tick', 7, { n: 7, v: 0.55 }],
    ['tick', 8, { n: 8, v: 0.55 }],
    ['tick', 9, { n: 9, v: 0.55 }],
    ['whoosh', 9, 13, { v: 0.5, f: [320, 1100] }],
    ['scribble', 15.8, 22.2, { v: 1.1, rate: 7 }],
    ['scribble', 25, 40.4, { v: 0.8, rate: 10 }],
    ['ticks', 35.4, 40.4, { count: 22, pow: 0.8, from: 0.5, to: 0.4 }],
    ['note', 31.4, { n: 1, v: 0.7 }],
    ['note', 34.4, { n: 3, v: 0.7 }],
    ['note', 40.4, { n: 5, v: 1 }],
    ['run', 42, 48.4, { n0: 0, n1: 8, count: 14, from: 0.45, to: 0.75 }],
    ['swell', 47.5, 51, { v: 0.5 }],
  ],
};
