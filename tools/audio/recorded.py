"""Cuts, cleans and loops the downloaded recordings. Usage: python recorded.py <download dir> (after fetch.py)"""
import sys, json, glob, datetime
from scipy.signal import stft, istft
from scipy.ndimage import uniform_filter
from dsp import *
from sfx import pack, field_crickets

DL = sys.argv[1]; INFO = json.load(open(DL + '/info.json')); USED = {}


def rd(key, a, b, ch=1):
    p = INFO[key]['file']; r = subprocess.run([FF, '-v', 'error', '-ss', str(a), '-t', str(b - a), '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, '<f4').astype(float); return x if ch == 1 else x.reshape(-1, ch)


def gate(x, strength=2.2, floor=.03):
    """Spectral gate; the noise profile is the quiet third of the clip in each band."""
    F, T, Z = stft(x, SR, nperseg=2048, noverlap=1536); M = np.abs(Z); N = np.percentile(M, 33, axis=1, keepdims=True); G = np.clip(1 - (strength * N / (M + 1e-9)) ** 2, floor, 1); G = uniform_filter(G, (5, 5)); return istft(Z * G, SR, nperseg=2048, noverlap=1536)[1][:len(x)]


def takes(name, key, cuts, lo, hi, lu, order=4, pad_=1.6, **k):
    out = []
    for a, b in cuts:
        s = max(0, a - pad_); x = rd(key, s, b + pad_); x = filt(filt(x, 'high', lo, order), 'low', hi, order); x = gate(x, **k); out.append(fade(x[n(a - s):n(b - s)], .02, .12))
    pack(name, out, lu); USED[name] = [key]


def seamless(x, L, xf):
    """Loop of L seconds: equal-power crossfade of the end into the start."""
    a, k = n(L), n(xf); y = x[:a].copy(); w = np.linspace(0, np.pi / 2, k); w = w[:, None] if x.ndim == 2 else w; y[:k] = x[:k] * np.sin(w) + x[a:a + k] * np.cos(w); return y


takes('rooster', 'aporee_28619_32972', [(20.3, 23.5), (39.0, 42.0), (54.2, 57.2), (72.2, 75.2), (88.3, 91.3), (182.9, 185.9)], 380, 3150, -22, 6)
takes('dog', 'aporee_51373_58626', [(12.1, 14.2), (16.7, 18.8), (21.3, 23.4), (25.6, 28.4), (31.1, 33.2), (54.1, 56.0)], 230, 1450, -23, 10)
takes('sheep', 'Corner of a sheep field in summer.ogg', [(4.85, 6.3), (9.9, 11.6), (14.95, 16.4), (18.9, 20.4), (23.95, 25.8)], 220, 7000, -23, 3)
takes('donkey', '157763 felix-blume a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav', [(.2, 11.9)], 120, 7500, -21, 2, pad_=0, strength=1.2)
takes('hammer', 'aporee_22317_25900', [(30.3, 33.3), (33.6, 36.6), (36.9, 39.9), (41.2, 44.0)], 650, 9500, -24, 3, strength=2.6)

x = rd('aporee_49157_56020', 40, 63, 2); save('river', level(loopfilt(seamless(x, 20, 2), 'high', 80, 2), -26), loop=True, kbps=96); USED['river'] = ['aporee_49157_56020']
x = rd('Birdsong mild sunny day.ogg', 11.5, 35.5, 2); x = filt(x, 'high', 1100, 4); save('birds', level(seamless(x, 21, 2.5), -28), loop=True, kbps=96); USED['birds'] = ['Birdsong mild sunny day.ogg']
x = seamless(rd('aporee_51783_62256', 29.4, 42.3, 2), 11, 1.6); y = field_crickets(11); save('crickets', level(x * db(-28 - lufs(x)) + y * db(-32 - lufs(y)), -28), loop=True, kbps=96); USED['crickets'] = ['aporee_51783_62256']
# Two markets on top of each other: a busy murmur in which no single conversation can be followed
x = seamless(rd('aporee_42907_48916', 15, 45, 2), 26, 3); y = seamless(rd('aporee_33725_38795', 18, 48, 2), 26, 3); m = x * db(-26 - lufs(x)) + y[:, ::-1] * db(-27 - lufs(y)); save('bazaar', level(loopfilt(m, 'high', 150, 2), -26), loop=True, kbps=96); USED['bazaar'] = ['aporee_42907_48916', 'aporee_33725_38795']

LIC = {'http://creativecommons.org/licenses/by/3.0/': 'CC BY 3.0', 'https://creativecommons.org/licenses/by/3.0/': 'CC BY 3.0'}
AUTH = {'157763 felix-blume a-donkey-is-braying-in-his-enclosure-in-south-of-france.wav': 'Felix Blume', 'Corner of a sheep field in summer.ogg': 'earthcalling (pdsounds.org)', 'Birdsong mild sunny day.ogg': 'stephan (pdsounds.org)'}
rec = []
for f, ks in USED.items():
    for k in ks:
        i = INFO[k]; l = i['licence'] or ''; l = LIC.get(l, 'Public Domain Mark 1.0' if 'publicdomain/mark' in l else l); assert l in ('CC BY 3.0', 'Public Domain Mark 1.0', 'CC0', 'Public domain'), (k, l); rec.append(dict(file=f'audio/{f}.m4a', title=i['title'], author=AUTH.get(k) or i.get('author'), licence=l, licenceUrl=i['licence'] if str(i['licence']).startswith('http') else None, source=i['page'], changes='cut, filtered, denoised, looped or mixed, loudness matched'))
os.makedirs(ROOT + '/docs/credits', exist_ok=True)
old = json.load(open(ROOT + '/docs/credits/audio.json'))['recorded'] if os.path.exists(ROOT + '/docs/credits/audio.json') else []; rec += [q for q in old if q['file'][6:-4] not in USED]  # those of life.py stay
json.dump(dict(retrieved=str(datetime.date.today()), recorded=rec, synthetic=dict(files='every other file in public/assets/audio, including all music', by='rendered by tools/audio/*.py for this game', music='original compositions', licence='same as the project')), open(ROOT + '/docs/credits/audio.json', 'w'), indent=1, ensure_ascii=False)
