"""v3 sounds: synthesis and CC0 cuts. Usage: python -I tools/audio/v3.py <download dir> <work dir> [name ...]
Run after recorded.py and life.py: hammer and coals replace theirs, with talk taken out.
The first download dir holds info.json of the new CC0 files; the stream recording comes from the older audio_dl.
Adds its entries to public/assets/audio/manifest.json and writes docs/credits/v3_sound.json."""
import sys, os, json, subprocess, datetime
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, ROOT + '/tools/audio'); sys.dont_write_bytecode = True
import numpy as np
from scipy.signal import stft, istft
from scipy.ndimage import uniform_filter
import dsp
from dsp import db, n, t_, filt, loopfilt, fade, save, level, noise_loop, slow, modal, FF, SR
from sfx import pack, burst, put, R

D, dsp.WORK = sys.argv[1], sys.argv[2]; ONLY = sys.argv[3:]; os.makedirs(dsp.WORK, exist_ok=True)
INFO = json.load(open(D + '/info.json')); USED = {}
OLD = os.path.normpath(D + '/../../audio_dl/info.json')
if os.path.exists(OLD): INFO['stream'] = json.load(open(OLD))['stream']


# the library recordings open with a spoken take number: nothing before these seconds is ever used
HEAD = dict(cows=1.9, cat=2.3, bell=0.9, kids=0.6, kids2=0.6, horse=0.8, door1=0.4, door2=0.1, hens=0.3)


def rd(key, a=0.0, b=600.0):
    a = max(0, a + HEAD.get(key, 0))
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', INFO[key]['file'], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


def gate(x, k=1.6):
    M = stft(x, SR, nperseg=2048, noverlap=1536)[2]; A = np.abs(M); G = uniform_filter(np.clip(1 - (k * np.percentile(A, 25, axis=1, keepdims=True) / (A + 1e-9)) ** 2, .04, 1), (5, 3)); return istft(M * G, SR, nperseg=2048, noverlap=1536)[1][:len(x)]


def band(x, lo, hi, o=2): return filt(filt(x, 'high', lo, o), 'low', hi, o)
def unit(x): return x / (np.abs(x).max() + 1e-9)
def seamless(x, L, xf): a, k = n(L), n(xf); y = x[:a].copy(); w = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(w) + x[a:a + k] * np.cos(w); return y


def events(x, count, minlen, maxlen, gap=.25, thr=.16):
    """The loudest separate sounds of a recording, in the order they occur."""
    h = n(.02); e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)); on = e > thr * np.percentile(e, 99); ev = []; i = 0
    while i < len(e):
        if on[i]:
            j = i; q = 0
            while j < len(e) and q < gap / .02: q = 0 if on[j] else q + 1; j += 1
            b = j - q
            if (b - i) * .02 >= minlen: a = max(0, i * .02 - .03); ev.append((a, min(i * .02 + maxlen, b * .02 + .12), float(e[i:b].max())))
            i = j
        else: i += 1
    ev = sorted(sorted(ev, key=lambda q: -q[2])[:count]); assert ev, 'no events'; return [(a, b) for a, b, _ in ev]


def cut(name, key, count, minlen, maxlen, lo, hi, lu, den=1.4, gap=.25, thr=.16):
    x = band(rd(key), lo, hi)
    if den: x = gate(x, den)
    ev = events(x, count, minlen, maxlen, gap, thr); USED[name] = [key]
    pack(name, [fade(x[n(a):n(b)], .012, min(.15, (b - a) / 4)) for a, b in ev], lu)
    print('   cuts', [(round(a, 1), round(b, 1)) for a, b in ev])


def wrap(y, x, at, g=1.0):
    np.add.at(y, (n(at) + np.arange(len(x))) % len(y), x * g)


