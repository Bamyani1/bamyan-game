"""Music and the signals of the screens, out of real recordings. Usage: python score.py <folder for the recordings> [names]. Missing recordings are fetched (score_sources.json)."""
from field import *
from functools import lru_cache
SRC.update(json.load(open(HERE + '/score_sources.json')))
for k, v in SRC.items():  # field.py fetches what is free of conditions; the rubab asks for its maker's name, which stands in the credits
    p = f'{DIR}/field_{k}.flac'
    if v['licence'] == 'CC BY 4.0' and not os.path.exists(p): urllib.request.urlretrieve(f'https://archive.org/download/{v["item"]}/{v["file"]}', p)
BAR = 1.280488  # one bar of the fight layers (action.py): what plays with them has a whole number of these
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
    w = n(.05); return fade(y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g, .002, b or sec * .7)
TUNE = dict(rubab_01=46.92, rubab_03=47, rubab_09=50.96, rubab_10=52.12, rubab_23=46.82, oud_g=43.04, oud_a=45.06, oud_c=48.06, baglama=49.98, tar=62.08, gutbass=42.06)  # measured; 60 is the middle C. Strokes with two strings out of tune are left out
def tone(k, midi, sec, g=1.0, at=None, **o): return string(k, dict(tar=.05, gutbass=.38, baglama=0, rubab_23=1.12, oud_g=.03, oud_a=.03).get(k, .02) if at is None else at, sec, midi - TUNE[k], g, **o)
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
    put('ui_objective', [around(stack((0, a2(.9, .75, k)), (t, d3(.98)), (t + .004, d3_long(1.5, .5)), (0, pick(i, .16)), (t, pick(i + 1, .22))), .3, 1.9) for i, (k, t) in enumerate((('rubab_03', .17), ('rubab_23', .16), ('rubab_01', .18)))], -13.4, [], ceil=-3, kbps=96)
def ui_toast(): put('ui_toast', [around(stack((0, tone(k, 50, .7, 1, at, b=.55)), (.003, d3_long(.7, d)), (0, pick(i, .1))), .3, 1.2) for i, (k, at, d) in enumerate((('rubab_10', .02, .35), ('rubab_10', 1.13, .3), ('rubab_09', .02, .5)))], -16.9, [], ceil=-3, kbps=80)
def ui_start():
    """A mission begins: the lowest string first, then the hand goes slowly up over the others."""
    put('ui_start', [around(stack((0, low_(2.8, 38)), (.03, a2(.98, .5)), (.36, a2(.98, .6, 'rubab_23')), (.68, d3(.98, .85)), (.684, d3_long(1.95, .55)), (0, pick(0, .12)), (.36, pick(1, .1)), (.68, pick(2, .2))), .35, 2.8)], -13.3, [], ceil=-3, kbps=128)
def ui_pass():
    """It is done: one slow stroke over all strings, open and left to ring."""
    put('ui_pass', [around(stack((0, low_(3.5, 38, .9)), (.07, a2(.98, .7)), (.15, d3(.98, .8)), (.155, d3_long(1.95, .6)), (.24, d4(3.3, .55)), (1.1, a2(.98, .35, 'rubab_23')), (1.34, d3(.98, .4)), (.07, pick(0, .14)), (.155, pick(1, .18)), (.24, pick(2, .16)), (1.34, pick(1, .08))), .4, 3.6)], -10.8, [], ceil=-2, kbps=128)
def ui_fail():
    """It went wrong, or they have found him: one low string at once, half a tone too high, and it sinks to its place."""
    put('ui_fail', [around(stack((0, low_(1.2, 39)), (0, tone('rubab_09', 39, .5, .55, b=.4)), (.62, low_(2.8, 38, .75)), (.63, a2(.98, .3)), (0, pick(1, .16)), (.62, pick(2, .1))), .35, 3.6)], -13.2, [], ceil=-3, kbps=128)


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
    near = lambda l: min(l, key=lambda q: abs(TUNE[q[0]] - midi)); k, at = near(((('rubab_03', .02), ('rubab_10', .02), ('rubab_09', .02)), (('rubab_01', .02), ('rubab_10', 1.13), ('rubab_09', 1.1)))[i % 2])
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
RUB = (('rubab_10', .02), ('rubab_01', .02), ('rubab_09', .02), ('rubab_03', .02), ('rubab_10', 1.13), ('rubab_23', 1.12), ('rubab_09', 1.1))
@lru_cache(maxsize=None)
def finger(midi, i, sec, bright):
    """A stroke on a long-necked lute: the nearest of two recorded lutes, and one of seven rubab strokes, so that no two of the same note are alike."""
    q, a = RUB[i % 7]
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


PICK = ('rubab_53', 'rubab_55', 'rubab_56')
USED = dict(act_low=('iron',), music_title=('iron', 'gutbass', 'rubab_01', 'rubab_03', 'rubab_09', 'rubab_10', 'oud_g', 'oud_a', 'oud_c', 'baglama', *PICK), dambura=('baglama', 'tar', 'rubab_01', 'rubab_03', 'rubab_09', 'rubab_10', 'rubab_23', 'fingers', *PICK), ui_objective=('rubab_01', 'rubab_03', 'rubab_10', 'rubab_23', 'baglama', *PICK), ui_toast=('rubab_09', 'rubab_10', 'baglama', *PICK), ui_start=('gutbass', 'rubab_03', 'rubab_23', 'rubab_10', 'baglama', *PICK),
            ui_pass=('gutbass', 'rubab_03', 'rubab_23', 'rubab_10', 'baglama', 'tar', *PICK), ui_fail=('gutbass', 'rubab_09', 'rubab_03', *PICK), ui_click=('chess', 'fingers'), ui_hover=('fingers',), ui_pay=('notes', 'notes2', 'coins'))
HOW = dict(act_low='two half tones deeper, every stroke softened into a swell, looped, loudness matched', dambura='single strokes tuned and cut, played as our own tune', music_title='single strokes tuned, cut and played as our own piece over the slowed hum of Slow Iron')
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    p = ROOT + '/docs/credits/radio.json'; radio = open(p).read(); finish('music', names, USED, SRC, HOW); open(p, 'w').write(radio)  # what the radio plays, not a credit: finish() would take a piece made anew off the air
