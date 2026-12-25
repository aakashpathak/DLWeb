import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// Days stream past a dot that stands still. It starts to ship, one day at a time, and the frame pulls back to a year.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 116, leading: 1.06 },
  CX = 540,
  CY = 940; // 96 bpm
const MW = 8.6,
  MH = 7.4,
  YC = [(3 * MW + 6) / 2, (2 * MH + 5) / 2],
  G = 66;
export default {
  title: 'What did the Chief Data Scientist of the US teach me?',
  essay: '2019-11-10-what-did-the-chief-data-scientist-of-the-us-teach-me-2',
  theme: 'dark',
  accent: 'green',
  bpm: 96,
  setup() {
    const r = rng(2),
      days = [];
    let dow = 2; // 2019 began on a Tuesday
    [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].forEach((n, m) => {
      for (let d = 0; d < n; d++)
        days.push({
          x: (m % 4) * MW + ((d + dow) % 7),
          y: Math.floor(m / 4) * MH + Math.floor((d + dow) / 7),
          v: 0.52 + 0.48 * r(),
        });
      dow = (dow + n) % 7;
    });
    return {
      days,
      jan: new Set(days.slice(0, 31).map((d) => d.x + ',' + d.y)),
      hook: layout('You will get run over if you are not moving.', HOOK),
    };
  },
  draw(k, t, s) {
    const { days, jan, hook } = s,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      GREY = '#2A2A30',
      SKY = '#EDEDF1';
    const shade = (v) => mix('#0C4A31', k.A, v);
    // ---- the calendar
    const n = track(t, [
      [b(7.4), 1],
      [b(8), 1],
      [b(8.5), 2, E.io2],
      [b(9), 2],
      [b(9.5), 3, E.io2],
      [b(10), 3],
      [b(10.5), 4, E.io2],
      [b(11), 4],
      [b(11.4), 5, E.io2],
      [b(13.9), 12, E.lin],
      [b(14.8), 12],
      [b(17.4), 31, E.lin],
      [b(18.6), 31],
      [b(22.2), 365, E.io2],
      [30, 365],
    ]);
    const at = (q) => {
      const i = clamp(Math.floor(q) - 1, 0, 364),
        j = Math.min(364, i + 1),
        f = q - Math.floor(q);
      return Math.abs(days[i].y - days[j].y) + Math.abs(days[i].x - days[j].x) > 1.5
        ? days[f > 0.5 ? j : i]
        : { x: lerp(days[i].x, days[j].x, f), y: days[i].y };
    };
    const now = at(n),
      t1 = b(5.4),
      t2 = b(7.6),
      v = 3.1,
      back = t < t1 ? v * (t1 - t) + (v * (t2 - t1)) / 2 : t < t2 ? ((v * (t2 - t1)) / 2) * (1 - inv(t1, t2, t)) ** 2 : 0;
    const wk = seg(t, b(11), b(12.4), E.move),
      mo = seg(t, b(14.4), b(16), E.move),
      yr = seg(t, b(18), b(20.6), E.move),
      P = Math.exp(
        track(t, [
          [b(11), Math.log(190)],
          [b(12.4), Math.log(124), E.move],
          [b(14.4), Math.log(124)],
          [b(16), Math.log(108), E.move],
          [b(18), Math.log(108)],
          [b(20.6), Math.log(27), E.move],
          [30, Math.log(27)],
        ]),
      );
    const fx = lerp(lerp(lerp(now.x, 3, wk), 3, mo), YC[0], yr) - back,
      fy = lerp(lerp(lerp(0, 1, wk), 2, mo), YC[1], yr),
      fc = lerp(lerp(930, 950, mo), 962, yr),
      X = (x) => CX + (x - fx) * P,
      Y = (y) => fc + (y - fy) * P,
      r0 = P * 0.31;
    const fold = seg(t, b(22.6), b(24.4), E.io2),
      p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    let d = hop(t, [
      [b(1.6), p0.x, p0.y, p0.r],
      [b(3), CX, 930, 48, E.io3, 30],
      [b(6.6), CX, 930, 48],
      [b(7.8), CX, 930, 59, E.io2],
    ]);
    if (t < b(24.6)) {
      const calm = seg(t, b(6.2), b(7.8), E.io2),
        off = [],
        on = [[], [], []],
        lone = 1 - calm;
      if (lone > 0) {
        const l = [];
        for (let i = Math.floor(fx - 4); i <= fx + 4; i++)
          for (let j = -3; j <= 3; j++) if (!jan.has(i + ',' + j)) l.push([X(i), Y(j), r0]);
        k.dots(l, GREY, lone);
      }
      if (t < b(7.4) && d.y > 660) k.dot(d.x, d.y, d.r);
      days.forEach((q, i) => {
        const T = b(22.6) + (((i * 37) % 365) / 365) * b(0.9),
          g = E.io2(inv(T, T + b(0.95), t)),
          x = lerp(X(q.x), CX, g),
          y = lerp(Y(q.y), CY, g);
        if (x < -80 || x > W + 80 || y < 430 || y > H + 80 || g >= 1) return;
        const lit = clamp(n - i - 1 + 1e-3 > 0 ? 1 : 0),
          rr = r0 * lerp(1, 0.8, g);
        if (t < b(7.4) || !lit) off.push([x, y, rr]);
        else on[q.v > 0.84 ? 2 : q.v > 0.68 ? 1 : 0].push([x, y, rr]);
      });
      k.dots(off, GREY);
      on.forEach((l, i) => k.dots(l, shade([0.5, 0.72, 0.95][i])));
      // what a week is, what a month is
      const frame = (x0, y0, x1, y1, a, rad) => {
        if (a > 0)
          k.box(X(x0) - P * 0.5, Y(y0) - P * 0.5, (x1 - x0 + 1) * P, (y1 - y0 + 1) * P, {
            r: rad * P,
            stroke: '#F5F5F7',
            sw: 4,
            a,
          });
      };
      frame(0, 1, 6, 1, seg(t, b(12), b(12.8)) * (1 - seg(t, b(14.2), b(14.9), E.io2)), 0.5);
      frame(0, 0, 6, 4, seg(t, b(15.6), b(16.4)) * (1 - seg(t, b(18), b(18.8), E.io2)), 0.5);
      if (t >= b(7.4) && t < b(23)) {
        const g = clamp((t - b(22.4)) / 0.3),
          rr = ((lerp(59, 59, 0) * P) / 190) * 1.0;
        k.dot(X(now.x), Y(now.y), Math.max(rr, 9) + 7 * (1 - yr), k.T.bg, 1 - g);
        k.dot(X(now.x), Y(now.y), Math.max(rr, 9), k.A, 1 - g);
      }
      k.veil(lerp(500, 580, yr), lerp(620, 660, yr), 1);
      if (t < b(7.4) && d.y <= 660) k.dot(d.x, d.y, d.r);
    }
    // ---- one, ten, a hundred, then doubling
    const big = seg(t, b(23.1), b(24.3), E.out3),
      ten = seg(t, b(25.7), b(27.1), E.move),
      hun = seg(t, b(28.5), b(29.9), E.move),
      D = [33.4, 35, 36.6, 38.2].map((q) => seg(t, b(q), b(q + 1.1), E.move));
    if (t > b(23.1)) {
      const sc = lerp(1, 0.62, end),
        cy = lerp(CY, 850, end),
        step = [66, 33, 33, 16.5, 16.5],
        px = lerp(90, G, hun),
        py = G * hun,
        r =
          lerp(lerp(lerp(74 * big, 31, ten), 22, hun), 22, 1) *
          lerp(1, 0.62, D[0]) *
          lerp(1, 0.8, D[1]) *
          lerp(1, 0.56, D[2]) *
          lerp(1, 0.88, D[3]) *
          sc,
        on = [[], [], [], [], []],
        wave = t * 1.6;
      const C = D[2] > 0 ? 40 : D[0] > 0 ? 20 : 10,
        Rr = D[3] > 0 ? 40 : D[1] > 0 ? 20 : 10;
      let me = null;
      for (let c = 0; c < C; c++)
        for (let q = 0; q < Rr; q++) {
          const cb = Math.floor((c * 10) / C),
            rb = Math.floor((q * 10) / Rr),
            c1 = C >= 20 ? Math.floor((c * 20) / C) % 2 : 0,
            c2 = C === 40 ? c % 2 : 0,
            q1 = Rr >= 20 ? Math.floor((q * 20) / Rr) % 2 : 0,
            q2 = Rr === 40 ? q % 2 : 0;
          if ((ten <= 0 && cb !== 4) || (hun <= 0 && rb !== 4)) continue;
          const x =
              CX +
              sc *
                ((cb - 4.5) * px * ten +
                  (C >= 20 ? (c1 ? 1 : -1) * 16.5 * D[0] : 0) +
                  (C === 40 ? (c2 ? 1 : -1) * 8.25 * D[2] : 0)),
            y =
              cy +
              sc *
                ((rb - 4.5) * py + (Rr >= 20 ? (q1 ? 1 : -1) * 16.5 * D[1] : 0) + (Rr === 40 ? (q2 ? 1 : -1) * 8.25 * D[3] : 0));
          const first = cb === 4 && rb === 4 && !c1 && !c2 && !q1 && !q2;
          if (first) {
            me = [x, y];
            continue;
          }
          const born = c2 || q2 ? (q2 ? D[3] : D[2]) : c1 || q1 ? (q1 ? D[1] : D[0]) : hun > 0 && rb !== 4 ? hun : ten,
            T0 = b(q2 ? 38.2 : c2 ? 36.6 : q1 ? 35 : c1 ? 33.4 : rb !== 4 ? 28.5 : 25.7),
            g = clamp(1 - (t - T0 - 0.3) / 0.9),
            w = end * smooth(0.5 + 0.5 * Math.sin((x + y) / 90 - wave)) * 0.9;
          on[Math.round(Math.max(g, w) * 4)].push([x, y, r]);
        }
      on.forEach((l, i) => k.dots(l, mix(SKY, k.A, i / 4)));
      s.me = me;
      s.r = r;
      if (t < END && me) k.dot(me[0], me[1], r * lerp(1, 1.35, D[1]));
      else if (me) k.dot(me[0], me[1], r, SKY);
    }

    k.say(t, 'You will get run over if you are not moving.', { mode: 'still', out: b(6.8), noDot: true, ...HOOK });
    const L = [
      ['Ship daily.', 7.4],
      ['Evaluate in weeks.', 11],
      ['Plan in months.', 14.4],
      ['Dream in years.', 18],
    ];
    L.forEach(([q, a], i) =>
      k.say(t, q, {
        at: b(a),
        out: b(22.6),
        size: 104,
        y: 132 + i * 112,
        balance: false,
        color: i < 3 ? mix(k.T.ink, '#6C6C74', seg(t, b(L[i + 1][1]), b(L[i + 1][1] + 0.7), E.io2)) : k.T.ink,
      }),
    );
    const Q = [
      ['Prototype for 1x.', 23.1],
      ['Build for 10x.', 25.7],
      ['Engineer for 100x.', 28.5],
    ];
    Q.forEach(([q, a], i) =>
      k.say(t, q, {
        at: b(a),
        out: b(32.4),
        size: 104,
        y: 132 + i * 112,
        balance: false,
        color: i < 2 ? mix(k.T.ink, '#6C6C74', seg(t, b(Q[i + 1][1]), b(Q[i + 1][1] + 0.7), E.io2)) : k.T.ink,
      }),
    );
    k.say(t, 'What do you need to do to double the impact?', { at: b(32.8), out: END - 0.3, size: 104 });
    k.close(t, {
      at: END,
      title: this.title,
      size: 100,
      from: { x: CX - 33 - 16.5 - 8.25, y: CY - 33 - 16.5 - 8.25, r: 11 },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'G',
    feel: 'pulse',
    lead: 'marimba',
    chords: [
      [0, 'Em9'],
      [7, 'Cmaj7'],
      [11, 'G/B'],
      [14, 'D'],
      [18, 'Em7'],
      [21, 'Cmaj7'],
      [23, 'G/B'],
      [26, 'D'],
      [29, 'Em7'],
      [33, 'Cmaj9'],
      [37, 'Dsus4'],
    ],
    close: 'Gadd9',
    energy: [
      [0, 0.12],
      [6.5, 0.2],
      [7, 0.4],
      [14, 0.55],
      [18, 0.72],
      [22, 0.8],
      [23, 0.5],
      [25.7, 0.72],
      [28.5, 0.9],
      [33, 1],
      [39, 0.85],
      [41, 0.8],
    ],
  },
  cues: [
    ['land', 3, { n: 0 }],
    ['whoosh', 6.4, 8, { v: 0.6 }],
    ['note', 8.5, { n: 1 }],
    ['note', 9.5, { n: 2 }],
    ['note', 10.5, { n: 3 }],
    ['note', 11.4, { n: 4 }],
    ['ticks', 11.9, 13.9, { count: 7 }],
    ['ticks', 14.8, 17.4, { count: 13, pow: 1.3 }],
    ['ticks', 18.6, 22.2, { count: 34, pow: 1.6, from: 0.9, to: 0.5 }],
    ['whoosh', 22.4, 24.5, { v: 0.9, f: [1800, 300] }],
    ['note', 25.7, { n: 2, v: 0.9 }],
    ['run', 25.8, 26.7, { n0: 3, n1: 7, count: 5, from: 0.55, to: 0.3 }],
    ['note', 28.5, { n: 3, v: 1 }],
    ['run', 28.6, 30, { n0: 4, n1: 11, count: 9, from: 0.55, to: 0.25 }],
    ['note', 33.4, { n: 1, v: 0.9 }],
    ['note', 35, { n: 3, v: 0.9 }],
    ['note', 36.6, { n: 5, v: 0.9 }],
    ['note', 38.2, { n: 7, v: 0.9 }],
    ['swell', 38, 41, { v: 0.55 }],
  ],
};
