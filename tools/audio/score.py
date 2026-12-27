"""Music and the signals of the screens, out of real recordings. Usage: python score.py <folder for the recordings> [names]. Missing recordings are fetched (score_sources.json)."""
from field import *
import re
from functools import lru_cache
SRC.update(json.load(open(HERE + '/score_sources.json')))
for k, v in SRC.items():  # field.py fetches what is free of conditions; the rubab asks for its maker's name, which stands in the credits
    p = f'{DIR}/field_{k}{os.path.splitext(v.get("file") or v["url"])[1]}'
    if v['licence'] == 'CC BY 4.0' and not os.path.exists(p): urllib.request.urlretrieve(v.get('url') or f'https://archive.org/download/{v["item"]}/{v["file"]}', p)
BAR = 1.280488  # one bar: low, the string of hiding, has a whole number of these
def full(x): return np.sqrt((x ** 2).mean()) + 1e-9
def tuned(x, semi): f = Fraction(2 ** (-semi / 12)).limit_denominator(400); return resample_poly(x, f.numerator, f.denominator, axis=0)


def mist(x, rise, fall, seed):
    """Every stroke becomes a swell that nobody hears begin."""
    g = np.random.default_rng(seed); t = np.arange(n(fall * 4)) / SR; h = g.standard_normal((len(t), 2)) * ((1 - np.exp(-t / rise)) * np.exp(-t / fall))[:, None]
    h /= np.sqrt((h ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], h[:, c]) for c in (0, 1)], 1)


def overtones(x, k):
    """The octaves of the lowest tones, so that a small speaker plays them too."""
    d = mid(x, 45, 160, 2); d = d / np.abs(d).max(); o = mid(np.tanh(d * 4) ** 2 * np.sign(d), 130, 700, 2); return x + o * full(x) * k / full(o)


def act_low():
    """While he hides: the same recording as the slow piece of the fights (act_bed), two half tones deeper, only the places where one low string is left to hum. D, as the old layers."""
    src = load(get('iron')); L = 48 * BAR; o = np.zeros((n(L + 45), 2)); at = 0
    for i, (a, b, g) in enumerate(((36.6, 47, 1), (20.2, 30, 1), (12.4, 17, .5), (37, 46.8, .95), (20.6, 29.5, 1), (12.8, 16.8, .45), (36.8, 46.5, 1), (20.2, 29, 1))):
        p = even(fade(tuned(src[n(a):n(b)], -2), .4, .8), 1.2, .8); y = mist(p / full(p), 1.8, 3.6, 20 + i); y *= g / full(y[:len(p)]); k = n(at); y = y[:len(o) - k]; o[k:k + len(y)] += y; at += len(p) / SR * .86
    o = mid(o, 48, 1800, 2); o = overtones(o + 1.6 * mid(o, 260, 1500), .4); x = round_(even(o, 1.5, .7)[n(5):], L, 5); t = np.arange(n(L)) / SR
    x = x / full(x) * (1 + .3 * np.cos(2 * np.pi * (t - 9) * 2 / L) + .12 * np.cos(2 * np.pi * (t - 30) * 5 / L))[:, None]; save('act_low', press(x, -20.9, -3), loop=True, kbps=72, coder='fast', bar=BAR, beat=.182927)


# ---------- the signals of the screens: the same few strings, struck once or twice, and things of wood and paper ----------
@lru_cache(maxsize=None)
def mono(k): return load(get(k), 1)
def string(k, at, sec, semi=0, g=1.0, b=None, lo=60, hi=15000, bright=1.8):
    """One stroke on a real string, from its first moment until the hand comes back."""
    x = mono(k); e = edge(x, max(at, .02)); y = flt(flt(x[max(0, e - n(.004)):][:n(sec * 2 ** (semi / 12)) + 200], 'high', lo), 'low', hi); y = tuned(y, semi)[:n(sec)]; y = y + bright * flt(y, 'high', 2600, 1)
    w = n(.05); return fade(y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g, .002, min(b or sec * .7, len(y) / SR * .9))
