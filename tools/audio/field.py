"""Sounds cut from recordings of today with their full range: his rifle and its echo, steps on earth, a big fire, wind and crickets at night, and the last stroke of a fight.
Usage: python field.py <folder for the recordings> [names]. Missing recordings are fetched (field_sources.json)."""
import sys, os, json, subprocess, urllib.request, urllib.parse
DIR, MINE = sys.argv[1], sys.argv[2:]; sys.argv = sys.argv[:2]
from own import *
from scipy.signal import sosfilt, fftconvolve
SRC = json.load(open(HERE + '/field_sources.json')); AUDIO = ROOT + '/public/assets/audio/'


def get(k):
    v = SRC[k]; p = f'{DIR}/field_{k}{os.path.splitext(v["file"] if "file" in v else v["url"])[1]}'
    if not os.path.exists(p):
        assert v['licence'].startswith(('CC0', 'Public Domain')), (k, v['licence']); u = v.get('url') or f'https://archive.org/download/{v["item"]}/{urllib.parse.quote(v["file"])}'
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'game-audio-fetch/1.0'}), timeout=300) as r: d = r.read()
        open(p, 'wb').write(d)
    return p


def load(p, ch=2, a=0.0, b=None):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), *(['-t', str(b - a)] if b else []), '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(r, '<f4').astype(float); return x if ch == 1 else x.reshape(-1, ch)


def edge(x, t, look=.06, share=.12):
    """The first moment near t that reaches a share of the blow."""
    s = n(t - .02); m = np.abs(x if x.ndim == 1 else x.mean(1))[s:s + n(look)]; return s + int(np.argmax(m > m.max() * share))


def flt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=0)
def rms(x, a, b): return np.sqrt((x[n(a):n(b)] ** 2).mean()) + 1e-9


def shots():
    B = load(get('ak_range')); S = load(get('saiga'), 1); A = [(load(get('ak_42')), (.73, 3.9, 6.79, 9.55, 12.68)), (load(get('ak_39')), (.54, 3.77, 7.27, 10.98, 14.62))]
    near = [(x, edge(x, t)) for x, l in A for t in l]; low = [edge(S, t) for t in (.09, 4.33, 9.76)]; out = []
    for i, t in enumerate((.06, 4.62, 10.15, 14.77, 19.64, 21.66, 24.11, 26.33)): out.append((B, edge(B, t), near[i], S, low[i % 3]))
    return out


def own_ak():
    T = []
    for i, (B, b, (N, e), S, s) in enumerate(shots()):
        L = n(.34); p = n(.0015); t = np.arange(L) / SR
        real = B[max(0, b - p):b - p + L] if b >= p else np.pad(B, ((p - b, 0), (0, 0)))[:L]; real = flt(real, 'high', 55); real = real / rms(real, 0, .1)
        close = flt(N[e - p:e - p + L], 'high', 900); close = close / rms(close, 0, .04) * np.exp(-t / .03)[:, None]
        blow = flt(flt(S[s - n(.03):s - p + L], 'low', 170, 2), 'high', 38)[-L:]; blow = blow * np.exp(-t / .07); blow = blow / rms(blow, 0, .1)
        y = real + .62 * close + .3 * flt(close, 'high', 3500) + .62 * np.stack([blow, blow], 1); T.append(fade(y + .6 * flt(y, 'high', 3800, 1), .0006, .16))
    put('own_ak', T, -11, [], ceil=-1.5, kbps=192)


def unring(y, f0=((611, 30, 9), (707, 16, 12)), at=(.0, .12)):
    """Something of steel near the microphone sings after each shot. Its note is taken out once the shot itself is over."""
    z = y
    for f, cut, q in f0:
        w = 2 * np.pi * f / SR; A = 10 ** (-cut / 40); al = np.sin(w) / (2 * q); b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A]); a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A]); z = lfilter(b / a[0], a / a[0], z, axis=0)
    k = np.clip((np.arange(len(y)) / SR - at[0]) / (at[1] - at[0]), 0, 1)[:, None]; return y * (1 - k) + z * k


