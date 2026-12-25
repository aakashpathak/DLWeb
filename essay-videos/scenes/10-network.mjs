import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// A globe of people. One of them knows everybody. The dot keeps going back to that one, and the rest lights up.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 108, leading: 1.06 },
  CX = 540,
  CY = 930,
  R3 = 372; // 96 bpm
const norm = (v) => {
  const l = Math.hypot(...v);
  return v.map((q) => q / l);
};
const slerp = (p, q, u) => {
  const d = clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1),
    o = Math.acos(d) || 1e-6,
    s = Math.sin(o),
    a = Math.sin((1 - u) * o) / s,
    c = Math.sin(u * o) / s;
  return [0, 1, 2].map((i) => p[i] * a + q[i] * c);
};
export default {
  title: 'Your network is your net worth.',
  essay: '2022-05-16-10-your-network-is-your-net-worth',
  theme: 'dark',
  accent: 'teal',
  bpm: 96,
  setup() {
    const r = rng(10),
      N = 560,
      GA = Math.PI * (3 - Math.sqrt(5)),
      v = Array.from({ length: N }, (_, i) => {
        const y = 1 - (2 * (i + 0.5)) / N,
          q = Math.sqrt(1 - y * y),
          a = i * GA;
        return [Math.cos(a) * q, y, Math.sin(a) * q];
      });
    const near = (p) =>
      v.reduce(
        (best, q, i) => {
          const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
          return d < best[1] ? [i, d] : best;
        },
        [0, 9],
      )[0];
    const hub = near(norm([0.34, -0.42, 0.84])),
      me = near(norm([-0.52, 0.38, 0.77])),
      at = Array(N).fill(99),
      ln = [];
    at[hub] = b(7.2);
    // everybody they know
    const order = v
      .map((q, i) => i)
      .filter((i) => i !== hub && i !== me)
      .sort(() => r() - 0.5)
      .slice(0, 84);
    order.forEach((i, n) => {
      const T = b(7.4) + b(6.4) * (n / 84) ** 0.72;
      ln.push({ a: hub, b: i, at: T, d: 0.75, h: 0.16 + 0.22 * r() });
      at[i] = T + 0.7;
    });
    ln.push({ a: me, b: hub, at: b(15.4), d: 1.1, h: 0.2, me: 1 });
    at[me] = 0;
    // then everybody those people know
    const late = v.map((q, i) => i).filter((i) => at[i] > 90);
    const src = order.filter((i) => at[i] < 90);
    late.forEach((i, n) => {
      let best = src[0],
        bd = 9;
      for (const j of src) {
        const d = (v[i][0] - v[j][0]) ** 2 + (v[i][1] - v[j][1]) ** 2 + (v[i][2] - v[j][2]) ** 2;
        if (d < bd) {
          bd = d;
          best = j;
        }
      }
      const T = b(30.2) + b(7) * (n / late.length);
      at[i] = T + 0.5;
      if (n % 3 === 0) ln.push({ a: best, b: i, at: T, d: 0.55, h: 0.07, late: 1 });
    });
    return { v, hub, me, at, ln, hook: layout('I wish someone told me this when I started my career.', HOOK) };
  },
  draw(k, t, s) {
    const { v, hub, me, at, ln, hook } = s,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      yaw = -0.5 + t * 0.034 + 0.1 * Math.sin(t * 0.3) + end * 0.3,
      pit = 0.2 + 0.05 * Math.sin(t * 0.4),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw),
      cp = Math.cos(pit),
      sp = Math.sin(pit),
      RR =
        R3 *
        lerp(
          track(t, [
            [0, 1],
            [b(28), 1],
            [b(37), 1.1, E.io2],
            [30, 1.1],
          ]),
          0.66,
          end,
        ),
      oy = lerp(CY, 858, end);
    const P = (q, m = 1) => {
      const x = q[0] * cy + q[2] * sy,
        z0 = -q[0] * sy + q[2] * cy,
        y = q[1] * cp - z0 * sp,
        z = q[1] * sp + z0 * cp,
        f = 1 / (1 - z * 0.2);
      return [CX + x * RR * m * f, oy + y * RR * m * f, z, f];
    };
    // ---- lines of people who know each other
    const B = [[], [], []],
      hotL = [];
    for (const l of ln) {
      const p = E.io2(inv(l.at, l.at + l.d, t));
      if (p <= 0) continue;
      const n = l.late ? 8 : 26;
      let prev = null,
        was = -1,
        run = null;
      for (let i = 0; i <= n; i++) {
        const u = (p * i) / n,
          q = P(slerp(v[l.a], v[l.b], u), 1 + l.h * Math.sin(Math.PI * u));
        if (prev) {
          const zz = (q[2] + prev[2]) / 2,
            g = l.me ? 3 : zz > 0.35 ? 2 : zz > -0.15 ? 1 : 0;
          if (g !== was) {
            run = [prev];
            (g === 3 ? hotL : B[g]).push(run);
            was = g;
          }
          run.push(q);
        }
        prev = q;
      }
    }
    const c = k.c,
      stroke = (l, col, w, a) => {
        if (!l.length) return;
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = col;
        c.lineWidth = w;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (const r of l) {
          c.beginPath();
          r.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
          c.stroke();
        }
        c.restore();
      };
    const calm = 1 - 0.45 * seg(t, b(14.6), b(16), E.io2) * (1 - seg(t, b(29.8), b(31.4), E.io2));
    stroke(B[0], k.A, 1.4, 0.16 * calm);
    stroke(B[1], k.A, 1.8, 0.34 * calm);
    // ---- people
    const lv = Array.from({ length: 6 }, () => []),
      on = Array.from({ length: 6 }, () => []);
    v.forEach((q, i) => {
      if (i === me || i === hub) return;
      const p = P(q),
        dz = clamp((p[2] + 1) / 2),
        g = Math.min(5, Math.floor(dz * 6)),
        l = E.emph((t - at[i]) / 0.5),
        r =
          lerp(2.6, 7.4, dz) *
          p[3] *
          (1 + 0.5 * l + 0.7 * Math.sin(Math.PI * clamp((t - at[i]) / 0.6)) * (t > at[i])) *
          (RR / R3) ** 0.6;
      (l > 0.02 ? on : lv)[g].push([p[0], p[1], r]);
    });
    lv.forEach((l, i) => k.dots(l, mix('#1C1C21', '#8A8A94', i / 5)));
    on.forEach((l, i) => k.dots(l, mix('#123B42', '#A9F3FB', (i / 5) ** 1.4)));
    stroke(B[2], k.A, 2.2, 0.62 * calm);
    stroke(hotL, '#F5F5F7', 5, 1);
    k.veil(440, 560, 1 - end);
    // ---- the one who knows everybody
    const h = P(v[hub]),
      hb = E.emph((t - b(6.4)) / 0.8),
      beat = Math.max(0, 1 - (t % 1.25) / 0.9);
    if (hb > 0) {
      k.ring(h[0], h[1], (24 + 34 * (1 - beat)) * hb, { w: 3, color: '#F5F5F7', a: 0.5 * beat * (1 - end) });
      k.dot(h[0], h[1], 21 * hb * lerp(1, 0.8, end), '#F5F5F7');
    }
    const tg = seg(t, b(15.8), b(16.8)) * (1 - seg(t, b(28.6), b(29.4), E.io2));
    if (tg > 0)
      k.tag('Ilana Diamond', clamp(h[0], 230, W - 230), h[1] - 104, {
        color: '#F5F5F7',
        ink: '#08080A',
        a: tg,
        size: 38,
        s: lerp(0.85, 1, tg),
      });

    // ---- the dot keeps going back
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      mq = P(v[me]),
      R = 27;
    let d = hop(t, [
      [b(1.6), p0.x, p0.y, p0.r],
      [b(3.8), mq[0], mq[1], R, E.io3, 50],
    ]);
    if (t > b(3.8)) d = { x: mq[0], y: mq[1], r: R };
    const go = track(t, [
      [b(16.6), 0],
      [b(18.4), 0.9, E.io2],
      [b(20.4), 0.9],
      [b(21.6), 0, E.io2],
      [b(22), 0],
      [b(23.1), 0.9, E.io2],
      [b(23.6), 0.9],
      [b(24.6), 0, E.io2],
      [b(24.9), 0],
      [b(25.8), 0.9, E.io2],
      [b(26.2), 0.9],
      [b(27.1), 0, E.io2],
      [30, 0],
    ]);
    if (go > 0) {
      const q = P(slerp(v[me], v[hub], go), 1 + 0.2 * Math.sin(Math.PI * go));
      d = { x: q[0], y: q[1], r: R };
    }
    const wave = seg(t, b(29.4), b(31.6), E.out3);
    if (wave > 0 && wave < 1) k.ring(d.x, d.y, lerp(30, 620, wave), { w: 5 * (1 - wave), color: k.A, a: 1 - wave });
    if (t < END) {
      k.dot(d.x, d.y, d.r + 8, k.T.bg, t > b(3) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }
    s.last = d;

    k.say(t, 'I wish someone told me this when I started my career.', { mode: 'still', out: b(6.4), noDot: true, ...HOOK });
    k.say(t, 'Everyone knows\nIlana Diamond and\nshe knows everybody.', { at: b(7), out: b(14.6), size: 98 });
    k.say(t, 'I saw her operate firsthand.', { at: b(15.2), out: b(20.8), size: 104 });
    k.say(t, 'I kept going back to listen and take notes.', { at: b(21.3), out: b(28.6), size: 104 });
    k.say(t, 'This conversation packs golden nuggets to help you level up your game.', { at: b(29.2), out: END - 0.3, size: 90 });
    const e = P(v[me]);
    k.close(t, { at: END, title: this.title, from: { x: 540 + (e[0] - 540), y: e[1], r: R }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'E',
    feel: 'pulse',
    lead: 'glass',
    chords: [
      [0, 'C#m9'],
      [4, 'Amaj7'],
      [7, 'E/G#'],
      [11, 'B'],
      [15, 'C#m7'],
      [18, 'Amaj7'],
      [21, 'F#m9'],
      [25, 'E/G#'],
      [29, 'Amaj9'],
      [33, 'C#m7'],
      [37, 'Bsus4'],
    ],
    close: 'Eadd9',
    energy: [
      [0, 0.12],
      [6, 0.22],
      [7, 0.42],
      [14.6, 0.6],
      [15, 0.5],
      [21, 0.62],
      [29, 0.8],
      [33, 1],
      [39, 0.85],
      [41, 0.8],
    ],
  },
  cues: [
    ['land', 3.8, { n: 0 }],
    ['note', 6.4, { n: 5, v: 0.9 }],
    ['shimmer', 7.4, 13.8, { count: 34, v: 0.55 }],
    ['note', 15.4, { n: 3, v: 0.9 }],
    ['run', 15.5, 17, { n0: 0, n1: 5, count: 6, from: 0.4, to: 0.6 }],
    ['note', 18.4, { n: 4 }],
    ['note', 21.6, { n: 1, v: 0.55 }],
    ['note', 23.1, { n: 4 }],
    ['note', 24.6, { n: 1, v: 0.55 }],
    ['note', 25.8, { n: 5 }],
    ['note', 27.1, { n: 2, v: 0.55 }],
    ['thud', 29.4, { v: 0.8 }],
    ['whoosh', 29.4, 32, { v: 0.9, f: [300, 1800], peak: 0.3 }],
    ['shimmer', 30.2, 37.2, { count: 46, v: 0.6 }],
    ['swell', 37.5, 41, { v: 0.5 }],
  ],
};