def bed(name, y, lu, kbps=64, **m): save(name, level(y, lu), loop=True, kbps=kbps, **m)
def quiet_start(y):
    """Turns a periodic loop so that its seam falls on the smoothest 10 ms."""
    e = np.convolve(np.diff(y, 2, append=y[:2]) ** 2, np.ones(n(.01)) / n(.01), 'same'); return np.roll(y, -int(np.argmin(e)))


# ---------- ground ----------
def step_mud():
    out = []
    for i in range(6):
        g = R(200 + i); y = np.zeros(n(.36)); put(y, modal(.2, [(g.uniform(70, 110), .09, 1), (g.uniform(150, 210), .05, .4)], g), .004, .7)
        put(y, band(burst(g, .16, 200, 2600, .05, .012), 200, 2200), .0, 1.6)
        for _ in range(int(g.integers(14, 24))):  # small bubbles that open as the foot sinks
            f = g.uniform(260, 1500); t = t_(.02); put(y, np.sin(2 * np.pi * (f * t + f * 9 * t * t)) * np.exp(-t / g.uniform(.003, .007)) * np.minimum(1, t / .001), g.uniform(.01, .17), g.uniform(.05, .35))
        t = t_(.09); f = g.uniform(300, 480); put(y, np.sin(2 * np.pi * (f * t + 2200 * t * t)) * np.sin(np.pi * t / .09) ** 2, g.uniform(.17, .23), .28)  # suction as it lifts
        out.append(fade(y, .002, .05))
    pack('step_mud', out, -27)


def step_carpet():
    out = []
    for i in range(6):
        g = R(220 + i); y = np.zeros(n(.3)); put(y, modal(.2, [(g.uniform(75, 105), .07, 1), (g.uniform(170, 230), .04, .5)], g), .008, .9)
        put(y, band(burst(g, .2, 300, 1800, .045, .02), 250, 1500), .0, .8); put(y, band(burst(g, .12, 700, 3200, .03, .03), 700, 2600), g.uniform(.06, .11), .18)
        out.append(fade(y, .004, .06))
    pack('step_carpet', out, -32)


def gear():
    out = []
    for i in range(5):  # leather creak and a small buckle
        g = R(240 + i); y = np.zeros(n(.34)); k = n(g.uniform(.07, .13)); t = np.arange(k) / SR; f0 = g.uniform(55, 95); ph = np.cumsum(f0 * (1 + .5 * t / t[-1] + .25 * g.standard_normal(k).cumsum() / 60)) / SR
        pulses = (np.diff(np.floor(ph), prepend=0) > 0).astype(float); cr = band(np.convolve(pulses * g.uniform(.3, 1, k), np.exp(-np.arange(n(.004)) / n(.0007)))[:k], 500, 3200) * np.sin(np.pi * t / t[-1]) ** 2; put(y, unit(cr), .02, .7)
        put(y, unit(modal(.09, [(g.uniform(2300, 2900), .05, 1), (g.uniform(3700, 4600), .03, .6)], g)), g.uniform(.14, .2), .12)
        put(y, unit(band(burst(g, .2, 600, 4000, .05, .02), 600, 3800)), 0, .4); out.append(fade(y, .004, .05))
    pack('gear', out, -34)


# ---------- weather ----------
def plane():
    t = t_(8); y = np.zeros(len(t))
    for h, a in ((1, 1), (2, .8), (3, .45), (4, .35), (6, .18), (9, .08)): y += a * np.sin(2 * np.pi * 88 * h * t + h) * (1 + .12 * np.sin(2 * np.pi * 7.5 * t + h))
    y = y / y.std() + .9 * noise_loop(8, 360, lambda f: (f > 80) * f ** -.6 / (1 + (f / 900) ** 2))
    bed('plane', quiet_start(y), -26, kbps=128)


# ---------- birds and beasts that no recording gave ----------
def tone(f, amp, harm=((1, 1),)):
    ph = 2 * np.pi * np.cumsum(f) / SR; return sum(a * np.sin(h * ph) for h, a in harm) * amp


