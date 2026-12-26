"""Sounds of the test fight (src/audio/close.ts, fresh.ts): his own rifle in parts, his hands on it, hits, boots, body, radio, brakes. New names only; nothing here replaces a file.
Usage: python own.py <folder for the recordings> [names]. Missing recordings are fetched (real_sources.json, own_sources.json)."""
import sys, os, json, subprocess, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); DIR = sys.argv[1]; WANT = sys.argv[2:]; os.makedirs(DIR, exist_ok=True); sys.path.insert(0, HERE)
ALLSRC = {**json.load(open(HERE + '/real_sources.json')), **json.load(open(HERE + '/own_sources.json'))}; json.dump(ALLSRC, open(DIR + '/info.json', 'w'), indent=1, ensure_ascii=False)


def fetch(k):
    v = ALLSRC[k]; w = f'{DIR}/{k}.wav'
    if os.path.exists(w): return
    assert v['licence'].startswith(('CC0', 'Public Domain')), (k, v['licence']); u = v.get('url') or f'https://archive.org/download/{v["item"]}/{urllib.parse.quote(v["file"])}'; b = f'{DIR}/{k}.bin'
    open(b, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'game-audio-fetch/1.0'}), timeout=200).read())
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', b, '-t', '180', '-ar', '44100', '-c:a', 'pcm_f32le', w], check=True); os.remove(b)


sys.argv = [sys.argv[0], DIR]
import layers as L
from layers import *
from scipy.signal import lfilter
_rd = real.rd
def _get(key, *a, **k): fetch(key); return _rd(key, *a, **k)
real.rd = L.rd = _get
STEREO = {}
_ons = L.onsets
def onsets(*a, **k): return [t * n(.002) / (.002 * SR) for t in _ons(*a, **k)]  # layers.onsets counts blocks of 88 samples as 2 ms: 2 ms late after one second, 29 ms after thirteen


def two(key):
    if key not in STEREO: STEREO[key] = _get(key, ch=2)
    return STEREO[key]


def kw(x):
    from math import tan, pi
    def sh(f0, G, Q):
        K = tan(pi * f0 / SR); V = 10 ** (G / 20); Vb = V ** 0.4996667741545416; a0 = 1 + K / Q + K * K
        return [(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    b, a = sh(1681.974450955533, 3.999843853973347, 0.7071752369554196); y = lfilter(b, a, x, axis=0); K = tan(pi * 38.13547087602444 / SR); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K
    return lfilter([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0], y, axis=0)


def tenth(x):
    """Loudest tenth of a second, LUFS."""
    x = x if x.ndim == 2 else np.stack([x, x], 1); x = np.pad(x, ((0, max(0, n(.1) + 1 - len(x))), (0, 0))); c = np.cumsum(np.r_[0, (kw(x) ** 2).sum(1)]); w = n(.1); return -.691 + 10 * np.log10((c[w:] - c[:-w]).max() / w + 1e-12)


def shares(x):
    m = x.mean(1) if x.ndim == 2 else x; F = np.abs(np.fft.rfft(m, max(len(m), 16384))) ** 2; f = np.fft.rfftfreq(max(len(m), 16384), 1 / SR); t = F[f >= 20].sum(); return [round(100 * F[(f >= a) & (f < b)].sum() / t) for a, b in ((20, 200), (120, 250), (2000, 22050))]


def wide(y, pan=0.0, g=1.0): a = (pan + 1) * np.pi / 4; return np.stack([y * np.cos(a), y * np.sin(a)], 1) * 1.414 * g
def piece(key, at, sec, lo, hi, rate=1.0, g=1.0, a=.001, b=None, lead=.004):
    """bit() with both ears kept."""
    x = two(key); s = n(at - lead); m = n(sec * rate) + n(.05); y = x[max(0, s):s + m]; y = np.pad(y, ((max(0, -s), max(0, m - len(y))), (0, 0))); y = band(y, lo, min(hi, 20000))
    if rate != 1: f = Fraction(1 / rate).limit_denominator(60); y = resample_poly(y, f.numerator, f.denominator, axis=0)
    y = y[:n(sec)]; w = n(.05); r = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(w) / w, 'same').max()) + 1e-9; return fade(y / r * g * .1, a, b if b else sec * .6)


def lay(sec, *parts):
    o = np.zeros((n(sec), 2))
    for t, y in parts: y = y if y.ndim == 2 else wide(y); a = n(t); m = min(len(y), len(o) - a); o[a:a + m] += y[:m]
    return o


