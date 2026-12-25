// Text as vector outlines, so it can move and scale without hinting jitter.
// Markup inside strings: *accent*  _muted_
import { Path2D } from '@napi-rs/canvas';
import * as fontkit from 'fontkit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const base = fontkit.openSync(path.join(HERE, '../assets/GoogleSansFlex-Variable.ttf'));
export const UPM = base.unitsPerEm,
  CAP = 1432 / 2000,
  XH = 1020 / 2000;

const fonts = new Map();
function font(wght, opsz, ROND = 0, slnt = 0) {
  const key = `${wght}|${opsz}|${ROND}|${slnt}`;
  if (!fonts.has(key)) {
    const f = base.getVariation({ wght, opsz, ROND, slnt, wdth: 100, GRAD: 0 });
    f.__key = key;
    f.__g = new Map();
    f.__p = new Map();
    fonts.set(key, f);
  }
  return fonts.get(key);
}

// Glyph outline split in contours, so the dot of a "?" or "i" can be taken off.
// Paths are replayed from commands: Path2D.addPath joins open sub-paths and leaves artefacts.
function replay(contours) {
  const p = new Path2D();
  for (const k of contours) {
    for (const [c, a] of k.cmds) p[c](...a);
    p.closePath();
  }
  return p;
}
function glyphOf(f, gl) {
  if (f.__g.has(gl.id)) return f.__g.get(gl.id);
  const contours = [];
  let cur = null;
  const grow = (x, y) => {
    const b = cur.box;
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], y);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], y);
  };
  for (const { command: c, args: a } of gl.path.commands) {
    if (c === 'closePath') continue;
    if (c === 'moveTo') {
      cur = { cmds: [], box: [1e9, 1e9, -1e9, -1e9] };
      contours.push(cur);
    }
    cur.cmds.push([c, a]);
    grow(a[a.length - 2], a[a.length - 1]);
  }
  // the compact contour sitting on the baseline is the full stop
  let dot = null;
  for (const k of contours) {
    const [x0, y0, x1, y1] = k.box;
    if (Math.abs(x1 - x0 - (y1 - y0)) < 40 && y0 < 60 && x1 - x0 < 420)
      dot = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: (x1 - x0) / 2, k };
  }
  const g = { full: replay(contours), rest: replay(contours.filter((k) => !dot || k !== dot.k)), dot };
  f.__g.set(gl.id, g);
  return g;
}

// Large type is set tight, and no two letters may touch. A profile holds the leftmost and rightmost ink
// of a glyph on each row, so the true gap between two neighbours can be measured and opened up if needed.
const ROWS = 100,
  LOW = -600,
  HIGH = 1700,
  GAP = 0.017,
  HYPHEN_GAP = 0.04; // gaps in em
function profile(f, gl) {
  if (f.__p.has(gl.id)) return f.__p.get(gl.id);
  const L = new Float32Array(ROWS).fill(Infinity),
    R = new Float32Array(ROWS).fill(-Infinity);
  const put = (x, y) => {
    const r = Math.round(((y - LOW) / (HIGH - LOW)) * (ROWS - 1));
    if (r >= 0 && r < ROWS) {
      L[r] = Math.min(L[r], x);
      R[r] = Math.max(R[r], x);
    }
  };
  const walk = (at, n) => {
    for (let i = 0; i <= n; i++) put(...at(i / n));
  };
  let x = 0,
    y = 0,
    sx = 0,
    sy = 0;
  const line = (x1, y1) => {
    const x0 = x,
      y0 = y;
    walk((u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u], Math.max(1, Math.ceil(Math.abs(y1 - y0) / 10)));
    x = x1;
    y = y1;
  };
  for (const { command: c, args: a } of gl.path.commands) {
    if (c === 'moveTo') {
      [x, y] = a;
      sx = x;
      sy = y;
    } else if (c === 'lineTo') line(...a);
    else if (c === 'closePath') line(sx, sy);
    else if (c === 'quadraticCurveTo') {
      const x0 = x,
        y0 = y,
        [cx, cy, x1, y1] = a;
      walk((u) => {
        const v = 1 - u;
        return [v * v * x0 + 2 * v * u * cx + u * u * x1, v * v * y0 + 2 * v * u * cy + u * u * y1];
      }, 40);
      x = x1;
      y = y1;
    } else if (c === 'bezierCurveTo') {
      const x0 = x,
        y0 = y,
        [ax, ay, bx, by, x1, y1] = a;
      walk((u) => {
        const v = 1 - u,
          p = v * v * v,
          q = 3 * v * v * u,
          r = 3 * v * u * u,
          s = u * u * u;
        return [p * x0 + q * ax + r * bx + s * x1, p * y0 + q * ay + r * by + s * y1];
      }, 40);
      x = x1;
      y = y1;
    }
  }
  const p = { L, R };
  f.__p.set(gl.id, p);
  return p;
}
/** Extra space (em) needed after glyph a so that b does not touch it. adv: distance between their origins, in units. */
function opening(f, a, b, adv, hyphen) {
  const A = profile(f, a),
    B = profile(f, b);
  let gap = Infinity;
  for (let r = 0; r < ROWS; r++)
    if (A.R[r] > -Infinity)
      for (let d = -1; d <= 1; d++) {
        const l = B.L[r + d];
        if (l < Infinity) gap = Math.min(gap, adv + l - A.R[r]);
      }
  return Math.max(0, (hyphen ? HYPHEN_GAP : GAP) - gap / UPM);
}