TUNE = dict(rubab_01=46.92, rubab_03=47, rubab_10=52.12, rubab_11=69.64, rubab_20=57.64, rubab_61=68.48, rubab_70=48.28, rubab_71=66.16, oud_g=43.04, oud_a=45.06, oud_c=48.06, baglama=49.98, tar=62.08, gutbass=42.06)  # measured; 60 is the middle C. Strokes in which other strings speak louder than the one struck are left out; rubab_10 is a D with its fifth, good for a D alone
def tone(k, midi, sec, g=1.0, at=None, **o): return string(k, dict(tar=.05, gutbass=.38, baglama=0, oud_g=.03, oud_a=.03).get(k, .02) if at is None else at, sec, midi - TUNE[k], g, **o)
def low_(sec, midi, g=1.0): return tone('gutbass', midi, sec, g, lo=45)
def a2(sec=.98, g=1.0, k='rubab_03'): return tone(k, 45, sec, g)
def d3(sec=.98, g=1.0): return tone('rubab_10', 50, sec, g)
def d3_long(sec, g=1.0): return tone('baglama', 50, sec, g, bright=.8)
def d4(sec, g=1.0): return tone('tar', 62, sec, g)
def pick(i, g):
    """The plectrum on the skin: the edge that the strokes above have lost."""
    return string(('rubab_53', 'rubab_55', 'rubab_56')[i % 3], .01, .16, 0, g, .12, lo=1500, hi=17000, bright=.5)
def around(y, wet, sec, seed=5):
    """The same strokes with a little stone round them, and silence at the end."""
    y = np.pad(y, (0, n(sec) - len(y))) if len(y) < n(sec) else y[:n(sec)]; h = ir(1.6, 1.3, 180, 7000, seed); q = np.stack([fftconvolve(y, h[:, c])[:len(y)] for c in (0, 1)], 1); return fade(np.stack([y, y], 1) + q * wet * full(y) / full(q), .001, sec * .4)


def ui_objective():
    """A new goal: two strokes on the rubab, the lower one first."""
    put('ui_objective', [around(stack((0, a2(.9, .75, k)), (t, d3(.98)), (t + .004, d3_long(1.5, .5)), (0, pick(i, .16)), (t, pick(i + 1, .22))), .3, 1.9) for i, (k, t) in enumerate((('rubab_03', .17), ('rubab_01', .16), ('rubab_01', .18)))], -13.4, [], ceil=-3, kbps=96)
def ui_toast(): put('ui_toast', [around(stack((0, tone(k, 50, .7, 1, at, b=.55)), (.003, d3_long(.7, d)), (0, pick(i, .1))), .3, 1.2) for i, (k, at, d) in enumerate((('rubab_10', .02, .35), ('rubab_10', 1.13, .3), ('rubab_70', 0, .5)))], -16.9, [], ceil=-3, kbps=80)
def ui_start():
    """A mission begins: the lowest string first, then the hand goes slowly up over the others."""
    put('ui_start', [around(stack((0, low_(2.8, 38)), (.03, a2(.98, .5)), (.36, a2(.98, .6, 'rubab_01')), (.68, d3(.98, .85)), (.684, d3_long(1.95, .55)), (0, pick(0, .12)), (.36, pick(1, .1)), (.68, pick(2, .2))), .35, 2.8)], -13.3, [], ceil=-3, kbps=128)
def ui_pass():
    """It is done: one slow stroke over all strings, open and left to ring."""
    put('ui_pass', [around(stack((0, low_(3.5, 38, .9)), (.07, a2(.98, .7)), (.15, d3(.98, .8)), (.155, d3_long(1.95, .6)), (.24, d4(3.3, .55)), (1.1, a2(.98, .35, 'rubab_01')), (1.34, d3(.98, .4)), (.07, pick(0, .14)), (.155, pick(1, .18)), (.24, pick(2, .16)), (1.34, pick(1, .08))), .4, 3.6)], -10.8, [], ceil=-2, kbps=128)
def ui_fail():
    """It went wrong, or they have found him: one low string at once, half a tone too high, and it sinks to its place."""
    put('ui_fail', [around(stack((0, low_(1.2, 39)), (0, tone('rubab_03', 39, .5, .55, b=.4)), (.62, low_(2.8, 38, .75)), (.63, a2(.98, .3)), (0, pick(1, .16)), (.62, pick(2, .1))), .35, 3.6)], -13.2, [], ceil=-3, kbps=128)


def ui_click():
    """A wooden piece set down on a wooden board."""
    T = [stack((0, cut('chess', t, .17, 90, 17000, a=.0008, b=.12)), (0, cut('fingers', u, .12, 1500, 18000, g=.45, a=.001, b=.09))) for t, u in zip((3.82, 4.03, 4.3, 4.6, 19.37, 22.34, 24.39, 30.11, 35.67, 40.94, 43.9, 46.74), (19.93, 20.1, 30.6, 30.77, 31.09, 53.36, 64.57, 64.88, 65.04, 52.73, 19.75, 52.88))]
    put('ui_click', T, -18, [], ceil=-3, kbps=72)