def press(x, target, ceil):
    """To one loudness in its loudest tenth, the peaks bent under `ceil` dB."""
    c = db(ceil); k = .45 * c; f = lambda g: (lambda y, a: np.where(a > k, np.sign(y) * (k + (c - k) * np.tanh((a - k) / (c - k))), y))(x * g, np.abs(x * g)); lo, hi = -40.0, 60.0
    for _ in range(18):
        m = (lo + hi) / 2
        if tenth(f(db(m))) < target: lo = m
        else: hi = m
    return f(db(lo))


def put(name, takes, lu, keys, ceil=-1.0, kbps=None, gap=.03):
    """Each take at the same loudness in its loudest tenth of a second, one behind the other."""
    takes = [press(t, lu, ceil) for t in takes]; P = n(.012); W = max(len(t) for t in takes) + n(gap) + P; o = np.zeros((W * len(takes) + n(.03), *takes[0].shape[1:]))
    for i, t in enumerate(takes): o[i * W + P:i * W + P + len(t)] = t
    q = [tenth(t) for t in takes]; print(f'   {len(takes)} takes, loudest tenth {min(q):.1f}..{max(q):.1f} LUFS, <200/120-250/>2k % {np.mean([shares(t) for t in takes], 0).round()}', f'like {np.mean([np.corrcoef(t.T)[0, 1] for t in takes]):.2f}' if takes[0].ndim == 2 else '')
    save(name, o, slot=round(W / SR, 6), takes=len(takes), kbps=kbps); use(name, *keys)


# ---------- his rifle: ten shots, each heard by three pairs of microphones at once ----------
SETS = [('g_C_28', 'g_C_42'), ('g_C_25', 'g_C_39')]
def shots10(): return [(a, b, t, u) for a, b in SETS for t, u in zip(onsets(a), onsets(b))]


def die(y, t): return y * np.exp(-np.arange(len(y)) / SR / t)  # a blow, not a hum: in a burst the low part is gone before the next round
def squash(y, k, most=14):
    """Brings what follows the crack nearer to it: the crack alone lasts a thousandth of a second."""
    w = n(.004); e = np.sqrt(np.convolve((y ** 2).mean(1) if y.ndim == 2 else y ** 2, np.ones(w) / w, 'same')) + 1e-9; g = np.minimum((e / e.max()) ** -k, db(most)); g = np.convolve(g, np.ones(w) / w, 'same'); y = y * (g[:, None] if y.ndim == 2 else g)
    w = n(.05); return y / np.sqrt(np.convolve((y ** 2).mean(1) if y.ndim == 2 else y ** 2, np.ones(w) / w, 'same').max()) * .1
def split(o, low=.48, top=.34):
    """The same part below 235 Hz and above 2 kHz in every take."""
    f = lambda k, at: sosfiltfilt(butter(2, at, k, fs=SR, output='sos'), o, axis=0); lo, hi = f('low', 235), f('high', 2000); mid = o - lo - hi; e = lambda y: (y ** 2).sum() + 1e-12; m = e(mid) / (1 - low - top)
    return mid + lo * np.sqrt(low * m / e(lo)) + hi * np.sqrt(top * m / e(hi))
def own_ak():
    T = []; ex = onsets('ex10')[1:]
    for i, (a, b, t, u) in enumerate(shots10()):
        r = (1, .985, 1.012, .995, 1.02, .975, 1.005, .99, 1.015, .98)[i]
        T.append(lay(.3, (0, squash(piece(a, t, .12, 1800, 18000, r, 1, a=.0004, b=.09), .55) * 1.0), (0, squash(piece(a, t, .26, 260, 9000, r, .9, a=.0006, b=.18), .45) * .9), (0, squash(piece(b, u, .2, 300, 5000, .92 * r, .3, b=.15), .4) * .35), (.006, wide(die(squash(bit(a, t, .24, 100, 300, .85 * r, .9, a=.001, b=.14), .3) * .9, .06))), (.007, wide(die(bit('ex10', ex[i % len(ex)], .24, 105, 230, 1.4 * r, 1.25, a=.0015, b=.14), .055)))))
    T = [split(t) for t in T]
    put('own_ak', T, -8.5, ['g_C_28', 'g_C_42', 'g_C_25', 'g_C_39', 'ex10'], ceil=-3, kbps=192)
