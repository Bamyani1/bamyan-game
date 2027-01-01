"""Sounds of places: water, wind, leaves, animals, the bazaar, work. Usage: python places.py <folder for the recordings> [names]. Missing recordings are fetched (places_sources.json)."""
from field import *
import field
from scipy.signal import resample_poly
SRC.update(json.load(open(HERE + '/places_sources.json')))


def get(k):
    """As in field.py, and also what is CC BY: its author stands in the credits."""
    v = SRC[k]
    if v['licence'].startswith('CC BY'):
        SRC[k] = {**v, 'licence': 'CC0'}
        try: return field.get(k)
        finally: SRC[k] = v
    return field.get(k)


def span(k, a, sec, lo=60, hi=18000, ch=2):
    x = flt(load(get(k), ch, a, a + sec), 'high', lo); x = flt(x, 'low', hi) if hi < 18000 else x
    return np.stack([x, x], 1) if x.ndim == 1 else x


def bed(name, L, lu, parts, xf=3, kbps=112, calm=0, ceil=-3, spot=False, at=0):
    """Recordings of places on top of each other, (piece, level in LUFS); calm: how far a louder second is brought back to the others; spot: heard from one point, so one channel; at: the second of the mixture where the liveliest stretch begins."""
    y = sum(x[n(at):n(at + L + xf)] * db(g - lufs(x)) for x, g in parts); y = even(y, 1.2, calm) if calm else y
    y = round_(y, L, xf); save(name, level(y.mean(1) if spot else y, lu, ceil), loop=True, kbps=72 if spot else kbps)


def voices(name, T, lu, lo, hi, kbps=80, clean=1.3, lead=.03, tail=.16, ceil=-3):
    """(recording, second, seconds): calls of one animal, from the quiet before to the quiet after."""
    o = []
    for k, t, d in T:
        s = max(0, t - .5); x = gate(band(load(get(k), 1, s, t + d + .6), lo, hi), clean, .02); o.append(fade(x[n(max(0, t - lead - s)):n(t + d + tail - s)], .012, tail * .8))
    put(name, o, lu, [], ceil=ceil, kbps=kbps)


# ---------- the night of mission one ----------
def river(): bed('river', 20, -25.9, [(span('beck_wide', 24, 40), 0), (span('gurgle', 40, 40, 250), -5)], at=8)
def river_fast(): bed('river_fast', 20, -26, [(span('torrent', 2, 34, 90), 0), (span('beck_close', 34, 34, 200), -4)], at=5.5)
def leaves(): bed('leaves', 20, -27.9, [(span('poplars', 60, 42, 260), 0)], at=14)
def frog():
    voices('frog', [('frogs_a', t, d) for t, d in ((3.7, .65), (5.35, .43), (8.7, .9), (11.02, .93), (13.4, .83), (15.35, .96), (18.83, .93), (7.1, .3))] + [('frogs_b', t, d) for t, d in ((2.54, 1.24), (7.28, .65), (9.01, .81), (13.73, .64))], -22, 220, 9000)
def owl():
    """The song of the night, not the bark of alarm that most recordings have."""
    voices('owl', [('owl_a', t, .7) for t in (5.4, 28.3, 52.7, 77.45, 103.2)] + [('owl_b', t, .74) for t in (10.4, 14.25, 40.9, 44.45)], -20.1, 500, 9000)


def gust():
    x = span('strong', 1, 36, 70); bed('gust', 20, -26.1, [(x + .9 * flt(x, 'high', 3500, 1), 0)], at=9.5)


# ---------- birds of the day: single phrases, each from its own silence to its own silence ----------
def birds_of(*l): return [(k, t, d) for k, q in l for t, d in q]
def bird_sparrow():
    voices('bird_sparrow', birds_of(('sparrow_a', ((.28, .68), (1.35, .83), (2.53, .21), (12.32, .22), (12.99, 1.16), (29.84, .21))), ('sparrow_b', ((4.11, .33), (10.95, 1.35), (13.4, 1.49), (15.56, .32))), ('sparrow_c', ((6.25, .92), (62, .2)))), -14.7, 1500, 14000)