def ui_hover():
    """A fingertip on the same board."""
    put('ui_hover', [cut('fingers', t, .11, 110, 15000, a=.002, b=.08) for t in (19.75, 19.93, 20.1, 20.26, 20.43, 30.77, 30.92, 31.09, 31.27, 52.42, 52.73, 64.88)], -29, [], ceil=-10, kbps=64)
def ui_pay():
    """Notes counted off a bundle, and two coins put on top."""
    T = [stack((0, cut('notes', a, .2, 250, 17000, a=.004, b=.1)), (.17, cut('notes', b, .2, 250, 17000, g=.8, a=.004, b=.1)), (.33, cut('notes2', c, .3, 200, 17000, g=.9, a=.004, b=.2)), (.52, cut('coins', d, .4, 400, 17000, g=.5, a=.001, b=.3))) for a, b, c, d in ((.2, .33, 1.72, .87), (1.25, 1.39, 3.21, 1.48), (2.88, 3.0, 1.41, 2.17), (5.42, 5.78, 1.72, 3.92))]
    put('ui_pay', T, -19, [], ceil=-3, kbps=80)


# ---------- the first screen ----------
@lru_cache(maxsize=None)
def note(midi, i):
    """One note of three real instruments at once: the rubab gives the edge, the oud the body, the baglama the ring."""
    near = lambda l: min(l, key=lambda q: abs(TUNE[q[0]] - midi)); k, at = near(((('rubab_03', .02), ('rubab_70', 0)), (('rubab_01', .02), ('rubab_70', 0)))[i % 2]) if midi != 50 else (('rubab_10', .02), ('rubab_10', 1.13))[i % 2]
    o, sec = near((('oud_g', 1.4), ('oud_a', 2.7), ('oud_c', 1.5))); up = lambda q: 2 ** ((TUNE[q] - midi) / 12)
    return stack((0, tone(k, midi, .95, .8, at)), (.002, tone(o, midi, sec * up(o), .75, hi=6000)), (.004, tone('baglama', midi, 1.9 * up('baglama'), .4, bright=.8)), (0, pick(i, .1)))


def music_title():
    """The first screen: a low hum as in the fights' slow piece, a gut string now and then, and single strokes with long silences between them. Nothing to hum along to."""
    L = 84; src = load(get('iron')); fl = np.zeros((n(L + 45), 2)); at = 0
    for i, (a, b, g) in enumerate(((36.6, 47, 1), (20.2, 30, .9), (37, 46.8, 1), (12.4, 17, .5), (20.6, 29.5, .9), (36.8, 46.5, 1), (12.8, 16.8, .5), (37, 47, 1), (20.2, 29, .9), (36.6, 47, 1), (20.4, 30, .9))):
        p = even(fade(tuned(src[n(a):n(b)], -2), .4, .8), 1.2, .8); y = mist(p / full(p), 1.8, 3.6, 60 + i); y *= g / full(y[:len(p)]); k = n(at); y = y[:max(0, len(fl) - k)]; fl[k:k + len(y)] += y; at += len(p) / SR * .86
    fl = overtones(mid(fl, 48, 2600, 2) + 2 * mid(fl, 300, 2200), .4); fl = round_(even(fl, 1.5, .7)[n(5):], L, 5); t = np.arange(n(L)) / SR; fl = fl / full(fl) * (.75 + .25 * np.cos(2 * np.pi * (t - 14) * 3 / L))[:, None]
    dry, far = np.zeros((n(L), 2)), np.zeros((n(L), 2)); G = np.random.default_rng(4)
    for at, m, v in ((2, 45, .8), (3.15, 50, 1), (11.6, 50, .7), (12.9, 48, .75), (20.2, 45, .9), (28.3, 45, .7), (29.3, 50, .85), (31.6, 51, .7), (33.2, 50, .6), (43, 43, .85), (44.2, 45, .75), (52.4, 50, .8), (53.1, 45, .55), (61.8, 48, .7), (63, 50, .85), (64.4, 45, .75), (73.6, 45, .6), (74.8, 50, .55)):
        y = note(m, int(at)); y = y * (1 - .55 * np.exp(-np.arange(len(y)) / SR / .16)); add(dry, y, n(at + G.normal(0, .02)), v, -.12); add(far, y, n(at), v, .12)
    for at, m, v in ((2, 38, .72), (20.2, 38, .6), (31.6, 39, .5), (43, 36, .62), (63, 38, .68)): y = tone('gutbass', m, 8.5, b=4, lo=40, bright=2.5); add(dry, y, n(at), v * .9); add(far, y, n(at), v * .4)
    wet = reverb(far, ir(5, 4.2, 140, 4500, 9, pre=.03)); x = dry + wet * full(dry) / full(wet) * 1.15 + fl * full(dry) * 1.5
    save('music_title', level(x, -19.5, -2), loop=True, kbps=96, coder='fast', bar=2.0)


