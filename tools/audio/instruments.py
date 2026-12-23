"""Physical-model and additive instruments: dambura, zirbaghali, ney, ghaychak, pad."""
import numpy as np
from functools import lru_cache
from scipy.signal import lfilter
from dsp import *


def smooth(x, sig):
    """Gaussian smoothing by FFT (the kernels here are thousands of samples long)."""
    k = int(4 * sig); w = np.exp(-.5 * (np.arange(-k, k + 1) / sig) ** 2); y = fftconvolve(np.pad(x, k, 'edge'), w / w.sum(), 'valid'); return np.clip(y, x.min(), x.max())

# Soundboard and bowl of a mulberry dambura: frequency, ring time, strength
BODY = [(172, .16, 1.0), (247, .12, .7), (365, .10, .85), (512, .075, .6), (740, .055, .55), (1080, .04, .4), (1640, .03, .3), (2550, .02, .22)]


def ks(f, sec, bright, pos, t60, seed, nail=0.5):
    """Karplus-Strong string with a fractional 3rd-order delay, damping filter and pluck-position comb."""
    g = np.random.default_rng(seed); s = 0.18 + 0.32 * (1 - bright); P = SR / f - 1.0; d = int(P) - 1; u = P - d  # u in 1..2
    lag = np.array([-(u - 1) * (u - 2) * (u - 3) / 6, u * (u - 2) * (u - 3) / 2, -u * (u - 1) * (u - 3) / 2, u * (u - 1) * (u - 2) / 6])
    h = np.convolve(lag, [s / 2, 1 - s, s / 2]) * 10 ** (-3 / (f * t60)); a = np.zeros(d + len(h)); a[0] = 1; a[d:d + len(h)] -= h
    N = n(sec); x = np.zeros(N); L = int(SR / f); m = min(L, N)
    w = np.concatenate([np.linspace(0, 1, max(2, int(L * pos))), np.linspace(1, 0, max(2, L - int(L * pos)))])[:m]
    x[:len(w)] += np.diff(np.concatenate([[0], w])) * 6; b = g.standard_normal(m) * nail; x[:m] += filt(b, 'low', 1800 + 5200 * bright, 1)
    c = max(1, int(L * pos)); y = x.copy(); y[c:] -= 0.85 * x[:-c]; return lfilter([1.0], a, y)


@lru_cache(maxsize=None)
def string(midi100, kind, rr):
    """One stroke on one gut string, through the body. kind: d down, u up, m muted, s soft finger."""
    f = hz(midi100 / 100); seed = midi100 * 31 + rr * 7 + ord(kind); g = np.random.default_rng(seed)
    br, nail, t60, sec = dict(d=(.80, .55, 1.9, 2.6), u=(.62, .45, 1.7, 2.4), m=(.30, .7, .07, .22), s=(.38, .16, 2.4, 3.2))[kind]
    t60 *= (110 / f) ** .35; pos = g.uniform(.12, .19) if kind != 's' else g.uniform(.24, .32)
    y = ks(f * 2 ** (g.uniform(-3, 3) / 1200), sec, br, pos, t60, seed, nail) + .7 * ks(f * 2 ** (g.uniform(2, 5) / 1200), sec, br * .9, pos * 1.1, t60 * .8, seed + 1, nail * .6)
    b = sum(reson(y, q, d, a) for q, d, a in BODY); y = .42 * y + 1.5 * b
    k = n(.03); tick = filt(g.standard_normal(k) * np.exp(-np.arange(k) / n(.0035)), 'band', [1400, 6500], 1); y[:k] += tick * nail * np.abs(y).max() * .55
    y = filt(y, 'high', 70, 2); return fade(y / np.abs(y).max(), .0004, .06)


@lru_cache(maxsize=None)
def knock(rr):
    """Fingers on the soundboard."""
    g = np.random.default_rng(900 + rr); k = n(.16); x = np.zeros(k); m = n(.004); x[:m] = g.standard_normal(m) * np.hanning(m)
    y = sum(reson(x, f * g.uniform(.97, 1.03), d * .9, a) for f, d, a in BODY); return fade(y / np.abs(y).max(), .0003, .04)


@lru_cache(maxsize=None)
def scrape(rr):
    """Nail dragged along the string."""
    g = np.random.default_rng(700 + rr); k = n(.32); t = np.arange(k) / k; rate = np.cumsum(180 + 240 * t) / SR; x = g.standard_normal(k) * (.3 + (np.sin(2 * np.pi * rate) > .6)) * np.sin(np.pi * t) ** 1.4
    return filt(x, 'band', [900, 3800], 2) / 3


