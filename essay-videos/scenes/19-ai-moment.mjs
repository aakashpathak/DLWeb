import {
  E,
  TAU,
  clamp,
  lerp,
  inv,
  seg,
  smooth,
  track,
  hop,
  spring,
  mix,
  alpha,
  rng,
  W,
  H,
  M,
  layout,
  outline,
} from '../lib/kit.mjs';

// An app full of buttons collapses into one dot you can just talk to.
const b = (n) => n * 0.625,
  HOOK = { size: 120, leading: 1.06 },
  END = b(41); // 96 bpm
const CX = 540,
  CARD = { x: 200, y: 600, w: 680, h: 900, r: 76 };
export default {
  title: 'You haven’t had your AI moment yet.',
  essay: '2026-10-13-you-haven-t-had-your-ai-moment-yet',
  theme: 'light',
  accent: 'blue',
  bpm: 96,
  setup() {
    const { x, y, w } = CARD,
      el = [];
    el.push({ id: 'search', x: x + 44, y: y + 48, w: w - 88, h: 88, r: 44 });
    for (let i = 0; i < 4; i++) el.push({ id: 'tab', x: x + 44 + i * 151, y: y + 164, w: 139, h: 60, r: 30 });
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 4; i++) el.push({ id: 'cell', x: x + 44 + i * 151, y: y + 254 + j * 151, w: 139, h: 139, r: 34 });
    el.push({ id: 'buy', x: x + 44, y: 1346 - 130, w: w - 88, h: 96, r: 48 });
    const c = (i) => [el[i].x + el[i].w / 2, el[i].y + el[i].h / 2];
    const taps = [
      [b(1.9), 9],
      [b(3.1), 3],
      [b(4.2), 12],
      [b(8), 0],
      [b(10), 7],
      [b(10.5), 14],
      [b(11), 5],
      [b(11.5), 12],
      [b(12), 17],
      [b(13.6), 2],
      [b(14.0), 10],
      [b(14.4), 6],
      [b(14.8), 15],
      [b(15.2), 8],
      [b(15.6), 11],
      [b(16), 5],
      [b(16.4), 13],
      [b(16.8), 9],
      [b(17.2), 16],
      [b(17.6), 4],
      [b(18), 7],
    ].map(([t, i]) => ({ t, i, p: c(i) }));
    return { el, taps, hook: layout('You haven’t had your AI moment yet.', HOOK), N: 260 };
  },
  draw(k, t, s) {
    const { el, taps, hook } = s,
      c = k.c;
    // ---- the app: open at the start, an icon, open again, then gone
    const icon = track(t, [
      [b(4.7), 0],
      [b(5.8), 1, E.move],
      [b(6.5), 1],
      [b(7.6), 0, E.emph],
      [30, 0],
    ]);
    const suck = seg(t, b(19), b(21.2), E.in3),
      HX = CX,
      HY = 900;
    if (suck < 1) {
      const q = lerp(1, 0.001, suck),
        w = lerp(lerp(CARD.w, 210, icon), 40, suck),
        h = lerp(lerp(CARD.h, 210, icon), 40, suck),
        r = lerp(lerp(CARD.r, 54, icon), 20, suck),
        x = CX - w / 2,
        y = lerp(lerp(CARD.y, 800, icon), HY - 20, suck);
      k.box(x, y, w, h, { r, fill: '#FFFFFF', shadow: 1 - suck });
      const ea = 1 - clamp(icon * 2.4);
      k.clipRect(
        x,
        y,
        w,
        h,
        () =>
          el.forEach((e, i) => {
            const d = Math.hypot(e.x + e.w / 2 - HX, e.y + e.h / 2 - HY) / 700,
              v = E.in3(inv(b(19) + (1 - d) * 0.1 + (i % 5) * 0.035, b(20.7) + (i % 5) * 0.035, t));
            const hit = Math.max(0, ...taps.filter((g) => g.i === i && t >= g.t).map((g) => 1 - (t - g.t) / 0.55));
            const ex = lerp(e.x, HX - e.w * 0.05, v),
              ey = lerp(e.y, HY - e.h * 0.05, v),
              sc = lerp(1, 0.08, v) * (1 - 0.05 * Math.sin(Math.PI * clamp(1 - hit)) * (hit > 0));
            if (e.id === 'buy' && v < 0.5) k.box(x, e.y - 34, w, 400, { fill: '#FFFFFF', a: ea * (1 - v * 2) });
            k.box(ex, ey, e.w * sc, e.h * sc, {
              r: e.r * sc,
              fill: mix(e.id === 'buy' ? '#D3D3D9' : '#E9E9ED', k.A, 0.32 * smooth(hit)),
              a: ea,
            });
            if (e.id === 'search') {
              const ty = seg(t, b(8.3), b(9.6), E.lin);
              if (ty > 0 && v < 0.02) k.box(e.x + 40, e.y + 34, 330 * ty, 20, { r: 10, fill: '#A9A9B0', a: ea });
            }
          }),
        r,
      );
    }
    // ---- taps
    for (const g of taps) {
      const q = (t - g.t) / 0.6;
      if (q > 0 && q < 1) k.ring(g.p[0], g.p[1], lerp(24, 84, E.out3(q)), { w: 5 * (1 - q), color: k.A, a: 1 - q });
    }
    const p0 = { x: M + hook.dot.x, y: 132 + hook.dot.y, r: hook.dot.r },
      keys = [[b(0.7), p0.x, p0.y, p0.r]];
    taps.forEach((g, i) => {
      if (i === 3) {
        keys.push([b(5.8), CX, 905, 26, E.move]);
        keys.push([b(6.4), CX, 905, 26]);
      }
      const prev = keys[keys.length - 1][0],
        lead = Math.min(0.62, (g.t - prev) * 0.8);
      if (g.t - lead > prev + 0.01)
        keys.push([g.t - lead, keys[keys.length - 1][1], keys[keys.length - 1][2], keys[keys.length - 1][3]]);
      keys.push([g.t, g.p[0], g.p[1], 26, E.io2, i ? 14 : 0]);
    });
    keys.push([b(19.6), HX, HY, 30, E.move]);
    let { x, y, r } = hop(t, keys);
    const tapped = Math.max(0, ...[...taps, { t: b(6.45) }].map((g) => 1 - Math.abs(t - g.t) / 0.09));
    r *= 1 - 0.2 * clamp(tapped);
    r = lerp(r, 74, seg(t, b(20.2), b(21.6)) * 1);
    r *= 1 + 0.1 * Math.sin(Math.PI * inv(b(21), b(21.6), t));
    // ---- ask
    const pill = track(t, [
      [b(24.4), 0],
      [b(25.4), 1, E.emph],
      [b(29), 1],
      [b(29.9), 0, E.io3],
      [30, 0],
    ]);
    const ask = layout('Order me a burrito', { size: 60, weight: 500, balance: false }),
      PW = ask.w + 110;
    if (t < b(33) && t < END) {
      if (pill > 0.001) {
        k.box(HX - lerp(r, PW / 2, pill), HY - lerp(r, 70, pill), lerp(r * 2, PW, pill), lerp(r * 2, 140, pill), {
          r: 74,
          fill: k.A,
        });
        const n = Math.floor(lerp(0, 18.99, inv(b(25.2), b(27.4), t)));
        k.text('Order me a burrito', HX - ask.w / 2, HY - ask.cap / 2, {
          size: 60,
          weight: 500,
          balance: false,
          color: '#FFFFFF',
          a: 1 - seg(t, b(28.8), b(29.2), E.lin),
          perGlyph: (g) => ({ a: g.i < n ? 1 : 0 }),
        });
      }
    }
    // ---- it goes and does the work
    const jobs = [
        'Order the burrito',
        'Fix the water bill',
        'Replenish the diapers',
        'Get refunds for wrong charges',
        'Schedule dr appointments',
      ],
      JY = 640;
    const fly = seg(t, b(29.4), b(30.4), E.io2),
      leave = 1 - seg(t, b(38.8), b(40.2), E.io2);
    jobs.forEach((j, i) => {
      const a = b(29.8) + i * 0.16,
        on = E.emph((t - a) / 0.8),
        y1 = JY + i * 118,
        done = b(31.2 + i * 0.8),
        ck = E.emph((t - done) / 0.5);
      if (on <= 0) return;
      k.box(M, y1 + (1 - on) * 60, 904, 98, { r: 49, fill: '#FFFFFF', a: on * leave, shadow: 0.35 });
      k.text(j, M + 118, y1 + (1 - on) * 60 + 34, {
        size: 46,
        weight: 500,
        balance: false,
        a: on * leave,
        color: mix(k.T.ink, k.T.sub, ck),
      });
      const cx = M + 58,
        cy = y1 + (1 - on) * 60 + 49;
      k.ring(cx, cy, 22, { w: 4, color: '#C9C9CF', a: on * leave });
      if (ck > 0) {
        k.dot(cx, cy, 27 * ck, k.A, leave);
        c.save();
        c.globalAlpha *= ck * leave;
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = 6;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(cx - 11, cy + 1);
        c.lineTo(cx - 3, cy + 9);
        c.lineTo(cx + 12, cy - 8);
        c.stroke();
        c.restore();
      }
      const f0 = done - 0.62,
        f = E.io2(inv(f0, done, t)),
        hx = 540,
        hy = 1290;
      if (t > f0 && t < done + 0.02) k.dot(lerp(lerp(hx, 300, f), cx, f), lerp(hy, cy, f), lerp(20, 24, f));
    });
    if (fly > 0) {
      x = 540;
      y = lerp(HY, 1290, fly);
      r = lerp(74, 34, fly);
    }
    const rise = seg(t, b(38.6), b(40.2), E.move);
    y = lerp(y, 900, rise);
    r = lerp(r, 74, rise);
    if (t < END && pill < 0.001) k.dot(x, y, r);
    s.last = { x: 540, y: 900, r: 74 };

    k.say(t, 'You haven’t had your AI moment yet.', { mode: 'still', out: b(4.9), noDot: true, ...HOOK });
    ['You open it,', 'you search,', 'you tap around,', 'you check out.'].forEach((q, i) =>
      k.say(t, q, { at: b([5.6, 7.4, 9.3, 11.2][i]), out: b(13.8), y: 132 + i * 104, size: 92, stagger: 0.04 }),
    );
    k.say(t, 'You are the one doing all the work.', { at: b(14.4), out: b(19), size: 104 });
    k.say(t, 'An agent is different.', { at: b(19.6), out: b(23.4), size: 104 });
    k.say(t, 'You tell it what you want and it goes and does the work for you.', { at: b(23.9), out: b(31.6), size: 92 });
    k.say(t, 'You go from doing the task to giving the task.', { at: b(32.2), out: END - 0.3, size: 96 });
    const bar = seg(t, END + 0.5, END + 1.5); // an empty prompt, waiting
    if (bar > 0) {
      k.box(M, 780 + (1 - bar) * 40, 904, 150, { r: 75, fill: '#FFFFFF', a: bar, shadow: 0.6 });
      if (((t - END) * 1.6) % 2 < 1.15) k.box(M + 62, 823 + (1 - bar) * 40, 6, 64, { r: 3, fill: k.A, a: bar });
    }
    k.close(t, { at: END, title: this.title, from: { x: 540, y: 900, r: 74 }, avatar: k.avatar });
  },
  // music and sound, in beats
  score: {
    key: 'C',
    feel: 'pulse',
    lead: 'marimba',
    chords: [
      [0, 'Cadd9'],
      [6, 'Am7'],
      [10, 'Fmaj7'],
      [14, 'Dm9'],
      [17, 'G'],
      [20, 'Fmaj9'],
      [24, 'C/E'],
      [28, 'Dm7'],
      [32, 'Am7'],
      [36, 'Fmaj9'],
      [39, 'Gsus4'],
    ],
    close: 'Cadd9',
    energy: [
      [0, 0.16],
      [5.5, 0.24],
      [6, 0.42],
      [10, 0.55],
      [14, 0.72],
      [18.5, 0.85],
      [19.6, 0.2],
      [23.5, 0.28],
      [24, 0.45],
      [29, 0.55],
      [32, 0.85],
      [38, 1],
      [40, 0.8],
      [41, 0.8],
    ],
  },
  cues: [
    ['tick', 1.9, { n: 0, v: 1 }],
    ['tick', 3.1, { n: 1, v: 1 }],
    ['tick', 4.2, { n: 2, v: 1 }],
    ['tick', 8, { n: 3, v: 1 }],
    ['tick', 10, { n: 4, v: 1 }],
    ['tick', 10.5, { n: 5, v: 1 }],
    ['tick', 11, { n: 6, v: 1 }],
    ['tick', 11.5, { n: 7, v: 1 }],
    ['tick', 12, { n: 8, v: 1 }],
    ['tick', 13.6, { n: 9, v: 1 }],
    ['tick', 14, { n: 10, v: 1 }],
    ['tick', 14.4, { n: 11, v: 1 }],
    ['tick', 14.8, { n: 12, v: 1 }],
    ['tick', 15.2, { n: 13, v: 1 }],
    ['tick', 15.6, { n: 14, v: 1 }],
    ['tick', 16, { n: 15, v: 1 }],
    ['tick', 16.4, { n: 16, v: 1 }],
    ['tick', 16.8, { n: 17, v: 1 }],
    ['tick', 17.2, { n: 18, v: 1 }],
    ['tick', 17.6, { n: 19, v: 1 }],
    ['tick', 18, { n: 20, v: 1 }],
    ['note', 1.9, { n: 0, v: 0.55 }],
    ['note', 3.1, { n: 2, v: 0.55 }],
    ['note', 4.2, { n: 1, v: 0.55 }],
    ['note', 8, { n: 3, v: 0.55 }],
    ['note', 10, { n: 1, v: 0.55 }],
    ['note', 10.5, { n: 2, v: 0.55 }],
    ['note', 11, { n: 4, v: 0.55 }],
    ['note', 11.5, { n: 3, v: 0.55 }],
    ['note', 12, { n: 5, v: 0.55 }],
    ['note', 13.6, { n: 1, v: 0.55 }],
    ['note', 14, { n: 2, v: 0.55 }],
    ['note', 14.4, { n: 0, v: 0.55 }],
    ['note', 14.8, { n: 3, v: 0.55 }],
    ['note', 15.2, { n: 2, v: 0.55 }],
    ['note', 15.6, { n: 4, v: 0.55 }],
    ['note', 16, { n: 1, v: 0.55 }],
    ['note', 16.4, { n: 3, v: 0.55 }],
    ['note', 16.8, { n: 2, v: 0.55 }],
    ['note', 17.2, { n: 5, v: 0.55 }],
    ['note', 17.6, { n: 3, v: 0.55 }],
    ['note', 18, { n: 6, v: 0.55 }],
    ['whoosh', 18.8, 21.2, { v: 1, f: [300, 2200], peak: 0.8 }],
    ['thud', 21.2, { v: 0.6 }],
    ['note', 21.3, { n: 2, v: 0.8 }],
    ['ticks', 25.2, 27.4, { count: 18, from: 0.7, to: 0.7, loose: 0.02 }],
    ['whoosh', 29, 30.6, { v: 0.6 }],
    ['note', 31.2, { n: 1, v: 0.9 }],
    ['note', 32, { n: 2, v: 0.9 }],
    ['note', 32.8, { n: 3, v: 0.9 }],
    ['note', 33.6, { n: 4, v: 0.9 }],
    ['note', 34.4, { n: 5, v: 0.9 }],
    ['whoosh', 38.4, 40.4, { v: 0.6 }],
  ],
};