# ---------- the man who plays in the tea house and in the street ----------
RUB = (('rubab_01', .02), ('rubab_70', 0), ('rubab_03', .02), ('rubab_20', 0), ('rubab_71', 0), ('rubab_61', 0), ('rubab_11', 0))
@lru_cache(maxsize=None)
def finger(midi, i, sec, bright):
    """A stroke on a long-necked lute: the nearest of two recorded lutes, and one of the three nearest rubab strokes, so that no two of the same note are alike."""
    q, a = sorted(RUB, key=lambda q: abs(TUNE[q[0]] - midi))[i % 3]
    return stack((0, tone('baglama' if midi < 57 else 'tar', midi, sec, b=sec * .5, bright=bright)), (.002 * (i % 3), tone(q, midi, min(sec, .7), .45 + .1 * (i % 2), a, bright=bright)), (0, pick(i, .14)))


def dambura():
    """Our own tune, two strings in a galloping rhythm, every stroke a recorded one."""
    G = np.random.default_rng(7); PH = [[7, 7, 9, 7, 5, 3], [5, 5, 7, 5, 3, 2], [3, 2, 0, 2, 3, 5], [7, 5, 3, 2, 0, 0], [12, 12, 10, 9, 7, 9], [10, 9, 7, 5, 7, 7], [5, 7, 5, 3, 2, 3], [2, 3, 2, 0, 0, 0]]; order = [0, 1, 0, 3, 4, 5, 6, 7, 2, 3, 4, 5, 0, 1, 6, 7]
    beat = .31; L = n(len(order) * 6 * beat); o = np.zeros(L); c = 0
    def play(y, at, g):
        i = (n(at) + np.arange(len(y))) % L; o[i] += y * g
    for bi, b in enumerate(order):
        for k, step in enumerate(PH[b]):
            t = (bi * 6 + k) * beat + G.normal(0, .006); v = (1 if k in (0, 3) else .72) * G.uniform(.88, 1.1); c += 1
            play(finger(50 + step, c, 1.2, 1.6), t, .5 * v); play(finger(45, c + 2, 1.0, 1.2), t + .009, .3 * v)
            if k % 3 != 2 or bi % 4 == 3: u = t + beat * .5; play(finger(50 + step, c + 3, .5, 2), u, .24 * G.uniform(.8, 1.1)); play(finger(45, c + 5, .45, 1.6), u + .007, .16)
            if k in (0, 3): play(cut('fingers', (19.93, 20.1, 30.77, 31.09)[c % 4], .12, 90, 9000, a=.001, b=.09), t, .16)
    save('dambura', level(o, -13.9, -2), loop=True, kbps=96, coder='fast')


# ---------- walking about: the notes stand in calm.py ----------
@lru_cache(maxsize=None)
def plectrum(midi, kind, r):
    """A stroke on the rubab. The skin and the plectrum come from the nearest recorded rubab strokes, never the same one twice in a row; an oud or a tar lets the note ring on, a baglama or a tar gives the bright edge. d firm, u light, s soft."""
    k, at = sorted(RUB, key=lambda q: abs(TUNE[q[0]] - midi))[r % 3]; sec, hi, edge_ = dict(d=(2.0, 15000, .4), u=(1.3, 13000, .26), s=(2.6, 7000, .12))[kind]
    ring = 'tar' if midi > 55 else min(('oud_g', 'oud_a', 'oud_c'), key=lambda q: abs(TUNE[q] - midi)); had = dict(tar=3.8, oud_g=1.4, oud_a=2.7, oud_c=1.5)[ring] * 2 ** ((TUNE[ring] - midi) / 12); room = dict(rubab_11=1, rubab_20=1, rubab_70=.5, rubab_71=.8).get(k, .85) * 2 ** ((TUNE[k] - midi) / 12)
    y = stack((0, tone(k, midi, min(room, sec), 1, at, hi=hi, bright=3.2)), (.003, tone(ring, midi, min(sec, had), .5 if midi > 47 else .35, hi=min(hi, 10000), bright=3.5)), (.002, tone('baglama' if midi < 60 else 'tar', midi, min(sec, 1.9 * 2 ** ((50 - midi) / 12)), .3 if kind == 's' else .5, bright=2.5)), (0, pick(r, edge_ * (.8 + .1 * (r % 5))))); return y / np.abs(y).max()
