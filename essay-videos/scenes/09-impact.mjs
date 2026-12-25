import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, alpha, noise, W, H, M, layout } from '../lib/kit.mjs';

// Driving blind, with one number on the dash. Then the band lifts and there is a star to steer by.
const b = (n) => (n * 60) / 112,
  END = b(48),
  HOOK = { size: 102, leading: 1.06 },
  HZ = 668,
  F = 620,
  CAR = 1130;
const LANE = 1.0,
  zOf = (y) => (F * 1.05) / (y - HZ),
  yOf = (z) => HZ + (F * 1.05) / z;
export default {
  title: 'Building for impact.',
  essay: '2022-03-20-9-building-for-impact',
  theme: 'dark',
  accent: 'blue',
  bpm: 112,
  setup() {
    const dt = 1 / 120,
      a = [0];
    for (let i = 1; i <= 31 / dt; i++)
      a.push(
        a[i - 1] +
          dt *
            track(i * dt, [
              [0, 4.2],
              [b(24), 4.6],
              [b(28), 7, E.io2],
              [b(37), 7],
              [b(42), 15, E.io2],
              [b(46), 15],
              [END + 1, 1.2, E.io2],
              [30, 1.2],
            ]),
      );
    return {
      D: (t) => {
        const q = clamp(t, 0, 30.9) / dt,
          i = Math.floor(q);
        return lerp(a[i], a[i + 1], q - i);
      },
      hook: layout('When you build without data, you drive with a blindfold.', HOOK),
    };
  },
  draw(k, t, s) {
    const { D, hook } = s,
      c = k.c,
      dist = D(t),
      end = seg(t, END - 0.1, END + 1.4, E.move),
      blind = 1 - seg(t, b(25.2), b(27.4), E.move);
    // the road wanders while nobody can see it, and straightens towards the star
    const sway = track(t, [
        [0, 0.35],
        [b(8), 0.5],
        [b(12), 1, E.io2],
        [b(20), 0.8],
        [b(25), 0.3, E.io2],
        [b(28), 0, E.io2],
        [30, 0],
      ]),
      bend = (z) => sway * (Math.sin(dist * 0.19 + z * 0.17) - Math.sin(dist * 0.19 + 0.32)) * z * 0.34;
    const hz = lerp(HZ, 700, end),
      sc = lerp(1, 0.56, end),
      PX = (x, z) => 540 + (((x + bend(z)) * F) / z) * sc,
      PY = (z) => hz + ((F * 1.05) / z) * sc;
    const near = 0.9 * sc, // the road always runs past the bottom of the frame
      far = 46,
      zs = Array.from({ length: 70 }, (_, i) => near * (far / near) ** (i / 69));
    // ---- road
    const edge = (x) => zs.map((z) => [PX(x, z), PY(z)]);
    const L = edge(-1.5 * LANE),
      Rr = edge(1.5 * LANE);
    c.save();
    const g = c.createLinearGradient(0, hz, 0, hz + 650 * sc);
    g.addColorStop(0, '#0B0B0E');
    g.addColorStop(1, '#1C1C22');
    k.poly([...L, ...[...Rr].reverse()], { fill: g });
    const line = (pts, w0, col, a) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const w = (w0 / zs[i]) * sc;
        k.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], {
          w: Math.max(1, w),
          color: col,
          a: a * clamp(1.25 - zs[i] / 30),
          cap: 'butt',
        });
      }
    };
    line(L, 9, '#6A6A74', 1);
    line(Rr, 9, '#6A6A74', 1);
    for (const x of [-0.5, 0.5]) {
      const per = 2.4,
        o = dist % per;
      for (let q = -o; q < 40; q += per) {
        const z0 = Math.max(0.9, q),
          z1 = Math.min(40, q + 1.1);
        if (z1 <= z0) continue;
        const p = [
          [PX(x * LANE - 0.018, z0), PY(z0)],
          [PX(x * LANE + 0.018, z0), PY(z0)],
          [PX(x * LANE + 0.018, z1), PY(z1)],
          [PX(x * LANE - 0.018, z1), PY(z1)],
        ];
        k.poly(p, { fill: '#8E8E98', a: clamp(1.2 - z0 / 28) });
      }
    }
    // ---- the way there
    const home = seg(t, b(43), b(47), E.in2),
      path = seg(t, b(27.6), b(30), E.io2),
      carX = track(t, [
        [0, 0],
        [b(9), 0.16, E.io2],
        [b(12), -0.2, E.io2],
        [b(14.6), 0.3, E.io2],
        [b(17), 0.5, E.io2],
        [b(17.6), 0.16, E.out2],
        [b(21), -0.12, E.io2],
        [b(26), 0, E.io2],
        [30, 0],
      ]),
      zc = zOf(CAR);
    if (path > 0) {
      const from = lerp(zc, 15, home ** 1.4),
        top = lerp(zc, far, path ** 3),
        z0 = end > 0 ? near : from,
        pp = [z0, ...zs.filter((z) => z > z0 && z <= top)],
        ww = 0.17;
      if (pp.length > 1) {
        const gg = c.createLinearGradient(0, hz, 0, hz + 460 * sc);
        gg.addColorStop(0, alpha(k.A, 0.95));
        if (end > 0) {
          gg.addColorStop(0.3, alpha(k.A, 0.8 * end));
          gg.addColorStop(1, alpha(k.A, 0));
        } else gg.addColorStop(1, alpha(k.A, 0.55));
        k.poly([...pp.map((z) => [PX(-ww, z), PY(z)]), ...[...pp].reverse().map((z) => [PX(ww, z), PY(z)])], { fill: gg });
      }
    }
    // ---- checkpoints
    const D0 = D(b(31.4));
    [
      ['MVP', 9],
      ['V1', 20],
      ['V2', 32],
      ['V3', 46],
    ].forEach(([q, at]) => {
      const z = at - (dist - D0);
      if (t < b(31) || z < 1.05 || z > 30) return;
      const a = clamp(1.3 - z / 24) * seg(t, b(31), b(32)) * (1 - end),
        y = PY(z),
        hw = (1.5 * F) / z;
      k.line(PX(-1.5, z), y, PX(1.5, z), y, { w: Math.max(2, 14 / z), color: '#F5F5F7', a, cap: 'butt' });
      const sz = Math.min(210, 330 / z);
      if (sz > 14)
        k.text(q, PX(0.5, z), y - sz * 0.95, {
          size: sz,
          weight: 600,
          align: 'center',
          color: '#F5F5F7',
          a,
          balance: false,
          tracking: -0.02,
        });
    });
    c.restore();
    k.foot(930, 1110, end);
    // ---- the star
    const star = seg(t, b(26.2), b(28.6)),
      sX = 540,
      sY = hz - 6,
      tw = 1 + 0.08 * Math.sin(t * 3),
      arr = seg(t, b(43), b(46.8), E.in2);
    if (star > 0) {
      k.glow(sX, sY, lerp(150, 330, arr) * star * tw * lerp(1, 0.8, end), '#BFD4FF', 0.5 * star);
      const ln = lerp(74, 170, arr) * star * tw * lerp(1, 0.8, end);
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        const gr = c.createLinearGradient(sX - dx * ln, sY - dy * ln, sX + dx * ln, sY + dy * ln);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(0.5, 'rgba(255,255,255,.95)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.save();
        c.strokeStyle = gr;
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(sX - dx * ln, sY - dy * ln);
        c.lineTo(sX + dx * ln, sY + dy * ln);
        c.stroke();
        c.restore();
      }
      k.dot(sX, sY, lerp(9, 17, arr) * star, '#FFFFFF');
    }
    // ---- the blindfold, and the one number on it
    if (blind > 0) {
      const y0 = 600 - (1 - blind) * 330,
        hB = 430 * blind;
      k.box(-30, y0, W + 60, hB, { fill: '#17171B' });
      k.line(0, y0 + hB, W, y0 + hB, { w: 2, color: '#33333A' });
      k.line(0, y0, W, y0, { w: 2, color: '#33333A' });
      const na = seg(t, b(17.6), b(18.8)) * (1 - seg(t, b(24.4), b(25.2), E.io2));
      if (na > 0) {
        const n = k.hold(t, 'distance', Math.floor(dist * 137).toLocaleString('en-US'));
        k.text(n, 540, 740, { size: 168, weight: 600, align: 'center', tnum: true, tracking: -0.035, a: na, balance: false });
        k.text('distance traveled', 540, 892, { size: 42, weight: 500, align: 'center', color: k.T.sub, a: na, balance: false });
      }
      if (blind < 1) k.veil(440, 600, 1 - blind);
    }

    // ---- the dot drives
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      R = 40,
      jolt = Math.exp(-Math.max(0, t - b(17)) * 7) * (t > b(17) ? 1 : 0),
      X0 = PX(carX, zc);
    let d = hop(t, [
      [b(1.4), p0.x, p0.y, p0.r],
      [b(3.6), X0, CAR, R, E.io3, 20],
    ]);
    if (t > b(3.6)) {
      const zz = lerp(zc, 15, home ** 1.4);
      d = {
        x: PX(carX * (1 - home), zz) + jolt * 16 * Math.sin(t * 70),
        y: PY(zz) - (zz > zc ? 0 : 0),
        r: Math.max(12, ((R * zc) / zz) * lerp(1, 1.5, home)),
      };
    }
    if (t < END) {
      if (t > b(3)) k.glow(d.x, d.y, d.r * 3.6, k.A, 0.32);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'When you build without data, you drive with a blindfold.', { mode: 'still', out: b(7.4), noDot: true, ...HOOK });
    [
      ['Will you get to some place?', 7.9],
      ['Maybe.', 10],
      ['Would you crash?', 12.2],
      ['Maybe.', 13.8],
    ].forEach(([q, at], i) => k.say(t, q, { at: b(at), out: b(17), size: 78, y: 132 + i * 102, balance: false }));
    k.say(t, 'You can only collect data on how much distance you traveled.', { at: b(17.6), out: b(24.8), size: 92 });
    k.say(t, 'Decide on a north star metric.', { at: b(25.6), out: b(31.2), size: 108, leading: 1.06 });
    k.say(t, 'Validate the MVP.', { at: b(31.7), out: b(39.4), size: 108 });
    k.say(t, 'Discard or improve.', { at: b(34.6), out: b(39.4), size: 108, y: 132 + 118 });
    k.say(t, 'Build a successful product that the customer loves.', { at: b(39.9), out: END - 0.3, size: 96 });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: PY(15), r: 14 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'C',
    feel: 'drive',
    lead: 'glass',
    chords: [
      [0, 'Am9'],
      [8, 'Fmaj7'],
      [12.5, 'C/E'],
      [17, 'Am7'],
      [22, 'Fmaj7'],
      [26, 'C'],
      [30, 'G/B'],
      [33, 'Am7'],
      [37, 'Fmaj9'],
      [41, 'C/E'],
      [44, 'G7sus4'],
    ],
    close: 'Cadd9',
    energy: [
      [0, 0.14],
      [4, 0.2],
      [8, 0.44],
      [12, 0.6],
      [16.9, 0.7],
      [17.4, 0.12],
      [21, 0.32],
      [25.4, 0.4],
      [26, 0.75],
      [33, 0.88],
      [41, 1],
      [45, 0.9],
      [48, 0.8],
    ],
  },
  cues: [
    ['land', 3.6, { n: 0 }],
    ['whoosh', 3.6, 8, { v: 0.5, f: [180, 420] }],
    ['thud', 17, { v: 1.2 }],
    ['hush', 17, 18.4, { v: 0.85 }],
    ['ticks', 17.6, 24.6, { count: 40, from: 0.5, to: 0.35 }],
    ['whoosh', 25, 27.4, { v: 1, f: [300, 2200] }],
    ['note', 26.6, { n: 7, v: 0.9 }],
    ['run', 27.6, 30, { n0: 0, n1: 6, count: 7, from: 0.5, to: 0.7 }],
    ['note', 31.4, { n: 1, v: 0.8 }],
    ['note', 33.8, { n: 3, v: 0.8 }],
    ['note', 36.2, { n: 4, v: 0.8 }],
    ['note', 38.6, { n: 6, v: 0.8 }],
    ['whoosh', 42.6, 47.6, { v: 0.8, f: [260, 1700], peak: 0.8 }],
    ['swell', 44.5, 48, { v: 0.6 }],
  ],
};
