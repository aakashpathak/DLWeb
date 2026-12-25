import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// A mountain crosses the frame one grain at a time, slowly at first.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 116, leading: 1.06 }; // 80 bpm
const ROWS = 29,
  DX = 16.6,
  DY = 14.4,
  BASE = 1246,
  XL = 284,
  XR = 796,
  G = 6.5,
  T0 = b(4.4),
  D = b(30.4) - T0,
  K = 5.3,
  CARRY = 8;
export default {
  title: 'Conversation with Josh Wolfe aka real life Tony Stark.',
  essay: '2021-12-01-7-conversation-with-josh-wolfe-aka-real-life-tony-stark',
  theme: 'dark',
  accent: 'yellow',
  bpm: 80,
  setup() {
    const r = rng(7),
      g = [];
    for (let j = 0; j < ROWS; j++)
      for (let i = 0; i < ROWS - j; i++) {
        const x = (i - (ROWS - j - 1) / 2) * DX;
        g.push({ x, y: -j * DY, m: Math.abs(x) + (j * DX) / 2 + r() * 5, j });
      }
    const N = g.length,
      off = [...g].sort((p, q) => q.j * 1000 - q.x - (p.j * 1000 - p.x)),
      up = [...g].sort((p, q) => p.m - q.m);
    const when = (i) => T0 + (D * Math.log(1 + (i / N) * (Math.exp(K) - 1))) / K;
    const it = off.map((o, i) => ({
      a: o,
      z: up[i],
      t0: when(i),
      t1: Math.min(when(i) + (i < CARRY ? (when(i + 1) - when(i)) * 0.56 : 1.05), 99),
      pk: 120 + r() * 90,
      sh: (r() - 0.5) * 60,
      br: 0.75 + r() * 0.25,
    }));
    return { it, N, when, hook: layout('Everyone started with that first step.', HOOK) };
  },
  draw(k, t, s) {
    const { it, when, hook } = s,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      dx = lerp(0, 540 - XR, end),
      dy = lerp(0, -160, end);
    k.line(-10 + dx * 0, BASE + G + 5, W + 10, BASE + G + 5, { w: 3, color: '#2B2B30', a: 1 - end });
    const old = [],
      done = [[], [], [], []],
      fly = [],
      R = 29;
    let carry = null;
    const apex = (n) => {
      const l = it[Math.min(it.length - 1, n)];
      return l;
    };
    it.forEach((q, i) => {
      if (t < q.t0) {
        old.push([XL + q.a.x, BASE + q.a.y, G]);
        return;
      }
      const u = clamp((t - q.t0) / (q.t1 - q.t0)),
        ax = XL + q.a.x,
        ay = BASE + q.a.y,
        zx = XR + q.z.x + dx,
        zy = BASE + q.z.y + dy;
      if (u >= 1) {
        const f = clamp((t - q.t1) / 2.2);
        done[Math.min(3, Math.floor(f * 4))].push([zx, zy, G * (1 + 0.5 * (1 - clamp((t - q.t1) / 0.3)))]);
        return;
      }
      const e = i < CARRY ? E.io2(u) : lerp(u, E.io2(u), 0.5),
        x = lerp(ax, zx, e) + (i < CARRY ? 0 : Math.sin(Math.PI * u) * q.sh * 0.4),
        y = lerp(ay, zy, e) - 4 * e * (1 - e) * (i < CARRY ? 130 : 70 + q.pk);
      fly.push([x, y, i < CARRY ? 9 : G]);
      if (i < CARRY) carry = { x, y };
    });
    k.dots(old, '#6E6E78');
    ['#FFE08A', '#FFEDBB', '#F9F2DE', '#EDEDF0'].forEach((c, i) => k.dots(done[i], c));
    k.dots(fly, '#FFE08A');

    // ---- the dot carries the first few itself
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      top = { x: XL, y: BASE - (ROWS - 1) * DY - G - R };
    let d;
    if (t < T0)
      d = hop(t, [
        [b(1.6), p0.x, p0.y, p0.r],
        [b(3.6), top.x, top.y, R, E.io3, 30],
      ]);
    else {
      let i = 0;
      while (i < CARRY && t >= it[i + 1].t0) i++;
      const q = it[i];
      if (i < CARRY && carry) d = { x: carry.x, y: carry.y - 9 - R + 4, r: R };
      else {
        const n = it[Math.min(i + 1, CARRY)],
          u = E.io2(inv(q.t1, n.t0, t)),
          zx = XR + q.z.x,
          zy = BASE + q.z.y - 9 - R + 4,
          nx = XL + n.a.x,
          ny = BASE + n.a.y - 9 - R + 4;
        d = { x: lerp(zx, nx, u), y: lerp(zy, ny, u) - 4 * u * (1 - u) * 60, r: R };
      }
      const c0 = it[CARRY].t0,
        rise = seg(t, c0 - 0.2, c0 + 1.3, E.io2);
      if (rise > 0) {
        const fl = Math.min(1, (t - c0) / 14),
          hx = 540 + Math.sin(t * 0.9) * 14,
          hy = 742 - fl * 26 + Math.sin(t * 1.5) * 8;
        d = { x: lerp(d.x, hx, rise), y: lerp(d.y, hy, rise), r: lerp(R, lerp(34, 44, fl), rise) };
      }
      const sit = seg(t, b(30.6), b(32.6), E.io2);
      d = {
        x: lerp(d.x, XR, sit),
        y: lerp(d.y, BASE - (ROWS - 1) * DY - G - 40, sit) - 4 * sit * (1 - sit) * 40,
        r: lerp(d.r, 38, sit),
      };
    }
    if (t < END) {
      if (t > b(3)) k.glow(d.x, d.y, d.r * 3.8, k.A, 0.26);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'Everyone started with that first step.', { mode: 'still', out: b(4.4), noDot: true, ...HOOK });
    const q = k.say(t, 'The man who moves a mountain begins by carrying away small stones.', {
      at: b(4.9),
      out: b(11.1),
      size: 88,
    });
    k.say(t, 'Confucius', { at: b(6.4), out: b(11.1), y: 132 + q.h + 44, size: 40, weight: 500, color: k.T.sub, balance: false });
    k.say(t, 'Take small steps consistently and you can move mountains.', { at: b(11.6), out: b(15.9), size: 96 });
    k.say(t, 'Do you ever wish that you could ask the most successful people how they got started?', {
      at: b(16.3),
      out: b(22.6),
      size: 84,
    });
    k.say(t, 'Well, I did.', { at: b(23), out: b(25.4), size: 116 });
    k.say(t, 'Josh Wolfe shares his wisdom on business, entrepreneurship, and life.', { at: b(25.8), out: END - 0.3, size: 84 });
    k.close(t, {
      at: END,
      title: this.title,
      size: 100,
      from: { x: XR, y: BASE - (ROWS - 1) * DY - G - 40, r: 38 },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'C',
    feel: 'felt',
    lead: 'glass',
    chords: [
      [0, 'Cadd9'],
      [5, 'Am9'],
      [8.5, 'Fmaj7'],
      [11.5, 'G/B'],
      [14, 'C/E'],
      [16.5, 'Fmaj9'],
      [20, 'Dm9'],
      [23, 'Gsus4'],
      [26, 'Am7'],
      [28.5, 'Fmaj9'],
      [31, 'G7sus4'],
    ],
    close: 'Cadd9',
    energy: [
      [0, 0.13],
      [4.4, 0.18],
      [5, 0.32],
      [11.5, 0.48],
      [16.5, 0.6],
      [23, 0.72],
      [26, 0.95],
      [31, 0.9],
      [33, 0.7],
      [34, 0.8],
    ],
  },
  cues: [
    ['land', 3.4, { n: 0 }],
    ['run', 4.4, 10, { n0: 0, n1: 4, count: 11, pow: 1.5, from: 0.6, to: 0.35 }],
    ['ticks', 8, 30, { count: 190, pow: 1.35, from: 0.3, to: 0.34, wide: 1, loose: 0.03 }],
    ['note', 32.6, { n: 7, v: 0.9 }],
    ['swell', 29.5, 32.6, { v: 0.4 }],
  ],
};
