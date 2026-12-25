#!/usr/bin/env node
// node render.mjs sheet  <id> [--from 0 --to 30 --n 15 --cols 5 --w 300]
// node render.mjs still  <id> --t 1.5,8 [--scale 1]
// node render.mjs video  <id> [--scale 1.33333 --crf 14 --from 0 --to 30]
// node render.mjs trace  <id>        what is on screen and when, for the copy check and the music
// node render.mjs list
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Kit, W, H, FPS, DUR } from './lib/kit.mjs';
import { layout, drawText, fit } from './lib/type.mjs';
import { NullContext } from './lib/null-canvas.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  OUT = process.env.OUT_DIR || path.join(HERE, 'out');
const [cmd, id] = process.argv.slice(2);
const opt = (n, d) => {
  const i = process.argv.indexOf('--' + n);
  return i < 0 ? d : process.argv[i + 1];
};
const files = fs
  .readdirSync(path.join(HERE, 'scenes'))
  .filter((f) => /^\d\d-.*\.mjs$/.test(f))
  .sort();
const load = async (q) => {
  const f = files.find((x) => x === q + '.mjs' || x.startsWith(q + '-'));
  if (!f) throw new Error('no scene ' + q);
  return { ...(await import(pathToFileURL(path.join(HERE, 'scenes', f)))).default, file: f.replace('.mjs', '') };
};
const mk = (d) => fs.mkdirSync(d, { recursive: true });
const AVATAR = process.env.AVATAR || path.join(HERE, 'assets/avatar.png');

async function stage(sc, scale, dry = false) {
  const k = new Kit({ scale, theme: sc.theme, accent: sc.accent });
  if (dry) k.c = new NullContext();
  k.avatar = fs.existsSync(AVATAR) ? await loadImage(AVATAR) : null;
  const s = sc.setup ? sc.setup(k) : {};
  return {
    k,
    draw: (t) => {
      k.use(sc.theme, sc.accent);
      k.begin();
      sc.draw(k, t, s);
    },
  };
}

if (cmd === 'list') {
  for (const f of files) {
    const s = await load(f.slice(0, 2));
    console.log(s.file, '|', s.title);
  }
}

