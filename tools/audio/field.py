"""Sounds cut from recordings of today with their full range, and the tools for more of them.
Usage: python field.py <folder for the recordings> [names]. Missing recordings are fetched (field_sources.json).
A file of another team begins with `from field import *`, adds its own sources with SRC.update(...) and ends with finish(team, ...)."""
import sys, os, json, subprocess, urllib.request, urllib.parse
DIR, MINE = sys.argv[1], sys.argv[2:]; sys.argv = sys.argv[:2]
from own import *
from scipy.signal import sosfilt, fftconvolve
SRC = json.load(open(HERE + '/field_sources.json')); AUDIO = ROOT + '/public/assets/audio/'


def get(k):
    v = SRC[k]; p = f'{DIR}/field_{k}{os.path.splitext(v["file"] if "file" in v else v["url"])[1]}'
    if not os.path.exists(p):
        assert v['licence'].startswith(('CC0', 'Public Domain', 'made with Google AI')), (k, v['licence']); u = v.get('url') or f'https://archive.org/download/{v["item"]}/{urllib.parse.quote(v["file"])}'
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


def ground(name, c, body, grit, lu, sec, k, weight, key='boots'):
    X, on = feet(get(key), *body); Y, om = feet(get('soil'), *grit); P = pick(on, c, sec); Q = pick(om, c, sec); T = []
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

# ---------- the burning street and the fight in the lane ----------
def cut(k, at, sec, lo=60, hi=16000, g=1.0, a=.002, b=None, rate=1.0, lead=.006):
    """One piece from the first moment of a blow near `at`, its loudest 50 ms brought to one level."""
    x = load(get(k), 1, max(0, at - .2), at + sec * rate + .3); e = edge(x, min(at, .2)) if at else 0; y = x[max(0, e - n(lead)):][:n(sec * rate) + 1]
    y = flt(y, 'high', lo); y = flt(y, 'low', hi) if hi < 18000 else y
    if rate != 1: y = np.interp(np.arange(0, len(y) - 1, rate), np.arange(len(y)), y)
    y = y[:n(sec)]; w = n(.05); return fade(y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g, a, b or sec * .5)
def road(name, c, key, at, lu, sec, k, weight): ground(name, c, at, (24, 38.6) if name[0] == 'r' else (1, 24), lu, sec, k, weight, key)
def run_asphalt(): road('run_asphalt', 12, 'road', (.3, 9.3), -19.9, .3, .22, .6)
def step_asphalt(): road('step_asphalt', 14, 'shoes', (.5, 60), -21, .34, .18, .5)


def blast():
    """A sharp crack, the heavy body of an explosion that sinks instead of standing still, the roar with its high tones, and what comes down afterwards."""
    T = []
    for (k, t), d, r in zip((('ex10', 3.19), ('ex10', 9.76), ('ex10', 24.68), ('ex13', 19.98)), (3, 7, 11, 15), (.92, .97, .89, .95)):
        body = cut(k, t, 3.6, 30, 5200, a=.0008, b=2, rate=r); body = 1.35 * body * np.exp(-np.arange(len(body)) / SR / 2.4)
        T.append(stack((0, body), (0, cut('bang', 9.21, 2.7, 700, g=.55, a=.0006, b=1.9, rate=r + .08)), (0, cut('single', 1.47, 3.4, 40, g=.55, a=.0005, b=2.4, rate=r)), (.35, cut('rubble', d, 3.2, 300, g=.2, a=.3, b=1.9))))
    put('blast', T, -7.4, [], ceil=-1, kbps=112)
def glass_break(): put('glass_break', [cut(k, t, s, 120, 18000, a=.0008, b=.7) for k, t, s in (('pane_a', .3, 1.6), ('pane_b', .08, 1.7), ('pane_c', 2.22, 1.7), ('pane_c', 7.85, 1.7))], -13.3, [], ceil=-1, kbps=112)


