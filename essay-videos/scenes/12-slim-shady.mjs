import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, spring, mix, noise, alpha, W, H, M, layout } from '../lib/kit.mjs';

// A before and after slider on a voice. Left is the person, right is the character.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 88, leading: 1.08 }; // 96 bpm
const N = 37,
  P = 904 / (N - 1),
  CY = 905,
  BW = 13;
const quiet = (i, t) => 9 + 30 * Math.abs(noise(i * 0.73, t * 5.5));
const loud = (i, t) => {
  const e = 0.42 + 0.58 * Math.sin((Math.PI * (i + 0.5)) / N) ** 0.8,
    n = noise(i * 0.33 - t * 1.5, t * 0.8),
    m = noise(i * 0.9 + 40, t * 2.3);
  return 26 + 520 * e * clamp(0.36 + 0.62 * n + 0.22 * m) ** 1.35;
};
export default {
  title: 'Will the real Slim Shady please stand up?',
  essay: '2023-12-02-12-will-the-real-slim-shady-please-stand-up',
  theme: 'dark',
  accent: 'pink',
  bpm: 96,
  setup() {
    return { hook: layout('Invent a new character who can do things that you think you cannot do.', HOOK) };
  },
  draw(k, t, s) {
    const { hook } = s,
      c = k.c,
      RX = W - M + 26,
      LX = M - 26;
    // handle position. Everything right of it is the character
    const X = track(t, [
      [0, 540],
      [b(3.2), 540],
      [b(5.4), 420, E.io2],
      [b(8.4), RX, E.move],
      [b(12.2), RX],
      [b(14.6), 660, E.move],
      [b(16.4), 660],
      [b(18.6), LX, E.move],
      [30, LX],
    ]);
    const STAGE = b(24.6),
      dim = seg(t, b(20.6), b(21.8), E.io2),
      pop = t - STAGE,
      sweep0 = b(29.9),
      sweep1 = b(32.6),
      pair = seg(t, b(27.6), b(28.6), E.io2),
      SX = track(t, [
        [sweep0, LX],
        [sweep1, RX, E.io2],
      ]);
    const end = seg(t, END + 0.2, END + 1.3, E.emph),
      stand = spring(t - (END + 1.25), { f: 1.5, z: 0.55 }),
      rest = seg(t, b(38), END, E.io2),
      pick = 23;
    // ---- the voice
    for (let i = 0; i < N; i++) {
      const x = M + i * P;
      let p = smooth((x - X + 30) / 60);
      if (dim > 0) {
        const u = pop - Math.abs(x - 540) / 1500;
        p = p * (1 - dim) + (u > 0 ? spring(u, { f: 2.1, z: 0.5 }) : 0) * dim;
      }
      if (pair > 0) p = lerp(p, smooth((SX - x + 30) / 60), pair);
      let h = lerp(quiet(i, t), loud(i, t), p),
        y = lerp(CY, 850, dim * (1 - pair));
      h *= 1 - 0.28 * dim * (1 - pair);
      if (rest > 0) {
        h = lerp(h, 60 + 90 * (0.5 + 0.5 * Math.sin(i * 0.42 - t * 2.4)), rest);
      }
      let col = mix('#5E5E67', k.A, p);
      if (end > 0) {
        const one = i === pick;
        h = lerp(h, 13, end);
        if (one) h = lerp(h, 290, clamp(stand, 0, 1.2));
        y = lerp(y, 1010, end) - (one ? (h - 13) / 2 : 0);
        col = mix(col, one ? k.A : '#4A4A52', end);
      }
      k.box(x - BW / 2, y - Math.max(BW, h) / 2, BW, Math.max(BW, h), { r: BW / 2, fill: col });
    }
    // ---- who is speaking
    const nm = seg(t, b(7), b(8)) * (1 - dim);
    k.text('Alex', M, 1230, { size: 42, weight: 600, color: k.T.sub, a: nm * smooth((X - M - 60) / 120), balance: false });
    k.text('Joe', W - M, 1230, {
      size: 42,
      weight: 600,
      align: 'right',
      color: k.A,
      a: nm * smooth((W - M - 60 - X) / 120),
      balance: false,
    });
    const ha = (1 - dim) * smooth((RX - X) / 30) * smooth((X - LX) / 30) * smooth((t - b(2.6)) * 3 + (t < b(1) ? 1 : 0));
    k.line(X, 610, X, 1200, { w: 3, color: '#F5F5F7', a: ha * 0.9 });
    // ---- the stage
    const st = seg(t, b(20.8), b(22.4)) * (1 - pair),
      SY = 1168,
      lit = smooth(pop * 4) * (1 - pair);
    if (st > 0) {
      if (lit > 0) {
        const g = c.createLinearGradient(0, 560, 0, SY);
        g.addColorStop(0, alpha(k.A, 0));
        g.addColorStop(1, alpha(k.A, 0.2 * lit));
        k.poly(
          [
            [470, 560],
            [610, 560],
            [800, SY],
            [280, SY],
          ],
          { fill: g },
        );
      }
      k.box(240, SY + (1 - st) * 200, 600, 300, { r: 26, fill: '#1D1D22', a: st });
      k.line(0, 1318, W, 1318, { w: 3, color: '#2B2B30', a: st });
    }
    // ---- names, then who they become
    if (pair > 0 && t < b(34.9)) {
      const rows = [
          ['David Bowie', 'Ziggy Stardust'],
          ['Beyoncé', 'Sasha Fierce'],
          ['Eminem', 'Slim Shady'],
        ],
        gone = seg(t, b(34.4), b(34.9), E.io2);
      rows.forEach(([a, z], i) => {
        const y = 132 + i * 124,
          o = { size: 112, balance: false };
        k.clipRect(SX, 0, W, H, () => k.say(t, a, { at: b(27.9 + i * 0.35), out: b(33), y, ...o }));
        k.clipRect(-50, 0, SX + 50, H, () => k.text(z, M, y, { ...o, color: k.A, a: 1 - gone }));
      });
      k.say(t, 'Many famous people have used this technique.', {
        at: b(28.9),
        out: b(34.4),
        y: 132 + 3 * 124 + 22,
        size: 40,
        weight: 500,
        color: k.T.sub,
        balance: false,
      });
      k.line(SX, 100, SX, 1240, { w: 3, color: '#F5F5F7', a: smooth((SX - LX) / 30) * smooth((RX - SX) / 30) * 0.9 });
    }

    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      R = 34;
    let d = hop(t, [
      [b(1.3), p0.x, p0.y, p0.r],
      [b(3), 540, CY, R, E.io3, 30],
    ]);
    if (t > b(3)) d = { x: X, y: CY, r: R };
    if (t > b(20.4))
      d = hop(t, [
        [b(20.4), LX, CY, R],
        [b(22), 130, 1318 - R, R, E.move],
        [b(23.2), 130, 1318 - R, R],
        [STAGE, 540, SY - R, R, E.io2, 150],
        [b(27.4), 540, SY - R, R],
        [b(29), LX, CY, R, E.move],
        [sweep0, LX, CY, R],
      ]);
    if (t > sweep0) d = { x: SX, y: CY, r: R };
    if (t > b(34.4))
      d = hop(t, [
        [b(34.4), RX, CY, R],
        [b(36.4), 540, 1190, R, E.move],
        [30, 540, 1190, R],
      ]);
    if (t < END) {
      k.dot(d.x, d.y, d.r + 9, k.T.bg, t > b(2) ? 1 : 0);
      k.dot(d.x, d.y, d.r, '#FFFFFF', t > b(2) ? 1 : 0);
      k.dot(d.x, d.y, d.r * lerp(1, 0.74, seg(t, b(2), b(3))));
    }

    k.say(t, 'Invent a new character who can do things that you think you cannot do.', {
      mode: 'still',
      out: b(6.7),
      noDot: true,
      ...HOOK,
    });
    k.say(t, 'When Alex has to present his work, he hates it.', { at: b(7.1), out: b(12.1), size: 96 });
    k.say(t, 'Alex creates an alter-ego called Joe.', { at: b(12.5), out: b(16.05), size: 100 });
    k.say(t, 'Joe loves to talk.\nHe loves meeting people.', { at: b(16.5), out: b(20.6), size: 84 });
    k.say(t, 'When Alex has to jump on a stage, this character kicks in.', { at: b(21.1), out: b(27.3), size: 96 });
    k.say(t, 'We are essentially crafting a new story for ourselves.', { at: b(35), out: END - 0.3, size: 96 });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: 1190, r: R }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'A',
    feel: 'pulse',
    lead: 'glass',
    chords: [
      [0, 'F#m9'],
      [4, 'Dmaj7'],
      [7, 'F#m7'],
      [12, 'Dmaj7'],
      [16, 'A/C#'],
      [21, 'Bm9'],
      [25, 'Dmaj9'],
      [28, 'F#m7'],
      [30, 'E'],
      [33, 'A'],
      [35, 'Dmaj9'],
      [38, 'Esus4'],
    ],
    close: 'Aadd9',
    energy: [
      [0, 0.14],
      [6.5, 0.24],
      [7, 0.3],
      [12, 0.44],
      [16, 0.62],
      [20.4, 0.4],
      [24.5, 0.45],
      [24.8, 0.95],
      [28, 0.72],
      [33, 0.9],
      [38, 1],
      [40, 0.8],
      [41, 0.8],
    ],
  },
  cues: [
    ['land', 2.9, { n: 0 }],
    ['whoosh', 3.3, 5.4, { v: 0.7 }],
    ['whoosh', 5.4, 8.4, { v: 0.5, f: [1200, 320] }],
    ['whoosh', 12.2, 14.8, { v: 0.6 }],
    ['run', 16.4, 18.6, { n0: 0, n1: 6, count: 8, from: 0.45, to: 0.7 }],
    ['swell', 22.6, 24.6, { v: 0.7 }],
    ['thud', 24.6, { v: 1 }],
    ['note', 24.6, { n: 4, v: 1 }],
    ['shimmer', 24.8, 27.4, { count: 14, v: 0.5 }],
    ['note', 27.9, { n: 1, v: 0.8 }],
    ['note', 28.35, { n: 2, v: 0.8 }],
    ['note', 28.8, { n: 3, v: 0.8 }],
    ['whoosh', 29.9, 32.6, { v: 0.9 }],
    ['run', 30.2, 32.4, { n0: 1, n1: 7, count: 9, from: 0.5, to: 0.7 }],
    ['swell', 38.5, 41, { v: 0.5 }],
    ['note', 43.1, { n: 9, v: 0.7 }],
  ],
};