// What is on screen and when, and where the dot lands. The copy check and the music both read this.
async function trace(q) {
  const sc = await load(q),
    { k, draw } = await stage(sc, 1, true),
    words = new Map(),
    path_ = [];
  let T = 0,
    last = null,
    end = null;
  const note = (kind, str, at) => {
      const q = String(str).replace(/[*_]/g, '').replace(/\n/g, ' ').trim();
      if (q && !words.has(q)) words.set(q, { kind, text: q, at: +(at ?? T).toFixed(2) });
    },
    wrap = (n, fn) => {
      const o = k[n].bind(k);
      k[n] = (...a) => {
        fn(...a);
        return o(...a);
      };
    };
  let quiet = 0;
  const calm = (n) => {
    const o = k[n].bind(k);
    k[n] = (...a) => {
      quiet++;
      const r = o(...a);
      quiet--;
      return r;
    };
  };
  wrap('say', (t, str, o = {}) => {
    if (!quiet && t >= (o.at ?? 0) && t <= (o.out ?? 99)) {
      note('say', str, o.at ?? 0);
      const w = words.get(String(str).replace(/[*_]/g, '').replace(/\n/g, ' ').trim());
      if (w && !w.box) {
        const l = layout(str, o);
        w.out = o.out ?? null;
        w.box = [o.x ?? 88, o.y ?? 132, Math.round(l.w), Math.round(l.h)];
        w.lines = l.lines.length;
        w.size = o.size;
      }
    }
  });
  wrap('text', (str, x, y, o = {}) => {
    if (!quiet && (o.a ?? 1) > 0.3) note('label', str);
  });
  calm('label');
  wrap('tag', (str, x, y, o = {}) => {
    if ((o.a ?? 1) > 0.3) note('label', str);
  });
  wrap('close', (t, o) => {
    if (t >= o.at) {
      end = o.at;
      note('title', o.title, o.at);
      const w = words.get(String(o.title).replace(/\n/g, ' ').trim());
      if (w && !w.box) {
        const size = o.size ?? fit(o.title, { width: 904, height: 560, sizes: [124, 116, 108, 100, 92, 84] }),
          l = layout(o.title, { size, leading: 1.06 });
        w.box = [88, 132, Math.round(l.w), Math.round(l.h)];
        w.lines = l.lines.length;
        w.size = size;
      }
    }
  });
  calm('close');
  wrap('dot', (x, y, r, col, a = 1) => {
    if (!quiet && r >= 8 && a > 0.5 && (col === undefined || col === k.A || q === '15')) {
      const m = k.c.getTransform();
      last = [(m.a * x + m.c * y + m.e) / k.S, (m.b * x + m.d * y + m.f) / k.S, r];
    }
  });
  for (let i = 0; i < DUR * 60; i++) {
    T = i / 60;
    last = null;
    draw(T);
    path_.push(last);
  }
  const step = 60 / sc.bpm;
  // landings: the dot was quick and then, within a tenth of a second, was not
  const v = path_.map((p, i) => {
      const q = path_[i - 1];
      return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) * 60 : 0;
    }),
    hits = [];
  for (let i = 6; i < path_.length - 8; i++) {
    if (!path_[i] || !path_[i + 1] || !path_[i - 1] || i / 60 > (end ?? 26) + 0.05) continue;
    const a = path_[i - 1],
      p = path_[i],
      c = path_[i + 1],
      dv = Math.hypot(c[0] - p[0] - (p[0] - a[0]), c[1] - p[1] - (p[1] - a[1])) * 60,
      pre = Math.max(v[i], v[i - 1]),
      post = (v[i + 5] + v[i + 6] + v[i + 7]) / 3,
      was = Math.max(...v.slice(i - 12 < 0 ? 0 : i - 12, i + 1));
    const hard = dv > 420 && pre > 380,
      soft = was > 520 && v[i] >= 130 && v[i + 1] < 130 && post < 130;
    if (!hard && !soft) continue;
    const t = i / 60,
      prev = hits[hits.length - 1];
    if (prev && t - prev.t < 0.1) {
      if (hard && dv > prev.v) hits[hits.length - 1] = { t, x: p[0], y: p[1], v: dv, hard: 1 };
      continue;
    }
    hits.push({ t, x: Math.round(p[0]), y: Math.round(p[1]), v: Math.round(hard ? dv : was), hard: hard ? 1 : 0 });
  }
  const runs = [];
  let s0 = -1;
  v.forEach((q, i) => {
    if (q > 700 && s0 < 0) s0 = i;
    if ((q <= 700 || i === v.length - 1) && s0 >= 0) {
      if (i - s0 >= 5 && s0 / 60 < (end ?? 26))
        runs.push({
          t0: +(s0 / 60).toFixed(3),
          t1: +(i / 60).toFixed(3),
          v: Math.round(Math.max(...v.slice(s0, i))),
          x0: Math.round(path_[s0]?.[0] ?? 540),
          x1: Math.round(path_[i - 1]?.[0] ?? 540),
        });
      s0 = -1;
    }
  });
  return {
    id: sc.file,
    title: sc.title,
    essay: sc.essay,
    theme: sc.theme,
    beat: step,
    end,
    copy: [...words.values()],
    hits: hits.map((h) => ({ ...h, t: +h.t.toFixed(3), x: Math.round(h.x), y: Math.round(h.y), v: Math.round(h.v) })),
    runs,
    bpm: sc.bpm,
    accent: sc.accent,
    pan: path_.filter((_, i) => i % 2 === 0).map((p) => (p ? Math.round(p[0]) : null)),
    cues: sc.cues ?? [],
    score: sc.score ?? {},
  };
}
if (cmd === 'trace') {
  mk(path.join(OUT, 'trace'));
  const r = await trace(id),
    p = path.join(OUT, 'trace', r.id + '.json');
  fs.writeFileSync(p, JSON.stringify(r));
  console.log(p, r.copy.length, 'strings', r.hits.length, 'landings');
}

if (cmd === 'still') {
  const sc = await load(id),
    { k, draw } = await stage(sc, +opt('scale', 1));
  mk(path.join(OUT, 'stills'));
  for (const t of opt('t', '1').split(',').map(Number)) {
    draw(t);
    const p = path.join(OUT, 'stills', `${sc.file}@${t}.png`);
    fs.writeFileSync(p, k.canvas.toBuffer('image/png'));
    console.log(p);
  }
}

if (cmd === 'sheet') {
  const sc = await load(id),
    w = +opt('w', 300),
    n = +opt('n', 15),
    cols = +opt('cols', 5),
    from = +opt('from', 0),
    to = +opt('to', DUR);
  const { k, draw } = await stage(sc, w / W),
    h = Math.round((w * H) / W),
    g = 8,
    lab = 22,
    rows = Math.ceil(n / cols);
  const sheet = createCanvas(cols * (w + g) + g, rows * (h + g + lab) + g),
    c = sheet.getContext('2d');
  c.fillStyle = '#7A7A80';
  c.fillRect(0, 0, sheet.width, sheet.height);
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * i) / (opt('inclusive') ? n - 1 : n);
    draw(t);
    const x = g + (i % cols) * (w + g),
      y = g + Math.floor(i / cols) * (h + g + lab);
    c.drawImage(k.canvas, x, y + lab);
    drawText(c, layout(t.toFixed(2) + 's', { size: 16, weight: 600, balance: false }), x, y + 5, { color: '#FFFFFF' });
  }
  mk(path.join(OUT, 'sheets'));
  const p = path.join(OUT, 'sheets', `${sc.file}${opt('tag', '')}.png`);
  fs.writeFileSync(p, sheet.toBuffer('image/png'));
  console.log(p);
}

