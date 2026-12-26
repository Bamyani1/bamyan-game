"""Shared synthesis helpers. 44.1 kHz float64 numpy arrays, mono (n,) or stereo (n,2)."""
import subprocess, json, os, shutil
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve, sosfiltfilt

SR = 44100
FF = shutil.which('ffmpeg') or '/opt/homebrew/bin/ffmpeg'
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public/assets/audio')
WORK = os.path.join(ROOT, 'tools/audio/build'); os.makedirs(WORK, exist_ok=True)
PAD = 0.12  # wrapped audio before and after a loop, so codec delay can never reach the seam


def n(sec): return int(round(sec * SR))
def t_(sec): return np.arange(n(sec)) / SR
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


def loopfilt(x, kind, f, order=2):
    """Filter a periodic signal without breaking its seam."""
    k = min(len(x), n(1.0)); y = np.concatenate([x[-k:], x])
    return filt(y, kind, f, order)[k:]


def reson(x, f, t60, g=1.0):
    """Two-pole resonator with unit-ish peak gain."""
    r = 10 ** (-3 / (t60 * SR)); w = 2 * np.pi * f / SR
    return lfilter([g * (1 - r * r) * 0.5, 0, -g * (1 - r * r) * 0.5], [1, -2 * r * np.cos(w), r * r], x)


def modal(sec, modes, rng=None):
    """Sum of decaying sines: (freq, t60, amp)."""
    t = t_(sec); y = np.zeros(len(t))
    for f, d, a in modes:
        p = 0 if rng is None else rng.uniform(0, 0.6)
        y += a * np.sin(2 * np.pi * f * t + p) * 10 ** (-3 * t / d)
    return y


def fade(x, a=0.002, b=0.01):
    x = x.copy(); i, j = max(1, n(a)), max(1, n(b)); w = np.sin(np.linspace(0, np.pi / 2, i)) ** 2; v = np.cos(np.linspace(0, np.pi / 2, j)) ** 2
    if x.ndim == 2: w = w[:, None]; v = v[:, None]
    x[:i] *= w; x[-j:] *= v; return x


def add(buf, x, at, g=1.0, pan=0.0):
    """Mix into a stereo buffer at sample `at`, wrapping round the end (seamless loops)."""
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); L = len(buf); at = int(at) % L; i = 0
    while i < len(x):
        k = min(L - at, len(x) - i); s = x[i:i + k]
        buf[at:at + k, 0] += s * g * l * 1.414; buf[at:at + k, 1] += s * g * r * 1.414; i += k; at = 0


def ir(sec, t60, lo, hi, seed, pre=0.012, early=()):
    g = np.random.default_rng(seed); t = t_(sec); y = g.standard_normal((len(t), 2)) * (10 ** (-3 * t / t60))[:, None]
    y = filt(filt(y, 'low', hi, 1), 'high', lo, 1); y[:n(pre)] = 0; y /= np.sqrt((y ** 2).sum(0).mean())
    for d, a, p in early: y[n(d)] += [a * (1 - p), a * (1 + p)]
    return y


def reverb(x, h, wrap=True):
    """Stereo convolution; the tail is folded back to the start for loops."""
    y = np.stack([fftconvolve(x[:, c], h[:, c]) for c in (0, 1)], 1); L = len(x)
    if not wrap: return y[:L]
    out = y[:L].copy(); rest = y[L:]
    while len(rest): k = min(L, len(rest)); out[:k] += rest[:k]; rest = rest[k:]
    return out


def noise_loop(sec, seed, shape):
    """Periodic noise from a random-phase spectrum. shape(f) gives the amplitude."""
    N = n(sec); g = np.random.default_rng(seed); f = np.fft.rfftfreq(N, 1 / SR); a = shape(np.maximum(f, 1)); a[0] = 0
    y = np.fft.irfft(a * np.exp(2j * np.pi * g.random(len(f))), N); return y / np.sqrt((y ** 2).mean())


def slow(sec, seed, fmax, lo=0.0, hi=1.0, power=1.0):
    """Periodic slow random curve between lo and hi."""
    N = n(sec); g = np.random.default_rng(seed); t = np.arange(N) / N; k = max(2, int(sec * fmax)); y = np.zeros(N)
    for i in range(1, k + 1): y += g.standard_normal() / np.sqrt(i) * np.sin(2 * np.pi * (i * t + g.random()))
    y = (y - y.min()) / (y.max() - y.min()); return lo + (hi - lo) * y ** power