def cloth_(i, sec, g): return cut('jacket', 1.5 + 2.1 * i, sec, 350, g=g, a=.02, b=sec * .7)
def body_fall(): put('body_fall', [stack((0, cut(k, t, .95, 40, 18000, a=.002, b=.5, rate=r)), (.02, cloth_(i, .5, .25))) for i, (k, t, r) in enumerate((('fall_a', .35, 1), ('fall_b', .44, 1), ('fall_c', .02, 1), ('fall_d', .84, 1), ('fall_d', 8.46, 1), ('fall_a', .35, .9)))], -15.4, [], ceil=-1.5, kbps=80)
FISTS = (('fist_a', .06), ('fist_a', .38), ('fist_b', 2.16))
BLOWS = (.22, 3.5, 4.45, 6.5, 8.04, 11.18, 14.01, 16.45, 20.06, 21.7, 22.32, 23.38, 25.3, 26.53, 29.95, 32.78)
def blow(i, sec, r, snap, low):
    """A real punch on a body; the edge of the skin and the weight behind it come from two closer recordings."""
    f = FISTS[i % 3]; return stack((0, cut('punches', BLOWS[i], sec, 50, 14000, a=.0008, b=sec * .6, rate=r)), (0, cut(*f, .09, 1800, 18000, g=snap, a=.0005, b=.06, rate=r)), (.002, cut(*f, sec, 36, 170, g=low, a=.001, b=sec * .6, rate=r * .85)), (.012, cloth_(i, sec * .9, .2)))
def hit(): put('hit', [blow(i, .34, (1, .96, 1.05)[i % 3], .16, .7) for i in range(10)], -12.9, [], ceil=-1, kbps=80)
def hit_hard(): put('hit_hard', [blow(i, .5, (.86, .9)[i % 2], .16, 1.3) for i in range(10, 16)], -10.5, [], ceil=-1, kbps=80)


def cries(name, T, lu, kbps=80):
    """Whole cries without words, from the breath before one to the silence after it."""
    T_ = []
    for k, t, d in T: s = max(0, t - .4); x = gate(flt(load(get(k), 1, s, t + d + .4), 'high', 90), 1.1, .06); T_.append(fade(x[n(max(0, t - .04 - s)):n(t + d + .12 - s)], .012, .11))
    put(name, T_, lu, [], ceil=-2, kbps=kbps)
def grunt(): cries('grunt', [('fighter', t, d) for t, d in ((.54, .2), (5.37, .19), (9.07, .25), (13.75, .2), (18.28, .19), (23.51, .2))] + [('efforts', t, d) for t, d in ((.17, .26), (3.02, .23), (7.36, .25), (8.74, .21))], -18.5)
def hurt(): cries('hurt', [('efforts', t, d) for t, d in ((4.26, .25), (5.61, .49), (10.13, .34), (11.65, .36), (13.37, .6))] + [('pain_b', t, d) for t, d in ((.69, .33), (1.99, .34), (3.93, .35), (5.37, .55))], -16)
def call_hurt(): cries('call_hurt', [('pain_a', t, d) for t, d in ((10.39, .89), (19.28, .85), (21.85, .89), (7.14, 1.0))] + [('pain_b', t, d) for t, d in ((4.54, .46), (6.83, .51))], -16.7)
def breath(): cries('breath', [('gasp', t, .9) for t in (13.5, 14.1, 19.2, 20.8, 22.65, 24.5, 36.3, 38.35)], -26.2)


def own_kaka_tail():
    """What the land answers to the old rifle, with its high tones."""
    T = []
    for i, t in ((23, .96), (25, 9.35), (24, 9.69), (26, 10.38), (25, 18.75)):
        x = load(get(f'mosin_{i}'), 2, t - .1, t + 3.1); y = flt(x[edge(x, .1) + n(.05):][:n(2.85)], 'high', 90); s = np.arange(len(y)) / SR; T.append(fade(y * np.exp(-np.maximum(0, s - 1) / .7)[:, None] + .3 * flt(y, 'high', 2500, 1), .025, .9))
    put('own_kaka_tail', T, -17, [], ceil=-3, kbps=112)


def smooth(x, sec): return np.sqrt(sosfiltfilt(butter(1, 1 / sec, 'low', fs=SR, output='sos'), (x ** 2).mean(1)).clip(1e-8))
def even(x, sec, k): e = smooth(x, sec); m = np.median(e); return x * (m / np.maximum(e, m * .05))[:, None] ** k
def mid(x, lo, hi, o=1): return sosfiltfilt(butter(o, (lo, hi), 'band', fs=SR, output='sos'), x, axis=0)
def act_bed():
    """The slow piece behind Sangar's fights. Every stroke of it becomes a swell that nobody hears begin; it comes and goes four times in 84 s, and a small speaker can play it."""
    L = 84; g = np.random.default_rng(2); t = np.arange(n(14)) / SR; h = g.standard_normal((len(t), 2)) * ((1 - np.exp(-t / 1.1)) * np.exp(-t / 3.2))[:, None]; h /= np.sqrt((h ** 2).sum(0)); full = lambda x: np.sqrt((x ** 2).mean()) + 1e-9
    x = even(load(get('iron'), 2, 0, 108), 2.5, .75); x = np.stack([fftconvolve(x[:, c], h[:, c])[:len(x)] for c in (0, 1)], 1); x = mid(x, 55, 4200, 2); x = x + 2.2 * mid(x, 320, 2600)
    d = mid(x, 45, 160, 2); d = d / np.abs(d).max(); o = mid(np.tanh(d * 4) ** 2 * np.sign(d), 130, 700, 2); x = x + o * full(x) * .45 / full(o)
    x = even(round_(x[n(4):], L, 5), 1.5, .8); t = np.arange(n(L)) / SR; e = .12 + sum(k * np.exp(-.5 * ((t - p - s) / (5.2 * w)) ** 2) for p, k, w in ((10, 1, 1), (33, .85, 1), (56, 1, 1.2), (75, .6, .7)) for s in (-L, 0, L))
    save('act_bed', level(x / full(x) * e[:, None], -18, -1.5), loop=True, kbps=96, ins=[0, 22, 43, 66])