if (cmd === 'video') {
  const sc = await load(id),
    scale = +opt('scale', 4 / 3),
    from = +opt('from', 0),
    to = +opt('to', DUR),
    { k, draw } = await stage(sc, scale);
  const cw = k.canvas.width,
    ch = k.canvas.height,
    px = cw * ch,
    sh = 0.5 / FPS;
  mk(path.join(OUT, 'silent'));
  const dst = path.join(OUT, 'silent', sc.file + '.mp4');
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${cw}x${ch}`,
      '-r',
      String(FPS),
      '-i',
      '-',
      '-vf',
      'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p',
      '-c:v',
      'libx264',
      '-threads',
      '2',
      '-preset',
      opt('preset', 'slow'),
      '-crf',
      opt('crf', '14'),
      '-profile:v',
      'high',
      '-tune',
      'animation',
      '-g',
      '60',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-colorspace',
      'bt709',
      '-movflags',
      '+faststart',
      dst,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
  const A = new Uint32Array(px),
    B = new Uint32Array(px),
    out = new Uint32Array(px);
  // data() is a view on live canvas memory, so copy it out before drawing again
  const bufs = [0, 1, 2].map(() => new Uint32Array(px));
  const u8 = bufs.map((b) => Buffer.from(b.buffer)),
    ROW = cw * 4;
  const shot = (t, slot = 2, y0 = 0, y1 = ch) => {
    draw(Math.max(0, t));
    k.canvas.data().copy(u8[slot], y0 * ROW, y0 * ROW, y1 * ROW);
    return bufs[slot];
  };
  const n0 = Math.round(from * FPS),
    n1 = Math.round(to * FPS),
    T0 = Date.now();
  let blurred = 0;
  for (let n = n0; n < n1; n++) {
    const t = n / FPS;
    let frame;
    const p = shot(t - sh / 2, 0),
      q = shot(t + sh / 2, 1);
    // only the rows that move between shutter open and close need averaging
    const same = (y) => u8[0].compare(u8[1], y * ROW, (y + 1) * ROW, y * ROW, (y + 1) * ROW) === 0;
    let y0 = 0,
      y1 = ch;
    while (y0 < ch && same(y0)) y0++;
    while (y1 > y0 && same(y1 - 1)) y1--;
    y0 = Math.max(0, y0 - 12);
    y1 = Math.min(ch, y1 + 12);
    const i0 = y0 * cw,
      i1 = y1 * cw;
    let d = 0;
    for (let i = i0; i < i1; i += 5) {
      const x = p[i],
        y = q[i];
      if (x !== y)
        d +=
          Math.abs((x & 255) - (y & 255)) +
          Math.abs(((x >>> 8) & 255) - ((y >>> 8) & 255)) +
          Math.abs(((x >>> 16) & 255) - ((y >>> 16) & 255));
    }
    d /= px / 5;
    if (d < 0.004) frame = p;
    else {
      // 180 degree shutter, sampled
      const N = d > 2.5 ? 14 : d > 0.25 ? 10 : 6,
        f = 65536 / N;
      blurred++;
      A.fill(0, i0, i1);
      B.fill(0, i0, i1);
      out.set(p);
      const add = (v) => {
        for (let i = i0; i < i1; i++) {
          const x = v[i];
          A[i] += x & 0xff00ff;
          B[i] += (x >>> 8) & 0xff00ff;
        }
      };
      add(p);
      add(q);
      for (let j = 1; j < N - 1; j++) add(shot(t - sh / 2 + (sh * j) / (N - 1), 2, y0, y1));
      for (let i = i0; i < i1; i++) {
        const a = A[i],
          b = B[i];
        out[i] =
          (((a & 0xffff) * f + 32768) >>> 16) |
          ((((b & 0xffff) * f + 32768) >>> 16) << 8) |
          ((((a >>> 16) * f + 32768) >>> 16) << 16) |
          0xff000000;
      }
      frame = out;
    }
    if (!ff.stdin.write(Buffer.from(frame.buffer.slice(frame.byteOffset, frame.byteOffset + px * 4))))
      await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  console.log(
    `${sc.file}  ${((Date.now() - T0) / 1000).toFixed(0)}s  ${blurred}/${n1 - n0} blurred  ${(fs.statSync(dst).size / 1e6).toFixed(1)}MB`,
  );
}