def bird_lark():
    voices('bird_lark', birds_of(('lark_a', ((31.18, 1.88), (45.12, 1.48), (53.31, 2.3), (63.03, 1.63))), ('lark_b', ((3.33, 1.69),)), ('lark_c', ((.07, 2.12), (8.53, 1.68))), ('crested_a', ((.86, .74), (5.98, 1.49), (17.38, .85))), ('crested_b', ((9.84, 1.32),)), ('crested_c', ((.27, 1.18), (2.43, 1.86)))), -16.6, 1500, 13000)
def swifts():
    voices('swifts', birds_of(('swift_a', ((7.9, 1.29), (9.86, .48), (11.01, .87), (12.54, 2.24), (15.3, 1.25), (31.84, 1.54))), ('swift_b', ((.21, 1.31), (2.55, 1.22), (4.22, 2.04)))), -17.2, 2600, 16000)
def crow():
    voices('crow', birds_of(('crow_a', ((8.2, 1.73), (13.01, .6), (15.96, .62), (21.03, 2.28), (28.41, 1.42), (42.82, .82))), ('crow_b', ((1.49, .51), (2.42, .51))), ('crow_c', ((1.19, 1.08), (2.67, 1.25)))), -16.8, 450, 9000, tail=.3)
def chough():
    voices('chough', birds_of(('chough_a', ((.24, 1.2), (3.28, .69), (5.07, .66), (6.16, .58), (9.68, .6))), ('chough_b', ((3.88, 1.55), (8.33, .7), (12.97, .85), (16.64, .72), (20.98, .58), (26.16, .69)))), -17.7, 900, 11000, tail=.3)
def pigeon():
    voices('pigeon', birds_of(('dove_a', ((.59, 1.15), (4.73, 1.54), (7.82, 1.36), (10.68, .96), (16.67, 2.24))), ('dove_b', ((5.24, .85), (12.59, 1.74))), ('dove_c', ((3.46, 1.17), (5.3, 2.09), (8.18, .73)))), -18.8, 150, 3000, tail=.25)


# ---------- the bazaar, dust ----------
def bazaar():
    """The bazaar of Kokand under the open sky; behind it another lane of it, so that no sentence stands out."""
    bed('bazaar', 36, -26.1, [(even(span('kokand', 354, 48, 110), .25, .4), 0), (even(span('kokand', 189, 48, 250), .3, .5)[:, ::-1], -7)], xf=4, calm=.35)
def dust_hiss():
    """Sand and dry grass that a storm drives over open ground, without the rumble in the microphone."""
    x = span('mistral', 68, 40.2, 900); d = span('desert', 830, 40.2, 900); bed('dust_hiss', 20, -30, [(x, 0), (d, -5)], xf=4, calm=.25, at=4)


# ---------- weather ----------
# A bed that the game plays at no place in the world was a file with one ear, 3 dB louder in both ears than its number says; the new ones have two.
def rain_roof(): bed('rain_roof', 20, -22.7, [(span('tin', 64, 36, 70), 0)], at=12.5)
def rain_leaves(): bed('rain_leaves', 20, -24.7, [(span('beeches', 578, 38, 150), 0)], at=12)
def thunder():
    """Dry thunder over hills: each roll whole, until the land is quiet again."""
    T = []
    for t, d in ((33.4, 10.2), (46.4, 10.6), (69.1, 5.6), (162.5, 10.6), (179.4, 6.6), (193.4, 8.2)): T.append(fade(flt(load(get('storm'), 1, t, t + d), 'high', 32), .05, 2.4))
    put('thunder', T, -13.2, [], ceil=-1.5, kbps=80)


