"""Sounds of the town activities, cut from the recordings that fetch_life.py gets. Usage: python -I life.py <download dir> [name ...]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import resample_poly, stft, istft
from scipy.ndimage import uniform_filter
from dsp import *
from sfx import pack, burst, put, grains, R

D = sys.argv[1]; ONLY = sys.argv[2:]; INFO = json.load(open(D + '/info.json')); USED = {}; NOW = ['']


def rd(p, a, b): return np.frombuffer(subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def gate(x, k):
    """Spectral gate; the noise profile is the quiet third of the clip in each band."""
    M = stft(x, SR, nperseg=1024, noverlap=768)[2]; A = np.abs(M); G = uniform_filter(np.clip(1 - (k * np.percentile(A, 25, axis=1, keepdims=True) / (A + 1e-9)) ** 2, .04, 1), (5, 3)); return istft(M * G, SR, nperseg=1024, noverlap=768)[1][:len(x)]


def seamless(x, L, xf): a, k = n(L), n(xf); y = x[:a].copy(); w = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(w) + x[a:a + k] * np.cos(w); return y


def cut(key, a, b, lo=60, hi=12000, order=2, den=0, a_=.004, b_=.06, rate=1.0):
    """A piece of a recording: filtered, optionally denoised, faded, optionally at another speed."""
    if key not in USED.setdefault(NOW[0], []): USED[NOW[0]].append(key)
    p = min(a, .6); x = rd(INFO[key]['file'], a - p, b + .6); x = filt(filt(x, 'high', lo, order), 'low', hi, order)
    if den: x = gate(x, den)
    x = x[n(p):n(p + b - a)]
    if rate != 1: x = resample_poly(x, 100, int(round(100 * rate)))
    return fade(x, a_, b_)


def unit(x): return x / (np.abs(x).max() + 1e-9)
def mix(sec, *ps):
    y = np.zeros(n(sec))
    for x, at, g in ps: put(y, x, at, g)
    return fade(y, .001, .03)
def lap(x, L, xf=.6): return seamless(x, L, xf)
def even(x, w=.35):
    """Takes the slow level changes out of a bed."""
    k = n(w); e = np.sqrt(np.convolve(np.pad(x ** 2, k, 'reflect'), np.hanning(k) / np.hanning(k).sum(), 'same')[k:-k]); return x / (e + .15 * e.mean())
def thump(f, d, sec=.25, drop=.35): t = t_(sec); return np.sin(2 * np.pi * f * (t - drop * d * np.exp(-t / d))) * np.exp(-t / d) * np.minimum(1, t / .002)


def match(x, L, span=.06):
    """The loop length near L whose end fits the start best, for engines."""
    w = n(.25); a = x[:w]; r = range(n(L - span), n(L + span), 4); return max(r, key=lambda i: float(a @ x[i:i + w])) / SR


# ---------- food ----------
def bite():
    c = [(18.28, 3.72), (24.72, 4.93), (30.12, 7.41), (32.62, 8.09), (14.78, 5.58)]
    pack('bite', [mix(1.0, (unit(cut('snacks', a, a + .3, 150, 3000, 4, den=1.5)), 0, .8), (unit(cut('chew', b, b + .26, 150, 4200, den=2)), .38, .65), (unit(cut('chew', b + .55, b + .8, 150, 3600, den=2)), .7, .45)) for a, b in c], -28)
def slurp(g, sec):  # hot tea drawn in with air: hiss broken up by small bubbles, rising
    k = n(sec); t = np.linspace(0, 1, k); a = np.interp(np.arange(k), np.arange(0, k + n(.02), n(.02)), g.uniform(.15, 1, len(np.arange(0, k + n(.02), n(.02)))) ** 1.6)
    return unit(filt(filt(g.standard_normal(k), 'band', [1300, 5200], 2) * (.5 + .5 * t), 'band', [900, 6500], 1) * a * np.minimum(1, t / .3) * np.minimum(1, (1 - t) / .08))
def sip():
    g = unit(cut('gulp', .05, .3, 60, 3500)); r = R(71); pack('sip', [mix(1.0, (slurp(r, q), 0, .7), (unit(cut('drink', a, a + q, 350, 7500, den=2.2, a_=.06, b_=.1)), 0, .45), (g if i != 1 else resample_poly(g, 11, 10), q + .13, .3)) for i, (a, q) in enumerate(((3.12, .42), (3.4, .5), (5.0, .36)))], -30)
def glass_down(): pack('glass_down', [cut('cup', a - .012, a + .34, 160, 11000, den=1.4) for a in (3.95, 5.58, 10.13, 11.5)], -27)
def pour(): pack('pour', [cut('mug', 7.3, 9.95, 260, 9000, den=1.6, a_=.12, b_=.2), cut('wine', 7.4, 9.95, 260, 9000, den=1.8, a_=.12, b_=.2)], -28)
def sizzle():
    L = 6.2; a = cut('leeks', 15.6, 22.9, 500, 11000); b = cut('fries', 22.6, 29.9, 500, 9000); a, b = lap(a, L), lap(b, L); save('sizzle', level(loopfilt(a * db(-32 - lufs(a)) + b * db(-29 - lufs(b)), 'low', 7500, 1), -28, -3), loop=True)
def coals(): L = 11; save('coals', level(lap(cut('coal', 20.6, 33.0, 420, 12000, den=.9), L), -33, -4), loop=True)


# ---------- bakery ----------
def dough_pat():
    g = R(5); pack('dough_pat', [mix(.5, *[(unit(cut('slap', a, a + .12, 90, 1500)), .0 + k * .17 + g.uniform(0, .02), 1 - .25 * k) for k, a in enumerate(q)], *[(thump(95 + 9 * k, .03), k * .17, .5) for k in (0, 1)]) for q in ((3.77, 4.83), (4.83, 7.09), (7.09, 9.36), (2.64, 5.95))], -27)
def dough_slap(): pack('dough_slap', [mix(.4, (unit(cut('dough', a - .01, a + .3, 70, 5200, den=1.4)), 0, 1), (thump(78, .045), .004, .35)) for a in (3.58, 9.49, 21.21, 33.08)], -23)
def tandoor():
    L = 10; a = lap(cut('fire', 12, 23, 160, 7000), L, .9); b = lap(cut('rumble', 3, 14, 40, 260), L, .9); save('tandoor', level(a * db(-30 - lufs(a)) + b * db(-39 - lufs(b)), -28, -3), loop=True)
def bread_stack():
    pack('bread_stack', [mix(.42, (unit(cut('slap', a, a + .16, 110, 1100)), 0, .8), (thump(120, .022), 0, .4), (unit(cut('crackle', b, b + .3, 900, 7000, den=1.2, a_=.01, b_=.2)), .01, .9)) for a, b in ((2.64, 2.5), (3.77, 6.9), (5.95, 7.45), (7.09, 10.58))], -29)


# ---------- football ----------
def ball(a, d, hi, r=1.0): x = unit(cut('ball', a, a + .3, 60, hi, rate=r)); return x * np.exp(-t_(1)[:len(x)] / d)
B = [3.0, 5.23, 6.21, 10.31, 11.39, 13.81, 16.02, 18.27]
def ball_kick(): pack('ball_kick', [mix(.3, (ball(a, .035, 5000, .8), 0, .9), (thump(105 + 8 * i, .03), .001, .45), (unit(cut('slap', 4.83, 4.9, 700, 4500)), 0, .4)) for i, a in enumerate(B[:4])], -25)
def ball_shot(): pack('ball_shot', [mix(.35, (ball(a, .05, 7000, .74), 0, .8), (thump(84 + 6 * i, .045), .001, .55), (unit(cut('slaps', s, s + .12, 500, 6000)), 0, .5)) for i, (a, s) in enumerate(zip(B[4:], (1.785, 2.95, 4.11, 5.22)))], -20)
def ball_bounce():
    g = R(8); pack('ball_bounce', [mix(.3, (ball(a, .045, 3000, .84), 0, 1), (thump(120, .02), 0, .4), (unit(grains(g, .07, 40, 900, 4500, .0008, .003, 1.4)), .004, .14)) for a in (B[1], B[3], B[5], B[7])], -26)
def ball_wall(): pack('ball_wall', [cut('board', a - .008, a + .42, 70, 7500, den=1.2, b_=.2) for a in (2.26, 5.56, 9.57, 14.08)], -23)
def cheer():
    k = lambda a, r=1: unit(cut('kids', a, a + 2.4, 250, 6500, a_=.15, b_=1.1, rate=r)); m = lambda a, r=1: unit(cut('men', a, a + 2.2, 110, 6500, a_=.03, b_=.8, rate=r)); w = lambda a: unit(cut('whoop', a, a + 1.3, 200, 6500, den=1.2, a_=.05, b_=.4))
    pack('cheer', [mix(2.6, (m(.1), 0, 1), (m(8.45, .94), .06, .7), (k(6.0), .1, .3), (w(3.6), .5, .25)), mix(2.6, (m(8.45), 0, 1), (m(.1, 1.06), .05, .7), (k(12.0, .97), .1, .3), (w(15.2), .3, .25)), mix(2.6, (m(12.9), 0, .8), (m(8.45, 1.07), .08, .8), (k(20.0), .1, .35), (w(2.1), .2, .25))], -23)
def whistle():
    x = cut('whistle', .06, .9, 700, 12000, b_=.3); i, j = n(.12), n(.38); h = n(.02); y = x[:j]; w = np.sin(np.linspace(0, np.pi / 2, h)) ** 2
    for _ in range(2): z = x[i:j]; y = np.concatenate([y[:-h], y[-h:] * (1 - w) + z[:h] * w, z[h:]])
    z = x[j - h:]; y = np.concatenate([y[:-h], y[-h:] * (1 - w) + z[:h] * w, z[h:]]); pack('whistle', [x, y], -23)


# ---------- farm ----------
def spade(): pack('spade', [mix(1.15, (unit(cut('dig', a - .02, a + .42, 70, 6000, den=1.3, b_=.15)), 0, 1), (unit(cut('dirt', b, b + .3, 90, 4000, den=1.2)), .55, .5), (thump(70, .05), .56, .35)) for a, b in ((.77, 2.88), (5.65, 3.21), (7.92, 4.45), (13.01, 1.31))], -24)
def ditch():
    L = 8.4; a = lap(cut('gurgle', 1.1, 10.5, 140, 5500), L, .9); b = lap(cut('stream', 4, 13.4, 400, 8000), L, .9); save('ditch', level(a * db(-27 - lufs(a)) + b * db(-34 - lufs(b)), -28), loop=True)
def sluice(): pack('sluice', [mix(1.9, (unit(cut('door', a, a + .7, 90, 3200, a_=.05, b_=.15)), 0, .5), (thump(88, .05), .62, .6), (unit(cut('gurgle', b, b + 1.3, 120, 5000, a_=.25, b_=.5)), .55, .8)) for a, b in ((.1, .4), (.8, 2.7))], -24)
def sickle():
    g = R(12); out = []
    for a, c in ((3.5, .02), (5.86, .03), (12.0, .02), (21.1, .03)):
        x = unit(cut('straw', a, a + .42, 500, 9000)); t = np.arange(len(x)) / SR; x *= np.minimum(1, t / .07) ** 2 * np.exp(-np.maximum(0, t - .16) / .07); s = np.zeros(n(.5))
        for q in np.sort(g.uniform(.05, .2, 9)): put(s, burst(g, .02, 1800, 7000, .003), q, g.uniform(.3, 1))
        out.append(mix(.5, (x, 0, 1), (unit(s), c, .7)))
    pack('sickle', out, -26)
def sheaf(): pack('sheaf', [mix(.75, (unit(cut('straw', a, a + .6, 250, 7500)) * np.exp(-t_(.6) / .17), .0, 1), (thump(82, .04), .012, .6), (unit(cut('leaves', b, b + .5, 200, 6000, b_=.3)), .03, .45)) for a, b in ((11.9, 9.68), (7.0, 14.8), (22.2, 6.1))], -25)
def potatoes():
    g = R(21); out = []
    for k in range(4):
        y = np.zeros(n(1.3)); at = 0.0
        for i in range(9): at += g.uniform(.03, .11); f = g.uniform(130, 260); put(y, thump(f, .018, .1) + .35 * burst(g, .1, 400, 1700, .009), at, g.uniform(.4, 1) * (1 - .05 * i))
        out.append(mix(1.3, (unit(y), 0, 1), (unit(cut('canvas', 12.0 + .9 * k, 13.0 + .9 * k, 150, 3000, a_=.05, b_=.3)), 0, .3)))
    pack('potatoes', out, -24)


# ---------- donkey ----------
def hoof(): pack('hoof', [mix(.26, (unit(cut('hoof', a - .012, a + .16, 70, 4200, den=1.6)), 0, 1), (thump(110 + 7 * i, .02), .006, .35)) for i, a in enumerate(HOOF)], -27)
HOOF = [6.15, 7.27, 8.34, 10.5, 12.7, 13.07]
def saddle(): pack('saddle', [cut('leather', a, b, 120, 5200, den=1.3, a_=.05, b_=.25) for a, b in ((2.35, 3.5), (6.65, 7.85), (15.9, 17.0), (19.8, 20.9))], -28)
def snort(): pack('snort', [cut('snort', a, b, 110, 7500, den=1.5, a_=.02, b_=.12, rate=1.06) for a, b in ((1.99, 2.44), (4.3, 4.78), (6.13, 6.68), (8.48, 8.96))], -24)


# ---------- kite ----------
def kite():
    L = 4; x = lap(cut('paper', 22.7, 27.3, 500, 7500), L, .5); t = np.arange(len(x)) / SR; f = 17 + 0 * t; ph = 2 * np.pi * (68 * t / L) + 1.6 * np.sin(2 * np.pi * 3 * t / L) + 1.1 * np.sin(2 * np.pi * 5 * t / L + 1)
    a = (.5 + .5 * np.cos(ph)) ** 3; x = unit(even(x)) * (.12 + a) * slow(L, 4, 1.5, .5, 1); save('kite', level(x, -29), loop=True)
def reel():
    g = R(31); L = 2.4; y = np.zeros((n(L), 2)); p = [cut('reel', a, b, 300, 6500, rate=.72) for a, b in ((.6, 1.12), (3.6, 4.0), (5.1, 5.58), (2.62, 3.0))]; w = n(.2)
    for i in range(24): x = p[g.integers(4)]; s = g.integers(0, len(x) - w); add(y, x[s:s + w] / (x[s:s + w].std() + 1e-9) * np.hanning(w), i * n(L) / 24)
    y = y[:, 0]; t = np.arange(len(y)) / SR; save('reel', level(y * (.7 + .3 * np.cos(2 * np.pi * 27 * t / L)), -29), loop=True)
def string_snap():
    g = R(33); pack('string_snap', [mix(.4, (burst(g, .05, 1500, 9000, .004), 0, .8), (unit(cut('band', a, a + .22, 220, 8000, den=1.4, rate=1.5)), .002, .9), (unit(filt(g.standard_normal(n(.2)), 'band', [900, 3500], 1) * np.sin(np.linspace(0, np.pi, n(.2))) ** 2), .03, .12)) for a in (9.86, 17.11, 30.8)], -25)


# ---------- porter and minivan ----------
def load_up(): pack('load_up', [mix(1.0, (unit(cut('canvas', a, a + .75, 110, 4000, a_=.05, b_=.25)), 0, .9), (unit(cut('bags', b, b + .3, 60, 1400)), .5, .5)) for a, b in ((11.68, 7.12), (13.25, 8.77), (18.95, 12.16), (31.45, 7.71))], -26)
def load_down(): pack('load_down', [mix(.8, (unit(cut('bags', a - .015, a + .42, 45, 3200, b_=.15)), 0, 1), (thump(62, .07), .003, .5), (unit(cut('canvas', c, c + .4, 200, 3500, b_=.25)), .12, .25)) for a, c in ((6.42, 12.0), (7.72, 13.3), (10.62, 19.0), (8.78, 31.5))], -20)
def van_open(): pack('van_open', [mix(1.5, (unit(cut('boxcar', 4.6, 4.78, 120, 7000)), 0, .7), (unit(cut('door', .1, 1.0, 90, 6000, a_=.05, b_=.08)), .13, .5), (unit(cut('boxcar', 3.44, 3.7, 80, 6000)), 1.0, .75)), mix(1.4, (unit(cut('boxcar', 4.79, 5.0, 120, 7000)), 0, .6), (unit(cut('door', .55, 1.35, 90, 6000, a_=.05, b_=.08)), .13, .5), (unit(cut('boxcar', 4.6, 4.8, 80, 6000)), .9, .7))], -23)
def van_close(): pack('van_close', [mix(1.7, (unit(cut('door', a, a + .8, 90, 6000, a_=.08, b_=.06)), 0, .4), (unit(cut('door', 1.9, 2.75, 50, 7000, b_=.4)), .76, 1), (unit(cut('boxcar', 4.6, 4.75, 300, 8000)), .765, .3)) for a in (.7, .1)], -21)
def handcart():
    g = R(41); L = 5; a = lap(even(cut('cart', 15.5, 21.4, 80, 4000)), L, .7); y = np.zeros((n(L), 2))
    for _ in range(520): d = g.uniform(.0008, .004); k = n(d * 5); t = np.arange(k) / SR; add(y, np.sin(2 * np.pi * np.exp(g.uniform(6.6, 8.6)) * t) * np.exp(-t / d) * g.standard_normal(k), g.integers(n(L)), g.uniform(.1, 1) ** 3)
    for i in range(12): add(y, thump(g.uniform(95, 150), .02, .12) * .5 + burst(g, .12, 700, 3000, .008) * .25, i * n(L) / 12 + g.integers(n(.12)), g.uniform(.4, 1))
    b = y[:, 0]; save('handcart', level(a * db(-28 - lufs(a)) + b * db(-29 - lufs(b)), -26, -3), loop=True)


# ---------- bazaar ----------
def sewing(): x = cut('sewing', 37.0, 53.5, 180, 9000, den=1.1); L = match(x, 13.4, .8); save('sewing', level(lap(x, L, .25), -29, -3), loop=True)
def generator(): x = cut('engine', 8, 18, 45, 2400, 1); L = match(x, 8, .3); save('generator', level(lap(x, L, .25), -27, -3), loop=True)
def broom(): save('broom', level(lap(cut('broom', 6.42, 17.4, 350, 9000, den=1.3), 10.25, .3), -30, -3), loop=True)
def clap():
    g = R(51); C = [2.14, 2.85, 3.93, 4.16, 4.38, 5.06, 7.35, 8.02, 8.96, 9.2]; out = []
    for k in range(5): out.append(mix(.4, *[(unit(cut('clap', C[i] - .008, C[i] + .13, 250, 8000, den=1.2, rate=g.uniform(.92, 1.1))), g.uniform(0, .028), g.uniform(.45, 1)) for i in g.choice(10, 4, replace=False)]))
    pack('clap', out, -25)
def snips():
    g = R(61); pack('snips', [mix(.75, *[(unit(reson(cut('snip', a, a + .3, 500, 9000, rate=.8), f, .07) + reson(cut('snip', a, a + .3, 500, 9000, rate=.8), f * 1.62, .05) + .5 * cut('snip', a, a + .3, 500, 9000, rate=.8)), .0 + .34 * j, 1 - .1 * j) for j in (0, 1)], (burst(g, .06, 2500, 9000, .006), .29, .25)) for a, f in ((1.0, 1900), (1.72, 2150), (2.52, 1750), (4.74, 2000))], -27)
def sheet():
    g = R(63); out = []
    for k, a in enumerate((8.65, 11.62, 16.44)):
        t = t_(1.0); y = sum(np.sin(2 * np.pi * f * t * 1 + 1.4 * np.sin(2 * np.pi * (6.5 + k) * t) * f / 400) * np.exp(-t / d) * q for f, d, q in ((92, .3, 1), (163, .25, .8), (241, .2, .7), (377, .16, .45), (590, .12, .3))); out.append(mix(1.05, (unit(y) * np.minimum(1, t / .01), 0, .55), (unit(cut('clank', a, a + .35, 300, 8000, b_=.25)), 0, .5), (unit(cut('slide', .8 + k * 2.7, 1.3 + k * 2.7, 600, 7000, a_=.1, b_=.25)), .3, .2)))
    pack('sheet', out, -25)


# ---------- birds ----------
def pigeons_up():
    out = []
    for k in range(3):
        g = R(81 + k); y = np.zeros(n(2.4))
        for i in range(15):  # each dove: its own flap speed, a moment later than the last, soon farther away
            a = ((3.3, 1.5), (5.85, 1.3), (8.35, 1.4), (18.3, 1.5))[i % 4]; x = unit(cut('wings', a[0], a[0] + a[1], 180, 7000, den=.9, a_=.01, b_=.4, rate=g.uniform(.95, 1.4))); t = np.arange(len(x)) / SR; far = np.minimum(1, t / g.uniform(.6, 1.2)); x = (x * (1 - far) + filt(x, 'low', 1800, 1) * far) * np.exp(-t / g.uniform(.5, 1.0)); put(y, x, g.uniform(0, .4) * (i > 2) + .4 * (i > 11), g.uniform(.4, 1))
        out.append(fade(y, .002, .4))
    pack('pigeons_up', out, -22)


ALL = [bite, sip, glass_down, pour, sizzle, coals, dough_pat, dough_slap, tandoor, bread_stack, ball_kick, ball_shot, ball_bounce, ball_wall, cheer, whistle, spade, ditch, sluice, sickle, sheaf, potatoes, hoof, saddle, snort, kite, reel, string_snap, load_up, load_down, van_open, van_close, handcart, sewing, generator, broom, clap, snips, sheet, pigeons_up]
for f in ALL:
    if not ONLY or f.__name__ in ONLY: NOW[0] = f.__name__; f()

p = ROOT + '/docs/credits/audio.json'; c = json.load(open(p)); new = [dict(file=f'audio/{k}.m4a', title=INFO[q]['title'], author=INFO[q]['author'], licence=INFO[q]['licence'], licenceUrl=INFO[q]['licenceUrl'], source=INFO[q]['page'], changes='cut, filtered, denoised, looped or mixed, loudness matched') for k, v in USED.items() for q in v]
c['recorded'] = [r for r in c['recorded'] if r['file'][6:-4] not in USED] + new; open(p, 'w').write(json.dumps(c, indent=1, ensure_ascii=False) + '\n')
