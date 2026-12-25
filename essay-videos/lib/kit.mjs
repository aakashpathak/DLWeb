// The design system: one frame, one typeface, one dot.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { E, TAU, clamp, lerp, inv, seg, smooth, mix, alpha, spring } from './math.mjs';
import { layout, drawText, fit, CAP } from './type.mjs';
export * from './math.mjs';
export { layout, fit, CAP, Path2D };

export const W = 1080,
  H = 1350,
  M = 88,
  FPS = 30,
  DUR = 30;

export const THEMES = {
  light: {
    name: 'light',
    bg: '#F5F5F7',
    ink: '#111113',
    sub: '#6B6B70',
    faint: '#B4B4BA',
    line: '#D6D6DB',
    tone: '#E6E6EA',
    card: '#FFFFFF',
    shadow: 0.1,
  },
  dark: {
    name: 'dark',
    bg: '#08080A',
    ink: '#F5F5F7',
    sub: '#98989F',
    faint: '#55555C',
    line: '#2B2B30',
    tone: '#1B1B1F',
    card: '#141417',
    shadow: 0.6,
  },
};
export const ACCENTS = {
  blue: { light: '#0B57D0', dark: '#4C8DFF' },
  orange: { light: '#FF4A17', dark: '#FF5A2A' },
  red: { light: '#E5202B', dark: '#FF3B45' },
  green: { light: '#009A57', dark: '#22D486' },
  violet: { light: '#6A3DF5', dark: '#9A7DFF' },
  yellow: { light: '#F2A900', dark: '#FFC629' },
  pink: { light: '#F0326E', dark: '#FF4F86' },
  teal: { light: '#0092A6', dark: '#2CD3E6' },
};

export class Kit {
  constructor({ scale = 1, theme = 'light', accent = 'blue' } = {}) {
    this.S = scale;
    this.canvas = createCanvas(Math.round(W * scale), Math.round(H * scale));
    this.c = this.canvas.getContext('2d');
    this.use(theme, accent);
  }
  use(theme, accent) {
    this.T = THEMES[theme];
    this.accentName = accent;
    this.A = ACCENTS[accent][theme];
  }
  begin(bg = this.T.bg) {
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = bg;
    c.fillRect(0, 0, this.canvas.width, this.canvas.height);
    c.setTransform(this.S, 0, 0, this.S, 0, 0);
  }