def foe_ak():
    """The same shots for the men on the other side: one ear, the crack and a hard middle, nothing of the blow that only he feels."""
    T = [stack((0, squash(bit(a, t, .1, 1500, 15000, r, 1, a=.0004, b=.08), .5) * .8), (0, die(squash(bit(b, u, .3, 130, 7000, r, 1, a=.0006, b=.22), .5), .09))) for (a, b, t, u), r in zip(shots10(), (1, .97, 1.02, .985, 1.03, .96, 1.01, .99, 1.025, .975))]
    put('foe_ak', T, -12, ['g_C_28', 'g_C_42', 'g_C_25', 'g_C_39'], ceil=-2, kbps=96)
def own_ak_work():
    """The bolt beside his cheek: back, and home again."""
    B = [('g_C_0', .31), ('g_C_12', .21), ('g_C_0', 1.25), ('g_C_12', .89)]; F = [('g_C_1', .35), ('g_C_13', .16), ('g_C_1', .96), ('g_C_14', .56)]
    put('own_ak_work', [lay(.17, (.0, wide(bit(*B[i % 4], .06, 700, 15000, r, .8, a=.0006, b=.045), .35)), (.042 + .003 * (i % 3), wide(bit(*F[(i * 3) % 4], .09, 500, 15000, r * .97, 1, a=.0006, b=.07), .2))) for i, r in enumerate((1, 1.04, .97, 1.07, .94, 1.02))], -18, ['g_C_0', 'g_C_1', 'g_C_12', 'g_C_13', 'g_C_14'], ceil=-3, kbps=112)
def own_ak_tail():
    """What the land gives back: the same rifle from the middle distance and from afar, without its crack, its end held up."""
    T = []
    for k in ('g_C_31', 'g_C_17', 'g_C_37', 'g_C_24', 'g_C_23'):
        t = onsets(k)[0]; y = piece(k, t + .075, 2.3, 110, 5200, 1, 1, a=.03, b=.9); s = np.arange(len(y)) / SR; h = n(.05); e = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(h) / h, 'same')) + 1e-6; goal = e[:n(.2)].max() * 10 ** (-np.minimum(s, 3) * 11 / 20); y = y * np.minimum(goal / e, 12)[:, None]; T.append(fade(y + .4 * y.mean(1, keepdims=True), .03, .8))
    put('own_ak_tail', T, -18, ['g_C_31', 'g_C_17', 'g_C_37', 'g_C_24', 'g_C_23'], ceil=-4, kbps=96)
def own_ak_low():
    """The last rounds: an emptying magazine rings like a tin box."""
    T = []
    for i, (a, b, t, u) in enumerate(shots10()[:5]):
        x = bit(b, u, .2, 200, 6000, 1, 1, a=.001, b=.15); y = sum(reson(x, f * r, d, g) for f, d, g in ((430, .16, 1), (905, .12, .8), (1630, .09, .6)) for r in ((1, .97, 1.03, .985, 1.02)[i],)); T.append(lay(.26, (.004, fade(y / (np.abs(y).max() + 1e-9) * .3, .001, .1)), (.045, wide(bit('g_C_14', (.56, 1.48)[i % 2], .1, 500, 12000, 1.1, .5, b=.07), .25))))
    put('own_ak_low', T, -17, ['g_C_42', 'g_C_39', 'g_C_14'], ceil=-3, kbps=96)


# ---------- Kaka's old rifle: seven shots, each heard by two pairs of microphones at once; slower and deeper than the AK ----------
KAKA = [('g_M_22', 'g_M_21'), ('g_M_20', 'g_M_19')]
def own_kaka():
    T = []; ex = onsets('ex10')[1:]; S = [(a, b, t, u) for a, b in KAKA for t, u in zip(onsets(a), onsets(b))]
    for i, (a, b, t, u) in enumerate(S):
        r = (1, .985, 1.01, .99, 1.015, .98, 1.005)[i]
        T.append(lay(.5, (0, squash(piece(a, t, .12, 1700, 18000, r, 1, a=.0004, b=.09), .5)), (0, squash(piece(a, t, .42, 240, 9000, .94 * r, .95, a=.0006, b=.3), .5)), (0, squash(piece(b, u, .42, 260, 5000, .9 * r, .55, b=.3), .5) * .6), (.007, wide(die(squash(bit(a, t, .4, 95, 300, .78 * r, 1, a=.001, b=.24), .3), .1))), (.008, wide(die(bit('ex10', ex[i % len(ex)], .4, 90, 220, 1.2 * r, 1.4, a=.0015, b=.24), .09)))))
    put('own_kaka', [split(t, .5, .28) for t in T], -8, ['g_M_22', 'g_M_21', 'g_M_20', 'g_M_19', 'ex10'], ceil=-3, kbps=192)
