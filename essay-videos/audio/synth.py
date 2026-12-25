#!/usr/bin/env python3
"""The score for one video, written and synthesised from nothing.

    python3 audio/synth.py out/trace/01-where-going.json out/audio/01-where-going.wav

No recordings, no samples, no loops: every sound below is maths, so there is nothing to license or credit.
Reads what `node render.mjs trace` writes: tempo, chords, energy, and the moments on screen that make a sound.
"""

import json, os, re, sys
from functools import lru_cache
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt, sosfiltfilt
from scipy.ndimage import minimum_filter1d, uniform_filter1d

SR, DUR = 48000, 30.0
N, TAIL = int(SR * DUR), SR * 5
F = np.float32
TAU = 2 * np.pi

# ---------------------------------------------------------------- harmony
PC = {
    "C": 0,
    "C#": 1,
    "Db": 1,
    "D": 2,
    "D#": 3,
    "Eb": 3,
    "E": 4,
    "F": 5,
    "F#": 6,
    "Gb": 6,
    "G": 7,
    "G#": 8,
    "Ab": 8,
    "A": 9,
    "A#": 10,
    "Bb": 10,
    "B": 11,
    "Cb": 11,
}
QUAL = {
    "": (0, 4, 7),
    "m": (0, 3, 7),
    "5": (0, 7),
    "add9": (0, 4, 7, 14),
    "madd9": (0, 3, 7, 14),
    "maj7": (0, 4, 7, 11),
    "maj9": (0, 4, 7, 11, 14),
    "7": (0, 4, 7, 10),
    "m7": (0, 3, 7, 10),
    "m9": (0, 3, 7, 10, 14),
    "sus4": (0, 5, 7),
    "sus2": (0, 2, 7),
    "7sus4": (0, 5, 7, 10),
    "9sus4": (0, 5, 7, 10, 14),
    "6": (0, 4, 7, 9),
    "69": (0, 4, 7, 9, 14),
}
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)


def chord(name):
    m = re.match(r"^([A-G][b#]?)([^/]*)(?:/([A-G][b#]?))?$", name)
    root, iv = PC[m[1]], QUAL[m[2]]
    drop = (0,) if 11 in iv else (14,) if 3 in iv and 14 in iv else ()  # keep semitone neighbours apart
    return {
        "root": root,
        "pcs": [(root + i) % 12 for i in iv],
        "tones": [(root + i) % 12 for i in iv if i not in drop],
        "bass": PC[m[3]] if m[3] else root,
    }


def voicing(c, prev, lo=52, hi=75, k=4, centre=63.5):
    """Four upper voices that move as little as possible from the chord before."""
    from itertools import combinations

    pool = [p for p in range(lo, hi + 1) if p % 12 in c["pcs"]]
    need = [p for p in c["pcs"] if p != c["root"]] if len(c["pcs"]) > 3 else c["pcs"]
    best, cost = None, 1e9
    for v in combinations(pool, k):
        have = {p % 12 for p in v}
        gaps = [b - a for a, b in zip(v, v[1:])]
        q = (
            5 * sum(p not in have for p in need)
            + sum(4 if g < 2 else 1.5 if g > 8 else 0 for g in gaps)
            + abs(sum(v) / k - centre) * 0.8
            + (3 if gaps[0] < 3 else 0)
            + 3 * sum((b - a) % 12 == 1 for i, a in enumerate(v) for b in v[i + 1 :])
        )
        if prev:
            q += 0.55 * sum(abs(a - b) for a, b in zip(v, prev))
        if q < cost:
            best, cost = v, q
    return list(best)


# ---------------------------------------------------------------- buses
class Bus:
    def __init__(self):
        self.x = np.zeros((2, N + TAIL), F)

    def add(self, sig, t, gain=1.0, pan=0.0):
        """sig is mono (n,) or stereo (2, n); t in seconds; pan -1..1, equal power."""
        i = int(round(t * SR))
        s = sig if sig.ndim == 2 else np.stack([sig, sig])
        if i < 0:
            s = s[:, -i:]
            i = 0
        n = min(s.shape[1], self.x.shape[1] - i)
        if n <= 0:
            return
        a = (pan + 1) * np.pi / 4
        g = np.array([[np.cos(a)], [np.sin(a)]], F) * np.sqrt(2) * gain
        self.x[:, i : i + n] += s[:, :n] * g.astype(F)


def filt(x, kind, fc, order=2):
    return sosfilt(butter(order, fc, kind, fs=SR, output="sos"), x, axis=-1).astype(F)


def tt(d):
    return np.arange(int(d * SR), dtype=F) / SR


def fade(n, a=0.004, r=0.02):
    e = np.ones(n, F)
    i, j = min(n, max(1, int(a * SR))), min(n, max(1, int(r * SR)))
    e[:i] *= 0.5 - 0.5 * np.cos(np.pi * np.arange(i) / i)
    e[-j:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(j) / j)
    return e


