import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, spring, mix, W, H, M, layout } from '../lib/kit.mjs';

// A pyramid with one level missing. The dot climbs past the gap, falls back into it, and fills it.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 84, leading: 1.08 }; // 80 bpm
const WD = [904, 780, 656, 532, 408],
  SH = 106,
  GAP = 13,
  BY = 1282,
  LB = ['Physiological', 'Safety', 'Love & belonging', 'Esteem', 'Self-actualization'];
const topY = (i) => BY - SH - i * (SH + GAP),
  R = 25;
export default {
  title: 'Maslow’s hierarchy of life-crisis.',
  essay: '2021-03-28-6-maslow-s-hierarchy-of-life-crisis-part-1',
  theme: 'light',
  accent: 'pink',
  bpm: 80,
  setup() {
    return { hook: layout('Have you ever wondered why Michael Scott was so fixated on finding love and friendships?', HOOK) };
  },
  draw(k, t, s) {
    const { hook } = s,
      c = k.c,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      FILL = b(24.2),
      fill = seg(t, FILL, b(26.6), E.move),
      set = t > b(25) ? spring(t - b(25), { f: 1.7, z: 0.5 }) : 0;
    const amp =
        track(t, [
          [b(11.6), 0],
          [b(13.4), 0.035, E.io2],
          [b(16.4), 0.05],
          [b(20.6), 0.1, E.io2],
          [b(23), 0.1],
          [30, 0.1],
        ]) *
        (1 - clamp(set, 0, 1.25)),
      sag = seg(t, b(12), b(14), E.io2) * 26 * (1 - clamp(set, 0, 1.2));
    const w = t * 2.5,
      rot4 = amp * Math.sin(w),
      rot5 = amp * 1.35 * Math.sin(w - 0.55),
      slide = amp * 210 * Math.sin(w * 0.77);
    const lift = (i) => 8 * Math.sin(t * 1.1 - i * 0.55) * 0.35;
    // upper two levels ride on nothing until the gap is filled
    const T4 = { x: slide, y: sag + lift(3), rot: rot4, ox: 540, oy: topY(3) + SH },
      T5 = { x: slide * 1.35 + rot4 * -SH, y: sag + lift(4), rot: rot5, ox: 540, oy: topY(4) + SH };
    const slab = (i, o = {}) =>
      k.group(() => {
        k.box(540 - WD[i] / 2, topY(i), WD[i], SH, { r: 28, fill: '#FFFFFF', shadow: 0.5 });
        k.text(LB[i], 540, topY(i) + SH / 2 - 14, { size: 40, weight: 600, align: 'center', balance: false });
      }, o);
    const put = (T, x, y) => {
      const X = x - T.ox,
        Y = y - T.oy,
        C = Math.cos(T.rot),
        S = Math.sin(T.rot);
      return [T.ox + T.x + X * C - Y * S, T.oy + T.y + X * S + Y * C];
    };
    k.group(
      () => {
        slab(0);
        slab(1, { y: lift(1) });
        const flash = 0.5 + 0.5 * Math.sin((t - b(12)) * 5) * seg(t, b(11.8), b(12.6)) * (1 - seg(t, b(16), b(17))),
          hot = seg(t, b(11.6), b(12.6), E.io2);
        if (fill < 1) {
          c.save();
          c.globalAlpha *= 1 - fill;
          c.setLineDash([4, 15]);
          c.lineCap = 'round';
          c.lineWidth = 5;
          c.strokeStyle = mix('#B4B4BA', k.A, hot * lerp(1, 0.55 + 0.45 * flash, hot));
          c.beginPath();
          c.roundRect(540 - WD[2] / 2 + 3, topY(2) + 3, WD[2] - 6, SH - 6, 26);
          c.stroke();
          c.restore();
          k.text(LB[2], 540, topY(2) + SH / 2 - 14, {
            size: 40,
            weight: 600,
            align: 'center',
            balance: false,
            color: mix('#B4B4BA', k.A, hot),
            a: 1 - seg(t, b(19.6), b(20.8), E.io2),
          });
        }
        if (fill > 0) {
          const ww = lerp(R * 2, WD[2], fill),
            hh = lerp(R * 2, SH, smooth(fill * 1.6));
          k.box(540 - ww / 2, topY(2) + SH / 2 - hh / 2 + lift(2) * fill, ww, hh, { r: 28, fill: k.A });
          k.text(LB[2], 540, topY(2) + SH / 2 - 14 + lift(2), {
            size: 40,
            weight: 600,
            align: 'center',
            balance: false,
            color: '#FFFFFF',
            a: seg(t, b(26), b(27)),
          });
        }
        slab(4, T5);
        slab(3, T4);
      },
      { s: lerp(1, 0.74, end), ox: 540, oy: 985, y: lerp(0, -98, end) },
    );

    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      step = (i) => [540 - WD[i] / 2 + 31, topY(i) - R];
    let d;
    const s4 = put(T4, ...step(3));
    d = hop(t, [
      [b(2), p0.x, p0.y, p0.r],
      [b(3.8), ...step(0), R, E.in2, 40],
      [b(7.4), ...step(0), R],
      [b(8.1), ...step(1), R, E.io2, 60],
      [b(8.7), ...step(1), R],
      [b(10), ...step(3), R, E.io2, 70],
      [30, ...step(3), R],
    ]);
    if (t > b(10)) d = { x: s4[0], y: s4[1], r: R };
    const fall = inv(b(20.4), b(22.6), t);
    if (fall > 0) {
      const q0 = put(T4, ...step(3)),
        x1 = 540 - WD[2] / 2 - 40,
        y1 = topY(2) + SH - R,
        u = clamp(fall / 0.45),
        v = clamp((fall - 0.45) / 0.55);
      d =
        v <= 0
          ? { x: lerp(q0[0], x1, E.out2(u)), y: lerp(q0[1], y1, E.in2(u)) - 4 * u * (1 - u) * 26, r: R }
          : { x: lerp(x1, 540, E.io2(v)), y: lerp(y1, topY(2) + SH / 2, smooth(v)), r: R };
    }
    if (t < FILL + 0.02) {
      k.dot(d.x, d.y, d.r + 6, k.T.bg, 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'Have you ever wondered why Michael Scott was so fixated on finding love and friendships?', {
      mode: 'still',
      out: b(6.6),
      noDot: true,
      ...HOOK,
    });
    k.say(t, 'Michael Scott achieved success early on in his career.', { at: b(7), out: b(11.4), size: 92 });
    k.say(t, 'He bypassed love and belonging completely.', { at: b(11.8), out: b(15.9), size: 104 });
    k.say(t, 'People go through a crisis when their focus shifts from one level to the other.', {
      at: b(16.3),
      out: b(22.8),
      size: 84,
    });
    k.say(t, 'You have to shift and realign your whole world view.', { at: b(23.2), out: b(28.8), size: 96 });
    k.say(t, 'We all are just learning new mental models.', { at: b(29.2), out: END - 0.3, size: 104 });
    k.close(t, {
      at: END,
      title: this.title,
      from: { x: 540 + WD[2] / 2 - SH / 2, y: topY(2) + SH / 2, r: SH / 2 },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'Bb',
    feel: 'felt',
    lead: 'glass',
    chords: [
      [0, 'Bbadd9'],
      [7, 'Ebmaj7'],
      [12, 'Gm7'],
      [16.5, 'Cm9'],
      [20.5, 'Gm9'],
      [23, 'Ebmaj7'],
      [26, 'Bb/D'],
      [29, 'Cm9'],
      [31.5, 'Fsus4'],
    ],
    close: 'Bbadd9',
    energy: [
      [0, 0.14],
      [6, 0.22],
      [7, 0.36],
      [12, 0.46],
      [19.5, 0.52],
      [20.4, 0.24],
      [23, 0.5],
      [26, 0.75],
      [29, 0.9],
      [32, 0.75],
      [34, 0.75],
    ],
  },
  cues: [
    ['land', 3.8, { n: 0 }],
    ['note', 8.1, { n: 2, v: 0.8 }],
    ['note', 10, { n: 4, v: 0.85 }],
    ['run', 20.4, 21.7, { n0: 4, n1: -3, count: 6, pow: 1.3, from: 0.8, to: 0.5 }],
    ['fall', 20.4, 21.8, { v: 0.7 }],
    ['thud', 21.8, { v: 1 }],
    ['whoosh', 24.2, 26.4, { v: 0.7, f: [260, 900] }],
    ['note', 25, { n: 1, v: 0.9 }],
    ['run', 25.2, 26.6, { n0: 2, n1: 6, count: 5, from: 0.5, to: 0.35 }],
  ],
};
