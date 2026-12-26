"""v3 sounds: synthesis and CC0 cuts. Usage: python -I tools/audio/v3.py <download dir> <work dir> [name ...]
The first download dir holds info.json of the new CC0 files.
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


# ---------- from recordings (CC0) ----------


def school_bell():
    x = band(rd('bell'), 300, 8000); a = events(x, 1, .3, 4.0, .4)[0][0]; pack('school_bell', [fade(x[n(a):n(a + 4)], .005, 1.2)], -26); USED['school_bell'] = ['bell']


# ---------- recut from the earlier downloads, so that nobody can be heard talking ----------


ALL = [school_bell]
for f in ALL:
    if not ONLY or f.__name__ in ONLY:
        try: f()
        except Exception as e: print('FAILED', f.__name__, repr(e))

# manifest and credits
mp = ROOT + '/public/assets/audio/manifest.json'; man = json.load(open(mp)); man.update(json.load(open(dsp.WORK + '/index_parts.json'))); json.dump(man, open(mp, 'w'), separators=(',', ':'))
cp = ROOT + '/docs/credits/v3_sound.json'; old = json.load(open(cp)) if os.path.exists(cp) else []
rec = [dict(what=f'audio/{f}.m4a', title=INFO[k]['title'], author=INFO[k]['author'], link=INFO[k]['page'], licence=INFO[k]['licence'], changes='cut, filtered, denoised, looped or mixed, loudness matched') for f, ks in USED.items() for k in ks]
rec = [r for r in old if r['what'].startswith('audio/') and r['what'][6:-4] not in USED] + rec
json.dump(rec, open(cp, 'w'), indent=1, ensure_ascii=False)
