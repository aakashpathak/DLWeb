// Small, pure helpers: easing, springs, keyframe tracks, noise, colour.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export const TAU = Math.PI * 2;

export function bez(x1, y1, x2, y2) {
  const cx = 3 * x1,
    bx = 3 * (x2 - x1) - cx,
    ax = 1 - cx - bx;
  const cy = 3 * y1,
    by = 3 * (y2 - y1) - cy,
    ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t;
  const Y = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0,
      hi = 1,
      t = x;
    for (let i = 0; i < 24; i++) {
      const e = X(t) - x;
      if (Math.abs(e) < 1e-6) break;
      if (e > 0) hi = t;
      else lo = t;
      const d = (3 * ax * t + 2 * bx) * t + cx;
      const n = Math.abs(d) > 1e-5 ? t - e / d : -1;
      t = n > lo && n < hi ? n : (lo + hi) / 2;
    }
    return Y(t);
  };
}

export const E = {
  lin: (x) => clamp(x),
  in2: (x) => {
    x = clamp(x);
    return x * x;
  },
  in3: (x) => {
    x = clamp(x);
    return x * x * x;
  },
  out2: (x) => {
    x = 1 - clamp(x);
    return 1 - x * x;
  },
  out3: (x) => {
    x = 1 - clamp(x);
    return 1 - x * x * x;
  },
  out4: (x) => {
    x = 1 - clamp(x);
    return 1 - x ** 4;
  },
  out5: (x) => {
    x = 1 - clamp(x);
    return 1 - x ** 5;
  },
  io2: (x) => {
    x = clamp(x);
    return x < 0.5 ? 2 * x * x : 1 - 2 * (1 - x) ** 2;
  },
  io3: (x) => {
    x = clamp(x);
    return x < 0.5 ? 4 * x ** 3 : 1 - 4 * (1 - x) ** 3;
  },
  io5: (x) => {
    x = clamp(x);
    return x < 0.5 ? 16 * x ** 5 : 1 - 16 * (1 - x) ** 5;
  },
  sine: (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x)),
  emph: bez(0.2, 0, 0, 1), // settles softly, used for most moves
  move: bez(0.55, 0, 0.1, 1), // camera and large objects
  swift: bez(0.3, 0, 0.1, 1),
  exit: bez(0.4, 0, 1, 0.6),
};

export const seg = (t, a, b, e = E.emph) => e(inv(a, b, t));
// 0 to 1 at [a,b], back to 0 at [c,d]
export const window_ = (t, a, b, c, d, e1 = E.emph, e2 = E.io2) => seg(t, a, b, e1) * (1 - seg(t, c, d, e2));

// Step response of a damped spring, t in seconds since release.
export function spring(t, { f = 1.9, z = 0.62 } = {}) {
  if (t <= 0) return 0;
  const w = TAU * f;
  if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
}

/** Height (1 to 0) of something dropped at t=0 that lands at t=T and bounces with restitution e. */
export function drop(t, T, e = 0.42) {
  if (t <= 0) return 1;
  if (t < T) return 1 - (t / T) ** 2;
  t -= T;
  let v = e;
  for (let i = 0; i < 5; i++) {
    const d = 2 * T * v;
    if (t < d) {
      const u = t / d;
      return v * v * 4 * u * (1 - u);
    }
    t -= d;
    v *= e;
  }
  return 0;
}

const mixv = (a, b, t) =>
  Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : typeof a === 'string' ? mix(a, b, t) : lerp(a, b, t);
// keys: [[time, value, easeInto], ...]
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e = E.emph] = keys[i],
      [t0, v0] = keys[i - 1];
    if (t <= t1) return mixv(v0, v1, e(inv(t0, t1, t)));
  }
  return keys[keys.length - 1][1];
}

// ---------- randomness
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const PERM = (() => {
  const r = rng(7),
    p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return [...p, ...p];
})();
const G = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
  [1, 1, 0],
  [0, -1, 1],
  [-1, 1, 0],
  [0, -1, -1],
];
export function noise(x, y = 0, z = 0) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    Z = Math.floor(z);
  x -= X;
  y -= Y;
  z -= Z;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = f(x),
    v = f(y),
    w = f(z),
    xi = X & 255,
    yi = Y & 255,
    zi = Z & 255;
  const g = (ix, iy, iz) => {
    const h = PERM[PERM[PERM[(xi + ix) & 255] + ((yi + iy) & 255)] + ((zi + iz) & 255)] & 15;
    return G[h][0] * (x - ix) + G[h][1] * (y - iy) + G[h][2] * (z - iz);
  };
  return lerp(
    lerp(lerp(g(0, 0, 0), g(1, 0, 0), u), lerp(g(0, 1, 0), g(1, 1, 0), u), v),
    lerp(lerp(g(0, 0, 1), g(1, 0, 1), u), lerp(g(0, 1, 1), g(1, 1, 1), u), v),
    w,
  );
}

// ---------- colour (mixed in OKLab so tints stay clean)
const hexCache = new Map();
function toRGB(c) {
  if (hexCache.has(c)) return hexCache.get(c);
  let v;
  if (c[0] === '#') {
    const n = c.length === 4 ? [...c.slice(1)].map((h) => h + h).join('') : c.slice(1);
    v = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  } else
    v = c
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number);
  if (hexCache.size < 5000) hexCache.set(c, v);
  return v;
}
const lin = (u) => {
  u /= 255;
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4;
};
const gam = (u) => {
  u = clamp(u);
  return Math.round(255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055));
};
function lab([r, g, b]) {
  r = lin(r);
  g = lin(g);
  b = lin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const A = lab(toRGB(a)),
    B = lab(toRGB(b)),
    [L, x, y] = A.map((v, i) => lerp(v, B[i], t));
  const l = (L + 0.3963377774 * x + 0.2158037573 * y) ** 3,
    m = (L - 0.1055613458 * x - 0.0638541728 * y) ** 3,
    s = (L - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return `rgb(${gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)},${gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)},${gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)})`;
}
export const alpha = (c, a) => {
  const [r, g, b] = toRGB(c);
  return `rgba(${r},${g},${b},${clamp(a)})`;
};

/** Path for the dot. keys: [time, x, y, r, ease, lift, late] with lift = height of the arc into that key, late = share of the time it only falls. */
export function hop(t, keys) {
  let [, x, y, r] = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1, r1, e = E.emph, lift = 0, late = 0] = keys[i],
      [t0, x0, y0, r0] = keys[i - 1];
    if (t < t0) break;
    const q = inv(t0, t1, t),
      p = e(q);
    x = lerp(x0, x1, late ? e(clamp((q - late) / (1 - late))) : p); // late: fall first, then travel
    y = lerp(y0, y1, p) - lift * 4 * p * (1 - p);
    r = lerp(r0, r1, p);
    if (t <= t1) break;
  }
  return { x, y, r };
}