def birds():
    """A morning in the fields: one skylark that does not stop singing on one side, sparrows in the hedge on the other, a village behind them."""
    L = 36; lark = span('lark_a', 24, L + 4, 1500, 9000)[:, :1]; hedge = span('sparrow_c', 6, L + 4, 1200, 11000)[:, :1]; land = span('village', 2, L + 4, 900, 12000)
    near = lambda x, l, r, late: np.concatenate([x * l, np.concatenate([np.zeros((n(late), 1)), x[:len(x) - n(late)]]) * r], 1)  # the far ear hears it a little later
    bed('birds', L, -28.1, [(near(even(np.repeat(lark, 2, 1), 2, .4)[:, :1], 1, .45, .0004), -3), (near(hedge, .4, 1, .0004), 0), (land, -4)], xf=4)
def wheat(): bed('wheat', 20, -28.3, [(span('wheatfield', 2, 40, 200), 0)], xf=4, calm=.4, at=8)
def ditch(): bed('ditch', 20, -28, [(span('ditchwater', 14, 38, 150), 0)], xf=4, spot=True, at=7.5)
def rain_ground():
    """Heavy rain on a road and wet earth, open to the sky."""
    bed('rain_ground', 20, -24, [(span('downpour', 107, 42, 220), 0)], xf=4, calm=.5, at=8.5)


def ears(a, b): return np.stack([a[:, 0], b[:, 0]], 1)
def wind_high():
    """Wind over a bare plain, another part of it in each ear; the high tones of a storm in dry grass lie far behind."""
    w = ears(span('prairie', 2, 34, 70), span('prairie', 37, 34, 70)); bed('wind_high', 20, -25.6, [(w, 0), (span('mistral', 8, 34, 3000), -20)], xf=4, calm=.3, at=1)
def wind_holes():
    """Wind that whistles in the caves of the cliff."""
    a, b = span('whistling', 1, 28, 120), span('whistling', 29, 28, 120); w = span('whistle_b', .2, 15.8, 200); w = np.concatenate([w[:n(12.8)], w])[:n(28)]
    bed('wind_holes', 24, -23.6, [(ears(a, b), 0), (even(w, 1, .5), -8)], xf=4, calm=.5)
def kids_far():
    """Two playgrounds, one in each ear, so that no word stands out."""
    a, b = span('kids_a', 4, 48, 220), span('kids_b', 1, 48, 220); s = ears(even(a, .6, .4), even(b, .6, .4)); bed('kids_far', 32, -26.5, [(s, 0), (s[:, ::-1], -7)], xf=4, kbps=80)


def fall_near(): bed('fall_near', 20, -23.7, [(span('fall_small', .5, 42, 90), 0)], xf=4, spot=True, at=2.5)
def fall_far(): bed('fall_far', 20, -23.4, [(span('fall_wide', 290, 44, 45, 12000), 0)], xf=4, spot=True, at=19.5)
def lap():
    """Small waves on a quiet lake; the same shore half a minute later fills the pauses."""
    bed('lap', 20, -26.9, [(even(span('lapping', 5, 44, 110), 1.5, .35), 0), (even(span('lapping', 84, 44, 110), 1.5, .35), 0)], xf=4, spot=True, at=12.5)


def flock_bells():
    """A small flock that grazes, bells without a herder's calls; its second half stands behind the first."""
    bed('flock_bells', 36, -26, [(even(span('col_flock', 3, 48, 180), 2, .4), 0), (even(span('col_flock', 55, 48, 180), 2, .4)[:, ::-1], -2)], xf=4, spot=True)


# ---------- work and food: each take one whole blow, found by its first moment ----------
def blow(k, t, d, lo=70, hi=17000, clean=0, tail=.12, look=.1):
    s = max(0, t - .4); x = band(load(get(k), 1, s, t + d + .5), lo, hi); x = gate(x, clean, .02) if clean else x; e = max(0, edge(x, t - s, look) - n(.002)); return fade(x[e:e + n(d)], .0015, tail)
def blows(name, T, lu, kbps=80, ceil=-3, **o): put(name, [blow(*q, **o) for q in T], lu, [], ceil=ceil, kbps=kbps)