def own_kaka_work():
    """No bolt runs by itself here: the striker, and the butt in his shoulder."""
    P = [p[0] for p in spots('padhits', 1, 14, 4, .4, 70, 5000)]; put('own_kaka_work', [lay(.2, (0, wide(bit('g_M_10', 1.21, .08, 700, 14000, r, .6, a=.0006, b=.05), .2)), (.006, wide(bit('padhits', P[i], .16, 90, 1400, 1.15 * r, 1, a=.001, b=.12), .3))) for i, r in enumerate((1, 1.05, .96, 1.02))], -19, ['g_M_10', 'padhits'], ceil=-3, kbps=96)
def own_kaka_tail():
    T = []
    for k, i in (('g_M_23', 0), ('g_M_25', 0), ('g_M_24', 1), ('g_M_26', 1), ('g_M_25', 2)):
        t = onsets(k)[i]; y = piece(k, t + .08, 2.8, 100, 4600, .96, 1, a=.03, b=1.1); s = np.arange(len(y)) / SR; h = n(.05); e = np.sqrt(np.convolve((y ** 2).mean(1), np.ones(h) / h, 'same')) + 1e-6; goal = e[:n(.2)].max() * 10 ** (-np.minimum(s, 3) * 10 / 20); y = y * np.minimum(goal / e, 12)[:, None]; T.append(fade(y + .4 * y.mean(1, keepdims=True), .03, .9))
    put('own_kaka_tail', T, -17, ['g_M_23', 'g_M_25', 'g_M_24', 'g_M_26'], ceil=-4, kbps=96)
def own_kaka_dry(): put('own_kaka_dry', [lay(.22, (0, wide(bit('g_M_10', 1.21, .15, 150, 15000, r, 1, a=.0008), .15)), (0, wide(bit('g_C_7', .34, .1, 150, 9000, .8 * r, .35, a=.0008), .15))) for r in (1, 1.05, .95)], -22, ['g_M_10', 'g_C_7'], -4, 96)
def own_kaka_bolt():
    """Up and back, the case jumps out, forward and down."""
    put('own_kaka_bolt', [lay(1.0, (0, wide(bit(b, bt, .42, 90, 16000, r, .95, a=.003, b=.15), .3)), (gap, wide(bit(f, ft, .45, 90, 16000, r, 1, a=.003, b=.2), .15)), (gap - .05, wide(rub(2 + 5 * i, .3, .25), .2))) for i, (b, bt, f, ft, r, gap) in enumerate((('g_M_4', .78, 'g_M_6', .7, 1, .46), ('g_M_3', .6, 'g_M_5', .76, 1.02, .48), ('g_M_4', .78, 'g_M_5', .76, .97, .47), ('g_M_3', .6, 'g_M_6', .7, 1.03, .45)))], -19, ['g_M_3', 'g_M_4', 'g_M_5', 'g_M_6', 'clo4'], -3, 96)
def own_kaka_clip(): put('own_kaka_clip', [lay(1.2, (0, wide(bit('g_M_1', t, 1.15, 90, 16000, r, 1, a=.004, b=.2), .1))) for t, r in ((3.2, 1), (5.8, 1), (3.2, .95))], -21, ['g_M_1'], -3, 96)
def own_kaka_draw(): G = GH(4); put('own_kaka_draw', [lay(.85, (0, wide(bit('clo5', t, .55, 130, 10000, g=.85, a=.05, clean=1), .2)), (.1, wide(bit('leath', q, .35, 250, 9000, .95, .55, a=.01, clean=1.1), .3)), (.38, wide(rattle(G[i], .25, .4, .85), .1)), (.4, wide(bit('padhits', p, .2, 80, 1300, 1.1, .8, a=.001, b=.14)))) for i, (t, (q, _), (p, _)) in enumerate(zip((3, 7, 12, 17), spots('leath', 1, 41, 4, .5, 300, 9000, .25), spots('padhits', 1, 14, 4, .4, 70, 5000)))], -23, ['clo5', 'leath', 'gunhand', 'padhits'], -4, 96)
def own_kaka_away(): put('own_kaka_away', [lay(.8, (0, wide(bit('clo5', t, .55, 130, 8500, g=.9, a=.06, clean=1), .25)), (.4, wide(bit('leath', q, .35, 220, 8000, .9, .55, a=.02, clean=1.1), .35)), (.5, wide(bit('padhits', p, .16, 80, 900, 1, .4, a=.002, b=.1), .3))) for t, (q, _), (p, _) in zip((5, 9.5, 15, 18), spots('leath', 1, 41, 8, .5, 300, 9000, .25)[4:], spots('padhits', 1, 14, 4, .4, 70, 5000))], -24, ['clo5', 'leath', 'padhits'], -4, 96)
def own_kaka_raise(): put('own_kaka_raise', [lay(.42, (0, wide(rub(t, .34, .9, lo=200), .15)), (.16, wide(bit('padhits', p, .14, 85, 1000, 1.2, .5, a=.002, b=.1), .3))) for t, (p, _) in zip((4, 9, 14, 19), spots('padhits', 1, 14, 4, .4, 70, 5000))], -26, ['clo4', 'padhits'], -6, 96)


