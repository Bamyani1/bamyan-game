"""Sounds of the small propeller plane, cut from free recordings. python tools/audio/planes.py <folder>
The folder holds idlerev, steady, within, startups and skid (.flac), see docs/credits/planes.json."""
import sys, json, subprocess
from dsp import *
D = sys.argv[1]


def rd(key, a, b):
    r = subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', f'{D}/{key}.flac', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(r, '<f4').astype(float)


def ring(x, sec, beat):
    """An endless piece: the end runs over into the beginning, on the beat so that the hum does not cancel out."""
    k = n(1.2); L = round(n(sec) / (SR / beat)) * SR / beat; L = int(round(L)); best = max(range(-int(SR / beat), int(SR / beat)), key=lambda d: float(np.dot(x[:k], x[L + d:L + d + k]))); L += best; w = np.linspace(0, 1, k); y = x[:L].copy()
    y[:k] = x[:k] * np.sqrt(w) + x[L:L + k] * np.sqrt(1 - w); return y


def smooth(x, sec=.5):
    """Evens out slow swells, so that a loop is not heard to come round."""
    e = np.sqrt(np.convolve(x ** 2, np.hanning(n(sec)) / np.hanning(n(sec)).sum(), 'same')); return x * np.clip(np.median(e) / (e + 1e-6), .5, 2)


R = {}
def out(name, x, lu, loop=False, **m): save(name, level(x, lu), loop=loop, **m); R[name] = INDEX[name]


out('plane_idle', ring(smooth(filt(rd('idlerev', 2, 14.5), 'high', 35)), 9, 24.0), -21, True, rpm=720)
out('plane_low', ring(smooth(filt(rd('idlerev', 14.8, 20.5), 'high', 35)), 4.2, 38.9), -20, True, rpm=1170)
out('plane_run', ring(smooth(filt(rd('steady', 5, 23), 'high', 35)), 14, 37.95), -19, True, rpm=2275)
out('plane_in', ring(smooth(filt(filt(rd('within', 62, 87), 'high', 35), 'low', 5200)), 20, 45.3), -20, True, rpm=2350)
x = filt(rd('startups', 4.6, 11.6), 'high', 40); x[-n(2.2):] *= np.linspace(1, 0, n(2.2)) ** 1.5; x[:n(.03)] *= np.linspace(0, 1, n(.03)); out('plane_start', x, -20)
x = filt(rd('skid', 0, 9), 'high', 250); e = np.convolve(np.abs(x), np.ones(n(.02)) / n(.02), 'same'); a = int(np.argmax(e > e.max() * .3)); x = x[max(0, a - n(.01)):a + n(.42)].copy(); x *= np.exp(-t_(len(x) / SR)[:len(x)] * 6); x[:n(.004)] *= np.linspace(0, 1, n(.004)); out('plane_touch', x, -17)
# the reed that hums in the wing before a stall: made here
t = t_(2.0); f = 432; y = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.1 for k in range(1, 9)) * (1 + .12 * np.sin(2 * np.pi * 11 * t)); out('plane_horn', loopfilt(y * .2, 'low', 2400), -22, True)
p = OUT + '/manifest.json'; j = json.load(open(p)); j.update(R); json.dump(dict(sorted(j.items())), open(p, 'w'), separators=(',', ':'))