def dough_pat(): blows('dough_pat', [('dough_punch', t, .3) for t in (2.08, 4.25, 5.11, 6.07, 6.98, 8, 10.69, 11.14, 12.38, 12.77, 13.76, .9)], -18.4, lo=60)
def dough_slap(): blows('dough_slap', [('kneading', t, .42) for t in (3.57, 9.48, 15.28, 21.2, 27.15, 33.07, 39.14, 45.1, 56.92, 62.9, 69.02, 75.03)], -14.2, lo=50, clean=1, tail=.2)
def hammer():
    """Two smiths at one anvil, eleven times about three seconds as they struck. The old film has no high tones: a bare anvil gives them back, strike by strike."""
    T = []; A = [blow('anvil_a', t, .3, 5000, 18000, tail=.2) for t in (.21, 2.38, 4.16, 5.73, 10.49, 12.15, 13.76, 15.43, 16.99, 18.67)]; A = [a / np.abs(a).max() for a in A]
    for a, b in ((7.73, 10.46), (10.48, 13.7), (13.72, 16.92), (17.66, 20.36), (24.15, 26.98), (27, 30.28), (30.3, 33.44), (33.46, 36.21), (36.23, 39.42), (39.44, 42.33), (42.35, 45.38)):
        x = blow('smiths', a, b - a, 90, 12000, clean=.8, tail=.25); e = np.sqrt(np.convolve(flt(x, 'high', 800) ** 2, np.ones(441) / 441, 'same')); d = e[441:] / (e[:-441] + .05 * e.max()); y = x.copy(); t = 0
        while t < len(d) - n(.2):
            if d[t] > 2.2: q = t + int(np.argmax(e[t:t + n(.05)])) - 220; h = .22 * e[q:q + n(.06)].max() * A[(t + len(T)) % 10]; q = max(q, 0); m = min(len(h), len(y) - q); y[q:q + m] += h[:m]; t = q + n(.18)
            else: t += 1
        T.append(fade(y, .0015, .25))
    put('hammer', T, -13.6, [], ceil=-3, kbps=96)


def sizzle(): bed('sizzle', 20, -25.8, [(span('frying', 6, 44, 180), 0)], xf=4, calm=.5, spot=True, at=11.5)
def broom(): bed('broom', 14.66, -29.9, [(span('besom', 3.74, 14.8, 220), 0)], xf=.12, spot=True)
def sheet():
    """Thin sheet metal is lifted, bends and is put down."""
    blows('sheet', [('tin_sheet', t, d) for t, d in ((3.07, 1.2), (3.61, 1), (7.09, .85), (8.94, .85), (9.82, 1.2), (11.86, 1.3), (13.76, .75), (18.3, 1.2))] + [('tin_cover', t, 1.1) for t in (.23, 1.48, 5.31)], -14, lo=110, tail=.35)
def hammer_one():
    """One blow on iron with wood under it, no ring: two men who drive nails, each with a little of the other's blow in it, so that a row of blows stays one hammer."""
    f = lambda k, t: (lambda x: x / np.abs(x).max())(blow(k, t, .38, 60, tail=.2, look=.05)); A = [f('nail_a', t) for t in (.28, .98, 1.58, 2.15, 2.7, 3.25)]; B = [f('nail_b', t) for t in (2.03, 5.35, 7.4, 8.56, 8.95, 10.98)]
    put('hammer_one', [x for a, b in zip(A, B) for x in (a + .45 * b, b + .6 * flt(a, 'low', 500))], -13.6, [], ceil=-3, kbps=80)
def paper():
    """A sheet of paper close to the ear: taken up, turned, laid down."""
    blows('paper', [('paper_a', t, d) for t, d in ((.54, .55), (1.94, .5), (4.18, .66), (5.76, .54), (7.66, .56), (9.52, .78))] + [('paper_b', t, d) for t, d in ((13.62, .74), (20.3, .4), (25.82, .56), (28.6, .7))], -14.1, lo=150, tail=.2, look=.06)