  // ---------- groups
  group(fn, { x = 0, y = 0, s = 1, rot = 0, a = 1, ox = 0, oy = 0 } = {}) {
    if (a <= 0.002) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.translate(x + ox, y + oy);
    if (rot) c.rotate(rot);
    c.scale(s, s);
    c.translate(-ox, -oy);
    fn(c);
    c.restore();
  }
  /** Camera: world point (x,y) sits at the frame point (fx,fy) at zoom z. */
  cam({ x = W / 2, y = H / 2, z = 1, rot = 0, fx = W / 2, fy = H / 2 }, fn) {
    const c = this.c;
    c.save();
    c.translate(fx, fy);
    if (rot) c.rotate(rot);
    c.scale(z, z);
    c.translate(-x, -y);
    fn(c);
    c.restore();
  }
  clipRect(x, y, w, h, fn, r = 0) {
    const c = this.c;
    c.save();
    c.beginPath();
    r ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h);
    c.clip();
    fn(c);
    c.restore();
  }

  // ---------- shapes
  dot(x, y, r, color = this.A, a = 1) {
    if (r <= 0 || a <= 0.002) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.restore();
  }
  /** A value that may change only once per frame, so the digits of a counter are never motion blurred. */
  hold(t, key, value) {
    this.held ??= new Map();
    const frame = Math.round(t * 30),
      was = this.held.get(key);
    if (was?.frame === frame) return was.value;
    this.held.set(key, { frame, value });
    return value;
  }
  /** Many dots, one colour. list: [x,y,r][] */
  dots(list, color = this.T.ink, a = 1) {
    if (a <= 0.002 || !list.length) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.fillStyle = color;
    if (c.globalAlpha > 0.995 || list.length > 300)
      for (const [x, y, r] of list) {
        if (r <= 0.05) continue;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      } // far quicker than one path of thousands
    else {
      c.beginPath();
      for (const [x, y, r] of list) {
        if (r <= 0.05) continue;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, TAU);
      }
      c.fill();
    }
    c.restore();
  }
  ring(x, y, r, { w = 2, color = this.T.line, a = 1, from = 0, to = TAU, cap = 'round' } = {}) {
    if (r <= 0 || a <= 0.002 || to - from < 1e-4 || w <= 0) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = cap;
    c.beginPath();
    c.arc(x, y, r, from, to);
    c.stroke();
    c.restore();
  }
  line(x1, y1, x2, y2, { w = 2, color = this.T.line, a = 1, p = 1, cap = 'round', dash } = {}) {
    if (p <= 0 || a <= 0.002) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = cap;
    if (dash) c.setLineDash(dash);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(lerp(x1, x2, p), lerp(y1, y2, p));
    c.stroke();
    c.restore();
  }
  box(x, y, w, h, { r = 0, fill, stroke, sw = 2, a = 1, shadow = 0 } = {}) {
    if (a <= 0.002 || w <= 0 || h <= 0) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    const path = () => {
      c.beginPath();
      c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    };
    if (shadow && fill) this.shade(x, y, w, h, r, shadow);
    if (fill) {
      c.fillStyle = fill;
      path();
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      path();
      c.stroke();
    }
    c.restore();
  }
  /** Soft shadow under a box. Blurs are slow, so a size that comes back is kept as a picture. */
  shade(x, y, w, h, r, k) {
    const c = this.c,
      m = c.getTransform(),
      z = Math.hypot(m.a, m.b),
      pad = 120,
      key = [w.toFixed(1), h.toFixed(1), r, k, z.toFixed(3), this.T.name].join();
    this.shades ??= new Map();
    let q = this.shades.get(key);
    if (!q) {
      if (this.shades.size > 60) this.shades.clear();
      const W2 = Math.ceil((w + pad * 2) * z),
        H2 = Math.ceil((h + pad * 2) * z),
        far = W2 + 400;
      q = createCanvas(W2, H2);
      const g = q.getContext('2d');
      g.shadowColor = `rgba(0,0,0,${this.T.shadow * k})`;
      g.shadowBlur = 56 * z;
      g.shadowOffsetX = far;
      g.shadowOffsetY = 22 * z;
      g.fillStyle = '#000';
      g.beginPath();
      g.roundRect(pad * z - far, pad * z, w * z, h * z, Math.min(r, w / 2, h / 2) * z);
      g.fill();
      this.shades.set(key, q);
    }
    c.drawImage(q, x - pad, y - pad, q.width / z, q.height / z);
  }
  poly(pts, { fill, stroke, sw = 2, a = 1, close = true, cap = 'round', join = 'round' } = {}) {
    if (a <= 0.002 || pts.length < 2) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    if (close) c.closePath();
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      c.lineCap = cap;
      c.lineJoin = join;
      c.stroke();
    }
    c.restore();
  }
  glow(x, y, r, color = this.A, a = 0.3) {
    if (a <= 0.002 || r <= 0) return;
    const c = this.c,
      g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, alpha(color, a));
    g.addColorStop(0.35, alpha(color, a * 0.42));
    g.addColorStop(0.7, alpha(color, a * 0.1));
    g.addColorStop(1, alpha(color, 0));
    c.save();
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    c.restore();
  }

  /** Fade whatever is behind the headline into the background, so copy always sits on clean ground. */
  veil(y0 = 430, y1 = 600, a = 1) {
    const c = this.c,
      g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, alpha(this.T.bg, a));
    g.addColorStop(1, alpha(this.T.bg, 0));
    c.save();
    c.fillStyle = this.T.bg;
    c.globalAlpha = a;
    c.fillRect(0, 0, W, y0 + 0.5);
    c.globalAlpha = 1;
    c.fillStyle = g;
    c.fillRect(0, y0, W, y1 - y0);
    c.restore();
  }

  /** The same at the bottom, so the end card's footer sits on clean ground. */
  foot(y0 = 980, y1 = 1120, a = 1) {
    if (a <= 0.002) return;
    const c = this.c,
      g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, alpha(this.T.bg, 0));
    g.addColorStop(1, alpha(this.T.bg, a));
    c.save();
    c.fillStyle = g;
    c.fillRect(0, y0, W, y1 - y0);
    c.globalAlpha = a;
    c.fillStyle = this.T.bg;
    c.fillRect(0, y1 - 0.5, W, H - y1 + 1);
    c.restore();
  }

  // ---------- text
  text(str, x, y, o = {}) {
    const l = layout(str, o);
    drawText(this.c, l, x, y, {
      color: o.color ?? this.T.ink,
      accent: o.accent ?? this.A,
      muted: o.muted ?? this.T.sub,
      a: o.a ?? 1,
      noDot: o.noDot,
      per: o.per,
      perGlyph: o.perGlyph,
    });
    return l;
  }
  label(str, x, y, o = {}) {
    return this.text(str, x, y, { size: 38, weight: 500, color: this.T.sub, balance: false, ...o });
  }

  /** A line of copy that enters at `at` and leaves at `out`. Returns its layout. */
  say(
    t,
    str,
    { at = 0, out = 99, x = M, y = 132, mode = 'rise', stagger = 0.055, dur = 0.85, outDur = 0.32, drift = 0, ...o } = {},
  ) {
    const l = layout(str, o),
      n = l.words.length;
    if (t < at - 0.01 && mode !== 'still') return l;
    if (t > out + outDur + 0.05) return l;
    const leave = E.io2(inv(out, out + outDur, t)),
      base = {
        color: o.color ?? this.T.ink,
        accent: o.accent ?? this.A,
        muted: o.muted ?? this.T.sub,
        noDot: o.noDot,
        a: (1 - leave) * (o.a ?? 1),
      };
    const dyOut = -leave * l.size * 0.16;
    let per;
    if (mode === 'rise')
      per = (w) => {
        const q = (t - at - w.i * stagger) / dur;
        return { dy: (1 - E.emph(q)) * l.size * 0.5 + dyOut, a: smooth(q * 2.6) };
      };
    else if (mode === 'ink') {
      const lit = o.lit ?? 0.16;
      per = (w) => {
        const q = smooth((t - at - 0.35 - w.i * lit) / 0.3),
          base_ = w.style === 1 ? base.accent : base.color;
        return { dy: dyOut, a: smooth((t - at) / 0.4), color: mix(this.T.name === 'dark' ? '#3A3A40' : '#C9C9CF', base_, q) };
      };
    } else per = () => ({ dy: dyOut });
    drawText(this.c, l, x, y, { ...base, per });
    return l;
  }
  /** seconds needed for the last word of a `rise` to land */
  static riseTime(l, stagger = 0.055, dur = 0.85) {
    return (l.words.length - 1) * stagger + dur * 0.6;
  }

  // ---------- interface parts borrowed from design tools
  cursor(x, y, { label, color = this.A, a = 1, s = 1 } = {}) {
    if (a <= 0.002) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.translate(x, y);
    c.scale(s * 1.5, s * 1.5);
    const p = new Path2D('M1.6 1.6 L27 11.6 L15.4 15.4 L11.6 27 Z');
    c.lineJoin = 'round';
    c.strokeStyle = this.T.name === 'dark' ? '#08080A' : '#FFFFFF';
    c.lineWidth = 6;
    c.stroke(p);
    c.fillStyle = color;
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.fill(p);
    c.stroke(p);
    c.restore();
    if (label) {
      const l = layout(label, { size: 34, weight: 600, balance: false });
      const px = x + 34 * s,
        py = y + 40 * s,
        w = l.w + 36,
        h = 56;
      c.save();
      c.globalAlpha *= clamp(a);
      this.box(px, py, w, h, { r: 16, fill: color });
      drawText(c, l, px + 18, py + (h - l.cap) / 2, { color: '#FFFFFF' });
      c.restore();
    }
  }
  select(x, y, w, h, { color = this.A, a = 1, tag, sw = 3 } = {}) {
    if (a <= 0.002) return;
    const c = this.c;
    c.save();
    c.globalAlpha *= clamp(a);
    c.strokeStyle = color;
    c.lineWidth = sw;
    c.strokeRect(x, y, w, h);
    for (const [hx, hy] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ]) {
      c.fillStyle = '#FFFFFF';
      c.fillRect(hx - 8, hy - 8, 16, 16);
      c.strokeRect(hx - 8, hy - 8, 16, 16);
    }
    c.restore();
    if (tag) this.tag(tag, x + w / 2, y + h + 22, { color, a });
  }
  tag(str, cx, y, { color = this.A, a = 1, ink = '#FFFFFF', size = 32, s = 1 } = {}) {
    const l = layout(str, { size, weight: 600, balance: false, tnum: true, tracking: 0 }),
      w = l.w + 32,
      h = size * 1.55;
    this.group(
      () => {
        this.box(cx - w / 2, y, w, h, { r: 12, fill: color });
        drawText(this.c, l, cx - l.w / 2, y + (h - l.cap) / 2, { color: ink });
      },
      { a, s, ox: cx, oy: y + h / 2 },
    );
    return { w, h };
  }

  // ---------- the close, identical in every video
  /** `from` is where the story left the dot: {x,y,r}. It lands as the title's full stop. */
  close(t, { at = 25.6, title, from, size, avatar } = {}) {
    if (t < at - 0.05) return;
    const sz = size ?? fit(title, { width: 904, height: 560, sizes: [124, 116, 108, 100, 92, 84] });
    const l = layout(title, { size: sz, leading: 1.06 }),
      X = M,
      Y = 132;
    this.say(t, title, { at: at + 0.1, x: X, y: Y, size: sz, leading: 1.06, noDot: true, stagger: 0.05 });
    if (l.dot && from) {
      const p = E.move(inv(at, at + 1.05, t)),
        q = E.emph(inv(at, at + 1.05, t));
      const tx = X + l.dot.x,
        ty = Y + l.dot.y,
        mx = (from.x + tx) / 2,
        my = Math.min(from.y, ty) - 60;
      const bx = lerp(lerp(from.x, mx, p), lerp(mx, tx, p), p),
        by = lerp(lerp(from.y, my, p), lerp(my, ty, p), p);
      this.dot(bx, by, lerp(from.r, l.dot.r, q), mix(from.color ?? this.A, this.A, q));
    }
    const f = seg(t, at + 0.7, at + 1.5),
      fy = H - 150 + (1 - f) * 26;
    if (f > 0) {
      const c = this.c;
      c.save();
      c.globalAlpha *= f;
      let tx = M;
      if (avatar) {
        const r = 46;
        c.save();
        c.beginPath();
        c.arc(M + r, fy, r, 0, TAU);
        c.clip();
        c.drawImage(avatar, M, fy - r, r * 2, r * 2);
        c.restore();
        this.ring(M + r, fy, r, { w: 1.5, color: this.T.line });
        tx = M + r * 2 + 26;
      }
      this.text('Aakash Pathak', tx, fy - 37, { size: 38, weight: 600, balance: false });
      this.text('aakashpathak.substack.com', tx, fy + 13, { size: 34, weight: 450, color: this.T.sub, balance: false });
      c.restore();
    }
  }
}