# ---------------------------------------------------------------- instruments
@lru_cache(None)
def piano(m, v8, dur4, seed=0):
    """A felt-damped upright. Partials are stretched, the high ones die first, two strings beat against each other."""
    v, dur, r = v8 / 8, dur4 / 4, np.random.default_rng(m * 31 + seed)
    f0 = hz(m)
    t = tt(dur)
    out = np.zeros((2, len(t)), F)
    B = 0.00029 * 2 ** ((m - 60) / 7.5)
    n = np.arange(1, 26)
    fn = n * f0 * np.sqrt(1 + B * n * n)
    keep = fn < 6200
    n, fn = n[keep], fn[keep]
    db = (
        -(13.5 - 5.5 * v) * np.log2(np.maximum(fn, 340) / 340)
        + 0.55 * 20 * np.log10(np.abs(np.sin(np.pi * n / 8.2)) / 0.75 + 0.08)
        + r.normal(0, 1.8, len(n))
    )
    db -= max(0, m - 66) * 0.11 * np.minimum(n - 1, 8)
    db[0] -= max(0, 47 - m) * 0.7
    early, late = 8 + 17 * (fn / 520) ** 0.55, 3.0 + 3.3 * (fn / 900) ** 0.7
    for i, (f, d) in enumerate(zip(fn, db)):
        a = 10 ** (d / 20)
        env = (0.7 * np.exp(-early[i] * t * 0.1151) + 0.3 * np.exp(-late[i] * t * 0.1151)) * (
            1 - np.exp(-t / (0.0032 + 0.004 * (1 - v)))
        )
        c, ph, w = 0.25 + 0.45 * r.random(), r.random() * TAU, min(1.3, 0.25 + 0.16 * i)
        cents = 2 ** (c / 1200)
        for s, g in ((1 / cents, 0.56), (cents, 0.44)):
            for ch in (0, 1):
                out[ch] += (
                    a * g * env * np.sin(TAU * f * s * t + ph + ch * w * (r.random() - 0.5) * 2 + (s > 1) * 1.1)
                ).astype(F)
    k = int(0.09 * SR)
    q = r.normal(0, 1, k).astype(F) * np.exp(-tt(0.09)[:k] / 0.011)
    q = filt(filt(q, "low", 950), "high", 130)
    out[:, :k] += q * (0.16 + 0.1 * v)
    out *= fade(len(t), 0.003, min(0.5, dur * 0.3))
    return out * (0.32 + 0.68 * v) * 0.34


@lru_cache(None)
def mallet(m, kind="marimba", dur=1.6):
    """The dot's own voice: a soft mallet on wood or on glass."""
    t = tt(dur)
    f = hz(m)
    parts = {
        "marimba": ((1, 1, 0.42), (2, 0.1, 0.2), (3.98, 0.2, 0.075), (9.9, 0.05, 0.018)),
        "glass": ((1, 1, 0.8), (2.003, 0.16, 0.5), (3.01, 0.13, 0.3), (5.43, 0.07, 0.12), (8.2, 0.035, 0.05)),
    }[kind]
    k = min(1.5, (hz(76) / f) ** 0.4)
    x = sum(a * np.exp(-t / (d * k)) * np.sin(TAU * f * r * t + r) for r, a, d in parts if f * r < 14000)
    c = np.random.default_rng(m).normal(0, 1, len(t)) * np.exp(-t / 0.004)
    x = x + 0.035 * filt(c.astype(F), "band", (900, 5200), 1)
    return (x * fade(len(t), 0.0016, 0.1)).astype(F)


@lru_cache(None)
def pluck(m, bright8, dur=0.75):
    t, f = tt(dur), hz(m)
    b = bright8 / 8
    x = np.zeros(len(t))
    for n in range(1, 15):
        if n * f > 9000:
            break
        x += (
            np.exp(-(n - 1) * (0.62 - 0.34 * b))
            / n**0.5
            * np.exp(-t * (5.2 + (3.4 - 1.6 * b) * n))
            * np.sin(TAU * n * f * t + n * 0.7)
        )
    return (x * fade(len(t), 0.0024, 0.06)).astype(F)