def potatoes():
    """Potatoes roll out of a sack: apples that fell one by one, close behind each other."""
    P = [blow('apples', t, d, 70) for t, d in ((.35, .16), (2.1, .16), (3.62, .2), (4.71, .16), (6.79, .2), (8.3, .26), (10.15, .16), (11.5, .24), (13.37, .16))]; P = [q / rms(q, 0, .04) for q in P]; T = []
    for i in range(8):
        g = np.random.default_rng(210 + i); m = 9 + i % 4; at = np.sort(np.concatenate([[0], g.beta(1.2, 1.9, m - 1) * 1.15])); at = np.maximum.accumulate(at + np.arange(m) * .012); k = np.concatenate([g.permutation(9), g.permutation(9)])[:m]
        T.append(fade(stack(*[(float(a), float(g.uniform(.35, 1)) * P[j]) for a, j in zip(at, k)]), .0015, .1))
    put('potatoes', T, -14.5, [], ceil=-3, kbps=72)
def sluice():
    """The board of a sluice moves in its frame, and the water comes."""
    T = []
    for i, (t, w) in enumerate(((1.52, 2), (20.62, 12), (34, 22), (30.4, 32))):
        d, q = blow('lock', t, .85, 110, 12000, tail=.3, look=.3), span('gate_water', w, 1.7, 130).mean(1); q = fade(q, .3, .7); T.append(fade(stack((0, d / rms(d, 0, .8)), (.4 + .04 * i, 1.1 * q / rms(q, .4, 1))), .002, .5))
    put('sluice', T, -16.5, [], ceil=-3, kbps=96)
def snips():
    """The tinsmith's shears: big scissors, a little slower than they were, and the tin that trembles with each cut."""
    T = []
    for i, t in enumerate((3.69, 4.33, 5.01, 5.86, 6.62, 7.23, 8.53, 9.38, 10.26, 11.27)):
        x = resample_poly(blow('shears', t, .72, 300, tail=.12), 5, 4); y = blow('tin_sheet', (14.94, 15.4, 16.55, 17.28, 18.31)[i % 5], .4, 350, tail=.25); T.append(fade(stack((0, x / np.abs(x).max()), (.02, .3 * y / np.abs(y).max())), .0015, .15))
    put('snips', T, -20.5, [], ceil=-3, kbps=80)
def coals(): bed('coals', 20, -33, [(span('charcoal', 69, 41, 420), 0)], ceil=-4, spot=True, at=1)
def sewing(): bed('sewing', 14, -28.7, [(span('tailor', 7.5, 43, 130), 0)], calm=.3, spot=True, at=19.5)
def spade():
    """The blade goes in, and a second later the earth falls from it."""
    T = []
    for (a, i, d), (b, j, e) in zip((('dig_b', 3.52, .6), ('dig_a', .13, .5), ('dig_a', 3.7, .5), ('dig_b', 7.95, .6), ('dig_a', 12.12, .5), ('dig_a', 16.26, .5), ('dig_b', 12.1, .5), ('dig_b', 16.82, .5), ('dig_a', 20.33, .5), ('dig_b', 20.1, .5), ('dig_a', 24.3, .5), ('dig_b', 23.9, .5)),
            (('dig_b', 5.23, .34), ('dig_a', .96, .4), ('dig_a', 5.42, .34), ('dig_b', 9.52, .34), ('dig_a', 13.82, .34), ('dig_a', 17.94, .34), ('dig_b', 13.4, .34), ('dig_b', 17.8, .34), ('dig_a', 21.91, .34), ('dig_b', 21.21, .34), ('dig_a', 9.77, .34), ('dig_b', 1.6, .3))):
        x, y = blow(a, i, d), blow(b, j, e); T.append(fade(stack((0, x / np.abs(x).max()), (.8 + .03 * (len(T) % 4), .55 * y / np.abs(y).max())), .0015, .08))
    put('spade', T, -12, [], ceil=-3, kbps=80)


def pour():
    """Tea into a glass, from the first drop until it is nearly full."""
    put('pour', [blow(k, t, 2.9, 180, 17000, clean=c, tail=.5) for k, t, c in (('pour_a', .95, 0), ('pour_a', 9.6, 0), ('pour_b', 8.5, .8), ('pour_b', 11.2, .8), ('pour_a', 2.6, 0))], -21, [], ceil=-3, kbps=96)