def dambura_(midi, kind, r): y = finger(midi, r, dict(d=1.9, u=1.2, s=1.9)[kind], dict(d=1.6, u=1.2, s=.3)[kind]); return y / np.abs(y).max()
@lru_cache(maxsize=None)
def ney(i):
    """A phrase of a real ney, from breath to breath, brought down to D: it leans on A."""
    a, b = ((1.95, 8.0), (8.85, 14.0), (14.9, 20.3), (21.9, 27.9))[i]; x = load(get('ney'), 1, a, b); y = tuned(flt(x, 'high', 150), -5.8); y = fade(y, .05, .7); return y / np.abs(y).max()
def hum_(chord, sec, seed):
    """Low strings left to ring until no stroke can be heard any more."""
    o = np.zeros((n(sec + 14), 2)); g = np.random.default_rng(seed)
    for m in chord:
        x = np.zeros((n(sec), 2)); t = g.uniform(0, 1.5)
        while t < sec - 1: y = tone('gutbass' if m < 50 else 'oud_a', m, min(3.5, sec - t), bright=0, lo=40, hi=700); y = np.stack([y, y], 1); i = n(t); y = y[:len(x) - i]; x[i:i + len(y)] += y; t += g.uniform(2.2, 3.2)
        y = mist(x, 2.2, 3, seed % 1000 + m); o[:min(len(o), len(y))] += y[:len(o)] / full(y) * (1 if m < 50 else .6)
    return overtones(o + 1.2 * mid(o, 45, 90, 2), .3)


def walk(name):
    import calm
    calm.PLAY.update(rubab=plectrum, dambura=dambura_, ney=ney, hum=hum_, room=load(AUDIO + 'ir_niche.m4a')); y = getattr(calm, name)(); save('calm_' + name, y, kbps=88, coder='fast')
    p = ROOT + '/docs/credits/radio.json'; L = open(p).read().split('\n'); f = f'"audio/calm_{name}.m4a"'; L = [re.sub(r'"secs":[\d.]+,"lufs":-?[\d.]+', f'"secs":{len(y) / SR:.1f},"lufs":{lufs(y):.1f}', l) if f in l else l for l in L]; open(p, 'w').write('\n'.join(L))
def calm_morning(): walk('morning')
def calm_noon(): walk('noon')
def calm_evening(): walk('evening')
def calm_night(): walk('night')
def calm_cliff(): walk('cliff')
def calm_lakes(): walk('lakes')


# ---------- the older missions: the notes stand in music.py ----------
LONG = dict(ney=(('ney', 4.72, 7.3, 74.8), ('ney', 11.3, 13.8, 74.82), ('bansuri', 1.55, 3.6, 66.78), ('bansuri', 4.7, 11.5, 63.17), ('bansuri2', 5.6, 7.85, 67.01), ('bansuri2', 10, 14, 66.94)),
            ghay=(('erhu', 5.15, 6.15, 68.75), ('erhu', 14.98, 17.1, 64.9), ('erhu', 20.92, 21.85, 68.99), ('erhu', 26.95, 28.3, 66.97), ('erhu', 31.05, 33.05, 71.99), ('cello', .75, 3.65, 57.42), ('cello', 16.9, 19.55, 56.53), ('cello', 55.3, 58, 56.55), ('cello', 4.5, 8.2, 45.54), ('cello', 42.7, 44.4, 45.29), ('cello', 61.6, 64.4, 42.66)))
@lru_cache(maxsize=None)
def held(kind, midi, sec, r):
    """One long note, blown or bowed, from the nearest recorded ones; a short recording goes on in itself."""
    k, a, b, m = sorted(LONG[kind], key=lambda q: abs(q[3] - midi))[r % 2]; x = flt(mono(k)[n(a):n(b)], 'high', 60 if midi < 60 else 180); y = tuned(x, midi - m); y = y / np.sqrt(np.convolve(y ** 2, np.ones(n(.3)) / n(.3), 'same') + (y ** 2).mean() * .1); w = n(.22); c = np.sin(np.linspace(0, np.pi / 2, w)); o = y
    while len(o) < n(sec): o = np.concatenate([o[:-w], o[-w:] * c[::-1] + y[n(.1):][:w] * c, y[n(.1) + w:]])
    return o[:n(sec)]