function parse(text) {
  let s = 0;
  const chars = [],
    styles = [];
  for (const ch of text) {
    if (ch === '*') s = s === 1 ? 0 : 1;
    else if (ch === '_') s = s === 2 ? 0 : 2;
    else {
      chars.push(ch);
      styles.push(s);
    }
  }
  return { chars, styles };
}

// Break a paragraph into lines of even length, without leaving small words hanging at a line end.
const SOFT = new Set(
  'a an the of to in on at by for from with and or but is are was be my your his her their our i he she it we you that who which when if so as than not no can will would'.split(
    ' ',
  ),
);
function even(ws, space, width) {
  let n = 1,
    x = 0;
  for (const q of ws) {
    const add = (x ? space : 0) + q.w;
    if (x && x + add > width + 0.5) {
      n++;
      x = q.w;
    } else x += add;
  }
  if (n === 1) return [ws];
  const N = ws.length,
    pre = [0];
  ws.forEach((q, i) => pre.push(pre[i] + q.w + space));
  const len = (i, j) => pre[j] - pre[i] - space,
    T = len(0, N) / n,
    best = Array.from({ length: N + 1 }, () => Array(n + 1).fill(null));
  best[N][0] = { c: 0 };
  for (let i = N - 1; i >= 0; i--)
    for (let k = 1; k <= n; k++)
      for (let j = i + 1; j <= N; j++) {
        const w = len(i, j),
          rest = best[j][k - 1];
        if (w > width + 0.5 && j > i + 1) break;
        if (!rest) continue;
        const hang = j < N && SOFT.has(ws[j - 1].s.toLowerCase()) ? 0.05 : 0,
          stop = j < N && /[.,?!]$/.test(ws[j - 1].s) ? -0.03 : 0,
          c = ((w - T) / T) ** 2 + hang + stop + rest.c;
        if (!best[i][k] || c < best[i][k].c) best[i][k] = { c, j };
      }
  if (!best[0][n]) return [ws];
  const out = [];
  for (let i = 0, k = n; k > 0; k--) {
    const j = best[i][k].j;
    out.push(ws.slice(i, j));
    i = j;
  }
  return out;
}