// ---------- geometry
/** Polyline with arc length: at(s) and draw(s0,s1), s in 0..1 */
export class Route {
  constructor(pts) {
    this.p = pts;
    this.l = [0];
    for (let i = 1; i < pts.length; i++)
      this.l.push(this.l[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    this.len = this.l[this.l.length - 1];
  }
  static smooth(pts, n = 24, closed = false) {
    // Catmull-Rom through pts
    const out = [],
      g = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[clamp(i, 0, pts.length - 1)]),
      m = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < m; i++) {
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      for (let j = 0; j < n; j++) {
        const t = j / n,
          t2 = t * t,
          t3 = t2 * t;
        out.push(
          [0, 1].map(
            (q) =>
              0.5 *
              (2 * b[q] +
                (c[q] - a[q]) * t +
                (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 +
                (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3),
          ),
        );
      }
    }
    out.push(closed ? pts[0] : pts[pts.length - 1]);
    return new Route(out);
  }
  static round(pts, r = 40, n = 10) {
    // straight runs with rounded corners
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [p, q, s] = [pts[i - 1], pts[i], pts[i + 1]],
        a = Math.hypot(q[0] - p[0], q[1] - p[1]),
        b = Math.hypot(s[0] - q[0], s[1] - q[1]),
        m = Math.min(r, a / 2, b / 2),
        A = [0, 1].map((k) => q[k] + ((p[k] - q[k]) / a) * m),
        B = [0, 1].map((k) => q[k] + ((s[k] - q[k]) / b) * m);
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        out.push([0, 1].map((k) => (1 - t) ** 2 * A[k] + 2 * t * (1 - t) * q[k] + t * t * B[k]));
      }
    }
    out.push(pts[pts.length - 1]);
    return new Route(out);
  }
  idx(s) {
    const d = clamp(s) * this.len;
    let lo = 0,
      hi = this.l.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (this.l[m] <= d) lo = m;
      else hi = m;
    }
    return [lo, hi, this.l[hi] === this.l[lo] ? 0 : (d - this.l[lo]) / (this.l[hi] - this.l[lo])];
  }
  at(s) {
    const [a, b, f] = this.idx(s),
      p = this.p[a],
      q = this.p[b];
    return { x: lerp(p[0], q[0], f), y: lerp(p[1], q[1], f), ang: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  }
  draw(k, s0, s1, { w = 6, color = k.A, a = 1, cap = 'round' } = {}) {
    if (s1 - s0 < 1e-5 || a <= 0.002) return;
    const c = k.c,
      [i0] = this.idx(s0),
      [i1] = this.idx(s1),
      p = this.at(s0),
      q = this.at(s1);
    c.save();
    c.globalAlpha *= clamp(a);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = cap;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(p.x, p.y);
    for (let i = i0 + 1; i <= i1; i++) c.lineTo(this.p[i][0], this.p[i][1]);
    c.lineTo(q.x, q.y);
    c.stroke();
    c.restore();
  }
}
/** Closed outlines with a fixed point count, for morphs. Points start at 12 o'clock, clockwise. */
export const outline = {
  N: 240,
  resample(pts, n = 240) {
    const r = new Route([...pts, pts[0]]);
    return Array.from({ length: n }, (_, i) => {
      const p = r.at(i / n);
      return [p.x, p.y];
    });
  },
  circle(r, n = 240) {
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (TAU * i) / n;
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  },
  rrect(w, h, r, n = 240) {
    r = Math.min(r, w / 2, h / 2);
    const p = [],
      arc = (cx, cy, a0) => {
        for (let i = 0; i <= 16; i++) {
          const a = a0 + ((i / 16) * Math.PI) / 2;
          p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
      };
    p.push([0, -h / 2]);
    arc(w / 2 - r, -h / 2 + r, -Math.PI / 2);
    arc(w / 2 - r, h / 2 - r, 0);
    arc(-w / 2 + r, h / 2 - r, Math.PI / 2);
    arc(-w / 2 + r, -h / 2 + r, Math.PI);
    return this.resample(p, n);
  },
  blend(a, b, t) {
    return a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);
  },
  move(p, x, y, s = 1, rot = 0) {
    const c = Math.cos(rot) * s,
      q = Math.sin(rot) * s;
    return p.map(([u, v]) => [x + u * c - v * q, y + u * q + v * c]);
  },
};
