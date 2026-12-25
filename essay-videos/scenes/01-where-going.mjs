import { E, TAU, clamp, lerp, inv, seg, smooth, track, hop, mix, noise, rng, W, H, M, layout, Route } from '../lib/kit.mjs';

// The dot takes over the whole frame. Pull back and it is one lit window at night. It runs the wire, all the way, and lights up a town.
const b = (n) => n * 0.75,
  END = b(34),
  HOOK = { size: 112, leading: 1.06 },
  GY = 1160; // 80 bpm
const WX = 540,
  WY = 930,
  WW = 84,
  WH = 104,
  POLE = Array.from({ length: 7 }, (_, i) => 1030 + i * 430),
  TOP = 690,
  TX = 4330,
  TC = TX + 540;
const hang = (x0, y0, x1, y1, sag, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return [lerp(x0, x1, u), lerp(y0, y1, u) + 4 * sag * u * (1 - u)];
  });
export default {
  title: 'Where are you going with this, Aakash?',
  essay: '2019-08-19-where-are-you-going-with-this-aakash-1',
  theme: 'dark',
  accent: 'yellow',
  bpm: 80,
  setup() {
    const r = rng(1),
      wire = [...hang(650, 800, POLE[0], TOP, 60)];
    POLE.slice(1).forEach((x, i) => wire.push(...hang(POLE[i], TOP, x, TOP, 128).slice(1)));
    // the town: tallest in the middle
    const town = [];
    const row = (n, back) => {
      let x = TX - 70;
      while (x < TX + 1150) {
        const w = Math.round((back ? 60 : 72) + r() * (back ? 50 : 56)),
          c = (x + w / 2 - TC) / 540,
          h = (back ? 210 : 120) + (back ? 300 : 210) * Math.exp(-c * c * 3.2) * (0.55 + 0.6 * r()) + r() * 60;
        town.push({ x, w, h: Math.round(h / 32) * 32 + 22, back });
        x += w + (back ? 4 : 10);
      }
    };
    row(0, 1);
    town.push({ x: TC - 48, w: 96, h: 22 + 32 * 18, back: 0, main: 1 });
    row(0, 0);
    town.sort((p, q) => q.back - p.back || (p.main ? -1 : 0) - (q.main ? -1 : 0));
    const lamps = [];
    for (const q of town) {
      const cols = Math.floor((q.w - 14) / 21),
        x0 = q.x + (q.w - (cols - 1) * 21) / 2;
      q.win = [];
      for (let i = 0; i < cols; i++)
        for (let y = 34; y < q.h - 14; y += 32) q.win.push({ x: x0 + i * 21, y: GY - q.h + y, on: r() < 0.86, v: r(), j: r() });
    }
    const land = [...wire, ...hang(POLE[6], TOP, TC, GY - (22 + 32 * 18) - 40, 150).slice(1)],
      line = new Route(land);
    // it swings: quicker in the dips, slower over the poles
    const cum = [0],
      N = 1600;
    for (let i = 1; i <= N; i++) {
      const p = line.at((i - 0.5) / N);
      cum.push(cum[i - 1] + 1 / Math.sqrt(1 + 5.5 * clamp((p.y - TOP + 6) / 128, 0, 1.3)));
    }
    const tot = cum[N];
    return {
      wire: new Route(wire),
      line,
      town,
      go: (u) => {
        const T = clamp(u) * tot;
        let lo = 0,
          hi = N;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          if (cum[m] <= T) lo = m;
          else hi = m;
        }
        return (lo + (T - cum[lo]) / (cum[hi] - cum[lo] || 1)) / N;
      },
      hook: layout('When you commit yourself to something, it consumes you.', HOOK),
    };
  },
  draw(k, t, s) {
    const { wire, line, town, go, hook } = s,
      c = k.c,
      end = seg(t, END - 0.1, END + 1.4, E.move),
      INK = '#0B0B0D',
      p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r };
    const zoom = Math.exp(lerp(Math.log(30), 0, seg(t, b(7.9), b(11.4), E.move))),
      trip = track(t, [
        [b(12.2), 0],
        [b(14.4), 0.1, E.in2],
        [b(24.4), 0.93, E.lin],
        [b(26), 1, E.out2],
        [30, 1],
      ]),
      q = line.at(go(trip));
    // ---- camera
    const cx = track(t, [
        [b(11.8), WX],
        [b(26.4), TC, E.lin],
        [30, TC],
      ]),
      follow =
        t < b(12)
          ? WX
          : lerp(clamp(lerp(WX, q.x + 60, seg(t, b(12), b(15), E.io2)), WX, TC), TC, seg(t, b(23.4), b(26.2), E.io2)),
      z = lerp(zoom, 0.64, end),
      dy = lerp(
        track(t, [
          [b(23), 0],
          [b(26.4), 96, E.io2],
          [30, 96],
        ]),
        0,
        end,
      ),
      fy = lerp(WY, 1098, end),
      wy = lerp(WY, GY, end);
    const X = (x, p = 1) => 540 + (x - follow) * z * p,
      Y = (y) => fy + (y - wy) * z + dy;
    const flood = t < b(5.5),
      grow = seg(t, b(3.1), b(5.5), E.in3),
      shape = () => {
        c.beginPath();
        if (flood) c.arc(WX, WY, lerp(30, 1500, grow), 0, TAU);
        else c.rect(X(WX - WW / 2), Y(WY - WH / 2), WW * z, WH * z);
      };

    if (!flood) {
      // ---- the night
      const far = 1 - end;
      for (const [p, h, col, n] of [
        [0.18, 250, '#0D0D10', 5],
        [0.4, 150, '#111115', 9],
      ]) {
        const pts = [[-10, H]];
        for (let x = -10; x <= W + 10; x += 18) {
          const wx = (x - 540) / z + follow * p;
          pts.push([x, Y(GY) - (h * (0.55 + 0.45 * noise(wx / 420, n)) + 40 * noise(wx / 130, n + 3)) * z]);
        }
        pts.push([W + 10, H]);
        k.poly(pts, { fill: col, a: far });
      }
      c.save();
      c.globalAlpha *= far;
      c.fillStyle = '#141418';
      c.fillRect(0, Y(GY), W, H);
      c.restore();
      if (end > 0) k.line(M, Y(GY), W - M, Y(GY), { w: 3, color: '#2B2B30', a: end });
      // ---- the house
      if (X(WX) > -900) {
        k.poly(
          [
            [X(392), Y(806)],
            [X(540), Y(706)],
            [X(688), Y(806)],
          ],
          { fill: '#1D1D22' },
        );
        k.box(X(410), Y(800), 260 * z, (GY - 800) * z, { fill: '#1D1D22' });
        k.glow(X(WX), Y(WY), 330 * z, k.A, 0.2);
        k.poly(
          [
            [X(498), Y(GY)],
            [X(582), Y(GY)],
            [X(660), Y(GY + 120)],
            [X(420), Y(GY + 120)],
          ],
          { fill: k.A, a: 0.1 },
        );
        k.box(X(WX - WW / 2), Y(WY - WH / 2), WW * z, WH * z, { fill: k.A });
        const br = 1 - smooth((z - 3) / 5);
        k.line(X(WX), Y(WY - WH / 2), X(WX), Y(WY + WH / 2), { w: 6 * Math.min(z, 3), color: '#1D1D22', a: br, cap: 'butt' });
        k.line(X(WX - WW / 2), Y(WY - 6), X(WX + WW / 2), Y(WY - 6), {
          w: 6 * Math.min(z, 3),
          color: '#1D1D22',
          a: br,
          cap: 'butt',
        });
      }
      // ---- poles and wire
      if (z < 6 && end < 1) {
        for (const x of POLE) {
          const px = X(x);
          if (px < -40 || px > W + 40) continue;
          k.line(px, Y(TOP - 26), px, Y(GY), { w: 9 * z, color: '#2E2E35', cap: 'butt', a: 1 - end });
          k.line(px - 42 * z, Y(TOP), px + 42 * z, Y(TOP), { w: 8 * z, color: '#2E2E35', a: 1 - end });
        }
        const pts = line.p.map(([x, y]) => [X(x), Y(y)]).filter((p) => p[0] > -60 && p[0] < W + 60);
        if (pts.length > 1) k.poly(pts, { stroke: '#4B4B54', sw: 3.4, close: false, a: 1 - end });
      }
      // ---- work, to others
      for (let i = 0; i < 9; i++) {
        const wx = 1980 + i * 250 + (t - b(19)) * 24,
          px = X(wx);
        if (px < -120 || px > W + 120 || t < b(12) || end > 0 || wx > TX - 190) continue;
        const push = Math.max(0, Math.sin(t * 3.2 + i * 1.7)) * 4;
        k.box(px + 30, Y(GY) - 78, 78, 78, { r: 9, fill: '#3A3A42' });
        k.dot(px + 4 - push, Y(GY) - 25, 24, '#77777F');
      }
      // ---- the town
      const ON = b(25.9),
        lit = seg(t, ON, b(31), E.io2);
      if (X(TX - 200) < W + 200) {
        if (lit > 0) k.glow(540, Y(GY - 200), 900 * z * (0.6 + 0.4 * lit), k.A, 0.2 * lit);
        for (const q of town) {
          const x = X(q.x),
            w = q.w * z;
          if (x > W + 5 || x + w < -5) continue;
          if (end > 0 && (q.x < TX + 60 || q.x + q.w > TX + 1020)) {
            if (end >= 1) continue;
          }
          const oa = q.x < TX + 60 || q.x + q.w > TX + 1020 ? 1 - end : 1;
          k.box(x, Y(GY - q.h), w, q.h * z, { fill: q.back ? '#16161A' : '#1F1F24', a: oa });
          const off = [],
            on = [[], [], []];
          for (const m of q.win) {
            const T = ON + Math.hypot(m.x - TC, m.y - (GY - 560)) / 215 + m.j * 0.5,
              g = m.on ? E.emph((t - T) / 0.4) : 0;
            (g > 0.02 ? on[m.v > 0.72 ? 0 : m.v > 0.3 ? 1 : 2] : off).push([X(m.x), Y(m.y), g]);
          }
          c.save();
          c.globalAlpha *= oa;
          const ww = 10.5 * z,
            wh = 17 * z;
          c.fillStyle = q.back ? '#202026' : '#2B2B32';
          for (const [px, py] of off) c.fillRect(px - ww / 2, py - wh / 2, ww, wh);
          on.forEach((l, i) => {
            c.fillStyle = ['#FFE39A', k.A, '#D99A06'][i];
            for (const [px, py] of l) c.fillRect(px - ww / 2, py - wh / 2, ww, wh);
          });
          c.restore();
        }
        k.line(X(TC), Y(GY - 598), X(TC), Y(GY - 640), { w: 5 * z, color: '#2E2E35' });
      }
      k.veil(440, 600, (1 - smooth((z - 1.5) / 6)) * (1 - end));
    }
    // ---- the dot
    const spark = t > b(11.6),
      R = 26;
    let d = hop(t, [
      [b(1.6), p0.x, p0.y, p0.r],
      [b(3.1), WX, WY, 30, E.io3, 30],
    ]);
    if (flood && t >= b(3.1)) {
      shape();
      c.fillStyle = k.A;
      c.fill();
    }
    // ---- the small stuff
    if (t > b(4.6) && t < b(9.6)) {
      const l = [];
      for (let i = 0; i < 90; i++) {
        const x = 60 + 960 * ((i * 0.7548776662) % 1),
          y = 620 + 690 * ((i * 0.569840291) % 1),
          g = E.emph((t - b(5) - i * 0.006) / 0.6) * (1 - E.io2(inv(b(7.1) + (i % 30) * 0.022, b(7.9) + (i % 30) * 0.022, t))),
          shake = 7;
        l.push([x + noise(i * 3.1, t * 2.6) * shake, y + noise(i * 1.7, t * 2.6, 4) * shake, (3.5 + (i % 5) * 1.5) * g]);
      }
      k.dots(l, INK, 0.92);
    }
    if (spark) {
      const u = seg(t, b(11.6), b(12.7), E.io2),
        sx = lerp(WX, 650, u),
        sy = lerp(WY, 800, u) - Math.sin(PI_ * u) * 70;
      const on = t > b(12.7) || (trip > 0 && u >= 1) ? q : { x: sx, y: sy };
      const px = u < 1 ? sx : on.x,
        py = u < 1 ? sy : on.y;
      d = { x: X(px), y: Y(py), r: R * lerp(0.6, 1, u) };
      k.glow(d.x, d.y, R * 5.5, k.A, 0.34);
    }

    const say = (o) => {
      k.say(t, 'When you commit yourself to something, it consumes you.', {
        mode: 'still',
        out: b(5.4),
        noDot: true,
        ...HOOK,
        ...o,
      });
      k.say(t, 'You become part of something bigger and you stop sweating the small stuff.', {
        at: b(5.8),
        out: b(11.6),
        size: 92,
        ...o,
      });
    };
    say({});
    if (t < b(12.2)) {
      c.save();
      shape();
      c.clip();
      if (!flood || t >= b(3.1)) say({ color: INK });
      c.restore();
    }
    if (t < END && (t < b(3.12) || spark)) k.dot(d.x, d.y, d.r);
    const h = k.say(t, 'If you’re going to try, go all the way.', { at: b(12), out: b(16.2), size: 107, leading: 1.06 });
    k.say(t, 'Charles Bukowski', {
      at: b(13),
      out: b(16.2),
      y: 132 + h.h + 44,
      size: 40,
      weight: 500,
      color: k.T.sub,
      balance: false,
    });
    k.say(t, 'You get in “the flow.”', { at: b(16.6), out: b(19.5), size: 116, leading: 1.06 });
    k.say(t, 'Find things that feel like work to others but play to you.', { at: b(20), out: b(25), size: 96 });
    k.say(t, 'Find a passion and you can light up a whole town with it.', { at: b(25.4), out: END - 0.3, size: 100 });
    const tip = line.p[line.p.length - 1];
    k.close(t, {
      at: END,
      title: 'Where are you\ngoing with this,\nAakash?',
      from: { x: 540, y: WY + (tip[1] - WY) + 96, r: R },
      avatar: k.avatar,
    });
  },
  // music and sound, in beats
  score: {
    key: 'D',
    feel: 'felt',
    lead: 'glass',
    chords: [
      [0, 'Dadd9'],
      [6, 'Bm7'],
      [9, 'Gmaj9'],
      [12, 'D/F#'],
      [16.5, 'Em9'],
      [20, 'Gmaj7'],
      [23, 'Asus4'],
      [25.5, 'Bm7'],
      [28, 'Gmaj9'],
      [31, 'A7sus4'],
    ],
    close: 'Dadd9',
    energy: [
      [0, 0.14],
      [5, 0.2],
      [6, 0.34],
      [12, 0.46],
      [20, 0.6],
      [25.5, 0.85],
      [31, 0.95],
      [33, 0.7],
      [34, 0.8],
    ],
  },
  cues: [
    ['land', 3.1, { n: 0 }],
    ['whoosh', 3.1, 5.6, { v: 0.8, f: [240, 900], peak: 0.35 }],
    ['ticks', 7.1, 8.6, { count: 16, pow: 1.4, from: 0.7, to: 0.2, wide: 1 }],
    ['whoosh', 7.9, 11.4, { v: 0.7, f: [900, 260] }],
    ['note', 11.7, { n: 5, v: 0.7 }],
    ['ticks', 12.4, 25.4, { count: 27, from: 0.18, to: 0.34 }],
    ['shimmer', 25.9, 31, { count: 30, v: 0.62 }],
    ['swell', 30.5, 34, { v: 0.5 }],
  ],
};
const PI_ = Math.PI;
