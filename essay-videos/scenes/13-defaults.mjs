import { E, clamp, lerp, inv, seg, smooth, track, hop, drop, mix, noise, W, H, M, layout } from '../lib/kit.mjs';

// An altitude chart. Fall to the baseline, climb hard, cruise. The word "default" moves up a level.
const b = (n) => n * 0.625,
  END = b(41),
  HOOK = { size: 116, leading: 1.06 }; // 96 bpm
const CW = 640,
  CH = 600,
  FLAT = 900,
  PER = CW + FLAT,
  BASE = 1080;
const ease = (x) => {
  x = clamp(x);
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const alt = (x) => {
  if (x <= 0) return 0;
  const n = Math.floor(x / PER);
  return CH * (n + ease((x - n * PER) / CW));
};
export default {
  title: 'Update your defaults.',
  essay: '2023-12-31-13-update-your-defaults',
  theme: 'light',
  accent: 'blue',
  bpm: 96,
  setup() {
    return { hook: layout('We fall to the level of our daily habits.', HOOK) };
  },
  draw(k, t, s) {
    const { hook } = s,
      c = k.c,
      R = 30,
      FALL = b(1.3),
      T = 0.62;
    // where the dot is along the path
    const px = track(t, [
      [0, -330],
      [b(10.6), -330],
      [b(12.6), 0, E.in2],
      [b(20.2), CW, E.lin],
      [b(24.4), CW + 330, E.out2],
      [b(34.4), CW + 760, E.lin],
      [b(40), PER * 4 - 330, E.io2],
      [30, PER * 4 - 330],
    ]);
    const climb = window2(t, b(12.4), b(13.4), b(19), b(20.4)),
      wide = seg(t, b(34.2), b(38.4), E.move),
      end = seg(t, END - 0.1, END + 1.3, E.move);
    const z = lerp(lerp(1, 0.178, wide), 0.148, end),
      fx = lerp(
        lerp(
          track(t, [
            [0, 540],
            [b(10.6), 540],
            [b(20.2), 480, E.io2],
            [30, 480],
          ]),
          540,
          wide,
        ),
        540,
        end,
      ),
      fy = lerp(
        track(t, [
          [0, BASE],
          [b(12.4), BASE],
          [b(18.6), 900, E.io2],
          [30, 900],
        ]),
        905,
        wide,
      );
    const cx = lerp(px, PER * 2 + 10, wide),
      cy = lerp(alt(px), CH * 2.02, wide),
      oy = lerp(0, -62, end),
      X = (x) => fx + (x - cx) * z,
      Y = (a) => fy - (a - cy) * z + oy;
    // ---- altitude lines
    const gs = lerp(1, 0, wide);
    if (gs > 0)
      for (let a = Math.floor((cy - 700) / 150) * 150; a < cy + 700; a += 150)
        k.line(0, Y(a), W, Y(a), { w: 1.5, color: '#E1E1E6', a: gs * smooth((t - b(9.6)) / 1) });
    // ---- expectations, and what we fall back to
    const ex = 1 - seg(t, b(5), b(5.8), E.io2);
    if (ex > 0) {
      k.line(M, 660, W - M, 660, { w: 4, color: '#BDBDC4', dash: [2, 16], a: ex });
      k.text('expectations', W - M, 682, { size: 42, weight: 500, align: 'right', color: k.T.sub, a: ex, balance: false });
    }
    // string wobble where the dot lands
    const land = FALL + T,
      wob = (x) => {
        const u = t - land;
        if (u < 0 || u > 1.6) return 0;
        const d = Math.abs(x - X(px));
        return 34 * Math.exp(-u * 3.4) * Math.cos(u * 23) * Math.exp(-((d / 300) ** 2));
      };
    const xa = px - fx / z - 20 / z,
      xb = px + (W - fx) / z + 20 / z + (cx - px) + 10,
      st = Math.max(2, 9 / z),
      ahead = [],
      behind = [];
    for (let x = Math.min(xa, cx - fx / z - 40); x < px; x += st) behind.push([X(x), Y(alt(x)) + wob(X(x))]);
    behind.push([X(px), Y(alt(px)) + wob(X(px))]);
    const lim = px < 0 && t < b(12) ? lerp(xb, 0, seg(t, b(10), b(11.6), E.io2)) : px;
    for (let x = px; x < lim; x += st) ahead.push([X(x), Y(0) + wob(X(x))]);
    const old = seg(t, b(13), b(15)); // the old level stays behind as a dotted line
    if (old > 0 && wide < 1)
      k.line(X(Math.max(0, xa)), Y(0), W + 20, Y(0), { w: 4, color: '#C4C4CA', dash: [2, 16], a: old * (1 - wide) });
    if (ahead.length > 1) k.poly(ahead, { stroke: '#111113', sw: 8, close: false });
    k.poly(behind, { stroke: mix('#111113', k.A, seg(t, b(11.4), b(12.6))), sw: lerp(8, 9, wide), close: false });
    // ---- days
    const da = climb;
    if (da > 0) {
      const day = Math.max(1, Math.round(60 * inv(b(12.6), b(20), t)));
      [15, 30, 60].forEach((n) => {
        const x = X(lerp(0, CW, n / 60)),
          on = seg(day, n - 1, n, E.lin),
          da = climb * smooth((x - 350) / 70);
        k.line(x, Y(0) - 14, x, Y(0) + 14, { w: 5, color: mix('#C4C4CA', k.A, on), a: da });
        k.text(String(n), x, Y(0) + 40, {
          size: 42,
          weight: 600,
          align: 'center',
          tnum: true,
          color: mix('#A9A9B0', k.T.ink, on),
          a: da,
          balance: false,
        });
      });
    }
    // ---- the tag
    const tagOn = seg(t, b(6), b(6.8)),
      up = seg(t, b(30.6), b(32.2), E.emph),
      tagX = lerp(lerp(X(-330) - 250, X(px) - 250, 0), 230, seg(t, b(10.6), b(12.6), E.io2)),
      tw = 1 - seg(t, b(34.2), b(35.2), E.io2);
    if (tagOn > 0 && tw > 0) {
      const y0 = Math.min(Y(0), 1176),
        y1 = Y(CH),
        ty = lerp(y0, y1, up);
      k.tag('default', tagX, ty + 22, {
        color: mix('#8E8E96', k.A, Math.max(up, 1 - seg(t, b(12), b(13)))),
        a: tagOn * tw * (1 - seg(t, b(14), b(15.4), E.io2) * (1 - seg(t, b(29.2), b(30.2), E.io2))),
        size: 38,
        s: 1 + 0.12 * Math.sin(Math.PI * up),
      });
    }
    // "daily habits" label belongs to the hook
    if (ex > 0)
      k.text('daily habits', W - M, BASE + 28, { size: 42, weight: 500, align: 'right', color: k.T.sub, a: ex, balance: false });

    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      line = Y(alt(px)),
      q = inv(FALL, land, t);
    let x = lerp(p0.x, X(px), smooth(q * 1.05)),
      y = lerp(line - R, p0.y, drop(t - FALL, T, 0.3)),
      r = lerp(p0.r, R, smooth(q * 1.6));
    // it tries, and falls back
    [
      [7.2, 150],
      [8.4, 210],
      [9.5, 90],
    ].forEach(([n, h]) => {
      const u = (t - b(n)) / 0.62;
      if (u > 0 && u < 1) y -= h * 4 * u * (1 - u);
    });
    if (climb > 0) {
      x += noise(t * 9, 3) * 9 * climb;
      y += noise(7, t * 9) * 9 * climb;
    }
    if (t > b(20.2)) y -= (4 + 5 * Math.sin((t - b(20.2)) * 1.6)) * (1 - wide);
    r = lerp(r, 24, wide);
    k.veil(440, 560, seg(t, b(12), b(13)) * (1 - wide));
    if (t < END) {
      k.dot(x, y, r + 8, k.T.bg, wide);
      k.dot(x, y, r);
    }
    this.pos = { x, y, r };

    k.say(t, 'We fall to the level of our daily habits.', { mode: 'still', out: b(5), noDot: true, ...HOOK });
    k.say(t, 'We have to update our defaults.', { at: b(5.5), out: b(10.4), size: 108, leading: 1.06 });
    k.say(t, 'Work intensely for 15, 30, 60 days.', { at: b(11), out: b(17.8), size: 100 });
    k.say(t, 'Focus, change, and get to a new cruising altitude.', { at: b(18.2), out: b(24.4), size: 92 });
    k.say(t, 'Once the intense phase is over, you can relax.', { at: b(24.8), out: b(30), size: 92 });
    k.say(t, 'You have updated your defaults.', { at: b(30.4), out: b(34), size: 108, leading: 1.06 });
    k.say(t, 'Work towards a new baseline every 30 to 90 days.', { at: b(34.4), out: END - 0.3, size: 92 });
    const wx = PER * 4 - 330;
    k.close(t, {
      at: END,
      title: this.title,
      from: { x: 540 + (wx - PER * 2 - 10) * 0.178, y: 905 - (alt(wx) - CH * 2.02) * 0.178 - 30, r: 24 },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'Db',
    feel: 'pulse',
    lead: 'glass',
    chords: [
      [0, 'Bbm9'],
      [5, 'Gbmaj7'],
      [11, 'Db/F'],
      [15, 'Ab'],
      [18, 'Bbm7'],
      [21, 'Gbmaj9'],
      [25, 'Db'],
      [28, 'Absus4'],
      [30.5, 'Gbmaj7'],
      [34, 'Ebm9'],
      [38, 'Ab7sus4'],
    ],
    close: 'Dbadd9',
    energy: [
      [0, 0.12],
      [4.8, 0.2],
      [5, 0.38],
      [11, 0.5],
      [15, 0.72],
      [20, 0.95],
      [20.6, 0.45],
      [28, 0.42],
      [30.5, 0.62],
      [34, 0.85],
      [39, 1],
      [40, 0.85],
      [41, 0.8],
    ],
  },
  cues: [
    ['land', 2.3, { n: 0 }],
    ['note', 8.2, { n: 1, v: 0.6 }],
    ['note', 9.4, { n: 2, v: 0.6 }],
    ['note', 10.5, { n: 0, v: 0.6 }],
    ['swell', 12.6, 20.2, { v: 0.8, f: [200, 2400] }],
    ['note', 14.45, { n: 1 }],
    ['note', 16.3, { n: 3 }],
    ['note', 20, { n: 5, v: 1 }],
    ['ticks', 12.8, 19.8, { count: 29, from: 0.25, to: 0.5 }],
    ['run', 30.6, 32.2, { n0: 1, n1: 5, count: 5, from: 0.5, to: 0.8 }],
    ['note', 35.6, { n: 2 }],
    ['note', 36.7, { n: 4 }],
    ['note', 37.8, { n: 5 }],
    ['note', 39.4, { n: 7 }],
    ['whoosh', 34.4, 40, { v: 0.6, f: [260, 1500], peak: 0.75 }],
  ],
};
function window2(t, a, b_, c, d) {
  return seg(t, a, b_, E.io2) * (1 - seg(t, c, d, E.io2));
}