def glass_down(): blows('glass_down', [('cup', t, .4) for t in (3.95, 5.57, 10.12, 11.5, 12.79)] + [('cup_a', 1.94, .34), ('cup_b', 2.85, .4), ('cup_c', .22, .4), ('cup_d', .05, .4)], -17.6, lo=140, tail=.15)
def bread_stack(): blows('bread_stack', [('bread_bag', .46, .5), ('bread_bag', 4.47, .5), ('bread_bag', 9.02, .4), ('bread', .26, .6)], -20.5, lo=60, tail=.2)


def both(name, A, B, lu, g, at=.0, tail=.15, **o):
    """Two real blows in one: the second a little later and quieter."""
    T = [(blow(*a, **o), blow(*b, **o)) for a, b in zip(A, B)]; put(name, [fade(stack((0, x / np.abs(x).max()), (at, g * y / np.abs(y).max())), .0015, tail) for x, y in T], lu, [], ceil=-3, kbps=80)
def sickle():
    """A handful of stalks is cut through; behind it the sweep of a blade in a meadow."""
    both('sickle', [('stalks', t, .42) for t in (1.7, 2.08, 2.42, 4.48, 6.6, 7.68, 9.5, 10.6, 11.7, 14.8, 18.86, 23.5)], [('scythe', t, .5) for t in (3.1, 6, 7.55, 8.95, 10.34, 11.8, 13.5, 15.2, 16.9, 18.2, 19.75, 21.6)], -16.8, .5, lo=220)
def sheaf():
    """A bundle of straw is pressed together, tied and set down."""
    T = []
    for i, (a, b) in enumerate(zip((2.38, 5.95, 9.86, 12.42, 15.36, 17.9, 20.44, 6.7), (11.95, 13.84, 14.56, 15.2, 19.58, 22.54, 24.02, 17.24))):
        k, x, y, z = i % 3, blow('straw', a, .7, 90, tail=.25), blow('bundle', b, .4, 90), blow('bread_bag', (.46, 4.47, 9.02)[i % 3], .3, 60, 900)
        T.append(fade(stack((0, x / np.abs(x).max()), (.06, .7 * y / np.abs(y).max()), (.05 + .01 * k, .7 * z / np.abs(z).max())), .0015, .2))
    put('sheaf', T, -14, [], ceil=-3, kbps=80)
def dishes(): blows('dishes', [('plates', t, .8) for t in (.61, 1.84, 3.63, 4.66, 5.52, 6.09, 8.03, 9.12, 10.78, 12.01, 12.94)], -19, lo=180, tail=.25)


# ---------- rooms ----------
def reel(): bed('reel', 13, -29.1, [(span('old_reel', .4, 14, 300, 16000), 0)], xf=1, spot=True)
def tandoor():
    """The fire in the clay oven: a low roar without cracks, and behind it the cracks of a wood fire, held down."""
    bed('tandoor', 20, -26.5, [(ears(span('rumble', .5, 36, 40), span('rumble', 7, 36, 40)), 0), (even(span('stove_open', 60, 36, 150), .03, .7), -4)], xf=4, spot=True, at=1)
def stove():
    """The small iron stove of a room: single cracks, soft fire between them."""
    bed('stove', 20, -31.5, [(even(span('stove_small', 3, 46, 80), .12, .6), 0), (span('stove_open', 8, 46, 80, 9000), -2)], xf=4, spot=True, at=2)
def samovar():
    """Water that simmers in metal on a hot stove, a few bubbles in it."""
    bed('samovar', 20, -30, [(span('simmer', 40, 44, 110), 0), (span('bubbles', 8, 44, 150, 5000), -5)], xf=4, calm=.3, spot=True, at=1)
def kite():
    """A real kite at the sea, close by; the paper of a sheet in the wind over it."""
    k = span('kite_sea', 5, 23, 260); k = k + 1.5 * flt(k, 'high', 1500, 1); bed('kite', 20, -28.3, [(even(k, .12, .6), 0), (even(span('paper_wind', 17, 23, 500), .2, .75), -4)], xf=3, calm=.4, spot=True)