def line_(notes, kind, seed=0):
    """notes: (start s, length s, midi, velocity). Joined notes run into each other, as under one breath or one bow. Returns (audio, start)."""
    t0 = notes[0][0]; o = np.zeros(n(notes[-1][0] + notes[-1][1] - t0 + .5))
    for i, (s, d, m, v) in enumerate(notes):
        y = held(kind, m, round(d + .14, 3), seed + i); t = np.arange(len(y)) / SR; y = fade(y, .07, .16) * (.8 + .2 * np.sin(np.pi * t / t[-1])) * v; k = n(s - t0); y = y[:len(o) - k]; o[k:k + len(y)] += y
    return fade(o / np.abs(o).max(), .01, .05), t0


@lru_cache(maxsize=None)
def drum_(kind, r):
    """D bass and S slap of a hand drum, T rim and k light finger of a darbuka, B the large frame drum; the bass tuned to D, the others to A."""
    k, at, sec, semi = dict(D=(('bendir', .17, .8, -3.7), ('darbuka_low', .69, .45, -3.9), ('darbuka_low', 1.62, .45, -3.9), ('darbuka_low', 2.31, .45, -3.9)), T=tuple(('darbuka', t, .34, -1.5) for t in (.52, 1.03, 1.56, 3.79)), k=tuple(('darbuka', t, .15, -1.5) for t in (.87, 1.40, 1.89, 4.65)),
        S=tuple(('darbuka_low', t, .2, 0) for t in (.46, 1.15, 2.08, 2.77)), B=(('framedrum', .03, .38, -.6), ('framedrum', .03, .38, -.5), ('framedrum', .03, .38, -.7), ('bendir', .17, .8, -8.7)))[kind][r % 4]
    y = tuned(load(get(k), 1, max(0, at - .012), at + sec), semi); y = flt(y, 'high', dict(D=150, B=75, k=220).get(kind, 60)); return fade(y / np.abs(y).max(), .0005, sec * .4)


def older(name):
    import music
    kinds = dict(d=(1.9, 1.6, 1.4), u=(1.2, 1.2, 1), m=(.3, 1.4, .11), s=(1.9, .4, 1.6))
    def string_(midi100, kind, r): sec, bright, had = kinds[kind]; y = fade(finger(midi100 / 100, r, sec, bright)[:n(had)], .0004, .09); return y / np.abs(y).max()
    def knock_(r): y = cut('fingers', (19.93, 20.1, 30.77, 31.09)[r % 4], .12, 90, 9000, a=.001, b=.09); return y / np.abs(y).max()
    def scrape_(r): y = cut('scrape', (.6, 2.1, 3.6, 5.1)[r % 4], .45, 300, 9000, a=.08, b=.25); return y / np.abs(y).max()
    def pad_(chord, sec, seed, *_): return hum_(tuple(sorted({m + 12 if m < 33 else m for m in chord if m < 60})), sec, seed)
    vars(music).update(string=string_, knock=knock_, scrape=scrape_, drum=drum_, line=line_, pad=pad_); getattr(music, name)()
def music_explore(): older('explore')
def music_tense(): older('tense')
def music_chase(): older('chase')
def music_finale(): older('finale')


# ---------- the nights of Sangar: layers on one beat, 112 a minute, that src/audio/action.ts brings in and takes out ----------
BEAT, BARS = 60 / 112, 16
OFF = -.026  # where the first beat of Shamanistic stands
def turn(x, a, L, k=.3):
    """L seconds from a, whose end runs into what stands before a."""
    i, m, w = n(a), n(L), np.linspace(0, np.pi / 2, n(k))[:, None]; y = x[i:i + m].copy(); y[-len(w):] = y[-len(w):] * np.cos(w) + x[i - len(w):i] * np.sin(w); return y
def part(bar, bars): return turn(np.pad(load(get('shaman')), ((n(.6), 0), (0, 0))), .6 + OFF + bar * 4 * BEAT, bars * 4 * BEAT)
def clear(x, up): return x + up * flt(x, 'high', 500, 1)  # small speakers have no lowest octave
def iron(L, swells):
    """Slow Iron: its two long tones, each turned into a swell nobody hears begin, on the notes of the piece around it. (second, tone, half tones, strength)"""
    o = np.zeros((n(L), 2)); src = load(get('iron'))
    for i, (at, tone_, semi, g) in enumerate(swells):
        a, b = dict(e=(92.3, 98.6), c=(31.2, 37))[tone_]; p = even(fade(tuned(src[n(a):n(b)], semi), .5, 1), .8, .5); y = mist(p / full(p), .9, 2.4, 90 + i); y *= g / full(y[:len(p)]); j = (n(at) + np.arange(len(y))) % len(o); np.add.at(o, j, y)
    p = n(3); o = np.concatenate([o[-p:], o, o[:p]]); o = mid(o, 40, 3200, 2); return overtones(o + 2 * mid(o, 300, 2400), .6)[p:-p]  # round the loop, or the filters click at its ends