# ---------- his hands on it ----------
def rub(t, sec=.35, g=.5, key='clo4', lo=250): return bit(key, t, sec, lo, 11000, g=g, a=.05, b=sec * .5, clean=1)
def rattle(t, sec=.2, g=.4, r=1.0): return bit('gunhand', t, sec, 350, 12000, r, g, a=.004, b=sec * .6, clean=1.2)
GH = lambda c: [t for t, _ in spots('gunhand', 1, 25, c, .3, 400, 9000)]
def own_ak_dry(): put('own_ak_dry', [lay(.2, (0, wide(bit('g_C_7', .34, .12, 150, 15000, r, 1, a=.0008), .15)), (0, wide(bit('g_C_9', at, .1, 300, 12000, r, .4, a=.0008), .15))) for r, at in ((1, .35), (1.05, .55), (.96, .35), (1.02, .55))], -22, ['g_C_7', 'g_C_9'], -4, 96)
def own_ak_out(): G = GH(4); put('own_ak_out', [lay(.7, (0, wide(bit('g_C_11', .22, .5, 90, 16000, r, 1, a=.004, b=.15), -.1)), (.12, wide(rub(3 + 4 * i, .4), -.3)), (.3, wide(rattle(G[i], .2, .25, r), -.2))) for i, r in enumerate((1, .96, 1.05, 1.02))], -22, ['g_C_11', 'clo4', 'gunhand'], -3, 96)
def own_ak_in(): P = [p[0] for p in spots('padhits', 1, 14, 4, .4, 70, 5000)]; put('own_ak_in', [lay(.6, (0, wide(rub(5 + 4 * i, .25, .3), -.3)), (.02, wide(bit('g_C_10', .2, .5, 90, 16000, r, 1, a=.003, b=.2), -.05)), (.11, wide(bit('padhits', P[i], .16, 90, 1200, 1.2, .5, a=.001, b=.12)))) for i, r in enumerate((1, 1.04, .97, 1.02))], -21, ['g_C_10', 'padhits', 'clo4'], -3, 96)
def own_ak_bolt(): put('own_ak_bolt', [lay(.75, (0, wide(bit(b, bt, .3, 90, 16000, r, .9, a=.003, b=.12), .25)), (gap, wide(bit(f, ft, .35, 90, 16000, r, 1, a=.002, b=.2), .15)), (gap, wide(rub(2 + 5 * i, .3, .25), .2))) for i, (b, bt, f, ft, r, gap) in enumerate((('g_C_12', .2, 'g_C_13', .15, 1, .27), ('g_C_12', .88, 'g_C_1', .34, 1.03, .3), ('g_C_0', .3, 'g_C_13', .15, .98, .25), ('g_C_0', 1.24, 'g_C_1', .95, 1.01, .29)))], -20, ['g_C_0', 'g_C_1', 'g_C_12', 'g_C_13', 'clo4'], -3, 96)
def own_ak_draw(): G = GH(4); put('own_ak_draw', [lay(.75, (0, wide(bit('clo5', t, .5, 150, 11000, g=.8, a=.05, clean=1), .2)), (.1, wide(bit('leath', q, .3, 300, 11000, 1.1, .4, a=.01, clean=1.1), .3)), (.3, wide(rattle(G[i], .3, .8), .1)), (.33, wide(bit('padhits', p, .14, 90, 1500, 1.4, .45, a=.001, b=.1)))) for i, (t, (q, _), (p, _)) in enumerate(zip((2, 6, 11, 16), spots('leath', 1, 41, 4, .5, 300, 9000, .25), spots('padhits', 1, 14, 4, .4, 70, 5000)))], -23, ['clo5', 'leath', 'gunhand', 'padhits'], -4, 96)
def own_ak_away(): G = GH(8)[4:]; put('own_ak_away', [lay(.8, (0, wide(rattle(G[i], .3, .6), .05)), (.12, wide(bit('clo5', t, .55, 150, 9000, g=.8, a=.06, clean=1), .25)), (.45, wide(bit('leath', q, .3, 250, 9000, .95, .45, a=.02, clean=1.1), .35))) for i, (t, (q, _)) in enumerate(zip((4, 8.5, 14, 19), spots('leath', 1, 41, 8, .5, 300, 9000, .25)[4:]))], -24, ['clo5', 'leath', 'gunhand'], -4, 96)
def own_ak_raise(): G = GH(10); put('own_ak_raise', [lay(.38, (0, wide(rub(t, .3, .8), .15)), (.09, wide(rattle(G[i * 2], .14, .45, 1.1), .2)), (.15, wide(bit('padhits', p, .1, 100, 900, 1.5, .3, a=.002, b=.08), .3))) for i, (t, (p, _)) in enumerate(zip((3, 8, 13, 18, 20.5), spots('padhits', 1, 14, 5, .4, 70, 5000)))], -27, ['clo4', 'gunhand', 'padhits'], -6, 96)
def own_ak_rattle(): G = GH(12); C = [t for t, _ in spots('chain1', 1, 50, 8, .5, 1500, 9000, .2)]; put('own_ak_rattle', [lay(.26, (0, wide(rattle(G[i], .2, .8, 1 + .03 * (i % 3)), (-1) ** i * .15)), (.02, wide(bit('chain1', C[i], .14, 1800, 10000, .85, .18, a=.002, b=.1), .3)), (.03, wide(bit('canvas', 3 + 4 * i, .2, 150, 3000, 1.1, .5, a=.02, clean=1), -.2))) for i in range(8)], -28, ['gunhand', 'chain1', 'canvas'], -8, 96)


