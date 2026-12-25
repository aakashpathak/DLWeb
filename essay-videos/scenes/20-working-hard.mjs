import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, alpha, rng, W, H, M, layout } from '../lib/kit.mjs';

// One runner on a track. Agents join and never stop. The dot steps out of the race and sits still.
const b = (n) => n * 0.5,
  CX = 540,
  CY = 905,
  HOOK = { size: 124, leading: 1.06 }; // 120 bpm
const END = b(51);
export default {
  title: 'You’re gonna lose working hard.',
  essay: '2026-11-12-you-re-gona-lose-working-hard',
  theme: 'dark',
  accent: 'red',
  bpm: 120,
  setup() {
    const r = rng(20),
      radii = Array.from({ length: 11 }, (_, i) => 128 + i * 52),
      agents = [];
    radii.forEach((R, ri) => {
      const n = Math.round(R / 15);
      for (let i = 0; i < n; i++) agents.push({ R, ri, a: (TAU * (i + r() * 0.5)) / n, k: r() });
    });
    // arrivals double, and double again
    const order = [...agents].sort((p, q) => p.ri * 0.7 + p.k * 3 - (q.ri * 0.7 + q.k * 3));
    order.forEach((g, i) => {
      g.at = b(4.2) + (4.9 * Math.log2(1 + i)) / Math.log2(1 + order.length);
    });
    // distance run by everybody else, and by the dot, integrated once
    const dt = 1 / 240,
      run = [0],
      me = [0];
    for (let i = 1; i <= 30 / dt; i++) {
      const t = i * dt;
      run.push(
        run[i - 1] +
          dt *
            track(t, [
              [0, 330],
              [b(29.5), 330],
              [b(33), 70, E.out2],
              [b(45), 26, E.io2],
              [30, 26],
            ]),
      );
      me.push(
        me[i - 1] +
          dt *
            track(t, [
              [0, 0],
              [b(3.2), 0],
              [b(4.6), 420, E.in2],
              [b(16), 700, E.io2],
              [b(22.5), 2300, E.in2],
              [b(28.6), 2900],
              [b(31), 0, E.out2],
            ]),
      );
    }
    const at = (a) => (t) => {
      const q = clamp(t, 0, 30) / dt,
        i = Math.min(a.length - 2, Math.floor(q));
      return lerp(a[i], a[i + 1], q - i);
    };
    return { radii, agents, run: at(run), me: at(me), hook: layout('You’re no longer going to win working hard.', HOOK) };
  },
  draw(k, t, s) {
    const { radii, agents, hook } = s,
      calm = seg(t, b(29.5), b(33), E.io2),
      end = seg(t, END - 0.2, END + 1.2, E.move);
    const cy = lerp(CY, 838, end);
    // the race
    const HR = 284,
      drain = seg(t, b(4.6), b(7.4), E.io3);
    k.ring(CX, cy, HR, { w: lerp(112, 0, drain), color: '#2B2B33', a: 1 - drain * 0.4, cap: 'butt' });
    // tracks, then the ones who never stop
    radii.forEach((R, i) => {
      const on = seg(t, b(4.4) + i * 0.34, b(6.4) + i * 0.34);
      k.ring(CX, cy, R * lerp(0.86, 1, on), { w: 1.5, color: k.T.line, a: on * (i > 2 ? 1 - end : 1) });
    });
    const dim = mix(mix('#F5F5F7', '#5F5F68', calm), '#A9A9B2', end),
      pts = [];
    for (const g of agents) {
      const p = E.out4((t - g.at) / 1.25);
      if (t < g.at) continue;
      if (end > 0 && g.ri > 2) {
        if (end > 0.98) continue;
      }
      const R = g.R + (1 - p) * 620,
        a = g.a + s.run(t) / g.R + (1 - p) * 0.7;
      pts.push([CX + Math.cos(a) * R, cy + Math.sin(a) * R, 6.6 * (g.ri > 2 ? 1 - end : 1)]);
    }
    k.dots(pts, dim);
    k.veil(450, 610, 1 - end);

    // the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      a0 = -Math.PI / 2;
    const h = hop(t, [
      [b(1.4), p0.x, p0.y, p0.r],
      [b(3.2), CX, CY - HR, 30, E.io3, 0, 0.3],
    ]);
    let { x, y, r } = h;
    const out = t >= b(3.2) ? 1 : 0,
      ang = a0 + s.me(t) / HR,
      back = seg(t, b(30.4), b(32.6), E.move);
    const hot = seg(t, b(16), b(22), E.io2) * (1 - seg(t, b(28.4), b(30.4)));
    const rr = HR * out * (1 - back);
    if (out > 0) {
      x = CX + Math.cos(ang) * rr;
      y = cy + Math.sin(ang) * rr;
    }
    if (hot > 0.01)
      for (let i = 0; i < 46; i++) {
        const f = i / 46,
          sp = 0.031 * hot * lerp(1, 1.4, hot);
        k.ring(CX, cy, HR, {
          w: lerp(8, 50, 1 - f) * 0.92,
          color: k.A,
          a: 0.2 * hot * (1 - f) ** 1.6,
          from: ang - (i + 1) * sp,
          to: ang - i * sp + 0.002,
          cap: 'butt',
        });
      }
    // three hours, once around, slowly
    const TR = 190,
      on = window3(t, b(35.6), b(36.8), b(45), b(46.2)),
      go = E.sine(inv(b(36.8), b(44.4), t));
    if (on > 0) {
      k.ring(CX, cy, TR, { w: 9, color: '#26262B', a: on });
      const a1 = a0 + go * TAU;
      k.ring(CX, cy, TR, { w: 9, color: k.A, a: on, from: a0, to: a1 });
      const px = CX + Math.cos(a1) * TR,
        py = cy + Math.sin(a1) * TR;
      x = lerp(x, px, on);
      y = lerp(y, py, on);
      r = lerp(r, 24, on);
      const m = Math.floor(go * 180 + 0.001),
        str = k.hold(t, 'hours', `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
      k.text(str, CX, cy - 58, { size: 104, weight: 600, align: 'center', tnum: true, a: on, balance: false, tracking: -0.03 });
      k.text('hours', CX, cy + 52, { size: 38, weight: 500, align: 'center', a: on, color: k.T.sub, balance: false });
    }
    const rest = seg(t, b(46), b(47.4), E.move);
    r = lerp(r, 58, rest * (1 - end));
    if (rest > 0) {
      const br = 0.5 + 0.5 * Math.sin((t - b(46)) * 1.7);
      k.ring(x, y, r + 26 + br * 16, { w: 2, color: k.A, a: 0.5 * rest * (1 - end) });
    }
    if (t < END) {
      k.dot(x, y, r + 8, k.T.bg, out);
      k.dot(x, y, r);
    }

    k.say(t, 'You’re no longer going to win working hard.', { mode: 'still', out: b(6), noDot: true, ...HOOK });
    k.say(t, 'AI agents don’t need to sleep. They just work.', { at: b(6.7), out: b(13.2), size: 96 });
    k.say(t, 'You can have unlimited agents working for you.', { at: b(14), out: b(20.4), size: 96 });
    k.say(t, 'If you are busy, you’re not going to make it.', { at: b(21.2), out: b(28.4), size: 96 });
    k.say(t, 'You will have to find time to think clearly.', { at: b(29.2), out: b(34.8), size: 96 });
    k.say(t, 'It takes almost 3 hours for your brain to actually unclench after screen time.', {
      at: b(35.6),
      out: b(44.8),
      size: 80,
    });
    k.say(t, 'Just sit and think through your problems.', { at: b(45.6), out: b(50.4), size: 96 });
    k.close(t, { at: END, title: this.title, from: { x: CX, y: CY, r: 58 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'F',
    feel: 'drive',
    lead: 'glass',
    chords: [
      [0, 'Dm9'],
      [7, 'Dm9'],
      [11, 'Bbmaj7'],
      [15, 'Gm9'],
      [19, 'Dm/F'],
      [23, 'Bbmaj7'],
      [27, 'A7sus4'],
      [30.5, 'Bbmaj9'],
      [36, 'F/A'],
      [40.5, 'Gm9'],
      [45.5, 'C7sus4'],
    ],
    close: 'Fadd9',
    energy: [
      [0, 0.18],
      [6, 0.35],
      [7, 0.6],
      [14, 0.85],
      [21, 1],
      [28.4, 1],
      [29.6, 0.2],
      [36, 0.26],
      [45, 0.34],
      [51, 0.6],
    ],
  },
  cues: [
    ['land', 3.2, { n: 0 }],
    ['ticks', 4.2, 14, { count: 80, pow: 1.6, from: 0.35, to: 0.4, wide: 1 }],
    ['whoosh', 16, 22, { v: 0.8, f: [260, 1500], peak: 0.8 }],
    ['whoosh', 22, 28.6, { v: 0.8, f: [1500, 1800], peak: 0.7 }],
    ['fall', 28.6, 31.2, { v: 1 }],
    ['ticks', 36.8, 44.4, { count: 17, from: 0.55, to: 0.55 }],
    ['note', 36.8, { n: 1, v: 0.6 }],
    ['note', 44.4, { n: 4, v: 0.8 }],
    ['note', 46.2, { n: 2, v: 0.6 }],
  ],
};
function window3(t, a, b_, c, d) {
  return seg(t, a, b_) * (1 - seg(t, c, d, E.io2));
}
