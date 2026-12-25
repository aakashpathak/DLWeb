import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, spring, mix, noise, rng, W, H, M, layout } from '../lib/kit.mjs';

// Lines of text that behave like feelings, then like volume, then like nothing.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 124, leading: 1.06 }; // 80 bpm
const ROWS = 12,
  Y0 = 640,
  P = 62,
  BAR = 19;
const hash = (a, c = 0) => {
  const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export default {
  title: 'Nuclear words, part 2.',
  essay: '2026-09-04-nuclear-words-part-2',
  theme: 'dark',
  accent: 'violet',
  bpm: 80,
  setup() {
    const r = rng(17);
    const line = (x0, x1, lo, hi, gap) => {
      const w = [];
      let x = x0;
      while (x < x1) {
        const l = lerp(lo, hi, r());
        w.push([x, Math.min(x + l, x1)]);
        x += l + gap;
      }
      return w;
    };
    const rows = Array.from({ length: ROWS }, () => line(-60 - r() * 60, 1150, 50, 210, 46));
    // a page is 6 words a line, and every version moves every word a little
    const ver = Array.from({ length: 9 }, () =>
      Array.from({ length: 34 }, () => {
        const l = Array.from({ length: 6 }, () => 0.45 + r()),
          s = l.reduce((p, q) => p + q);
        return l.map((q) => q / s);
      }),
    );
    const wall = [];
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 7; i++) {
        const n = 11 + Math.floor(r() * 5);
        wall.push({
          i,
          j,
          L: Array.from({ length: n }, (_, q) => line(0, q === n - 1 ? 200 + r() * 400 : 660 + r() * 60, 40, 170, 30)),
        });
      }
    return { rows, ver, wall, hook: layout('LLMs are producing feelings.', HOOK) };
  },
  draw(k, t, s) {
    const { rows, ver, wall, hook } = s,
      c = k.c,
      LAND = b(3.2);
    // ---- how the lines feel
    const good = track(t, [
        [0, 0.55],
        [b(4.8), 0.55],
        [b(6.2), 1, E.io2],
        [b(7.8), 1],
        [b(8.8), 0.12, E.io2],
        [30, 0.12],
      ]),
      bad = seg(t, b(7.8), b(9.6), E.io2) * (1 - seg(t, b(10.4), b(10.9), E.io2)),
      mad = seg(t, b(10.4), b(11), E.io2) * (1 - seg(t, b(13), b(13.9), E.io2));
    const step = Math.floor(t * 14),
      hit = t - LAND;
    const D = (x, j) => {
      let y = good * (30 * Math.sin(x * 0.0072 - t * 2.1 + j * 0.44) + 15 * Math.sin(x * 0.0127 + t * 1.25 + j * 0.23));
      if (bad > 0) y += bad * (150 * Math.exp(-(((x - 540) / 300) ** 2)) * (1 - j * 0.045) + 26);
      if (mad > 0) {
        const q = Math.round(x / 22);
        y += mad * (hash(q + j * 57, step) - 0.5) * 78 * (0.45 + 0.55 * hash(j, step));
      }
      if (hit > 0 && hit < 2.4) {
        const d = Math.abs(x - 540) + j * 50,
          u = hit * 620 - d;
        if (u > 0) y += 44 * Math.exp(-u / 210) * Math.sin(u * 0.021) * (1 - hit / 2.4);
      }
      return y;
    };
    const vol = seg(t, b(13.6), b(16.8), E.io3),
      one = seg(t, b(17.8), b(19.2), E.move),
      away = seg(t, b(13.4), b(14.4), E.io2);
    if (away < 1)
      rows.forEach((row, j) =>
        row.forEach(([x0, x1]) => {
          const n = Math.max(2, Math.ceil((x1 - x0) / (mad > 0.3 ? 22 : 11))),
            xm = (x0 + x1) / 2,
            h = D(xm, j),
            lit = clamp(0.42 - h / 95);
          c.save();
          c.globalAlpha = 1 - away;
          c.lineCap = 'round';
          c.lineJoin = mad > 0.3 ? 'miter' : 'round';
          c.lineWidth = lerp(BAR, 13, mad);
          c.strokeStyle =
            mad > 0.02
              ? mix(mix('#33333B', '#C9BCFF', lit), '#DDD4FF', mad * 0.65)
              : mix(mix('#2C2C33', '#C9BCFF', lit), '#33333B', bad * 0.75);
          c.beginPath();
          for (let i = 0; i <= n; i++) {
            const x = lerp(x0, x1, i / n),
              y = Y0 + j * P + D(x, j);
            i ? c.lineTo(x, y) : c.moveTo(x, y);
          }
          c.stroke();
          c.restore();
        }),
      );
    // ---- the sheer volume: one page, then every page
    if (vol > 0 && one < 1) {
      const z = lerp(1.12, 0.235, vol),
        PW = 860,
        PH = 900,
        sc = (t - b(13.6)) * 330 * smooth((t - b(14.5)) / 1.5);
      k.cam({ x: 3 * PW + 360, y: 2 * PH + 360 + sc, z, fx: 540, fy: 930 }, () => {
        c.save();
        c.globalAlpha *= smooth(vol * 5) * (1 - one);
        c.lineCap = 'round';
        c.lineWidth = 22;
        c.strokeStyle = mix('#8E8E98', '#C9BCFF', 0.35);
        c.beginPath();
        for (const p of wall)
          for (let v = 0; v < 2; v++) {
            const X = p.i * PW,
              Y = (p.j + v * 7) * PH;
            if (Y - (2 * PH + 360 + sc) > 460 / z || Y + PH - (2 * PH + 360 + sc) < -480 / z) continue;
            p.L.forEach((l, q) =>
              l.forEach(([u, w]) => {
                c.moveTo(X + u, Y + q * 52);
                c.lineTo(X + w, Y + q * 52);
              }),
            );
          }
        c.stroke();
        c.restore();
      });
      k.veil(500, 690);
    }
    // ---- shorter, longer, and what changed?
    const T1 = b(20.4),
      T2 = b(23.2),
      split = seg(t, b(25.6), b(27), E.move),
      blank = seg(t, b(29.8), b(33), E.io2);
    const hgt = track(t, [
      [b(19), 620],
      [T1, 620],
      [b(21.8), 196, E.move],
      [T2, 196],
      [b(24.9), 1010, E.move],
      [b(25.6), 1010],
      [b(27), 560, E.move],
      [30, 560],
    ]);
    const vt = track(t, [
      [T1, 0],
      [b(21.8), 1, E.io2],
      [T2, 1],
      [b(24.9), 2, E.io2],
      [b(25.6), 2],
      [b(27), 3, E.io2],
      [30, 3],
    ]);
    const top = lerp(620, 660, split),
      pw = lerp(700, 424, split);
    if (one > 0 && blank < 1)
      for (const side of [0, 1]) {
        const x0 = side ? lerp(190, W - M - 424, split) : lerp(190, M, split),
          vv = side ? vt + split * 0.9 : vt,
          v0 = Math.floor(vv),
          f = vv - v0,
          ps = lerp(48, 40, split);
        if (side && split <= 0) continue;
        const y0 = top + (1 - one) * 120;
        k.box(x0, y0, pw, hgt, { r: 34, fill: '#15151A', a: one * (1 - blank) });
        k.clipRect(
          x0,
          y0,
          pw,
          hgt,
          () => {
            const n = Math.floor((hgt - 60) / ps);
            c.lineCap = 'round';
            for (let j = 0; j < Math.min(34, n + 1); j++) {
              const A = ver[v0][j],
                B = ver[v0 + 1][j];
              let x = x0 + 44;
              const full = pw - 88 - 5 * lerp(26, 18, split);
              for (let i = 0; i < 6; i++) {
                const w = lerp(A[i], B[i], smooth(f)) * full,
                  q = clamp(blank * 2 - hash(i + j * 7, side) * 1),
                  th = lerp(lerp(17, 14, split), 2, q);
                const ya = y0 + 52 + j * ps,
                  fade = clamp((y0 + hgt - 34 - ya) / 20);
                k.line(x + th / 2, ya, x + Math.max(th / 2 + 0.1, w - th / 2), ya, {
                  w: th,
                  color: mix('#8E8E98', '#C9BCFF', 0.25),
                  a: one * fade * (1 - q),
                });
                x += w + lerp(26, 18, split);
              }
            }
          },
          34,
        );
      }
    // ---- the emblem: one line, still feeling
    const em = seg(t, END + 0.5, END + 1.7);
    if (em > 0) {
      let x = M + 10;
      [150, 92, 210, 70, 168].forEach((w, i) => {
        c.save();
        c.globalAlpha = em;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.lineWidth = 26;
        c.beginPath();
        const h = (u) => 850 + 44 * Math.sin(u * 0.0075 - t * 1.7) * em;
        c.strokeStyle = mix('#55555F', '#C9BCFF', clamp(0.5 - (h(x + w / 2) - 850) / 80));
        for (let u = 0; u <= w; u += 8) u ? c.lineTo(x + u, h(x + u)) : c.moveTo(x, h(x));
        c.stroke();
        c.restore();
        x += w + 52;
      });
    }

    // ---- the dot
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      R = 34;
    const surf = track(t, [
        [LAND, 540],
        [b(4.6), 540],
        [b(7.4), 800, E.io2],
        [b(9.6), 540, E.io2],
        [b(10.6), 540],
        [b(13.2), 330, E.lin],
        [30, 330],
      ]),
      yy = Y0 + D(surf, 0) - BAR / 2 - R;
    let d = hop(t, [
      [b(2), p0.x, p0.y, p0.r],
      [LAND, 540, Y0 + D(540, 0) - BAR / 2 - R, R, E.in2, 90],
    ]);
    if (t > LAND) d = { x: surf, y: yy, r: R };
    if (t > b(13.4))
      d = hop(t, [
        [b(13.4), surf, yy, R],
        [b(15.4), 540, 930, 15, E.io3],
        [b(17.8), 540, 930, 15],
        [b(19.2), 540, 620 + 620, 30, E.move],
      ]);
    if (t > b(19.2)) d = { x: 540, y: top + hgt, r: 30 };
    if (t > b(25.6)) {
      const cmp = (t - b(26.6)) / b(0.9),
        side = Math.sin((clamp(cmp, 0, 99) * Math.PI) / 2 - Math.PI / 2),
        go = seg(t, b(25.6), b(26.6), E.move),
        calm = seg(t, b(29.6), b(31), E.io2),
        row = clamp(Math.floor(Math.max(0, cmp) / 2) * 80, 0, 400);
      d = {
        x: lerp(540, lerp(540 + side * 240, 540, calm), go),
        y: lerp(Math.min(1390, top + hgt), lerp(780 + row, 905, calm), go),
        r: lerp(30, 34, calm),
      };
    }
    if (t < END) {
      k.dot(d.x, d.y, d.r + 9, k.T.bg, t > b(15) ? 1 : 0);
      k.dot(d.x, d.y, d.r);
    }

    k.say(t, 'LLMs are producing feelings.', { mode: 'still', out: b(4.9), noDot: true, ...HOOK });
    ['The human feels good,', 'feels bad,', 'feels frustrated.'].forEach((q, i) =>
      k.say(t, q, { at: b([5.3, 7.9, 10.5][i]), out: b(13.1), y: 132 + i * 107, size: 95, stagger: 0.05 }),
    );
    k.say(t, 'You don’t like it, so you ask it to produce another draft.', { at: b(13.5), out: b(17.95), size: 92 });
    k.say(t, 'You asked it to make it\nshorter, so it made it shorter.', { at: b(18.4), out: b(25.8), size: 77 });
    k.say(t, 'You asked it to make it\nlonger, so it made it longer.', { at: b(21.4), out: b(25.8), y: 132 + 206, size: 77 });
    k.say(t, 'And you don’t know what changed.', { at: b(26.3), out: b(29.5), size: 104 });
    k.say(t, 'The words themselves are losing meaning.', { at: b(30), out: END - 0.3, size: 104 });
    k.close(t, { at: END, title: 'Nuclear words,\npart 2.', from: { x: 540, y: 905, r: 34 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'Bm',
    feel: 'felt',
    lead: 'glass',
    chords: [
      [0, 'Bm9'],
      [5.5, 'Gmaj7'],
      [8, 'Em9'],
      [10.5, 'F#m7'],
      [13.5, 'Gmaj7'],
      [18.5, 'D/F#'],
      [21.5, 'Em9'],
      [26, 'Bm7'],
      [30, 'Gmaj7'],
      [32, 'F#7sus4'],
    ],
    close: 'Bmadd9',
    energy: [
      [0, 0.13],
      [4.9, 0.2],
      [5.5, 0.36],
      [13.5, 0.46],
      [18.5, 0.56],
      [24.5, 0.75],
      [26, 0.5],
      [30, 0.4],
      [33, 0.45],
      [34, 0.6],
    ],
  },
  cues: [
    ['land', 3.2, { n: 0 }],
    ['whoosh', 5.3, 7.8, { v: 0.4, f: [240, 700] }],
    ['ticks', 10.6, 13, { count: 18, wide: 1, from: 0.5, to: 0.4 }],
    ['whoosh', 13.6, 16.8, { v: 0.5 }],
    ['run', 20.4, 21.8, { n0: 5, n1: 0, count: 6, from: 0.7, to: 0.5 }],
    ['run', 23.2, 24.9, { n0: 0, n1: 8, count: 9, from: 0.5, to: 0.75 }],
    ['whoosh', 25.4, 26.8, { v: 0.6, f: [1200, 300] }],
    ['note', 26.8, { n: 1, v: 0.5 }],
    ['note', 27.7, { n: 2, v: 0.5 }],
    ['note', 28.6, { n: 1, v: 0.5 }],
    ['note', 29.5, { n: 2, v: 0.5 }],
    ['ticks', 29.8, 33, { count: 20, pow: 0.7, from: 0.45, to: 0.1, wide: 1 }],
  ],
};