# ---------- he has hit; the last one is down ----------
def own_hit():
    """Short and dry: a knock with a little wood in it, and an edge on top that a shot does not have."""
    P = [t for t, _ in spots('softpunch', .3, 11, 4, .4, 60, 3000)]; S = [t for t, _ in spots('tapes', .1, 6.5, 4, .4, 100, 8000)]; put('own_hit', [stack((0, bit('softpunch', P[i], .1, 140, 900, 1.6, 1, a=.0008, b=.07)), (0, bit('tapes', S[i], .07, 600, 5000, 1.5, .5, a=.0006, b=.05)), (.001, bit('g_C_6', .355, .05, 1800, 12000, 1.1 + .04 * i, .6, a=.0005, b=.04))) for i in range(4)], -20, ['softpunch', 'tapes', 'g_C_6'], -3, 80)
def own_hit_last():
    """Two knocks, the second deeper and longer: it falls where own_hit stands still."""
    P = [t for t, _ in spots('softpunch', .3, 11, 8, .4, 60, 3000)]; S = [t for t, _ in spots('tapes', .1, 6.5, 4, .4, 100, 8000)]; put('own_hit_last', [stack((0, bit('softpunch', P[i], .1, 150, 900, 1.5, .8, a=.0008, b=.07)), (0, bit('g_C_3', (.352, 1.18)[i % 2], .05, 1500, 12000, 1, .6, a=.0005, b=.04)), (.11, bit('softpunch', P[i + 4], .3, 90, 420, .8, 1.3, a=.001, b=.24)), (.11, bit('g_C_13', (.15, .21)[i % 2], .22, 500, 6000, .7, .55, a=.001, b=.18)), (.11, bit('tapes', S[i], .1, 400, 3000, 1, .4, a=.001, b=.08))) for i in range(4)], -19, ['softpunch', 'tapes', 'g_C_3', 'g_C_13'], -3, 80)