def rubab(L, notes, wet):
    """(beat, midi, kind, strength): real strokes, far back between walls."""
    d = np.zeros((n(L), 2)); g = np.random.default_rng(12)
    for i, (b, m, kind, v) in enumerate(notes):
        y = plectrum(m, kind, i * 2 + 1); j = (n(b * BEAT + g.normal(0, .004)) + np.arange(len(y))) % len(d); np.add.at(d, j, y[:, None] * v * np.array([.8, 1.1]))
    q = reverb(d, ir(3.2, 2.6, 160, 5200, 21, pre=.03)); return d + q * full(d) / full(q) * wet
def beside(x, y, below): return y * full(x) / full(y) * db(-below)


def act_calm():
    """He sneaks: a flute without breath, a few low drums, and seven strokes of the rubab in fifty seconds."""
    L = 24 * 4 * BEAT; x = clear(part(4, 24), 1.4); r = rubab(L, [(2, 44, 'd', .7), (3.5, 51, 's', .5), (18, 57, 'd', .7), (19, 56, 'd', .9), (35, 51, 's', .7), (64, 56, 'd', .8), (65, 57, 'u', .5), (66, 56, 's', .8), (82, 44, 'd', .9)], .9)
    i = iron(L, ((2, 'e', -1, .8), (18, 'c', -4, .7), (34, 'e', 4, .6))); save('act_calm', level(x + beside(x, r, 7) + beside(x, i, 7), -21, -2), loop=True, kbps=88, coder='fast', bar=4 * BEAT)
def act_near():
    """Somebody is near: the drums walk, and a low string of the rubab does not stop."""
    L = BARS * 4 * BEAT; x = clear(part(28, 16), 1.2); o = []
    for b in range(BARS):
        for s, v in ((0, 1), (1.5, .75), (3, .85)): o.append((b * 4 + s, 44 if s < 3 or b % 4 != 3 else 45, 'u', v))
    i = iron(L, ((0, 'c', -4, 1), (17, 'e', -1, .8))); save('act_near', level(x + beside(x, rubab(L, o, .35), 7) + beside(x, i, 8), -19, -2), loop=True, kbps=96, coder='fast', bar=4 * BEAT)
def act_hot():
    """They have seen him: the last part of the piece, and the rubab in eighths under it."""
    L = BARS * 4 * BEAT; x = clear(part(60, 16), 1.8); o = []
    for b in range(BARS):
        for s in range(8): o.append((b * 4 + s / 2, 44 if s == 7 and b % 2 else 43, 'd' if s in (0, 3, 6) else 'u', 1 if s in (0, 3, 6) else .45))
    save('act_hot', level(x + beside(x, rubab(L, o, .2), 7), -17, -1.5), loop=True, kbps=112, coder='fast', bar=4 * BEAT)
def act_drums():
    """Big drums for the fight and for running away, a little slower than they were played."""
    k = 120 / 112; x = load(get('storm'), 2, 220, 262); y = np.stack([resample_poly(x[:, c], 15, 14) for c in (0, 1)], 1); L = BARS * 4 * BEAT; save('act_drums', level(clear(turn(y, (4 + .035) * k, L, .04), .9), -17, -1.5), loop=True, kbps=112, coder='fast', bar=4 * BEAT)
def act_iron():
    """The heart of the fights: Slow Iron comes up four times and sinks back."""
    L = BARS * 4 * BEAT; q = 4 * 4 * BEAT; x = iron(L, ((0, 'e', 3, 1), (q, 'c', -5, 1), (2 * q, 'e', -2, .9), (3 * q, 'c', -5, 1))); save('act_iron', level(x, -18, -2), loop=True, kbps=96, coder='fast', bar=4 * BEAT)
