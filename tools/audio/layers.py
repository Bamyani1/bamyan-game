"""Sounds built from several real recordings on top of each other: body, detail, debris, echo.
Usage: python layers.py <folder with the recordings> [names]   (the folder: see real.py)"""
import sys
NAMES = sys.argv[2:]; sys.argv = [sys.argv[0], sys.argv[1], '-']  # real.py then renders nothing itself
from real import *
import real
from scipy.signal import resample_poly
from fractions import Fraction
USED = real.USED; CACHE = {}


def src(key):
    if key not in CACHE: CACHE[key] = rd(key)
    return CACHE[key]


def onsets(key, lo=60, hi=12000, apart=1.0, up=16, top=16):
    """Where the loud blows of a recording begin, in seconds: sudden, and near the loudest of all."""
    x = band(src(key), lo, hi); h = n(.002); k = len(x) // h; e = 20 * np.log10(np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)) + 1e-7); pk = np.percentile(e, 99.95); out = []
    for i in range(12, k):
        if e[i] > pk - top and e[i] - e[i - 12:i - 2].mean() > up and (not out or i * .002 - out[-1] > apart): out.append(i * .002)
    return out


def bit(key, at, sec, lo=40, hi=15000, rate=1.0, g=1.0, a=.002, b=None, lead=.004, clean=0.0):
    """One piece: cut, filtered, pitched, faded, its loudest 50 ms brought to one level."""
    x = src(key); s = n(at - lead); m = n(sec * rate) + n(.05); y = x[max(0, s):s + m]
    if s < 0: y = np.pad(y, (-s, 0))
    y = band(np.pad(y, (0, max(0, m - len(y)))), lo, min(hi, 20000))
    if clean: y = gate(y, clean, .05)
    if rate != 1: f = Fraction(1 / rate).limit_denominator(60); y = resample_poly(y, f.numerator, f.denominator)
    y = y[:n(sec)]; w = n(.05); r = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9; return fade(y / r * g * .1, a, b if b else sec * .6)


def stack(*parts):
    """(delay in seconds, piece) on top of each other."""
    L = max(n(t) + len(y) for t, y in parts); o = np.zeros(L)
    for t, y in parts: o[n(t):n(t) + len(y)] += y
    return o


def even_takes(takes, spread=.35):
    """Takes keep a third of their natural difference in loudness."""
    r = np.array([np.sqrt(np.convolve(t ** 2, np.ones(n(.05)) / n(.05), 'same').max()) for t in takes]); m = np.exp(np.log(r).mean()); return [t * (m / q) ** (1 - spread) for t, q in zip(takes, r)]


def out(name, takes, lu, keys, ceil=-1.0, kbps=None, gap=.05):
    takes = even_takes(takes); L = max(len(t) for t in takes) + n(gap); o = np.zeros(L * len(takes) + n(.03))
    for i, t in enumerate(takes): o[i * L:i * L + len(t)] = t
    save(name, level(o, lu, ceil), slot=round(L / SR, 6), takes=len(takes), kbps=kbps); use(name, *keys)


# ---------- a held breath ----------
def breath_in(): out('breath_in', [bit('hbr2', a, d, 250, 8000, a=.12, b=.15, clean=1.2) for a, d in ((1.66, 1.02), (5.05, .92), (8.27, 1.15))], -30, ['hbr2'], -8)
def breath_out(): out('breath_out', [bit('hbr2', a, d, 200, 8000, a=.05, b=.5, clean=1.2) for a, d in ((2.76, 1.05), (6.08, 1.1), (9.75, 1.2))], -29, ['hbr2'], -8)


# ---------- on foot: the heel, the ground under it, the grit that rolls after ----------
def spots(key, a, b, count, apart=.28, lo=120, hi=9000, room=.2):
    """The clearest single blows between a and b, in seconds, in the order they come."""
    x = band(src(key)[n(a):n(b)], lo, hi); e = hits(x, apart, lo, hi); med = np.median([q[1] for q in e]); c = []
    for i, (s, l, q) in enumerate(e):
        free = (e[i + 1][0] - s if i + 1 < len(e) else len(x) - s) / SR
        if free >= room and s > n(.05): c.append((q - 1.2 * abs(l - med) + 8 * min(free, .4), a + s / SR, free))
    c.sort(reverse=True); assert len(c) >= count, (key, len(c)); return sorted((t, f) for _, t, f in c[:count])


