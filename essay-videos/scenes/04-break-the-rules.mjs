import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// Rules are strings. The dot snaps nine of them. One holds it up. Then forty bend around it.
const b = (n) => n * 0.5,
  END = b(51),
  HOOK = { size: 124, leading: 1.06 },
  R = 34; // 120 bpm
const GAP = 18.2,
  YD = 930,
  F = (i) => YD + (i - 19.5) * GAP,
  KEEP = [10, 21, 30],
  yr = (i) => F(30) - (9 - i) * 62;
const SNAP = [3, 4, 5, 5.6, 6.2, 6.7, 7.2, 7.6, 8].map(b),
  HOLD = b(8.4),
  XL = -20,
  XR = W + 20;
// streamline around a cylinder: where the line that sits `p` away from the centre passes at distance x
const bend = (x, p, a) => {
  let y = p + Math.sign(p) * a * 0.6;
  for (let i = 0; i < 9; i++) {
    const q = x * x + y * y,
      f = y - (a * a * y) / q - p,
      g = 1 - (a * a) / q + (2 * a * a * y * y) / (q * q);
    y -= f / g;
  }
  return y;
};
export default {
  title: 'Break the rules; fight the law.',
  essay: '2020-02-22-break-the-rules-fight-the-law-4',
  theme: 'dark',
  accent: 'red',
  bpm: 120,
  setup() {
    const r = rng(4);
    return { hook: layout('Break the rules; fight the law.', HOOK), ph: Array.from({ length: 40 }, () => r()) };
  },
  draw(k, t, s) {
    const { hook, ph } = s,
      c = k.c,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      INK = '#F5F5F7',
      p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    const curve = (pts, w, col, a = 1) => k.poly(pts, { stroke: col, sw: w, close: false, a });
    // ---- the dot
    const rest = yr(9) - R + 34;
    let d;
    if (t < SNAP[8]) {
      const T = [b(1.6), ...SNAP],
        V = [p0.y, ...SNAP.map((_, i) => yr(i) + 44 - R)];
      let i = 0;
      while (i < T.length - 2 && t >= T[i + 1]) i++;
      const u = clamp((t - T[i]) / (T[i + 1] - T[i])),
        e = i ? (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2) * 0.55 + u * 0.45 : E.in2(u);
      d = {
        x: lerp(p0.x, 540, E.io2(inv(b(1.6), b(8.4), t))),
        y: lerp(V[i], V[i + 1], e),
        r: lerp(p0.r, R, E.out2(inv(b(1.6), b(3.4), t))),
      };
    } else if (t < HOLD) d = { x: 540, y: lerp(yr(8) + 44 - R, yr(9) - R, E.in2(inv(SNAP[8], HOLD, t))), r: R };
    else {
      const q = t - HOLD,
        w = 9.2,
        z = 0.17,
        wd = w * Math.sqrt(1 - z * z),
        x0 = -34,
        v0 = 760;
      d = {
        x: 540,
        y: rest + Math.exp(-z * w * q) * (x0 * Math.cos(wd * q) + ((v0 + z * w * x0) / wd) * Math.sin(wd * q)),
        r: R,
      };
    }
    // hops between the three strings, then into the field
    const SY = KEEP.map(F),
      T1 = b(25),
      T2 = b(31),
      T3 = b(37.2),
      ring = (T, x, y) => {
        const q = t - T;
        return q < 0 ? 0 : Math.exp(-1.5 * q) * 40 * Math.cos(q * 15) - 40 * Math.exp(-5 * q) * 0;
      };
    const dip = (T) => {
      const q = t - T;
      return q < 0 ? 0 : 26 + Math.exp(-1.7 * q) * 44 * Math.sin(q * 13);
    };
    if (t > b(23.6))
      d = hop(t, [
        [b(23.6), 540, rest, R],
        [T1, 330, SY[0] - R, R, E.io2, 90],
      ]);
    if (t > T1) d = { x: 330, y: SY[0] - R + dip(T1), r: R };
    if (t > b(29.8))
      d = hop(t, [
        [b(29.8), 330, SY[0] - R + dip(T1), R],
        [T2, 760, SY[1] - R, R, E.io2, 110],
      ]);
    if (t > T2) d = { x: 760, y: SY[1] - R + dip(T2), r: R };
    if (t > b(36))
      d = hop(t, [
        [b(36), 760, SY[1] - R + dip(T2), R],
        [T3, 540, YD, R, E.io2, 60],
      ]);
    const roam = seg(t, b(38.6), b(40), E.io2) * (1 - seg(t, b(45), b(46.6), E.io2));
    if (t > T3)
      d = { x: 540 + 240 * Math.sin((t - b(38.6)) * 1.5) * roam, y: YD, r: lerp(R, 62, seg(t, b(45.6), b(47.4), E.move)) };

    // ---- nine rules, broken
    for (let i = 0; i < 9; i++) {
      const y = yr(i),
        q = t - SNAP[i],
        y1 = y + 44;
      if (q < 0) {
        const dep = Math.max(0, d.y + d.r - y) * (t > b(1.6) ? 1 : 0),
          on = dep > 0 && dep < 60;
        curve(
          on
            ? [
                [XL, y],
                [d.x - d.r * 0.5, y + dep * 0.94],
                [d.x, y + dep],
                [d.x + d.r * 0.5, y + dep * 0.94],
                [XR, y],
              ]
            : [
                [XL, y],
                [XR, y],
              ],
          4,
          INK,
        );
        continue;
      }
      if (q > 0.7) continue;
      const L = 1 - E.out3(q / 0.62),
        xs = lerp(p0.x, 540, E.io2(inv(b(1.6), b(8.4), SNAP[i])));
      for (const w of [XL, XR]) {
        const pts = [];
        for (let j = 0; j <= 30; j++) {
          const u = j / 30,
            x = lerp(w, xs, u * L);
          pts.push([x, y + 44 * u * Math.exp(-q * 9) + Math.sin(u * 11 - q * 34) * 34 * u * Math.exp(-q * 3.2) * smooth(q * 12)]);
        }
        curve(pts, 4, INK, 1 - smooth((q - 0.4) / 0.3));
      }
    }
    // ---- the rule that holds, and two more to play
    const field = seg(t, b(36.6), b(38.4), E.io2),
      a = lerp(
        lerp(
          track(t, [
            [b(37), 0],
            [b(39.4), 92, E.move],
            [b(45.4), 92],
            [b(47.6), 128, E.move],
            [30, 128],
          ]),
          0,
          0,
        ),
        122,
        end,
      ),
      my = lerp(YD, 842, end),
      gp = lerp(GAP, 11, end),
      x0 = lerp(XL, M, end),
      x1 = lerp(XR, W - M, end);
    if (t < b(37)) {
      const touch = [
        [T1, b(29.8)],
        [T2, b(36)],
        [HOLD, b(23.6)],
      ];
      KEEP.forEach((n, i) => {
        const y = F(n),
          on = i === 2 ? 1 : seg(t, b(19.4 + i * 0.7), b(21 + i * 0.7), E.io3);
        if (on <= 0) return;
        const [Ta, Tb] = touch[i],
          held = t > Ta && t < Tb,
          q = t - Tb,
          xh = [330, 760, 540][i],
          dep = d.y + d.r - y;
        if (held)
          curve(
            [
              [XL, y],
              [xh - 17, y + dep * 0.95],
              [xh, y + dep],
              [xh + 17, y + dep * 0.95],
              [XR, y],
            ],
            4,
            INK,
          );
        else {
          const am = q > 0 && t > Tb ? 34 * Math.exp(-2.4 * q) : 0,
            pts = [];
          for (let j = 0; j <= 60; j++) {
            const u = j / 60;
            if (u > on) break;
            pts.push([lerp(XL, XR, u), y + am * Math.sin(Math.PI * u * 3) * Math.cos(q * 17)]);
          }
          curve(pts, 4, INK);
        }
      });
    } else {
      // ---- forty of them
      const flow = t * lerp(520, 1500, seg(t, b(45), b(48), E.io2)),
        hx = lerp(d.x, 540, end);
      for (let i = 0; i < 40; i++) {
        const kept = KEEP.includes(i),
          on = kept ? 1 : seg(t, b(37) + Math.abs(i - 19.5) * 0.022, b(38.6) + Math.abs(i - 19.5) * 0.022, E.io3);
        if (on <= 0) continue;
        const y = my + (i - 19.5) * gp,
          pts = [],
          half = 72;
        for (let j = 0; j <= half; j++) {
          const u = j / half;
          let x = lerp(x0, x1, u);
          if (!kept && u > on / 2 && u < 1 - on / 2) {
            if (pts.length && pts[pts.length - 1]) pts.push(null);
            continue;
          }
          pts.push([x, my + (a > 1 ? bend(x - hx, (i - 19.5) * gp, a) : (i - 19.5) * gp)]);
        }
        const runs = [[]];
        for (const p of pts) p ? runs[runs.length - 1].push(p) : runs.push([]);
        const base = kept ? lerp(1, 0.34, field) : 0.34;
        for (const r of runs)
          if (r.length > 1) {
            curve(r, 3, INK, lerp(base, 0.62, end));
            if (end < 1) {
              c.save();
              c.setLineDash([190, 1500]);
              c.lineDashOffset = -(flow * (0.8 + ph[i] * 0.4) + ph[i] * 1690);
              curve(r, 3.4, INK, (1 - end) * field);
              c.restore();
            }
          }
      }
    }
    k.veil(430, 560, seg(t, b(36), b(38), E.io2) * (1 - end));
    if (t < END) k.dot(d.x, d.y, d.r);

    k.say(t, 'Break the rules; fight the law.', { mode: 'still', out: b(8.8), noDot: true, ...HOOK });
    const q = k.say(t, 'No matter what business you are in, this 40 yr old memo still holds up.', {
      at: b(9.5),
      out: b(18.4),
      size: 92,
    });
    k.say(t, 'Rob Strasser, Nike’s 1st head of marketing', {
      at: b(12),
      out: b(18.4),
      y: 132 + q.h + 44,
      size: 40,
      weight: 500,
      color: k.T.sub,
      balance: false,
    });
    k.say(t, 'Here are some awesome things to learn from.', { at: b(19), out: b(24.4), size: 104 });
    k.say(t, 'Watch\n“How to operate.”', { at: b(25), out: b(30.3), size: 96 });
    k.say(t, 'Read\n“The tyranny of ideas.”', { at: b(30.9), out: b(36.3), size: 96 });
    k.say(t, 'Learn\n“40 powerful concepts for understanding the world.”', { at: b(36.9), out: b(44.8), size: 82 });
    k.say(t, 'Keep going!', { at: b(45.4), out: END - 0.3, size: 124 });
    k.close(t, { at: END, title: this.title, from: { x: 540, y: YD, r: 62 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Cm',
    feel: 'drive',
    lead: 'glass',
    chords: [
      [0, 'Cm9'],
      [9, 'Cm9'],
      [12, 'Abmaj7'],
      [16, 'Eb'],
      [19, 'Fm9'],
      [25, 'Abmaj7'],
      [31, 'Eb/G'],
      [37, 'Cm7'],
      [41, 'Abmaj9'],
      [45, 'Bbsus4'],
      [49, 'Bb'],
    ],
    close: 'Cmadd9',
    energy: [
      [0, 0.1],
      [8.4, 0.1],
      [9, 0.36],
      [19, 0.5],
      [25, 0.68],
      [31, 0.8],
      [37, 1],
      [45, 0.95],
      [48, 0.75],
      [51, 0.8],
    ],
  },
  cues: [
    ['string', 3, { m: 60, v: 0.7 }],
    ['string', 4, { m: 62, v: 0.7 }],
    ['string', 5, { m: 63, v: 0.75 }],
    ['string', 5.6, { m: 67, v: 0.75 }],
    ['string', 6.2, { m: 68, v: 0.8 }],
    ['string', 6.7, { m: 70, v: 0.8 }],
    ['string', 7.2, { m: 72, v: 0.85 }],
    ['string', 7.6, { m: 74, v: 0.85 }],
    ['string', 8, { m: 75, v: 0.9 }],
    ['string', 8.4, { m: 36, v: 1 }],
    ['string', 19.4, { m: 43, v: 0.6 }],
    ['string', 20.1, { m: 48, v: 0.6 }],
    ['string', 25, { m: 44, v: 1 }],
    ['thud', 25, { v: 0.6 }],
    ['string', 31, { m: 43, v: 1 }],
    ['thud', 31, { v: 0.6 }],
    ['string', 37, { m: 36, v: 1 }],
    ['whoosh', 36.4, 40, { v: 0.8, f: [240, 1300] }],
    ['whoosh', 45.2, 48, { v: 0.9, f: [260, 1500], peak: 0.75 }],
    ['swell', 47.5, 51, { v: 0.55 }],
  ],
};