def line_saw():
    """Two glass-coated lines that saw at each other: a bow pressed too hard on its string, without its low notes, and paper drawn along a string."""
    bed('line_saw', 6, -24, [(even(span('violin_scratch', 3, 8.7, 900, 9000), .1, .7), 0), (even(span('string_paper', .6, 8.7, 1200), .08, .7), -3)], xf=2.5, calm=.5, spot=True)
def guests():
    """A tea house in Isfahan; two parts of it at once, so that nobody's sentence can be followed."""
    a, b = (even(span('teahouse', t, 46, 130, 6500), .12, .6) for t in (37, 80)); bed('guests', 32, -26.7, [(a, 0), (b[:, ::-1], -1)], xf=4, calm=.4, kbps=96)


def pigeons_up():
    """A flock breaks up from its roof and flies off: three real flocks, and two of them with a bird that leaves a moment earlier."""
    f = lambda k, t, d, **o: (lambda x: x / np.abs(x).max())(blow(k, t, d, 170, tail=min(1.1, d / 2), look=.2, **o)); A, B, C = f('flock_a', 1.15, 3.2), f('flock_b', .72, 3), f('flock_c', 1.5, 3.4, clean=.8); a, b = f('dove_up', .25, .6), f('dove_up_b', .1, .7)
    put('pigeons_up', [A, B, C, stack((0, a), (.22, A[:n(2.9)])), stack((0, .7 * b), (.3, B))], -15.1, [], ceil=-3, kbps=96)



USED = dict(river=('beck_wide', 'gurgle'), river_fast=('torrent', 'beck_close'), leaves=('poplars',), frog=('frogs_a', 'frogs_b'), owl=('owl_a', 'owl_b'), gust=('strong',),
            bird_sparrow=('sparrow_a', 'sparrow_b', 'sparrow_c'), bird_lark=('lark_a', 'lark_b', 'lark_c', 'crested_a', 'crested_b', 'crested_c'), swifts=('swift_a', 'swift_b'), crow=('crow_a', 'crow_b', 'crow_c'), chough=('chough_a', 'chough_b'), pigeon=('dove_a', 'dove_b', 'dove_c'), bazaar=('kokand', 'kutaisi'), dust_hiss=('mistral', 'desert'), rain_roof=('tin',), rain_leaves=('beeches',), thunder=('storm',), birds=('lark_a', 'sparrow_c', 'village'), wheat=('wheatfield',), ditch=('ditchwater',), rain_ground=('downpour',), wind_high=('mistral', 'prairie'), wind_holes=('whistling', 'whistle_b'), kids_far=('kids_a', 'kids_b'), fall_near=('fall_small',), fall_far=('fall_wide',), lap=('lapping',), flock_bells=('col_flock',),
    dough_pat=('dough_punch',), dough_slap=('kneading',), hammer=('smiths', 'anvil_a'), hammer_one=('nail_a', 'nail_b'), paper=('paper_a', 'paper_b'), coals=('charcoal',), sewing=('tailor',), spade=('dig_a', 'dig_b'), pour=('pour_a', 'pour_b'), glass_down=('cup', 'cup_a', 'cup_b', 'cup_c', 'cup_d'), bread_stack=('bread_bag', 'bread'), sickle=('stalks', 'scythe'), sheaf=('straw', 'bundle', 'bread_bag'), dishes=('plates',), guests=('teahouse',), sizzle=('frying',), broom=('besom',), samovar=('simmer', 'bubbles'), tandoor=('rumble', 'stove_open'), stove=('stove_small', 'stove_open'), reel=('old_reel',), kite=('kite_sea', 'paper_wind'), line_saw=('violin_scratch', 'string_paper'), snips=('shears', 'tin_sheet'), potatoes=('apples',), sluice=('lock', 'gate_water'), pigeons_up=('flock_a', 'flock_b', 'flock_c', 'dove_up', 'dove_up_b'), sheet=('tin_sheet', 'tin_cover'))

if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('places', names, USED, SRC)