def walk(name, parts, lu, heel=.35, grit=None, sec=.36, lo=90, hi=14000, clean=1.3, deep=1.0):
    """parts: (recording, from, to, how many). heel: weight of the body on the ground; grit: (recording, times, level, low cut)."""
    H = spots('muffled', .5, 21, 10, .25, 45, 2600); T = []; K = [p[0] for p in parts] + ['muffled']; i = 0
    for key, a, b, c in parts:
        for t, free in spots(key, a, b, c, .24, 120, 9000, min(.2, sec * .6)):
            d = min(sec, free - .015); L = [(0, bit(key, t, d, lo, hi, a=.003, b=d * .6, lead=.012, clean=clean)), (0, bit('muffled', H[i % len(H)][0], .16, 42, 190, deep, heel, a=.003, b=.12, lead=.012))]
            if grit: g, at, k, cutoff = grit; L.append((.03 + .012 * (i % 4), bit(g, at[i % len(at)], .26, cutoff, 14000, 1.1, k * (.6 + .16 * (i % 5)), a=.02, b=.2)))
            T.append(stack(*L)); i += 1
    out(name, T, lu, K + ([grit[0]] if grit else []), ceil=-2, gap=.04)


ROLL = [1.1, 3.3, 5.4, 7.7, 9.6, 12.2, 14.1, 16.7, 19.2]
def sherd(): out('sherd', [bit('pott', t, .7, 500, 16000, a=.001, clean=1) for t, _ in spots('pott', .1, 17, 4, .7, 600, 12000, .3)], -24, ['pott'], -4)


# ---------- fists: the blow is a deep thud, skin and cloth at once ----------


# ---------- the men themselves: effort and pain, no words ----------
def voices(key, a, b, count, sec, apart=.35, lo=150, hi=9000):
    """Whole cries: from the silence before one to the silence after it."""
    x = band(src(key)[n(a):n(b)], lo, hi); h = n(.01); k = len(x) // h; e = 20 * np.log10(np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)) + 1e-7); e = np.convolve(e, np.ones(5) / 5, 'same'); lim = np.percentile(e, 98) - 22; o = []; i = 0
    while i < k:
        if e[i] > lim:
            j = i
            while j < k and e[j:j + 6].max() > lim: j += 1
            if .08 < (j - i) * .01 < sec: o.append((e[i:j].max(), a + i * .01, (j - i) * .01))
            i = j
        i += 1
    o.sort(reverse=True); assert len(o) >= count, (key, len(o)); return [(t, d) for _, t, d in o[:count]]


def men(name, parts, lu, sec, rate=1.0): T = [(k, *v) for k, a, b, c in parts for v in voices(k, a, b, c, sec)]; out(name, [bit(k, t - .02, d / rate + .12, 90, 11000, rate, a=.012, b=.1, clean=1) for k, t, d in T], lu, [p[0] for p in parts], -3)


# ---------- cars ----------
def at(name, lu, parts, ceil=-2, kbps=None, lo=60, hi=15000, a=.003):
    """parts: (recording, from, how long): whole pieces as they are."""
    out(name, [bit(k, t, d, lo, hi, a=a, b=d * .4, lead=.01) for k, t, d in parts], lu, [p[0] for p in parts], ceil, kbps)


HOOD = [5.18, 7.62, 8.02, 9.65, 12.25]
def horn(name, key, a, d, lu, lo, hi, rate=1.0): out(name, [bit(key, a, d, lo, hi, rate, a=.012, b=.05, lead=0)], lu, [key])
def horn_moto(): horn('horn_moto', 'hornc', 5.12, .47, -18.4, 250, 10000, 1.12)