def act_end():
    """The last stroke of a fight: the hardest bar beginning of all layers at once, left to ring."""
    A = AUDIO + 'act_'; mix = sum(np.resize(load(A + k + '.m4a')[n(PAD):n(PAD) + n(20.4878)], (n(20.4878), 2)) * g for k, g in (('low', .4), ('pulse', .7), ('drum', .9), ('big', .85), ('riff', .9)))
    bar = 1.280488; hit = max(range(16), key=lambda i: rms(mix, i * bar, i * bar + .12)); s = n(hit * bar); d = mix[s:s + n(.34)]; d = fade(d, .001, .16); room = ir(4.2, 3.4, 90, 3600, 5, pre=.02); wet = np.stack([fftconvolve(d[:, c], room[:, c]) for c in (0, 1)], 1)[:n(4.6)]
    low = load(A + 'low.m4a')[n(PAD):n(PAD) + n(4.6)]; t = np.arange(len(low)) / SR; y = low * 1.1 * (np.exp(-t / .9))[:, None]; y[:len(d)] += d * 1.15; y[:len(wet)] += wet * rms(d, 0, .15) / rms(wet, .03, .3) * .3
    save('act_end', fade(y[:n(4.6)], .001, 1.5), kbps=128)


USED = dict(own_ak=('ak_range', 'saiga', 'ak_42', 'ak_39'), own_ak_tail=('ak_range',), step_dirt=('boots', 'soil'), run_dirt=('boots', 'soil'), fire_big=('bonfire', 'campfire', 'rumble'), crickets=('night',), wind=('canigou',), act_end=(), act_bed=('iron',),
            run_asphalt=('road', 'soil'), step_asphalt=('shoes', 'soil'), blast=('ex10', 'ex13', 'bang', 'single', 'rubble'), glass_break=('pane_a', 'pane_b', 'pane_c'), body_fall=('fall_a', 'fall_b', 'fall_c', 'fall_d', 'jacket'), hit=('punches', 'fist_a', 'fist_b', 'jacket'), hit_hard=('punches', 'fist_a', 'fist_b', 'jacket'),
            grunt=('fighter', 'efforts'), hurt=('efforts', 'pain_b'), call_hurt=('pain_a', 'pain_b'), breath=('gasp',), own_kaka_tail=('mosin_23', 'mosin_24', 'mosin_25', 'mosin_26'))
def finish(team, names, used, src, how=None):
    """Manifest and credits of a team's sounds. A sound made anew leaves the credits of whoever made it before."""
    mp = AUDIO + 'manifest.json'; man = json.load(open(mp)); man.update(dsp.INDEX); write_index(man); C = ROOT + '/docs/credits/'; new = {f'audio/{q}.m4a' for q in names}
    for f in sorted(os.listdir(C)):
        if f == 'radio.json': continue  # what the radio plays, not a credit
        r = json.load(open(C + f)); q = r if isinstance(r, list) else r.get('recorded', []); k = [e for e in q if not (isinstance(e, dict) and (e.get('what') or e.get('file')) in new)]
        if len(k) != len(q): json.dump(k if q is r else {**r, 'recorded': k}, open(C + f, 'w'), indent=1, ensure_ascii=False)
    cp = f'{C}sound_{team}.json'; old = json.load(open(cp)) if os.path.exists(cp) else []
    rec = old + [dict(what=f'audio/{q}.m4a', **{a: src[k][a] for a in ('title', 'author', 'link', 'licence')}, changes=(how or {}).get(q, 'cut out, filtered, put on top of each other, looped or faded, loudness matched')) for q in names for k in used[q]]
    json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)


if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('field', names, USED, SRC, {'act_bed': 'slowed, every stroke softened into a swell, looped, loudness matched'})