# ---------- boots of soldiers: the shoe, the man's weight, grit or strap after it ----------
def boots(name, parts, lu, heel, sec, grit=None, lo=80, strap=.12):
    H = [t for t, _ in spots('muffled', .5, 21, 12, .25, 45, 2600)]; Q = [t for t, _ in spots('leath', 1, 41, 8, .5, 300, 9000, .25)]; T = []; K = [p[0] for p in parts]; i = 0
    for key, a, b, c in parts:
        for t, free in spots(key, a, b, c, .24, 120, 9000, min(.18, sec * .6)):
            d = min(sec, free - .01); Z = [(0, bit(key, t, d, lo, 13000, .94, 1, a=.002, b=d * .6, lead=.012, clean=1.2)), (0, bit('muffled', H[i % 12], .17, 90, 260, 1.25, heel, a=.002, b=.12, lead=.012)), (.05, bit('leath', Q[i % 8], .16, 500, 9000, 1.1, strap, a=.01, clean=1.1))]
            if grit: Z.append((.025, bit('climb', ROLL[i % 9] + (20 if grit > .2 else 0), .22, 900, 13000, 1.1, grit, a=.015, b=.16)))
            T.append(stack(*Z)); i += 1
    put(name, T, lu, K + ['muffled', 'leath'] + (['climb'] if grit else []), -2, 72)
def foe_run(): boots('foe_run', [('hard1', .5, 14, 7), ('stone', .5, 34.5, 4)], -19, .75, .27, .2, strap=.3)
def foe_run_soft(): boots('foe_run_soft', [('dirtrun', 4.8, 10.3, 5), ('dirtjog', .5, 17, 7)], -19, .8, .27, .32)
def foe_step(): boots('foe_step', [('boots1', .5, 18.5, 10)], -22, .5, .3, .08)
def foe_step_soft(): boots('foe_step_soft', [('dirt1', .5, 24, 8), ('dirt3', .3, 10, 4)], -22, .55, .32, .2)


# ---------- his own body: a hand on the wall, cloth, two boots that land; bags and a clay roof ----------
def own_hand(): A = [t for t, _ in spots('slapsoft', .3, 11.5, 5, .4, 100, 6000)]; put('own_hand', [stack((0, bit('slapsoft', A[i], .14, 90, 4500, .85, 1, a=.001, b=.1)), (.02, bit('climb', ROLL[i] + 20, .24, 800, 12000, 1, .35, a=.02, b=.18))) for i in range(5)], -24, ['slapsoft', 'climb'], -4, 72)
def own_haul(): put('own_haul', [stack((0, bit('clo5', t, .6, 150, 11000, g=.9, a=.06, clean=1)), (.15, bit('canvas', 3 + 6 * i, .35, 120, 5000, 1, .5, a=.05, clean=1)), (.2, bit('leath', q, .3, 300, 9000, 1, .35, a=.02, clean=1.1))) for i, (t, (q, _)) in enumerate(zip((2, 6, 11, 16.5, 20), spots('leath', 1, 41, 5, .5, 300, 9000, .25)))], -25, ['clo5', 'canvas', 'leath'], -4, 72)
def drop2(name, key, a, b, grit, lo=70):
    S = [t for t, _ in spots(key, a, b, 10, .24, 120, 9000, .15)]; H = [t for t, _ in spots('muffled', .5, 21, 10, .25, 45, 2600)]
    put(name, [stack((0, bit(key, S[i], .22, lo, 12000, .85, 1, a=.002, lead=.012, clean=1.1)), (.045 + .01 * (i % 3), bit(key, S[i + 5], .2, lo, 12000, .92, .75, a=.002, lead=.012, clean=1.1)), (0, bit('muffled', H[i], .2, 90, 240, 1.1, 1.0, a=.002, b=.15, lead=.012)), (.05, bit('muffled', H[i + 5], .2, 90, 240, 1.2, .7, a=.002, b=.15, lead=.012)), (.04, rub(3 + 3 * i, .3, .35)), (.06, bit('climb', ROLL[i] + 20, .3, 800, 12000, 1, grit, a=.02, b=.2))) for i in range(5)], -20, [key, 'muffled', 'clo4', 'climb'], -3, 72)