def loop(name, lu, L, parts, xf=1.5, kbps=64, flat=.7, wide=None):
    """parts: (recording, from, low cut, high cut, level) mixed; wide: seconds between the left and the right ear's piece of the same recording."""
    def side(shift):
        o = 0
        for k, a, lo, hi, g in parts: x = band(even(src(k)[n(a + shift):n(a + shift + L + xf + .5)], flat), lo, hi, 1); assert len(x) >= n(L + xf), (name, k, len(x) / SR); o = o + x / (np.sqrt((x ** 2).mean()) + 1e-9) * g * .1
        return seamless(o, L, xf)
    save(name, level(np.stack([side(0), side(wide)], 1) if wide else side(0), lu, -3), loop=True, kbps=kbps); use(name, *[p[0] for p in parts])




# ---------- wind and dry grass ----------


def siren(): loop('siren', -20, .2971 * 14, [('siren1', 3, 350, 9000, 1)], .2971 * 2, flat=.8)


# ---------- the wolf ----------
def wolf_howl(): at('wolf_howl', -21, [('wolfh', t, 4.7) for t in (1.15, 6.95, 12.4, 17.15)], -3, 80, lo=180, hi=12000, a=.05)
def wolf_yelp(): out('wolf_yelp', [bit('whim1', t, d, 250, 12000, .9, a=.01, b=.1, lead=.01, clean=1.1) for t, d in ((1.02, .36), (1.88, .28), (2.38, .4), (3.6, .3))], -21, ['whim1'], -4)


# ---------- the first fights of Sangar: guns that play as one sound, and what belongs to its nights ----------
def whole(k, t, body, tail, tt, low=1.0, g=.3): return stack((0, bit(k, t, body, 40, 17000, low, a=.0006, b=body * .7)), (0, bit(k, t, .2, 32, 170, low, .5, a=.001, b=.16)), (.03, bit(tail, tt + .035, 1.9, 60, 6000, low, g, a=.05, b=1.7)))


def shots(name, near, tail, lu, body, low=1.0, g=.3, c=5):
    N = [(k, t) for k in near for t in onsets(k)][:c]; T = [(k, t) for k in tail for t in onsets(k)]
    out(name, [whole(k, t, body, *T[i % len(T)], low, g) for i, (k, t) in enumerate(N)], lu, near + tail, kbps=88)




# ---------- a checkpoint: the stamp on a paper, the loudspeaker on its pole ----------
CLICK = .545
def speaker_on(): out('speaker_on', [stack((0, bit('ehum', CLICK, .05, 300, 5000, g=.8, a=.0005, lead=.002)), (.02, bit('stat', t, 1.3, 450, 3600, g=.5, a=.01, b=.7)), (.03, bit('ehum', 3 + i, 1.3, 200, 2500, g=.35, a=.05, b=.5)), (.12, bit('feed', .22, .9, 500, 3800, 1.25 + .1 * i, .4, a=.05, b=.6))) for i, t in enumerate((6.05, 7.4, 9.2))], -21, ['ehum', 'stat', 'feed'])
def speaker_off(): out('speaker_off', [stack((0, bit('stat', t, .2, 450, 3600, g=.5, a=.01, b=.06)), (.18, bit('ehum', CLICK, .06, 200, 5000, r, a=.0005, lead=.002))) for t, r in ((6.3, 1), (8.1, .85))], -24, ['stat', 'ehum'])


# ---------- a fight around him: men who call out without words, and his own body ----------
def call(): c = 'act_cattle2'; at('call', -22, [(c, a - .02, b - a + .12) for a, b in ((.16, .58), (1.58, 1.94), (5.28, 5.6), (9.76, 10.14), (10.82, 11.2), (11.34, 11.66), (15.3, 15.64), (16.18, 16.56), (17.94, 18.3), (20.72, 21.1))], -3, lo=130, hi=9000, a=.008)
def call_long(): at('call_long', -22, [('act_cattle', 7.34, .56), ('act_cattle', 8.9, .72), ('act_cattle', 10.26, .8), ('act_men', 7.55, 1.2)], -3, lo=130, hi=8000, a=.01)

if __name__ == '__main__':
    F = {k: f for k, f in list(globals().items()) if callable(f) and k != 'stack' and getattr(f, '__module__', '') == '__main__' and f.__code__.co_argcount == 0}
    for q in NAMES or F:
        try: F[q]()
        except Exception as e: print('FAILED', q, repr(e)[:200])
    finish()