def act_strike():
    """The moment it begins: one great drum with the iron under it."""
    x = load(get('storm'), 2, 0, 334); y = x[n(207.9):n(210)]; e = edge(y, .13, .2); y = y[max(0, e - n(.004)):][:n(1.6)]; i = iron(9, ((0, 'c', -5, 1),))[:n(5.5)]; o = np.zeros((n(5.5), 2)); y = fade(y, .001, 1.1); o[:len(y)] += y; o = o + reverb(o, ir(4, 3.4, 60, 2600, 31), False) * .5; save('act_strike', level(fade(o + beside(y, i, 9), .001, 2.5), -17, -1.5), kbps=96, coder='fast')
def act_relief():
    """It is over: the slow chords of the same piece, two strokes of the rubab, and nothing more."""
    x = clear(np.pad(load(get('shaman')), ((n(.6), 0), (0, 0)))[n(.6 + OFF + 52 * 4 * BEAT):][:n(7 * 4 * BEAT - .1)], .8); r = np.zeros_like(x); q = rubab(len(x) / SR, [(4, 55, 'd', 1), (6, 48, 's', .8), (20, 48, 's', .7)], 1); r[:len(q)] = q; save('act_relief', level(fade(x + beside(x, r, 5), .6, 4.5), -21, -2), kbps=96, coder='fast')


PICK = ('rubab_53', 'rubab_55', 'rubab_56')
RUBAB = tuple(dict.fromkeys(q for q, _ in RUB)) + ('baglama', 'tar', 'oud_g', 'oud_a', 'oud_c', *PICK)
NIGHTLY = RUBAB + ('gutbass',)
BAND = ('baglama', 'tar', 'fingers', 'gutbass', 'oud_a', *(q for q, _ in RUB), *PICK, 'bendir', 'darbuka', 'darbuka_low')
USED = dict(act_calm=('shaman', 'iron', *RUBAB), act_near=('shaman', 'iron', *RUBAB), act_hot=('shaman', *RUBAB), act_drums=('storm',), act_iron=('iron',), act_strike=('storm', 'iron'), act_relief=('shaman', *RUBAB), music_explore=BAND + ('ney', 'bansuri', 'bansuri2', 'erhu', 'cello'), music_tense=BAND + ('erhu', 'cello', 'framedrum', 'scrape'), music_chase=BAND + ('ney', 'bansuri', 'bansuri2', 'erhu', 'cello', 'framedrum'), music_finale=BAND + ('ney', 'bansuri', 'bansuri2', 'erhu', 'cello', 'framedrum'), act_low=('iron',), music_title=('iron', 'gutbass', 'rubab_01', 'rubab_03', 'rubab_70', 'rubab_10', 'oud_g', 'oud_a', 'oud_c', 'baglama', *PICK), dambura=('baglama', 'tar', *(q for q, _ in RUB), 'fingers', *PICK), calm_morning=NIGHTLY, calm_noon=('baglama', 'tar', *(q for q, _ in RUB), *PICK), calm_evening=NIGHTLY + ('ney',), calm_night=NIGHTLY, calm_cliff=('ney', 'gutbass', 'oud_a'), calm_lakes=NIGHTLY, ui_objective=('rubab_01', 'rubab_03', 'rubab_10', 'rubab_01', 'baglama', *PICK), ui_toast=('rubab_70', 'rubab_10', 'baglama', *PICK), ui_start=('gutbass', 'rubab_01', 'rubab_03', 'rubab_10', 'baglama', *PICK),
            ui_pass=('gutbass', 'rubab_01', 'rubab_03', 'rubab_10', 'baglama', 'tar', *PICK), ui_fail=('gutbass', 'rubab_03', *PICK), ui_click=('chess', 'fingers'), ui_hover=('fingers',), ui_pay=('notes', 'notes2', 'coins'))
HOW = dict(act_low='two half tones deeper, every stroke softened into a swell, looped, loudness matched', dambura='single strokes tuned and cut, played as our own tune', music_title='single strokes tuned, cut and played as our own piece over the slowed hum of Slow Iron')
WALK = 'single strokes and phrases tuned and cut, played as our own piece in the answer of a real room'
HOW.update({q: WALK for q in USED if q[:5] == 'calm_' or q[:6] == 'music_' and q not in HOW})
HOW.update({'act_' + q: 'cut on the beat, joined with recorded rubab and the slowed swells of Slow Iron, looped or faded, loudness matched' for q in ('calm', 'near', 'hot', 'iron', 'strike', 'relief')}, act_drums='sixteen bars cut out, slowed by a fifteenth, looped, loudness matched')
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    p = ROOT + '/docs/credits/radio.json'; radio = open(p).read(); finish('music', names, USED, SRC, HOW); open(p, 'w').write(radio)  # what the radio plays, not a credit: finish() would take a piece made anew off the air