@lru_cache(maxsize=None)
def drum(kind, rr):
    """Clay goblet drum. D bass, T rim, k light finger, S slap, B large low frame drum."""
    g = np.random.default_rng(ord(kind) * 13 + rr); j = g.uniform(.99, 1.01)
    if kind in 'DB':
        f0, d, sec = (92 * j, .42, .75) if kind == 'D' else (58 * j, .7, 1.1); t = t_(sec); ph = 2 * np.pi * np.cumsum(f0 * (1 + .45 * np.exp(-t / .018))) / SR
        y = np.sin(ph) * 10 ** (-3 * t / d) + .28 * np.sin(ph * 1.593 + .4) * 10 ** (-3 * t / (d * .5)) + .16 * np.sin(ph * 2.135) * 10 ** (-3 * t / (d * .4)); m = n(.02); y[:m] += filt(g.standard_normal(m), 'low', 1500, 1) * np.exp(-np.arange(m) / n(.004)) * .8
    else:
        q = dict(T=(1., .13, .5), k=(1.12, .08, .35), S=(.9, .10, 1.1))[kind]; y = modal(.26, [(395 * q[0] * j, q[1], .7), (628 * q[0] * j, q[1] * .9, .8), (905 * q[0] * j, q[1] * .7, .55), (1340 * q[0], q[1] * .5, .4), (2210 * q[0], q[1] * .35, .25)], g)
        m = n(.05); y[:m] += filt(g.standard_normal(m), 'band', [900, 5200], 1) * np.exp(-np.arange(m) / n(.007)) * q[2] * 1.6
    return fade(y / np.abs(y).max(), .0004, .05)


def claps(rr):
    g = np.random.default_rng(300 + rr); y = np.zeros(n(.25))
    for _ in range(7):
        a = n(g.uniform(0, .022)); k = n(.09); f = g.uniform(900, 1700); y[a:a + k] += filt(g.standard_normal(k), 'band', [f * .75, f * 1.5], 1) * np.exp(-np.arange(k) / n(.011)) * g.uniform(.5, 1)
    return y / np.abs(y).max()


def line(notes, kind, seed=0):
    """Sustained lead. notes: (start s, length s, midi, velocity). Joined notes glide; gaps breathe. Returns (audio, start)."""
    g = np.random.default_rng(seed); t0 = notes[0][0]; T = notes[-1][0] + notes[-1][1] - t0 + .5; N = n(T); p = np.zeros(N); a = np.zeros(N); age = np.zeros(N); prev = 0
    for s, d, m, v in notes:
        i, j = n(s - t0), min(N, n(s - t0 + d)); p[prev:] = m; p[i:] = m; k = j - i; e = np.minimum(1, np.arange(k) / n(.09)) * (.86 + .14 * np.sin(np.pi * np.arange(k) / k)); a[i:j] = np.maximum(a[i:j], v * (.55 + .45 * e)); age[i:j] = np.arange(k) / SR; prev = i
    if kind == 'ney':
        p = smooth(p, n(.022)); a = smooth(a, n(.035)); vib = np.clip((age - .28) / .6, 0, 1) * .16; vf = 5.0; H = [1, .42, .30, .13, .07, .035, .02]; slope = 1.5
    else:
        p = smooth(p, n(.030)); a = smooth(a, n(.028)); vib = np.clip((age - .16) / .4, 0, 1) * .24; vf = 5.7; H = [1 / k ** .85 for k in range(1, 17)]; slope = .7
    t = np.arange(N) / SR; wob = smooth(g.standard_normal(N), n(.12)); wob /= np.abs(wob).max(); p = p + smooth(vib, n(.05)) * np.sin(2 * np.pi * (vf * t + .35 * wob)) + .07 * wob
    f = hz(p); ph = 2 * np.pi * np.cumsum(f) / SR; y = np.zeros(N)
    for k, h in enumerate(H, 1):
        fk = f * k; q = h * np.clip(a, 0, 1) ** (1 + slope * .25 * (k - 1))
        if kind != 'ney': q = q * (.35 + 1.1 * np.exp(-((fk - 470) / 190) ** 2) + .9 * np.exp(-((fk - 1250) / 380) ** 2) + .6 * np.exp(-((fk - 2700) / 700) ** 2))
        y += q * np.sin(k * ph + .7 * k) * (fk < 12000)
    nz = g.standard_normal(N)
    if kind == 'ney':
        br = filt(nz, 'band', [700, 4200], 1) * .10 + filt(nz, 'high', 3500, 1) * .025; y += br * a ** .6 * (1 + .5 * np.sin(ph)); y *= 1 + .06 * np.sin(2 * np.pi * vf * t)
    else: y += filt(nz, 'band', [1500, 5200], 1) * a * .07 * (1 + np.sin(ph)); y *= 1 + .10 * wob
    return fade(y, .01, .05), t0


def pad(chord, sec, seed, bright=.5, att=1.6, rel=2.2):
    """Warm detuned stereo pad with slow movement."""
    g = np.random.default_rng(seed); N = n(sec + rel); t = np.arange(N) / SR; y = np.zeros((N, 2)); env = np.minimum(1, t / att) ** 1.5 * np.minimum(1, (sec + rel - t) / rel) ** 1.5
    for m in chord:
        for v in range(4):
            f = hz(m + g.uniform(-.07, .07)); pn = g.uniform(.15, .85); lf = .8 + .2 * np.sin(2 * np.pi * (g.uniform(.07, .19) * t + g.random())); s = np.zeros(N)
            z = np.exp(2j * np.pi * f * t); w = np.ones(N, complex); q = 1.0  # harmonics by repeated multiplication
            for k in range(1, 9): w *= z; q = q * lf; s += (w * np.exp(1j * g.uniform(0, 6.28))).imag / k ** (2.3 - bright) * q
            y[:, 0] += s * np.cos(pn * np.pi / 2); y[:, 1] += s * np.sin(pn * np.pi / 2)
    return y * env[:, None] / len(chord)