def own_drop(): drop2('own_drop', 'hard1', .5, 14, .25)
def own_drop_soft(): drop2('own_drop_soft', 'dirtjog', .5, 17, .45)
def own_drop_wood(): drop2('own_drop_wood', 'wood3', .5, 25.5, .06, 60)
def own_step_bags(): C = [t for t, _ in spots('canvas', 1, 40, 8, .6, 100, 8000, .25)]; H = [t for t, _ in spots('muffled', .5, 21, 8, .25, 45, 2600)]; put('own_step_bags', [stack((0, bit('canvas', C[i], .3, 120, 6000, .95, .9, a=.004, clean=1)), (0, bit('muffled', H[i], .2, 90, 320, 1, .9, a=.003, lead=.012)), (.04, bit('climb', ROLL[i], .26, 1200, 9000, 1.2, .22, a=.03, b=.2))) for i in range(8)], -24, ['canvas', 'muffled', 'climb'], -3, 72)
def own_step_roof(): S = [t for t, _ in spots('dirt1', .5, 24, 9, .24, 120, 9000, .2)]; H = [t for t, _ in spots('muffled', .5, 21, 9, .25, 45, 2600)]; put('own_step_roof', [stack((0, bit('dirt1', S[i], .26, 120, 7000, 1.05, .8, a=.003, lead=.012, clean=1.2)), (0, bit('muffled', H[i], .28, 95, 210, .95, 1.1, a=.003, b=.22, lead=.012)), (.03, bit('climb', ROLL[i], .24, 900, 12000, 1.1, .3, a=.02, b=.18))) for i in range(9)], -24, ['dirt1', 'muffled', 'climb'], -3, 72)


# ---------- radio, car, lamp ----------
def click(t, r, g=1.0): return bit('metclik', t, .06, 500, 12000, r, g, a=.0005, b=.045)
MC = lambda c: [t for t, _ in spots('metclik', .3, 23, c, .25, 500, 9000, .06)]
def radio_on(): M = MC(6); put('radio_on', [stack((0, click(M[i], 1.1)), (.03, bit('stat', t, .22, 450, 3600, g=.42, a=.004, b=.12)), (.03, bit('stat', t, .05, 900, 3400, g=.5, a=.001, b=.03))) for i, t in enumerate((6.05, 7.4, 9.2))], -21, ['metclik', 'stat'], -4, 72)
def radio_off(): M = MC(6); put('radio_off', [stack((0, bit('stat', t, .1, 450, 3600, g=.4, a=.004, b=.02)), (.085, click(M[i + 3], .92)), (.1, bit('stat', t + .6, .04, 700, 3000, g=.2, a=.001, b=.03))) for i, t in enumerate((6.3, 8.1, 10))], -22, ['metclik', 'stat'], -4, 72)
def car_brake(): put('car_brake', [stack((0, bit('sqbrake', t, 1.2, 350, 7000, r, .8, a=.12, b=.35)), (.0, bit('int2', 8 + 3 * i, 1.2, 90, 1800, .9, .6, a=.1, b=.5)), (1.05, bit('muffled', H, .24, 90, 300, .85, .6, a=.004))) for i, (t, r, (H, _)) in enumerate(zip((11, 12.6, 16), (.95, 1, .9), spots('muffled', .5, 21, 3, .25, 45, 2600)))], -21, ['sqbrake', 'int2', 'muffled'], -3, 72)
def car_handbrake(): put('car_handbrake', [stack((0, bit('hbrake', t, .5, 200, 14000, r, 1, a=.004, b=.2)), (.36, bit('g_M_6', .7, .12, 120, 6000, .8, .35, b=.1))) for t, r in ((11.0, 1), (16.8, 1), (11.0, .93))], -23, ['hbrake', 'g_M_6'], -4, 72)
def lamp_switch(): put('lamp_switch', [stack((0, bit('msw', t, .16, 150, 14000, r, 1, a=.0008)), (.0, bit('g_C_3', .352, .06, 400, 9000, .8, .35, a=.0008))) for t, r in ((1.55, .85), (2.27, .9), (1.55, .95))], -23, ['msw', 'g_C_3'], -4, 72)


if __name__ == '__main__':
    F = {k: f for k, f in list(globals().items()) if callable(f) and getattr(f, '__module__', '') == '__main__' and f.__code__.co_argcount == 0 and (k.startswith(('own_', 'foe_', 'radio_', 'car_', 'lamp_')))}
    for q in WANT or F: F[q]()
    mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update(dsp.INDEX); json.dump(dict(sorted(man.items())), open(mp, 'w'), separators=(',', ':'))
    how = 'cut out, filtered, pitched, faded, put on top of each other, loudness matched'
    for file, mine in (('part1_sound', lambda q: q.startswith('own_kaka')), ('try_sound', lambda q: not q.startswith('own_kaka'))):
        cp = f'{ROOT}/docs/credits/{file}.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; U = {q: ks for q, ks in real.USED.items() if mine(q)}; new = {f'audio/{q}.m4a' for q in U}
        rec = [r for r in old if r['what'] not in new] + [dict(what=f'audio/{q}.m4a', **{a: ALLSRC[k][a] for a in ('title', 'author', 'link', 'licence')}, changes=how) for q, ks in U.items() for k in ks]
        if U: json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)