const cache = new Map();
/** Lay text out. x grows right, y is measured from the cap-top of line 1. */
export function layout(text, o = {}) {
  const { weight = 600, width = 904, leading = 1.1, align = 'left', balance = true, tnum = false, rond = 0, slnt = 0 } = o;
  const asked = o.size ?? 84,
    size = asked >= 64 ? asked * 0.968 : asked;
  const opsz = o.opsz ?? (asked >= 64 ? 144 : asked >= 44 ? 60 : 28);
  const tracking = o.tracking ?? (asked >= 100 ? -0.014 : asked >= 64 ? -0.012 : asked >= 44 ? -0.008 : -0.002),
    open = asked >= 44 && !tnum;
  const key = JSON.stringify([text, size, weight, width, leading, align, balance, tnum, tracking, opsz, rond, slnt, o.ws]);
  if (cache.has(key)) return cache.get(key);
  const f = font(weight, opsz, rond, slnt),
    k = size / UPM,
    feats = tnum ? { tnum: true } : {};
  const { chars, styles } = parse(text);

  // words
  const words = [];
  let w = null;
  chars.forEach((ch, i) => {
    if (ch === ' ' || ch === '\n') {
      if (w) words.push(w);
      w = null;
      if (ch === '\n') words.push({ br: true });
      return;
    }
    if (!w) w = { s: '', st: [] };
    w.s += ch;
    w.st.push(styles[i]);
  });
  if (w) words.push(w);
  // distance from each glyph to the next, in design units
  const advances = (run) =>
    run.glyphs.map((gl, i) => {
      const adv = run.positions[i].xAdvance * k + tracking * size,
        next = run.glyphs[i + 1];
      if (!open || !next || gl.codePoints[0] === 32 || next.codePoints[0] === 32) return adv;
      return (
        adv +
        opening(
          f,
          gl,
          next,
          adv / k + run.positions[i + 1].xOffset - run.positions[i].xOffset,
          gl.codePoints[0] === 45 || next.codePoints[0] === 45,
        ) *
          size
      );
    });
  const measure = (s) => advances(f.layout(s, feats)).reduce((p, q) => p + q, 0);
  const ws = (o.ws ?? (size >= 64 ? 0.045 : size >= 44 ? 0.02 : 0)) * size,
    space = measure('n n') - 2 * measure('n') + ws;
  words.forEach((q) => {
    if (!q.br) q.w = measure(q.s);
  });
  const wrap = (max) => {
    const lines = [[]];
    let x = 0;
    for (const q of words) {
      if (q.br) {
        lines.push([]);
        x = 0;
        continue;
      }
      const add = (x ? space : 0) + q.w;
      if (x && x + add > max + 0.5) {
        lines.push([q]);
        x = q.w;
      } else {
        lines[lines.length - 1].push(q);
        x += add;
      }
    }
    return lines;
  };
  let lines = wrap(width);
  if (balance && lines.length > 1) {
    const out = [[]];
    for (const q of words) q.br ? out.push([]) : out[out.length - 1].push(q);
    lines = out.flatMap((p) => even(p, space, width));
  }

  const out = { lines: [], words: [], glyphs: [], size, cap: CAP * size, lead: leading * size, dot: null };
  lines.forEach((lw, li) => {
    const str = lw.map((q) => q.s).join(' '),
      st = [];
    lw.forEach((q, i) => {
      if (i) st.push(-1);
      st.push(...q.st);
    });
    const run = f.layout(str, feats),
      adva = advances(run);
    let x = 0,
      ci = 0;
    const L = { words: [], w: 0, y: CAP * size + li * leading * size };
    let word = null;
    run.glyphs.forEach((gl, i) => {
      const p = run.positions[i],
        n = gl.codePoints.length || 1,
        style = st[ci];
      const adv = adva[i] + (str[ci] === ' ' ? ws : 0);
      if (str[ci] === ' ') {
        word = null;
      } else {
        if (!word) {
          word = { x, w: 0, li, i: out.words.length, glyphs: [], style };
          L.words.push(word);
          out.words.push(word);
        }
        const g = {
          x: x + p.xOffset * k,
          y: -p.yOffset * k,
          adv,
          g: glyphOf(f, gl),
          style,
          i: out.glyphs.length,
          li,
          ch: str.slice(ci, ci + n),
          word,
        };
        word.glyphs.push(g);
        out.glyphs.push(g);
        word.w = x + adv - tracking * size - word.x;
      }
      x += adv;
      ci += n;
    });
    L.w = x - tracking * size;
    out.lines.push(L);
  });
  out.w = Math.max(...out.lines.map((l) => l.w));
  out.h = CAP * size + (out.lines.length - 1) * leading * size;
  out.lines.forEach((l) => {
    const dx = align === 'center' ? -l.w / 2 : align === 'right' ? -l.w : 0;
    l.x = dx;
    l.words.forEach((q) => {
      q.x += dx;
      q.y = l.y;
      q.glyphs.forEach((g) => {
        g.x += dx;
        g.y += l.y;
      });
    });
  });
  const last = out.glyphs[out.glyphs.length - 1];
  if (last && last.g.dot && '.?!'.includes(last.ch)) {
    const d = last.g.dot;
    out.dot = { x: last.x + d.x * k, y: last.y - d.y * k, r: d.r * k, glyph: last };
  }
  out.k = k;
  if (cache.size > 4000) cache.clear();
  cache.set(key, out);
  return out;
}

/** Largest size (from sizes) at which text fits the box. */
export function fit(
  text,
  { width = 904, height = 1e9, sizes = [132, 124, 116, 108, 100, 92, 84, 78, 72, 66, 60, 54], ...o } = {},
) {
  for (const size of sizes) {
    const l = layout(text, { ...o, size, width });
    if (l.h <= height && l.w <= width + 1) return size;
  }
  return sizes[sizes.length - 1];
}

/** Draw a laid out block. `per(word)` / `perGlyph(glyph)` return {dx,dy,a,s,color}. */
export function drawText(c, l, x, y, { color, accent, muted, a = 1, per, perGlyph, noDot = false } = {}) {
  if (a <= 0.002) return;
  const A0 = c.globalAlpha;
  for (const w of l.words) {
    const m = per ? per(w) : null;
    if (m && m.a !== undefined && m.a <= 0.002) continue;
    for (const g of w.glyphs) {
      const n = perGlyph ? perGlyph(g) : null;
      if (n && n.a !== undefined && n.a <= 0.002) continue;
      const col = n?.color ?? m?.color ?? (g.style === 1 ? accent : g.style === 2 ? muted : color);
      c.save();
      c.globalAlpha = A0 * a * (m?.a ?? 1) * (n?.a ?? 1);
      c.fillStyle = col;
      let gx = x + g.x + (m?.dx ?? 0) + (n?.dx ?? 0),
        gy = y + g.y + (m?.dy ?? 0) + (n?.dy ?? 0);
      const s = (m?.s ?? 1) * (n?.s ?? 1);
      if (m?.s !== undefined && m.s !== 1) {
        const ox = x + w.x + (m.ox ?? w.w / 2),
          oy = y + w.y - (XH * l.size) / 2;
        gx = ox + (gx - ox) * m.s;
        gy = oy + (gy - oy) * m.s;
      }
      c.translate(gx, gy);
      if (n?.rot) c.rotate(n.rot);
      c.scale(l.k * s, -l.k * s);
      c.fill(noDot && l.dot && g === l.dot.glyph ? g.g.rest : g.g.full);
      c.restore();
    }
  }
  c.globalAlpha = A0;
}