def lufs(x):
    """BS.1770 integrated loudness, with a 400 ms floor for short sounds."""
    if x.ndim == 1: x = np.stack([x, x], 1) * 0.7071
    from math import tan, pi
    def sh(f0, G, Q):
        K = tan(pi * f0 / SR); V = 10 ** (G / 20); Vb = V ** 0.4996667741545416; a0 = 1 + K / Q + K * K
        return [(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    b, a = sh(1681.974450955533, 3.999843853973347, 0.7071752369554196); y = lfilter(b, a, x, axis=0)
    K = tan(pi * 38.13547087602444 / SR); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K; y = lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)
    W = n(0.4); H = n(0.1)
    if len(y) < W: y = np.concatenate([y, np.zeros((W - len(y), 2))])
    p = np.concatenate([[0], np.cumsum((y ** 2).sum(1))]); s = np.arange(0, len(y) - W + 1, H); m = (p[s + W] - p[s]) / W; l = -0.691 + 10 * np.log10(m + 1e-12)
    k = l > -70
    if not k.any(): return -70.0
    k &= l > -0.691 + 10 * np.log10(m[k].mean()) - 10; return float(-0.691 + 10 * np.log10(m[k].mean()))


def level(x, target, ceil=-1.5):
    """Match loudness; a soft knee holds the peak below `ceil` dBFS."""
    c = db(ceil)
    for _ in range(4):
        x = x * db(target - lufs(x)); a = np.abs(x); k = 0.6 * c; over = a > k
        x = np.where(over, np.sign(x) * (k + (c - k) * np.tanh((a - k) / (c - k))), x)
    return x


INDEX = {}


def dull(x):
    """True when the ear loses nothing above 10.5 kHz: 36 dB under the rest, weighed as it hears (curve A), in all but the brightest twentieth."""
    x = x if x.ndim == 1 else x.mean(1); N = 2048; k = max(1, len(x) // N); q = np.fft.rfftfreq(N, 1 / SR); f = np.maximum(q, 1) ** 2
    ear = (12194 ** 2 * f * f / ((f + 20.6 ** 2) * np.sqrt((f + 107.7 ** 2) * (f + 737.9 ** 2)) * (f + 12194 ** 2))) ** 2
    P = np.abs(np.fft.rfft(np.pad(x, (0, max(0, N * k - len(x))))[:N * k].reshape(k, N) * np.hanning(N), axis=1)) ** 2 * ear; t = P.sum(1); w = t > t.max() * 1e-3
    return bool(w.any()) and np.percentile(P[w][:, q > 10500].sum(1) / t[w], 95) < 10 ** -3.6


def write_index(man):
    """manifest.json, one sound on each line, so that two branches can both change it."""
    with open(OUT + '/manifest.json', 'w') as f: f.write('{\n' + ',\n'.join(json.dumps(k) + ':' + json.dumps(man[k], separators=(',', ':')) for k in sorted(man)) + '\n}\n')


def save(name, x, loop=False, rate=None, kbps=None, coder='twoloop', **meta):
    """Encode to AAC. Loops get PAD seconds of wrapped audio on both ends."""
    os.makedirs(OUT, exist_ok=True); ch = 1 if x.ndim == 1 else 2; L = len(x)
    if dull(x): meta['half'] = 1
    if loop: p = n(PAD); idx = np.arange(-p, L + p) % L; x = x[idx]; meta.update(loop=[PAD, round(L / SR, 6)])
    kbps = kbps or (56 if ch == 1 else 112); assert np.isfinite(x).all(), name; raw = np.clip(x, -1, 1).astype('<f4').tobytes(); f = f'{OUT}/{name}.m4a'
    cmd = [FF, '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'aac', '-aac_coder', coder, '-b:a', f'{kbps}k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f + '.tmp']
    subprocess.run(cmd, input=raw, check=True); os.replace(f + '.tmp', f); INDEX[name] = meta
    p = f'{WORK}/index_parts.json'; d = json.load(open(p)) if os.path.exists(p) else {}; d[name] = meta; json.dump(d, open(p, 'w'), indent=0)
    print(f'{name:22s} {L / SR:7.2f}s peak {20 * np.log10(np.abs(x).max() + 1e-9):6.1f} dB  {lufs(x):6.1f} LUFS  {os.path.getsize(f) / 1024:6.0f} kB', flush=True)