def own_ak_tail():
    """Only shots after which nothing else happens: a case that falls or a far door would be heard again and again."""
    C = []
    for B, b, *_ in shots():
        y = unring(flt(B[b + n(.05):b + n(1.98)], 'high', 80)); h = n(.004); q = flt(y, 'high', 1500).mean(1); e = 20 * np.log10(np.sqrt((q[:len(q) // h * h].reshape(-1, h) ** 2).mean(1)) + 1e-7); k = [i for i in range(70, len(e) - 1) if e[i] - np.median(e[i - 25:i - 2]) > 9 and i * .004 < 1.45]
        t = np.arange(len(y)) / SR; C.append((len(k), round(k[0] * .004 + .05, 2) if k else None, k[0] * .004 if k else 9, fade(y * np.exp(-np.maximum(0, t - .7) / .5)[:, None], .025, .6)))
    least = min(c[0] for c in C); T = [y for m, _, at, y in C if m <= least]; clean = list(T)
    for i, (m, _, at, y) in enumerate(C):
        if m > least and at > .35:  # its own beginning, then the end of a clean one
            z = clean[i % len(clean)]; c = n(at - .12); w = np.clip((np.arange(len(y)) - c) / n(.1), 0, 1)[:, None]; T.append(y * np.cos(w * np.pi / 2) + z * np.sin(w * np.pi / 2) * rms(y, at - .22, at - .12) / rms(z, at - .22, at - .12))
    put('own_ak_tail', T, -14.3, [], ceil=-3, kbps=128)


def feet(p, a, b, lo=70, hi=15000, apart=.2):
    """Steps of a recording: where they begin, how loud, how much room each has before the next one."""
    x = load(p, 1); y = band(x, 80, 9000); h = n(.005); e = 20 * np.log10(np.sqrt((y[:len(y) // h * h].reshape(-1, h) ** 2).mean(1)) + 1e-6); on = []
    for k in range(6, len(e) - 6):
        t = k * h / SR
        if a < t < b and e[k:k + 3].max() - e[k - 6:k - 1].mean() > 8 and (not on or t - on[-1][0] > apart): on.append((t, e[k:k + 16].max()))
    return flt(x, 'high', lo), on


def pick(on, c, sec):
    """The clearest ones near the usual loudness, spread over the whole recording."""
    med = np.percentile([l for _, l in on], 70); q = [(abs(l - med), t, min(sec, (on[i + 1][0] if i + 1 < len(on) else t + sec) - t)) for i, (t, l) in enumerate(on)]; q = sorted([z for z in q if z[2] > .2])[:c]; assert len(q) == c, len(q); return [(t, r) for _, t, r in q]


def ground(name, c, body, grit, lu, sec, k, weight):
    X, on = feet(get('boots'), *body); Y, om = feet(get('soil'), *grit); P = pick(on, c, sec); Q = pick(om, c, sec); T = []
    for (t, r), (u, q) in zip(P, Q):
        f = lambda x, t, r: (lambda y: fade(y / (np.sqrt(np.convolve(y ** 2, np.ones(n(.05)) / n(.05), 'same').max()) + 1e-9) * .1, .003, min(.12, r * .5)))(x[n(t - .012):n(t - .012 + r)])
        a, b = f(X, t, r), f(Y, u, q); lowp = flt(a, 'low', 150); T.append(stack((0, a), (0, weight * lowp), (.004, k * b)))
    T = even_takes(T, .5); put(name, T, lu, [], ceil=-2, kbps=96)
def even_takes(T, keep):
    r = np.array([10 ** (tenth(t) / 20) for t in T]); m = np.exp(np.log(r).mean()); return [t * (m / q) ** (1 - keep) for t, q in zip(T, r)]
def step_dirt(): ground('step_dirt', 14, (0, 17.5), (1, 24), -19.3, .4, .75, .5)
def run_dirt(): ground('run_dirt', 14, (17.5, 30.7), (24, 38.6), -17.2, .3, .85, .8)


def round_(x, L, xf=2.0):
    """A piece whose end runs into its beginning."""
    a, k = n(L), n(xf); y = x[:a].copy(); w = np.linspace(0, np.pi / 2, k)[:, None]; y[:k] = x[:k] * np.sin(w) + x[a:a + k] * np.cos(w); return y
def fire_big():
    """A big fire close by: its roar, its crackle, and very little of the rumble that wind makes in a microphone."""
    x = flt(load(get('bonfire'), 2, 30, 96), 'high', 160); c = flt(load(get('campfire'), 2, 268, 334), 'high', 300); r = flt(load(get('rumble'), 1, 1, 43), 'low', 220); r = np.concatenate([r, r[::-1]])[:len(x)]; r = np.stack([r, np.roll(r, n(7.3))], 1)
    e = np.sqrt(sosfiltfilt(butter(1, .25, 'low', fs=SR, output='sos'), (c ** 2).mean(1)).clip(1e-9)); c = c * (np.minimum(np.median(e) / e, 3) ** .6)[:, None]
    x = x + 1.2 * flt(x, 'high', 3500, 1); save('fire_big', level(round_(x * db(-21 - lufs(x)) + c * db(-20 - lufs(c)) + r * db(-38 - lufs(r)), 40, 3), -32.9, -2), loop=True, kbps=128)
def crickets():
    x = flt(load(get('night'), 2, 100, 166), 'high', 200); save('crickets', level(round_(x, 40, 3), -28, -3), loop=True, kbps=112)
def wind():
    x = flt(load(get('canigou'), 2, 60, 126), 'high', 170, 2); x = x + 3 * flt(x, 'high', 900, 1); save('wind', level(round_(x, 40, 4), -26.1, -3), loop=True, kbps=112)


def act_end():
    """The last stroke of a fight: the hardest bar beginning of all layers at once, left to ring."""
    A = AUDIO + 'act_'; mix = sum(np.resize(load(A + k + '.m4a')[n(PAD):n(PAD) + n(20.4878)], (n(20.4878), 2)) * g for k, g in (('low', .4), ('pulse', .7), ('drum', .9), ('big', .85), ('riff', .9)))
    bar = 1.280488; hit = max(range(16), key=lambda i: rms(mix, i * bar, i * bar + .12)); s = n(hit * bar); d = mix[s:s + n(.34)]; d = fade(d, .001, .16); room = ir(4.2, 3.4, 90, 3600, 5, pre=.02); wet = np.stack([fftconvolve(d[:, c], room[:, c]) for c in (0, 1)], 1)[:n(4.6)]
    low = load(A + 'low.m4a')[n(PAD):n(PAD) + n(4.6)]; t = np.arange(len(low)) / SR; y = low * 1.1 * (np.exp(-t / .9))[:, None]; y[:len(d)] += d * 1.15; y[:len(wet)] += wet * rms(d, 0, .15) / rms(wet, .03, .3) * .3
    save('act_end', fade(y[:n(4.6)], .001, 1.5), kbps=128)


USED = dict(own_ak=('ak_range', 'saiga', 'ak_42', 'ak_39'), own_ak_tail=('ak_range',), step_dirt=('boots', 'soil'), run_dirt=('boots', 'soil'), fire_big=('bonfire', 'campfire', 'rumble'), crickets=('night',), wind=('canigou',), act_end=())
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    mp = AUDIO + 'manifest.json'; man = json.load(open(mp)); man.update(dsp.INDEX); json.dump(dict(sorted(man.items())), open(mp, 'w'), separators=(',', ':'))
    cp = ROOT + '/docs/credits/sound_field.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; new = {f'audio/{q}.m4a' for q in names}
    rec = [r for r in old if r['what'] not in new] + [dict(what=f'audio/{q}.m4a', **{a: SRC[k][a] for a in ('title', 'author', 'link', 'licence')}, changes='cut out, filtered, put on top of each other, looped or faded, loudness matched') for q in names for k in USED[q]]
    json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)
