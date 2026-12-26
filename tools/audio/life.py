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


# ---------- food ----------
def bite():
    c = [(18.28, 3.72), (24.72, 4.93), (30.12, 7.41), (32.62, 8.09), (14.78, 5.58)]
    pack('bite', [mix(1.0, (unit(cut('snacks', a, a + .3, 150, 3000, 4, den=1.5)), 0, .8), (unit(cut('chew', b, b + .26, 150, 4200, den=2)), .38, .65), (unit(cut('chew', b + .55, b + .8, 150, 3600, den=2)), .7, .45)) for a, b in c], -28)
    k = n(sec); t = np.linspace(0, 1, k); a = np.interp(np.arange(k), np.arange(0, k + n(.02), n(.02)), g.uniform(.15, 1, len(np.arange(0, k + n(.02), n(.02)))) ** 1.6)
    return unit(filt(filt(g.standard_normal(k), 'band', [1300, 5200], 2) * (.5 + .5 * t), 'band', [900, 6500], 1) * a * np.minimum(1, t / .3) * np.minimum(1, (1 - t) / .08))


# ---------- football ----------
def ball(a, d, hi, r=1.0): x = unit(cut('ball', a, a + .3, 60, hi, rate=r)); return x * np.exp(-t_(1)[:len(x)] / d)
B = [3.0, 5.23, 6.21, 10.31, 11.39, 13.81, 16.02, 18.27]
def cheer():
    k = lambda a, r=1: unit(cut('kids', a, a + 2.4, 250, 6500, a_=.15, b_=1.1, rate=r)); m = lambda a, r=1: unit(cut('men', a, a + 2.2, 110, 6500, a_=.03, b_=.8, rate=r)); w = lambda a: unit(cut('whoop', a, a + 1.3, 200, 6500, den=1.2, a_=.05, b_=.4))
    pack('cheer', [mix(2.6, (m(.1), 0, 1), (m(8.45, .94), .06, .7), (k(6.0), .1, .3), (w(3.6), .5, .25)), mix(2.6, (m(8.45), 0, 1), (m(.1, 1.06), .05, .7), (k(12.0, .97), .1, .3), (w(15.2), .3, .25)), mix(2.6, (m(12.9), 0, .8), (m(8.45, 1.07), .08, .8), (k(20.0), .1, .35), (w(2.1), .2, .25))], -23)
def whistle():
    x = cut('whistle', .06, .9, 700, 12000, b_=.3); i, j = n(.12), n(.38); h = n(.02); y = x[:j]; w = np.sin(np.linspace(0, np.pi / 2, h)) ** 2
    for _ in range(2): z = x[i:j]; y = np.concatenate([y[:-h], y[-h:] * (1 - w) + z[:h] * w, z[h:]])
    z = x[j - h:]; y = np.concatenate([y[:-h], y[-h:] * (1 - w) + z[:h] * w, z[h:]]); pack('whistle', [x, y], -23)


# ---------- birds ----------


ALL = [bite, cheer, whistle]
for f in ALL:
    if not ONLY or f.__name__ in ONLY: NOW[0] = f.__name__; f()

p = ROOT + '/docs/credits/audio.json'; c = json.load(open(p)); new = [dict(file=f'audio/{k}.m4a', title=INFO[q]['title'], author=INFO[q]['author'], licence=INFO[q]['licence'], licenceUrl=INFO[q]['licenceUrl'], source=INFO[q]['page'], changes='cut, filtered, denoised, looped or mixed, loudness matched') for k, v in USED.items() for q in v]
c['recorded'] = [r for r in c['recorded'] if r['file'][6:-4] not in USED] + new; open(p, 'w').write(json.dumps(c, indent=1, ensure_ascii=False) + '\n')