@lru_cache(None)
def string(m, dur=2.4):
    """A long steel string, plucked: Karplus-Strong with a slow buzz-free decay."""
    f = hz(m)
    p = SR / f
    k = int(p)
    r = np.random.default_rng(m)
    b = r.uniform(-1, 1, k)
    b = np.convolve(np.tile(b, 3), np.hanning(max(5, k // 14)), "same")[k : 2 * k]
    b -= b.mean()
    b /= np.abs(b).max()
    n = int(dur * SR)
    y = np.zeros(n + k + 2)
    y[:k] = b
    fr = p - k
    g = 0.5 ** (1 / (f * 0.75))
    for i in range(k, n + k, k):  # one period at a time
        a = y[i - k : i]
        prev = np.concatenate([[y[i - k - 1] if i > k else 0], a[:-1]])
        s = min(k, n + k - i)
        y[i : i + s] = (g * ((0.62 + 0.12 * fr) * a + (0.38 - 0.12 * fr) * prev))[:s]
    x = y[:n].astype(F)
    return filt(x, "high", 45) * fade(n, 0.001, 0.5)


def noise_sweep(d, f0, f1, shape, seed=0, width=0.55):
    """Air. Noise through a band that moves from f0 to f1."""
    n = int(d * SR)
    r = np.random.default_rng(seed)
    u = np.linspace(0, 1, n)
    fc = np.log(f0) + (np.log(f1) - np.log(f0)) * (u * u * (3 - 2 * u))
    out = np.zeros((2, n), F)
    bands = np.geomspace(160, 7600, 9)
    for q in bands:
        z = r.normal(0, 1, (2, n)).astype(F)
        z = filt(z, "band", (q / 1.27, min(q * 1.27, SR * 0.45)), 2) / np.sqrt(q / 700)
        out += z * np.exp(-(((np.log(q) - fc) / width) ** 2)).astype(F)
    return out * shape(u).astype(F)


def kick(v=1.0):
    t = tt(0.42)
    f = 45 + 78 * np.exp(-t / 0.021) + 18 * np.exp(-t / 0.1)
    x = np.sin(TAU * np.cumsum(f) / SR) * np.exp(-t / 0.135)
    return (np.tanh(x * 1.3) * fade(len(t), 0.0022, 0.08) * v).astype(F)


def tok(v=1.0, f=760):
    t = tt(0.09)
    x = (
        np.exp(-t / 0.013) * np.sin(TAU * f * t)
        + 0.5 * np.exp(-t / 0.008) * np.sin(TAU * f * 1.52 * t)
        + 0.22 * np.exp(-t / 0.004) * np.random.default_rng(3).normal(0, 1, len(t))
    )
    return (x * fade(len(t), 0.0008, 0.02) * v).astype(F)


HAT = [
    filt(np.random.default_rng(90 + i).normal(0, 1, int(0.12 * SR)).astype(F), "band", (6200, 13500), 2)
    for i in range(7)
]


def hat(i, v=1.0, d=0.02):
    x = HAT[i % 7]
    return x * np.exp(-tt(0.12) / d).astype(F) * fade(len(x), 0.0012, 0.03) * v


def thud(v=1.0, f=62):
    t = tt(0.7)
    g = f + 34 * np.exp(-t / 0.03)
    x = np.sin(TAU * np.cumsum(g) / SR) * np.exp(-t / 0.17)
    q = np.random.default_rng(5).normal(0, 1, len(t)) * np.exp(-t / 0.02)
    return ((x + 0.12 * filt(q.astype(F), "low", 420)) * fade(len(t), 0.003, 0.2) * v).astype(F)


def tick(i, v=1.0):
    t = tt(0.05)
    f = (1650, 1900, 2150, 1780, 2020)[i % 5]
    x = np.exp(-t / 0.0045) * np.sin(TAU * f * t) + 0.5 * np.exp(-t / 0.0022) * np.random.default_rng(i).normal(
        0, 1, len(t)
    )
    return (filt(x.astype(F), "high", 700) * fade(len(t), 0.0006, 0.015) * v).astype(F)


def reverb_ir(rt=2.5, seed=7):
    d = 3.4
    n = int(d * SR)
    t = tt(d)
    r = np.random.default_rng(seed)
    ir = np.zeros((2, n), F)
    for lo, hi, k, g in (
        (170, 420, 0.95, 0.8),
        (420, 1300, 1.0, 1.0),
        (1300, 3600, 0.66, 0.72),
        (3600, 9000, 0.33, 0.42),
    ):
        z = filt(r.normal(0, 1, (2, n)).astype(F), "band", (lo, hi), 2)
        ir += z * (g * np.exp(-6.91 * t / (rt * k))).astype(F)
    ir *= (1 - np.exp(-t / 0.024)).astype(F)
    for ms, g in ((11, 0.5), (17, 0.42), (23, 0.36), (31, 0.3), (41, 0.24)):
        for ch in (0, 1):
            ir[ch, int((ms + ch * 1.7) * SR / 1000)] += g * 6
    return ir / np.sqrt((ir**2).sum(1, keepdims=True))


# ---------------------------------------------------------------- the score
class Score:
    def __init__(self, d):
        self.d, s = d, d["score"]
        self.beat = d["beat"]
        self.end = d["end"]
        self.endb = round(self.end / self.beat, 3)
        self.s = s
        self.feel, self.lead = s.get("feel", "felt"), s.get("lead", "glass")
        self.ch = [(b, chord(c)) for b, c in s["chords"]] + [(self.endb, chord(s["close"]))]
        self.tonic, self.minor = PC[re.match(r"[A-G][b#]?", s["key"])[0]], s["key"].endswith("m")
        self.en = s["energy"]
        self.r = np.random.default_rng(int(d["id"][:2]) * 101)
        self.b = {k: Bus() for k in ("pad", "piano", "arp", "bass", "drum", "dot", "fx", "air")}
        self.kicks = []
        self.hushes = [(c[1], c[2], (c[3] if len(c) > 3 else {}).get("v", 0.7)) for c in d["cues"] if c[0] == "hush"]
        prev = None
        self.v = []
        for _, c in self.ch:
            prev = voicing(c, prev)
            self.v.append(prev)

    def e(self, b):
        return float(np.interp(b, [q[0] for q in self.en], [q[1] for q in self.en]))

    def at(self, b):
        return next((i for i in range(len(self.ch) - 1, -1, -1) if self.ch[i][0] <= b + 1e-6), 0)

    def pan(self, t):
        p = self.d["pan"]
        x = p[min(len(p) - 1, max(0, int(t * 30)))]
        return 0 if x is None else float(np.clip((x - 540) / 540, -1, 1)) * 0.55

    def tone(self, b, n, base=72):
        """The n-th note upwards from `base` that belongs to whatever chord is sounding."""
        pcs = self.ch[self.at(b)][1]["tones"]
        pool = [p for p in range(base, base + 44) if p % 12 in pcs]
        return (
            pool[max(0, min(len(pool) - 1, n))]
            if n >= 0
            else [p for p in range(base - 1, base - 30, -1) if p % 12 in pcs][min(-n - 1, 8)]
        )

    # ---- pad: detuned soft saws, opening as the energy rises
    def pad(self):
        x = self.b["pad"]
        r = self.r
        g = {"felt": 0.062, "pulse": 0.052, "drive": 0.046}[self.feel]
        for i, (b0, c) in enumerate(self.ch):
            t0 = b0 * self.beat
            t1 = self.ch[i + 1][0] * self.beat if i + 1 < len(self.ch) else DUR
            atk = 0.55 if i else 0.9
            rel = 1.1
            d = t1 - t0 + rel
            n = int(d * SR)
            t = np.arange(n) / SR
            last = i == len(self.ch) - 1
            env = np.minimum(1, t / atk)
            env = (
                env
                * env
                * (3 - 2 * env)
                * np.where(t > t1 - t0, 0.5 + 0.5 * np.cos(np.pi * np.clip((t - (t1 - t0)) / rel, 0, 1)), 1)
            )
            if last:
                env *= np.exp(-np.maximum(0, t - 1.4) / 2.6)
            beats = (t0 + t[::480]) / self.beat
            en = np.interp(np.arange(n), np.arange(0, n, 480), [self.e(q) for q in beats])
            op = np.clip(0.08 + 0.72 * en + 0.07 * np.sin(TAU * 0.11 * (t0 + t)), 0, 1)
            for j, m in enumerate(self.v[i]):
                f = hz(m)
                h = np.arange(1, 41)
                lp = lambda fc: np.where(h * f < 11000, 1 / h / (1 + (h * f / fc) ** 2) ** 1.6, 0)
                ph = r.random(40) * TAU * 0.15
                tab = lambda a: np.append(
                    *(lambda w: (w, w[:1]))(
                        sum(a[q] * np.sin(TAU * h[q] * np.arange(2048) / 2048 + ph[q]) for q in range(40))
                    )
                ).astype(F)
                dark, lit = tab(lp(420)), tab(lp(1900))
                for ch in (0, 1):
                    for det in (r.uniform(2, 5), -r.uniform(2, 5)):
                        p = (
                            (
                                r.random()
                                + np.cumsum(np.full(n, f * 2 ** (det / 1200) / SR))
                                + 0.0009 * f / 100 * np.sin(TAU * (0.21 + 0.07 * j) * t + ch * 1.7)
                            )
                            % 1
                        ) * 2048
                        k = p.astype(np.int32)
                        w = (p - k).astype(F)
                        s = (dark[k] * (1 - w) + dark[k + 1] * w) * (1 - op).astype(F) + (
                            lit[k] * (1 - w) + lit[k + 1] * w
                        ) * op.astype(F)
                        q = np.zeros((2, n), F)
                        side = 0.5 + (0.32 if (j % 2 == ch) else -0.18)
                        q[ch] = s * env.astype(F) * side
                        x.add(q, t0, g * (0.62 + 0.5 * self.e(b0)) * (0.86 if j == 3 else 1))
        x.x = filt(x.x, "high", 135)

    # ---- piano: a chord as each line arrives, a slow top line above it
    def keys(self):
        x, r = self.b["piano"], self.r
        top = 74
        J = lambda: r.normal(0, 0.0035)

        def hit(m, b, v, d=2.6, pan=None, late=0):
            x.add(
                piano(int(m), int(round(np.clip(v, 0.1, 1) * 8)), int(max(2, round(d * 4)))),
                max(0, b * self.beat + late + J()),
                1.0,
                (m - 64) / 60 if pan is None else pan,
            )

        for i, (b0, c) in enumerate(self.ch):
            last = i == len(self.ch) - 1
            b1 = self.ch[i + 1][0] if not last else DUR / self.beat
            L, e, v = b1 - b0, self.e(b0), self.v[i]
            ring = min(4.5, L * self.beat + 0.5)
            quiet = e < 0.12 and not last
            low = next(p for p in range(38, 50) if p % 12 == c["bass"])
            pool = [p for p in range(68, 87) if p % 12 in c["tones"]]
            up = 1.5 if e > self.e(max(0, b0 - 2)) else -1
            top = min(
                pool,
                key=lambda p: abs(p - top - up)
                + (3 if p == top else 0)
                + abs(p - 76) * 0.22
                + (0 if p % 12 != c["root"] or last else 0.8),
            )
            if quiet:
                hit(v[-1], b0, 0.3, ring)
                continue
            soft = 0.34 + 0.3 * e
            if last:  # the same close in every video
                hit(low - 12 if low > 43 else low, b0, 0.72, 4.4)
                hit(low + (0 if low > 43 else 12), b0, 0.5, 4.4)
                for q, m in enumerate(v):
                    hit(m, b0, 0.58, 4.4, late=0.02 * (q + 1))
                continue
            hit(low, b0, soft + 0.06, ring)
            for q, m in enumerate(v[:-1]):
                hit(m, b0, soft - 0.04, ring, late=0.014 * (q + 1))
            hit(top, b0, soft + 0.16, ring, late=0.05)
            if self.feel == "felt":  # broken chord underneath, eighth notes
                order = [1, 2, 3, 2, 1, 2, 3, 2]
                q = 1
                busy = e > 0.34
                while q * 0.5 < L - 0.3 and self.endb - (b0 + q * 0.5) > 0.8:
                    if busy or q % 2 == 0:
                        hit(v[order[q % 8]], b0 + q * 0.5, (0.22 + 0.2 * e) * (1 if q % 2 == 0 else 0.82), 1.9)
                    q += 1
            for off, step in ((1.5, 1), (2.5, -1)) if self.feel == "felt" else ((1.5, 1), (3, -1)):  # and an answer
                if L > off + 0.9 and e > 0.24 and self.endb - (b0 + off) > 1:
                    near = sorted(pool, key=lambda p: abs(p - top - step * 3))
                    hit(next((p for p in near if p != top), top), b0 + off, soft + 0.04, min(ring, 2.4))

    # ---- arpeggio, bass, drums
    def arps(self):
        if self.feel == "felt":
            return
        x = self.b["arp"]
        pat = self.s.get("arp", [0, 2, 1, 3, 2, 4, 1, 3] if self.feel == "pulse" else [0, 3, 2, 4, 1, 3, 2, 5])
        q = 0
        while q * 0.25 < self.endb - 1.05:
            b = q * 0.25
            e = self.e(b)
            half = q % 2 == 0
            g = np.clip((e - 0.22) / 0.4, 0, 1) if half else np.clip((e - 0.62) / 0.3, 0, 1) * 0.6
            if g > 0.02:
                v = self.v[self.at(b)]
                full = v + [v[1] + 12, v[2] + 12]
                m = full[pat[(q // 2 if e < 0.62 else q) % len(pat)] % 6] + (12 if self.feel == "drive" else 0)
                acc = 1 if q % 4 == 0 else 0.72 if half else 0.5
                x.add(
                    pluck(m, int(np.clip(e, 0, 1) * 8)),
                    b * self.beat,
                    0.075 * g * acc * self.r.uniform(0.88, 1.08),
                    0.5 * np.sin(q * 1.9),
                )
            q += 1
        d = int(0.75 * self.beat * SR)
        y = x.x.copy()
        for k in range(1, 5):
            z = np.roll(x.x[::-1] if k % 2 else x.x, d * k, 1)
            z[:, : d * k] = 0
            y += filt(z, "low", 3600 - 500 * k) * 0.42**k
        x.x = y

    def bass(self):
        x = self.b["bass"]
        prev = 38
        for i, (b0, c) in enumerate(self.ch):
            last = i == len(self.ch) - 1
            b1 = self.ch[i + 1][0] if not last else DUR / self.beat
            e = self.e(b0 + 0.1)
            if e < 0.2 and not last:
                continue
            m = min(
                (p for p in range(31, 46) if p % 12 == c["bass"]), key=lambda p: abs(p - prev) + (4 if p < 33 else 0)
            )
            prev = m
            f = hz(m)
            g = (0.13 + 0.13 * min(1, e)) * (1.1 if last else 1)

            def note(b, L, v=1.0, rel=0.16):
                t = tt(L * self.beat + rel)
                n = len(t)
                s = np.sin(TAU * f * t) + 0.3 * np.sin(TAU * 2 * f * t + 0.4) + 0.11 * np.sin(TAU * 3 * f * t)
                a = np.minimum(1, t / 0.018) * np.clip((L * self.beat + rel - t) / rel, 0, 1)
                x.add(
                    (np.tanh(s * 0.9) * a * (np.exp(-np.maximum(0, t - 0.9) / 2.4) if last else 1)).astype(F),
                    b * self.beat,
                    g * v,
                )

            if self.feel == "drive" and e > 0.5 and not last:
                q = 0
                while b0 + q * 0.5 < min(b1, self.endb - 1) - 0.01:
                    if q % 2 or q == 0:
                        note(b0 + q * 0.5, 0.4, 0.95 if q else 1.05, 0.06)
                    q += 1
            elif self.feel == "pulse" and e > 0.55 and not last:
                q = 0
                while b0 + q < b1 - 0.2:
                    note(b0 + q, min(1.7, b1 - b0 - q), 1, 0.12)
                    q += 2
            else:
                note(b0, min(b1 - b0, 9) - (0.15 if not last else 0.3), 1, 0.3 if not last else 0.6)

    def drums(self):
        x = self.b["drum"]
        stop = self.endb - (1.6 if self.feel == "pulse" else 1)
        q = 0
        ok = lambda b: all(not (h0 - 0.05 <= b < h1) for h0, h1, _ in self.hushes)
        while q * 0.25 < stop:
            b, t, e = q * 0.25, q * 0.25 * self.beat, self.e(q * 0.25)
            on, off = q % 4 == 0, q % 4 == 2
            n = q // 4
            q += 1
            if not ok(b):
                continue
            lvl = lambda a, z: float(np.clip((e - a) / (z - a), 0, 1))
            if on and (self.feel == "drive" or n % 2 == 0):
                g = lvl(0.42, 0.72) if self.feel != "felt" else lvl(0.62, 0.95) * 0.55
                if g > 0.03:
                    x.add(kick(), t, 0.34 * g)
                    self.kicks.append((t, g))
            if on and n % 2 == 1 and self.feel != "felt":
                g = lvl(0.58, 0.85)
                g > 0.03 and x.add(tok(), t, 0.045 * g, 0.12)
            if self.feel == "pulse" and off and n % 4 == 3:
                g = lvl(0.6, 0.85)
                g > 0.03 and (x.add(kick(), t, 0.15 * g), self.kicks.append((t, g * 0.4)))
            if self.feel != "felt":
                g = lvl(0.5, 0.8) * (1 if off else 0.42 if on else 0.3 * lvl(0.7, 1))
                g > 0.02 and x.add(
                    hat(q, d=0.034 if off else 0.016), t, 0.05 * g * self.r.uniform(0.8, 1.1), 0.28 if q % 3 else -0.22
                )

    # ---- what happens on screen
    def cues(self):
        x, fx, dr, B, L = self.b["dot"], self.b["fx"], self.b["drum"], self.beat, self.lead

        def note(b, n, v=0.8, base=72, kind=None, pan=None):
            t = b * B
            x.add(mallet(self.tone(b, n, base), kind or L), t, 0.13 * v, self.pan(t) if pan is None else pan)

        for c in self.d["cues"]:
            k, b0 = c[0], c[1]
            b1 = c[2] if len(c) > 2 and not isinstance(c[2], dict) else None
            o = c[-1] if isinstance(c[-1], dict) else {}
            v, t0 = o.get("v", 0.8), b0 * B
            t1 = b1 * B if b1 is not None else None
            n = o.get("n", 0)
            if k == "land":
                dr.add(thud(), t0, 0.16 * v)
                note(b0, n, v)
            elif k == "note":
                note(b0, n, v, o.get("base", 72), o.get("kind"))
            elif k == "thud":
                dr.add(thud(f=o.get("f", 62)), t0, 0.22 * v)
            elif k == "boom":
                t = tt(2.6)
                f = 34 + 40 * np.exp(-t / 0.16)
                dr.add(
                    (
                        np.tanh(1.5 * np.sin(TAU * np.cumsum(f) / SR)) * np.exp(-t / 0.62) * fade(len(t), 0.004, 0.4)
                    ).astype(F),
                    t0,
                    0.42 * v,
                )
            elif k == "tick":
                fx.add(tick(n), t0, 0.15 * v, self.pan(t0))
            elif k in ("ticks", "run"):  # many small ones. pow above 1 speeds up, below 1 slows down
                m, p = o.get("count", 8), 1 / o.get("pow", 1)
                for i in range(m):
                    u = i / max(1, m - 1)
                    b = b0 + (b1 - b0) * u**p
                    t = b * B
                    a = v * (o.get("from", 1) * (1 - u) + o.get("to", 1) * u)
                    if k == "ticks":
                        fx.add(
                            tick(i),
                            t + self.r.normal(0, o.get("loose", 0)),
                            0.12 * a,
                            self.r.uniform(-0.5, 0.5) if o.get("wide") else self.pan(t),
                        )
                    else:
                        note(
                            b,
                            int(round(o.get("n0", 0) + (o.get("n1", 7) - o.get("n0", 0)) * u)),
                            a,
                            o.get("base", 72),
                            o.get("kind"),
                            self.r.uniform(-0.5, 0.5) if o.get("wide") else None,
                        )
            elif k == "shimmer":  # lights coming on, all over
                m = o.get("count", 24)
                for i in range(m):
                    b = b0 + (b1 - b0) * ((i + self.r.random() * 0.8) / m) ** 0.85
                    note(
                        b,
                        int(self.r.integers(3, 11)),
                        v * self.r.uniform(0.25, 0.7),
                        72,
                        "glass",
                        self.r.uniform(-0.75, 0.75),
                    )
            elif k == "whoosh":
                d = t1 - t0
                f0, f1 = o.get("f", (380, 1500))
                pk = o.get("peak", 0.6)
                s = noise_sweep(
                    d,
                    f0,
                    f1,
                    lambda u: np.where(
                        u < pk,
                        np.sin(np.pi / 2 * u / pk) ** 2,
                        np.cos(np.pi / 2 * np.clip((u - pk) / (1 - pk), 0, 1)) ** 2,
                    ),
                    int(b0 * 10),
                )
                fx.add(s, t0, 0.13 * v, self.pan((t0 + t1) / 2))
            elif k == "swell":
                s = noise_sweep(
                    t1 - t0 + 0.05,
                    *o.get("f", (260, 2600)),
                    lambda u: np.clip(u / 0.985, 0, 1) ** 2.4 * np.clip((1 - u) / 0.015, 0, 1),
                    int(b0 * 7),
                )
                fx.add(s, t0, 0.16 * v)
            elif k == "fall":
                d = t1 - t0
                t = tt(d + 0.3)
                f = 44 + 120 * (1 - np.clip(t / d, 0, 1)) ** 2.2
                dr.add(
                    (
                        np.sin(TAU * np.cumsum(f) / SR) * np.clip(t / 0.05, 0, 1) * np.clip((d + 0.3 - t) / 0.5, 0, 1)
                    ).astype(F),
                    t0,
                    0.16 * v,
                )
            elif k == "scribble":  # pencil on paper: strokes, each a short breath of band-passed noise
                d = t1 - t0
                m = int(d * o.get("rate", 6))
                z = np.zeros(int((d + 0.3) * SR), F)
                for i in range(m):
                    w = int(self.r.uniform(0.07, 0.16) * SR)
                    j = int((i + self.r.random() * 0.5) / m * d * SR)
                    g = np.hanning(w).astype(F) * self.r.uniform(0.4, 1)
                    z[j : j + w] += (self.r.normal(0, 1, w).astype(F) * g)[: max(0, len(z) - j)]
                fx.add(filt(filt(z, "band", (1500, 5200), 1), "low", 5200), t0, 0.1 * v, self.pan((t0 + t1) / 2))
            elif k == "string":
                fx.add(string(o.get("m", 45)), t0, 0.17 * v, self.pan(t0))
            elif k != "hush":
                raise SystemExit(f"unknown cue {k} in {self.d['id']}")
        # the close: three notes, the last one as the dot becomes the full stop
        up = [7, 12, 15 if self.minor else 16]
        base = next(p for p in range(67, 79) if p % 12 == self.tonic) - (
            12 if next(p for p in range(67, 79) if p % 12 == self.tonic) > 74 else 0
        )
        for i, (dt, g) in enumerate(((0.38, 0.62), (0.72, 0.7), (1.04, 1.0))):
            t = self.end + dt
            x.add(mallet(base + up[i], "glass", 2.6 if i == 2 else 1.6), t, 0.13 * g, (-0.25, 0.2, 0)[i])
            self.b["piano"].add(piano(base + up[i], 5 if i == 2 else 4, 14), t + 0.004, 0.8)

    # ---- mix
    def render(self):
        for f in (self.pad, self.keys, self.arps, self.bass, self.drums, self.cues):
            f()
        b = {k: v.x for k, v in self.b.items()}
        n = N + TAIL
        t = np.arange(n) / SR
        duck = np.ones(n, F)
        for k, g in self.kicks:
            i = int(k * SR)
            w = min(n - i, int(0.5 * SR))
            duck[i : i + w] = np.minimum(
                duck[i : i + w],
                1
                - (0.42 if self.feel == "drive" else 0.26)
                * g
                * np.exp(-np.arange(w) / SR / 0.13).astype(F)
                * np.minimum(1, np.arange(w) / SR / 0.006).astype(F),
            )
        b["pad"] *= duck
        b["bass"] *= duck**1.6
        b["arp"] *= duck**0.6
        hush = np.ones(n)
        for h0, h1, v in self.hushes:
            hush *= 1 - v * np.clip((t - h0 * self.beat + 0.03) / 0.06, 0, 1) * (
                1 - np.clip((t - h1 * self.beat + 0.02) / 0.05, 0, 1)
            )
        hush = uniform_filter1d(hush, int(0.02 * SR)).astype(F)
        for k in ("pad", "piano", "arp", "bass"):
            b[k] *= hush
        arc = np.interp(t / self.beat, [q[0] for q in self.en], [q[1] for q in self.en])
        arc = uniform_filter1d(10 ** ((-8.5 + 8.5 * np.clip(arc, 0, 1) ** 0.7) / 20), int(0.25 * SR)).astype(F)
        for k, g in (("pad", 1.6), ("piano", 0.5), ("arp", 1.5), ("bass", 0.85)):
            b[k] *= arc * g
        for k, g in (("drum", 1.25), ("dot", 1.35), ("fx", 1.5)):
            b[k] *= g
        b["piano"] = filt(b["piano"], "low", 5200, 1)
        send = 0.34 * b["pad"] + 0.42 * b["piano"] + 0.4 * b["arp"] + 0.55 * b["dot"] + 0.5 * b["fx"] + 0.07 * b["drum"]
        ir = reverb_ir(2.7 if self.feel == "felt" else 2.2)
        wet = np.stack([fftconvolve(filt(send[c], "high", 190), ir[c])[:n] for c in (0, 1)]).astype(F)
        wet = np.concatenate([np.zeros((2, int(0.014 * SR)), F), wet], 1)[:, :n]
        mix = b["pad"] + b["piano"] + b["arp"] + b["bass"] + b["drum"] + b["dot"] + b["fx"] + 0.5 * wet
        return master(mix[:, :N], self.s.get("lufs", -15.5 if self.feel == "felt" else -14.5), b)


def master(x, lufs, stems=None):
    x = sosfiltfilt(butter(2, 27, "high", fs=SR, output="sos"), x, axis=-1)
    x = x + 0.5 * filt(x, "high", 2600, 1)  # a little air on top
    lvl = np.sqrt(uniform_filter1d((x**2).mean(0), int(0.09 * SR)) + 1e-12)
    ref = np.percentile(lvl, 82)
    x = x * (np.maximum(lvl / ref, 1) ** -0.35)  # gentle glue
    t = np.arange(x.shape[1]) / SR
    x = (
        x
        * np.clip(t / 0.03, 0, 1)
        * np.where(t > DUR - 1.1, 0.5 + 0.5 * np.cos(np.pi * np.clip((t - DUR + 1.1) / 1.08, 0, 1)), 1)
    )
    meter = pyln.Meter(SR)
    x = x / np.percentile(np.abs(x), 99.9) * 0.5
    x = np.tanh(x * 1.15) / 1.15
    for _ in range(3):
        x = x * 10 ** ((lufs - meter.integrated_loudness(x.T)) / 20)
        x = limit(x, 10 ** (-1.6 / 20))
    return x, stems


def limit(x, ceil):
    pk = np.abs(resample_poly(x, 4, 1, axis=1)).max(0).reshape(-1, 4).max(1)[: x.shape[1]]
    g = np.minimum(1, ceil / np.maximum(pk, 1e-9))
    w = int(0.006 * SR)
    g = minimum_filter1d(g, 2 * w + 1)
    return x * uniform_filter1d(g, w)


if __name__ == "__main__":
    src, dst = sys.argv[1:3]
    d = json.load(open(src))
    x, stems = Score(d).render()
    os.makedirs(os.path.dirname(dst) or ".", exist_ok=True)
    sf.write(dst, x.T, SR, subtype="PCM_24")
    tp = 20 * np.log10(np.abs(resample_poly(x, 4, 1, axis=1)).max())
    lv = "  ".join(
        f"{k} {20 * np.log10(np.sqrt((v[:, :N] ** 2).mean()) + 1e-9):.0f}" for k, v in stems.items() if k != "air"
    )
    print(
        f"{d['id']:28} {pyln.Meter(SR).integrated_loudness(x.T):6.1f} LUFS  {tp:5.1f} dBTP  {x.shape[1] / SR:.2f}s  | {lv}"
    )