def env(k, att, rel): e = np.ones(k); i, j = n(att), n(rel); e[:i] = np.linspace(0, 1, i) ** 1.5; e[-j:] *= np.linspace(1, 0, j) ** 1.5; return e


def hoopoe():
    out = []
    for i in range(3):
        g = R(420 + i); notes = 3 if i != 1 else 4; y = np.zeros(n(.2 * notes + .3)); f0 = g.uniform(540, 600)
        for j in range(notes):
            k = n(.11); t = np.arange(k) / SR; f = f0 * (1 + .04 * np.sin(np.pi * t / t[-1])); put(y, tone(f, env(k, .025, .05), ((1, 1), (2, .12), (3, .03))) + .02 * band(g.standard_normal(k), 400, 1400) * env(k, .02, .04), .05 + j * .2)
        out.append(fade(y, .005, .08))
    pack('hoopoe', out, -28)


def turkey():
    out = []
    for i in range(3):
        g = R(440 + i); y = np.zeros(n(1.5)); at = .03; rate = g.uniform(.062, .075); f0 = g.uniform(330, 400)
        for j in range(int(g.integers(13, 18))):  # the gobble: a fast string of nasal pulses that falls away
            d = rate * .8; k = n(d); t = np.arange(k) / SR; f = f0 * (1.25 - .35 * j / 17) * (1 + .2 * np.sin(np.pi * t / d))
            src = tone(f, env(k, .008, .02), tuple((h, h ** -.6) for h in range(1, 12))) + .5 * g.standard_normal(k) * env(k, .008, .02)
            put(y, unit(band(src, 550, 1100) + .7 * band(src, 1300, 2600)), at, (.5 + .5 * min(1, j / 3)) * (1 - .4 * j / 18)); at += rate * g.uniform(.92, 1.08)
        out.append(fade(y, .005, .12))
    pack('turkey', out, -26)


def bike_bell():
    g = R(450); y = np.zeros(n(.9))
    for at in (.01, .19):  # two strikes of a thumb bell
        h = modal(.6, [(2090, .5, 1), (2112, .45, .7), (3340, .3, .5), (4980, .18, .25)], g); put(y, h * np.minimum(1, t_(.6) / .0008), at, .8); put(y, band(burst(g, .03, 2500, 9000, .004), 2500, 9000), at, .3)
    pack('bike_bell', [fade(y, .001, .2)], -24)


# ---------- from recordings (CC0) ----------
def hens(): cut('hen', 'hens', 6, .15, 1.4, 250, 7000, -26, gap=.16)
def cow():
    # four clean moos picked by eye; the file also holds a voice and a stretch of noise
    x = gate(band(rd('cows', -1.9), 70, 3600), 1.6); pack('cow', [fade(x[n(a):n(b)], .05, .25) for a, b in ((2.0, 4.6), (8.3, 10.6), (10.8, 13.6), (13.8, 15.5))], -23); USED['cow'] = ['cows']
def horse(): cut('horse', 'horse', 3, .5, 3.0, 180, 7500, -23, den=1.2)
def cat(): cut('cat', 'cat', 4, .25, 1.6, 300, 6000, -27, den=1.2, gap=.12, thr=.05)


def school_bell():
    x = band(rd('bell'), 300, 8000); a = events(x, 1, .3, 4.0, .4)[0][0]; pack('school_bell', [fade(x[n(a):n(a + 4)], .005, 1.2)], -26); USED['school_bell'] = ['bell']


def door_creak():
    out = []
    for key in ('door1', 'door2'):
        x = gate(band(rd(key), 90, 7000), 1.2); a = events(x, 1, .15, 3.0, .9, .1)[0][0]; out.append(fade(x[n(a):n(min(a + 3.2, len(x) / SR))], .01, .2))
    pack('door_creak', out, -27); USED['door_creak'] = ['door1', 'door2']


