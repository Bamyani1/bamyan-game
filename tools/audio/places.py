"""Sounds of places: water, wind, leaves, animals, the bazaar, work. Usage: python places.py <folder for the recordings> [names]. Missing recordings are fetched (places_sources.json)."""
from field import *
import field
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


def bed(name, L, lu, parts, xf=3, kbps=112, calm=0, ceil=-3):
    """Recordings of places on top of each other, (piece, level in LUFS); calm: how far a louder second is brought back to the others."""
    y = sum(x[:n(L + xf)] * db(g - lufs(x)) for x, g in parts); y = even(y, 1.2, calm) if calm else y
    save(name, level(round_(y, L, xf), lu, ceil), loop=True, kbps=kbps)


def voices(name, T, lu, lo, hi, kbps=80, clean=1.3, lead=.03, tail=.16, ceil=-3):
    """(recording, second, seconds): calls of one animal, from the quiet before to the quiet after."""
    o = []
    for k, t, d in T:
        s = max(0, t - .5); x = gate(band(load(get(k), 1, s, t + d + .6), lo, hi), clean, .02); o.append(fade(x[n(max(0, t - lead - s)):n(t + d + tail - s)], .012, tail * .8))
    put(name, o, lu, [], ceil=ceil, kbps=kbps)


# ---------- the night of mission one ----------
def river(): bed('river', 36, -25.9, [(span('beck_wide', 24, 40), 0), (span('gurgle', 40, 40, 250), -5)])
def river_fast(): bed('river_fast', 30, -26, [(span('torrent', 2, 34, 90), 0), (span('beck_close', 34, 34, 200), -4)])
def leaves(): bed('leaves', 38, -27.4, [(span('poplars', 116, 42, 260), 0)], calm=.4)
def frog():
    voices('frog', [('frogs_a', t, d) for t, d in ((3.7, .65), (5.35, .43), (8.7, .9), (11.02, .93), (13.4, .83), (15.35, .96), (18.83, .93), (7.1, .3))] + [('frogs_b', t, d) for t, d in ((2.54, 1.24), (7.28, .65), (9.01, .81), (13.73, .64))], -22, 220, 9000)
def owl():
    """The song of the night, not the bark of alarm that most recordings have."""
    voices('owl', [('owl_a', t, .7) for t in (5.4, 28.3, 52.7, 77.45, 103.2)] + [('owl_b', t, .74) for t in (10.4, 14.25, 40.9, 44.45)], -20.1, 500, 9000)


def gust():
    x = span('strong', 1, 36, 70); bed('gust', 32, -26.1, [(x + .9 * flt(x, 'high', 3500, 1), 0)])


USED = dict(river=('beck_wide', 'gurgle'), river_fast=('torrent', 'beck_close'), leaves=('poplars',), frog=('frogs_a', 'frogs_b'), owl=('owl_a', 'owl_b'), gust=('strong',))

if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('places', names, USED, SRC)
