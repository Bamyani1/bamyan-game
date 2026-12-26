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


# ---------- bakery ----------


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


# ---------- donkey ----------
def hoof(): pack('hoof', [mix(.26, (unit(cut('hoof', a - .012, a + .16, 70, 4200, den=1.6)), 0, 1), (thump(110 + 7 * i, .02), .006, .35)) for i, a in enumerate(HOOF)], -27)
HOOF = [6.15, 7.27, 8.34, 10.5, 12.7, 13.07]
def saddle(): pack('saddle', [cut('leather', a, b, 120, 5200, den=1.3, a_=.05, b_=.25) for a, b in ((2.35, 3.5), (6.65, 7.85), (15.9, 17.0), (19.8, 20.9))], -28)
def snort(): pack('snort', [cut('snort', a, b, 110, 7500, den=1.5, a_=.02, b_=.12, rate=1.06) for a, b in ((1.99, 2.44), (4.3, 4.78), (6.13, 6.68), (8.48, 8.96))], -24)


# ---------- kite ----------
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
def generator(): x = cut('engine', 8, 18, 45, 2400, 1); L = match(x, 8, .3); save('generator', level(lap(x, L, .25), -27, -3), loop=True)
def clap():
    g = R(51); C = [2.14, 2.85, 3.93, 4.16, 4.38, 5.06, 7.35, 8.02, 8.96, 9.2]; out = []
    for k in range(5): out.append(mix(.4, *[(unit(cut('clap', C[i] - .008, C[i] + .13, 250, 8000, den=1.2, rate=g.uniform(.92, 1.1))), g.uniform(0, .028), g.uniform(.45, 1)) for i in g.choice(10, 4, replace=False)]))
    pack('clap', out, -25)


# ---------- birds ----------


ALL = [bite, sip, ball_kick, ball_shot, ball_bounce, ball_wall, cheer, whistle, hoof, saddle, snort, string_snap, load_up, load_down, van_open, van_close, handcart, generator, clap]
for f in ALL:
    if not ONLY or f.__name__ in ONLY: NOW[0] = f.__name__; f()

p = ROOT + '/docs/credits/audio.json'; c = json.load(open(p)); new = [dict(file=f'audio/{k}.m4a', title=INFO[q]['title'], author=INFO[q]['author'], licence=INFO[q]['licence'], licenceUrl=INFO[q]['licenceUrl'], source=INFO[q]['page'], changes='cut, filtered, denoised, looped or mixed, loudness matched') for k, v in USED.items() for q in v]
c['recorded'] = [r for r in c['recorded'] if r['file'][6:-4] not in USED] + new; open(p, 'w').write(json.dumps(c, indent=1, ensure_ascii=False) + '\n')