def kids():
    # two takes over each other, only the far-off shape left: no word can be made out
    L = 14.0; a = rd('kids'); b = rd('kids2'); a = seamless(np.tile(a, int(n(L + 2) / len(a)) + 1), L, 1.5); b = seamless(np.tile(b, int(n(L + 2) / len(b)) + 1), L, 1.5)
    y = a / a.std() + .7 * np.roll(b, n(3.1)) / b.std(); y = loopfilt(loopfilt(y, 'high', 350, 2), 'low', 2100, 3)
    g = R(77); k = n(.9); h = np.zeros(len(y)); h[:k] = band(g.standard_normal(k) * np.exp(-np.arange(k) / n(.22)), 300, 2000); wet = np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(h), len(y))
    bed('kids_far', y / y.std() * .6 + wet / wet.std() * .7, -28); USED['kids_far'] = ['kids', 'kids2']


# ---------- recut from the earlier downloads, so that nobody can be heard talking ----------
def src(key, a, b, ch=1):
    d = os.path.normpath(D + '/../../audio/dl'); f = json.load(open(d + '/info.json'))[key]['file']
    x = np.frombuffer(subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', os.path.join(d, f), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
    return x if ch == 1 else x.reshape(-1, ch)


def strikes(x):
    """Keeps each hammer blow and its short ring; the souk voices between blows are shut out."""
    h = n(.005); e = np.sqrt((x[:len(x) // h * h].reshape(-1, h) ** 2).mean(1)); g = np.zeros(len(x))
    for i in np.flatnonzero(e > .3 * np.percentile(e, 99)):
        a = max(0, i * h - n(.006)); ring = np.concatenate([np.ones(n(.09)), np.exp(-np.arange(n(.15)) / n(.028))])[:len(x) - a]; g[a:a + len(ring)] = np.maximum(g[a:a + len(ring)], ring)
    return x * uniform_filter(g, n(.004))


def hammer():
    out = []
    for a, b in ((30.3, 33.3), (36.9, 39.9), (41.2, 44.0)):  # 33.6-36.6 has a shout on top of a blow
        x = gate(band(src('aporee_22317_25900', a - 1.6, b + 1.6), 650, 9500, 3), 2.6); out.append(fade(strikes(x[n(1.6):n(1.6 + b - a)]), .02, .12))
    pack('hammer', out, -24)


def coals():
    x = gate(band(src_life('coal', 19.6, 34.0), 1100, 12000, 6), .9)[n(1):n(13.4)]
    bed('coals', seamless(x, 11, .6), -33, kbps=56)


def src_life(key, a, b):
    f = json.load(open(os.path.normpath(D + '/../../audio_dl/info.json')))[key]['file']
    return np.frombuffer(subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)


ALL = [hammer, coals, step_mud, step_carpet, gear, plane, hoopoe, turkey, bike_bell, hens, cow, horse, cat, school_bell, door_creak, kids]
for f in ALL:
    if not ONLY or f.__name__ in ONLY:
        try: f()
        except Exception as e: print('FAILED', f.__name__, repr(e))

# manifest and credits
mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update(json.load(open(dsp.WORK + '/index_parts.json'))); json.dump(man, open(mp, 'w'), separators=(',', ':'))
cp = ROOT + '/docs/credits/v3_sound.json'; old = json.load(open(cp)) if os.path.exists(cp) else []
rec = [dict(what=f'audio/{f}.m4a', title=INFO[k]['title'], author=INFO[k]['author'], link=INFO[k]['page'], licence=INFO[k]['licence'], changes='cut, filtered, denoised, looped or mixed, loudness matched') for f, ks in USED.items() for k in ks]
rec = [r for r in old if r['what'].startswith('audio/') and r['what'][6:-4] not in USED] + rec
rec.append(dict(what='new synthesised files in public/assets/audio: step_mud, step_carpet, gear, plane, hoopoe, turkey, bike_bell', title='synthesis', author='tools/audio/v3.py, written for this game', link=None, licence='same as the project', retrieved=str(datetime.date.today())))
json.dump(rec, open(cp, 'w'), indent=1, ensure_ascii=False)
