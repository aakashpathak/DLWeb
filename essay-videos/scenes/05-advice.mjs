import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, alpha, W, H, M, layout, Route } from '../lib/kit.mjs';

// The same directions from a different start run into a wall. Someone who started next door left steps that work.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 88, leading: 1.08 }; // 96 bpm
const X = (c) => 110 + 215 * c,
  Y = (r) => 640 + 220 * r,
  n = (c, r) => [X(c), Y(r)],
  ST = 27,
  R = 24,
  YOU = n(0, 3),
  GOAL = n(4, 0);
const road = (...l) =>
  Route.round(
    l.map((q) => n(...q)),
    42,
  );
// blocks as [col, row, wide, tall]; the merged ones close a street
const IN = [
  [0, 2, 2, 1],
  [0, 0, 1, 2],
  [1, 0, 2, 1],
  [1, 1, 1, 1],
  [2, 1, 1, 1],
  [3, 0, 1, 1],
  [3, 1, 1, 1],
  [2, 2, 1, 1],
  [3, 2, 1, 1],
];
const OUT = [
  [-1, 0, 1, 1],
  [-1, 1, 1, 1],
  [-1, 2, 1, 1],
  [4, 0, 1, 2],
  [4, 2, 1, 1],
  [-1, 3, 1, 1],
  [0, 3, 1, 1],
  [1, 3, 2, 1],
  [3, 3, 1, 1],
  [4, 3, 1, 1],
  [-1, -1, 2, 1],
  [1, -1, 1, 1],
  [2, -1, 2, 1],
  [4, -1, 1, 1],
];
const FOLK = [
  [1, 1],
  [2, 0],
  [2, 2],
  [3, 3],
  [4, 2],
  [3, 1],
  [1, 0],
  [4, 3],
];
export default {
  title: 'Advice that will help you avoid bad advice.',
  essay: '2021-03-01-5-advice',
  theme: 'light',
  accent: 'violet',
  bpm: 96,
  setup() {
    const his = road([2, 1], [3, 1], [3, 0], [4, 0]),
      copy = road([0, 3], [1, 3], [1, 2], [2, 2]),
      way = road([0, 2], [1, 2], [2, 2], [2, 3], [3, 3], [3, 2], [4, 2], [4, 1], [4, 0]),
      m = Math.round(way.len / 33);
    return {
      his,
      copy,
      way,
      foot: Array.from({ length: m + 1 }, (_, i) => ({ ...way.at(i / m), u: i / m })),
      hook: layout('It’s all hunky-dory when you listen to some obscure Peter Thiel video at midnight.', HOOK),
    };
  },
  draw(k, t, s) {
    const { his, copy, way, foot, hook } = s,
      c = k.c,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      open = seg(t, b(8.2), b(11), E.move),
      day = seg(t, b(8), b(9.3), E.io2);
    const ink = mix('#F5F5F7', k.T.ink, day),
      ground = mix('#121215', k.T.bg, day),
      blk = mix('#25252B', '#FFFFFF', day),
      walk = lerp(0.1, 1, seg(t, b(2.8), b(8), E.io2));
    const cam = {
      x: lerp(755, 540, open),
      y: lerp(786, 970, open),
      z: lerp(lerp(1.45, 1, open), 0.62, end),
      fx: 540,
      fy: lerp(lerp(894, 970, open), 862, end),
    };
    const bump = (T) => (t > T && t < T + 0.26 ? Math.sin((Math.PI * (t - T)) / 0.26) : 0),
      hit = bump(b(13.6)) + bump(b(14.5));

    // ---- the map: a video at midnight, then daily life
    k.clipRect(
      lerp(88, -40, open),
      lerp(640, 300, open),
      lerp(904, 1160, open),
      lerp(508, 1130, open),
      () => {
        c.fillStyle = ground;
        c.fillRect(-50, 0, W + 100, H + 50);
        k.cam(cam, () => {
          const block = ([q, r, w, h], a, dy = 0) =>
            k.box(X(q) + ST, Y(r) + ST + dy, 215 * w - 2 * ST, 220 * h - 2 * ST, { r: 26, fill: blk, a });
          IN.forEach((q, i) => block(q, 1, i ? 0 : -hit * 7));
          OUT.forEach((q) => block(q, 1 - end));
          // his way
          const gone = seg(t, b(20.2), b(21.4), E.io2),
            ha = 1 - gone * 0.86;
          his.draw(k, 0, walk, { w: 11, color: ink, a: ha * (1 - end) });
          // the same directions, from where you are
          const cp = seg(t, b(11), b(12.6), E.io2),
            ca = 1 - seg(t, b(15.4), b(16.4), E.io2);
          if (cp > 0 && ca > 0) {
            c.save();
            c.setLineDash([2, 21]);
            copy.draw(k, 0, cp, { w: 9, color: k.A, a: ca * 0.75 });
            c.restore();
          }
          // the goal
          k.ring(...GOAL, 31, { w: 8, color: ink });
          const hd = his.at(walk);
          k.dot(hd.x, hd.y, 23, ink, ha * (1 - end));
          if (day > 0) k.ring(...n(2, 1), 17, { w: 7, color: ink, a: day * (1 - gone) });
          // how far apart you started
          const far = seg(t, b(16.2), b(17.8), E.io2) * (1 - gone);
          if (far > 0) k.line(...YOU, lerp(YOU[0], X(2), far), lerp(YOU[1], Y(1), far), { w: 5, color: k.A, a: smooth(far * 4) });
          // people
          const near = seg(t, b(24.4), b(25.6), E.io2),
            her = way.at(seg(t, b(28.6), b(31.8), E.io2));
          FOLK.forEach(([q, r], i) => {
            const T = b(20.8) + i * 0.09,
              p = E.emph((t - T) / 0.5),
              l = seg(t, b(21.8) + i * 0.07, b(23.2) + i * 0.07, E.io2) * (1 - near);
            if (l > 0) k.line(...YOU, lerp(YOU[0], X(q), l), lerp(YOU[1], Y(r), l), { w: 3, color: '#A9A9B1' });
            k.dot(X(q), Y(r), 19 * p, mix('#8E8E96', '#C4C4CB', near), (1 - end) * (1 - seg(t, b(28.4), b(29.6), E.io2) * 0.75));
          });
          const hl = seg(t, b(21.8), b(22.8), E.io2) * (1 - seg(t, b(28.2), b(29), E.io2));
          if (hl > 0)
            k.line(...YOU, lerp(YOU[0], X(0), hl), lerp(YOU[1], Y(2), hl), {
              w: lerp(3, 7, near),
              color: mix('#A9A9B1', k.A, near),
            });
          // the steps left behind, and you on them
          const st = seg(t, b(28.6), b(31.8), E.io2);
          if (st > 0)
            k.dots(
              foot.filter((f) => f.u <= st).map((f) => [f.x, f.y, 6]),
              k.T.ink,
              0.55,
            );
          const go = seg(t, b(32.6), b(39.6), E.io2),
            up = seg(t, b(31.8), b(32.7), E.io2);
          if (up > 0) k.line(...YOU, X(0), lerp(Y(3), Y(2), up), { w: 14, color: k.A });
          if (go > 0) way.draw(k, 0, go, { w: 14 });
          const hp = E.emph((t - b(20.7)) / 0.5);
          if (hp > 0) k.dot(her.x, her.y, lerp(19, 23, near) * hp, mix('#8E8E96', k.T.ink, near), 1 - end);
        });
        if (open > 0) k.veil(440, 600, open);
      },
      lerp(44, 0, open),
    );
    if (open < 0.3) {
      const a = 1 - open / 0.3;
      k.line(136, 1088, 944, 1088, { w: 8, color: '#FFFFFF', a: 0.22 * a });
      if (t > b(2.8)) k.line(136, 1088, 136 + 808 * walk, 1088, { w: 8, color: k.A, a });
    }

    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    let d;
    if (t < b(3))
      d = hop(t, [
        [b(1.3), p0.x, p0.y, p0.r],
        [b(2.8), 136 + 80.8, 1088, 19, E.io3, 50],
      ]);
    else if (t < b(8.2)) d = { x: 136 + 808 * walk, y: 1088, r: 19 };
    else if (t < b(12.2))
      d = hop(t, [
        [b(8.2), 944, 1088, 19],
        [b(10.8), ...YOU, R, E.io3, 0],
      ]);
    else if (t < b(31.8))
      d = hop(t, [
        [b(12.2), ...YOU, R],
        [b(13.4), X(1), Y(3), R, E.io2],
        [b(15.4), X(1), Y(3), R],
        [b(16.5), ...YOU, R, E.io2],
      ]);
    else if (t < b(32.7)) d = { x: X(0), y: lerp(Y(3), Y(2), seg(t, b(31.8), b(32.7), E.io2)), r: R };
    else {
      const q = way.at(seg(t, b(32.6), b(39.6), E.io2));
      d = { x: q.x, y: q.y, r: R };
    }
    d.y -= hit * 13;
    const wave = inv(b(39.4), b(40.6), t);
    if (wave > 0 && wave < 1) k.ring(...GOAL, lerp(31, 120, E.out3(wave)), { w: 6 * (1 - wave), color: k.A, a: 1 - wave });
    if (t < END) {
      k.dot(d.x, d.y, d.r + 7, mix('#121215', '#FFFFFF', day), t > b(2.6) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }
    // ---- names
    const him = seg(t, b(15.9), b(16.9)) * (1 - seg(t, b(19.7), b(20.4), E.io2));
    k.tag('Peter Thiel', X(2), Y(1) - 92, { color: k.T.ink, a: him, size: 34, s: lerp(0.85, 1, him) });
    const dl = seg(t, b(17.2), b(18)) * (1 - seg(t, b(19.7), b(20.4), E.io2));
    k.tag('delta', 325, 1080 - 30, { a: dl, size: 38, s: lerp(0.85, 1, dl) });
    const d2 = seg(t, b(25.2), b(26)) * (1 - seg(t, b(27.8), b(28.4), E.io2));
    k.tag('delta', 206, 1190 - 30, { a: d2, size: 38, s: lerp(0.85, 1, d2) });

    k.say(t, 'It’s all hunky-dory when you listen to some obscure Peter Thiel video at midnight.', {
      mode: 'still',
      out: b(8),
      noDot: true,
      ...HOOK,
    });
    k.say(t, 'Then you decide to apply his contrarian concepts in your daily life.', { at: b(8.7), out: b(14.8), size: 92 });
    k.say(t, 'He has lived\na different life\nthan you.', { at: b(15.3), out: b(20), size: 108, leading: 1.06 });
    k.say(t, 'Find people where the delta from your situation is small,', { at: b(20.5), out: b(28), size: 96 });
    k.say(t, 'so that you can trace back their steps.', { at: b(28.4), out: b(34.2), size: 100 });
    k.say(t, 'Think for yourself and make your own decisions.', { at: b(34.7), out: END - 0.3, size: 100 });
    k.close(t, { at: END, title: this.title, from: { x: GOAL[0], y: GOAL[1], r: R }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'A',
    feel: 'pulse',
    lead: 'marimba',
    chords: [
      [0, 'F#m9'],
      [5, 'Dmaj7'],
      [9, 'A/C#'],
      [13, 'Bm9'],
      [15, 'F#m7'],
      [18, 'Dmaj7'],
      [21, 'Bm7'],
      [25, 'E'],
      [28.5, 'A'],
      [32, 'Dmaj9'],
      [35, 'F#m7'],
      [38, 'Esus4'],
    ],
    close: 'Aadd9',
    energy: [
      [0, 0.12],
      [8, 0.24],
      [9, 0.4],
      [13, 0.5],
      [17.5, 0.42],
      [20.8, 0.62],
      [25, 0.7],
      [28.5, 0.6],
      [32, 0.85],
      [38, 1],
      [40, 0.8],
      [41, 0.8],
    ],
  },
  cues: [
    ['tick', 2.8, { n: 0, v: 1 }],
    ['note', 2.85, { n: 0 }],
    ['whoosh', 8.2, 11, { v: 0.7 }],
    ['run', 11, 12.6, { n0: 0, n1: 3, count: 4, to: 0.8 }],
    ['thud', 13.6, { v: 0.9 }],
    ['thud', 14.5, { v: 0.7 }],
    ['note', 17.2, { n: 2, v: 0.8 }],
    ['run', 20.8, 24, { n0: 1, n1: 6, count: 8, from: 0.45, to: 0.6, wide: 1 }],
    ['note', 25.2, { n: 3, v: 0.9 }],
    ['ticks', 28.6, 31.7, { count: 12, from: 0.8, to: 0.8 }],
    ['run', 32.8, 38.8, { n0: -2, n1: 6, count: 13, from: 0.55, to: 0.75 }],
    ['note', 39.4, { n: 8, v: 1 }],
  ],
};
