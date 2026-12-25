import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, W, H, M, layout } from '../lib/kit.mjs';

// Everyone marches. One dot plays. It hops through a million things until it lands where it belongs.
const b = (n) => (n * 60) / 112,
  END = b(48),
  HOOK = { size: 116, leading: 1.06 };
const N = 1700,
  C = 1000 / Math.sqrt(N),
  GA = Math.PI * (3 - Math.sqrt(5)),
  Z = [230, 480, 745];
// landings in the field: [beat, x, y, hop height]
const L = [
  [9.6, -640, 560, 0],
  [11.4, -800, 240, 0.8],
  [13.2, -560, -40, 0.9],
  [15, -560, -400, 0.9],
  [16.6, -190, -590, 0.9],
  [18.2, 210, -300, 1],
  [24.4, 240, -285, 0.22],
  [31, 210, -300, 0.22],
  [32.8, 350, 20, 0.8],
  [34.6, 150, 330, 0.8],
  [36.8, 0, 0, 1.25],
];
[38, 39, 40, 41, 42, 43, 44, 45, 46, 47].forEach((n, i) => L.push([n, 0, 0, [0.5, 0.8, 0.6, 1, 0.7, 1.1, 0.6, 1, 0.8, 0.5][i]]));
export default {
  title: 'Your zone of genius.',
  essay: '2023-11-23-11-your-zone-of-genius',
  theme: 'light',
  accent: 'orange',
  bpm: 112,
  setup() {
    const f = Array.from({ length: N }, (_, i) => {
      const r = C * Math.sqrt(i + 2.2),
        a = i * GA;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r, r, z: r < Z[0] ? 0 : r < Z[1] ? 1 : r < Z[2] ? 2 : 3 };
    });
    return { f, hook: layout('You can’t outwork someone who is having fun.', HOOK) };
  },
  draw(k, t, s) {
    const { f, hook } = s,
      R = 32,
      GY = 1100,
      end = seg(t, END - 0.1, END + 1.3, E.move);
    // ---- the march: everybody one step, on every beat
    const mo = seg(t, b(7), b(8.2), E.io2),
      bt = t / b(1),
      step = Math.floor(bt) + E.io3(clamp((bt % 1) * 1.5));
    if (mo < 1)
      for (let i = -8; i < 9; i++) {
        const x = 40 + i * 152 + step * 38,
          up = Math.sin(Math.PI * clamp((bt % 1) * 1.5)) * 12;
        k.dot(x, GY - up, 30, '#C2C2C9', 1 - mo);
      }
    if (mo < 1) k.line(0, GY + 32, W, GY + 32, { w: 4, color: '#D6D6DB', a: 1 - mo });

    // ---- where the dot is in the field
    let li = 0;
    while (li < L.length - 1 && t >= b(L[li + 1][0])) li++;
    const A = L[li],
      B = L[Math.min(L.length - 1, li + 1)],
      air = Math.min(b(1.5), b(B[0]) - b(A[0])),
      u = B === A ? 0 : clamp((t - (b(B[0]) - air)) / air),
      hgt = 4 * u * (1 - u) * B[3],
      wx = lerp(A[1], B[1], u),
      wy = lerp(A[2], B[2], u);
    // ---- camera
    const z = lerp(
      track(t, [
        [b(7), 0.5],
        [b(11), 0.5],
        [b(15), 0.92, E.io2],
        [b(18.6), 1.42, E.io2],
        [b(30), 1.6, E.sine],
        [b(35), 1.15, E.io2],
        [b(37.6), 1.15],
        [b(41.5), 0.53, E.io2],
        [30, 0.53],
      ]),
      0.268,
      end,
    );
    const fol = track(t, [
        [b(10.6), 0],
        [b(15), 1, E.io2],
        [b(36.8), 1],
        [30, 1],
      ]),
      cx = lerp(
        0,
        track(t, [
          [b(9.6), -640],
          [b(13.2), -560],
          [b(16.6), -190, E.io2],
          [b(18.8), 225, E.io2],
          [b(31), 225],
          [b(33.4), 300, E.io2],
          [b(35.2), 150, E.io2],
          [b(37.4), 0, E.io2],
          [30, 0],
        ]),
        fol,
      ),
      cy = lerp(
        0,
        track(t, [
          [b(9.6), 480],
          [b(13.2), 60, E.io2],
          [b(16), -440, E.io2],
          [b(18.8), -292, E.io2],
          [b(31), -292],
          [b(33.4), 40, E.io2],
          [b(35.2), 280, E.io2],
          [b(37.4), 0, E.io2],
          [30, 0],
        ]),
        fol,
      );
    const fy = lerp(935, 858, end),
      X = (x) => 540 + (x - cx) * z,
      Y = (y) => fy + (y - cy) * z;
    const grow = E.io2(inv(b(6.8), b(9.4), t)) * 1060,
      cozy = seg(t, b(23), b(26), E.io2) * (1 - seg(t, b(30.6), b(32), E.io2)),
      play = seg(t, b(37), b(38.4), E.io2);
    if (grow > 0) {
      const act = [];
      for (let i = Math.max(0, li - 5); i <= li; i++) {
        const q = t - b(L[i][0]);
        if (q >= 0 && q < 2.4) act.push([L[i][1], L[i][2], q, 0.5 + L[i][3] * 0.5]);
      }
      const G = [[], [], [], []],
        hot = [[], [], []],
        sz = [15, 13, 10.5, 8.5],
        big = lerp(1, 1.25, end);
      for (const p of f) {
        if (p.r > grow) continue;
        let x = p.x,
          y = p.y,
          lit = 0,
          pop = smooth((grow - p.r) / 90);
        if (cozy > 0) {
          const dx = x - wx,
            dy = y - wy,
            d = Math.hypot(dx, dy);
          if (d < 260) {
            const m = cozy * 26 * Math.exp(-(((d - 60) / 70) ** 2));
            x -= (dx / d) * m;
            y -= (dy / d) * m;
          }
        }
        for (const [ax, ay, q, w] of act) {
          const dx = p.x - ax,
            dy = p.y - ay,
            d = Math.hypot(dx, dy) + 0.01,
            fr = q * 720 - d;
          if (fr > -60 && fr < 300) {
            const m = Math.exp(-(((fr - 40) / 62) ** 2)) * w * Math.exp(-q * 1.35);
            x += (dx / d) * 26 * m;
            y += (dy / d) * 26 * m;
            lit += m * (1 + play);
          }
        }
        const sx = X(x),
          sy = Y(y);
        if (sx < -20 || sx > W + 20 || sy < 430 || sy > H + 20) continue;
        const dd = Math.hypot(sx - X(wx), sy - Y(wy));
        if (dd < R + 12 && end < 0.5 && t > b(9.4) && hgt < 0.3) continue;
        const r = sz[p.z] * z * pop * big * (1 + 0.5 * clamp(lit));
        (lit > 0.75 ? hot[2] : lit > 0.45 ? hot[1] : lit > 0.2 ? hot[0] : G[p.z]).push([sx, sy, r]);
      }
      ['#1A1A1D', '#6E6E76', '#A6A6AE', '#CDCDD3'].forEach((c, i) => k.dots(G[i], c));
      hot.forEach((l, i) => k.dots(l, mix('#6E6E76', k.A, [0.45, 0.75, 1][i])));
      k.veil(470, 610, 1 - end);
      // which zone
      const cap = [
        ['Zone of incompetence', 10.4, 14.4],
        ['Zone of competence', 14.8, 17.6],
        ['Zone of excellence', 18, 30.6],
        ['Zone of genius', 36.8, 47.4],
      ];
      cap.forEach(([q, i, o]) => {
        const a = seg(t, b(i), b(i + 0.8)) * (1 - seg(t, b(o), b(o + 0.5), E.io2));
        if (a > 0) {
          const l = layout(q, { size: 42, weight: 600, balance: false });
          k.box(540 - l.w / 2 - 34, 1224, l.w + 68, 78, { r: 39, fill: '#FFFFFF', a, shadow: 0.5 });
          k.text(q, 540, 1248, {
            size: 42,
            weight: 600,
            align: 'center',
            a,
            balance: false,
            color: q.endsWith('genius') ? k.A : k.T.ink,
          });
        }
      });
    }
    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      G0 = GY + 32 - R;
    let d,
      sh = 0;
    if (t < b(7.2))
      d = hop(t, [
        [b(1), p0.x, p0.y, p0.r],
        [b(2.3), 70, G0, R, E.in2, 0],
        [b(3.3), 330, G0, R, E.lin, 270],
        [b(4.3), 590, G0, R, E.lin, 270],
        [b(5.3), 850, G0, R, E.lin, 270],
        [b(6.5), 1180, G0, R, E.lin, 270],
      ]);
    else if (t < b(9.6))
      d = hop(t, [
        [b(8.4), -60, 560, R],
        [b(9.6), X(L[0][1]), Y(L[0][2]), R, E.in2],
      ]);
    else {
      d = { x: X(wx), y: Y(wy) - hgt * 44, r: R * (1 + 0.42 * hgt) };
      sh = hgt;
    }
    if (t < END) {
      if (t > b(9.4)) k.glow(X(wx), Y(wy) + 8 + sh * 22, R * (1.5 + sh * 0.7), '#000000', 0.34 * (1 - sh * 0.35));
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'You can’t outwork someone who is having fun.', { mode: 'still', out: b(7.2), noDot: true, ...HOOK });
    k.say(t, 'You could do a million things with your time.', { at: b(7.8), out: b(17.4), size: 104 });
    k.say(t, 'People love it when you are here.', { at: b(18), out: b(22.4), size: 104 });
    k.say(t, 'This zone feels cozy, and it’s hard to think that something better exists.', { at: b(23), out: b(30.1), size: 86 });
    k.say(t, 'You have to tap into your gut instincts to find what truly motivates you.', {
      at: b(30.7),
      out: b(38.6),
      size: 86,
    });
    k.say(t, 'It feels like play to you.', { at: b(39.3), out: END - 0.3, size: 116, leading: 1.06 });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: 935, r: R }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'G',
    feel: 'drive',
    lead: 'marimba',
    chords: [
      [0, 'Gadd9'],
      [8, 'Em7'],
      [12, 'Cmaj7'],
      [16, 'D'],
      [18, 'G/B'],
      [23, 'Cmaj9'],
      [27, 'Am9'],
      [31, 'D/F#'],
      [35, 'Em7'],
      [38, 'Cmaj9'],
      [42, 'G/B'],
      [45, 'D7sus4'],
    ],
    close: 'Gadd9',
    energy: [
      [0, 0.16],
      [7, 0.22],
      [8, 0.42],
      [15, 0.55],
      [18, 0.62],
      [23, 0.42],
      [29, 0.45],
      [31, 0.68],
      [38, 1],
      [45, 0.95],
      [47, 0.8],
      [48, 0.8],
    ],
  },
  cues: [
    ['note', 2.3, { n: 1, v: 0.85 }],
    ['note', 3.3, { n: 0, v: 0.85 }],
    ['note', 4.3, { n: 2, v: 0.85 }],
    ['note', 5.3, { n: 1, v: 0.85 }],
    ['note', 6.5, { n: 3, v: 0.85 }],
    ['note', 9.6, { n: 0, v: 0.85 }],
    ['note', 11.4, { n: 1, v: 0.85 }],
    ['note', 13.2, { n: 2, v: 0.85 }],
    ['note', 15, { n: 1, v: 0.85 }],
    ['note', 16.6, { n: 3, v: 0.85 }],
    ['note', 18.2, { n: 2, v: 0.85 }],
    ['note', 24.4, { n: 1, v: 0.85 }],
    ['note', 31, { n: 2, v: 0.85 }],
    ['note', 32.8, { n: 3, v: 0.85 }],
    ['note', 34.6, { n: 4, v: 0.85 }],
    ['note', 36.8, { n: 5, v: 0.85 }],
    ['thud', 2.3, { v: 0.4 }],
    ['thud', 3.3, { v: 0.4 }],
    ['thud', 4.3, { v: 0.4 }],
    ['thud', 5.3, { v: 0.4 }],
    ['thud', 9.6, { v: 0.4 }],
    ['thud', 13.2, { v: 0.4 }],
    ['thud', 16.6, { v: 0.4 }],
    ['note', 38, { n: 2, v: 0.85 }],
    ['note', 39, { n: 4, v: 0.85 }],
    ['note', 40, { n: 3, v: 0.85 }],
    ['note', 41, { n: 5, v: 0.85 }],
    ['note', 42, { n: 4, v: 0.85 }],
    ['note', 43, { n: 6, v: 0.85 }],
    ['note', 44, { n: 5, v: 0.85 }],
    ['note', 45, { n: 7, v: 0.85 }],
    ['note', 46, { n: 6, v: 0.85 }],
    ['note', 47, { n: 8, v: 0.85 }],
    ['whoosh', 7.2, 9.4, { v: 0.5 }],
    ['swell', 44, 48, { v: 0.5 }],
  ],
};
