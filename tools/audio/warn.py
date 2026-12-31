"""What the soldiers call before they do something: one recording for each warning, so that the ear knows what comes (src/audio/battle.ts, WARN).
Usage: python warn.py <folder for the recordings> [names]. Missing recordings are fetched (warn_sources.json)."""
from field import *
SRC.update(json.load(open(HERE + '/warn_sources.json')))


def even(x, over=16, ratio=3.5):
    """The loud vowel is pressed towards the soft consonants: a shout with a full middle carries through shots without higher peaks."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(n(.012)) / n(.012), 'same')) + 1e-9; at = db(20 * np.log10(e.max()) - over); g = np.minimum(1, (e / at) ** (1 / ratio - 1)); return x * np.convolve(g, np.hanning(n(.02)) / np.hanning(n(.02)).sum(), 'same')


def clear(x, lo):
    """Less chest, more of what words are understood by (1.4 to 5 kHz)."""
    return flt(x, 'high', lo) + .55 * flt(flt(x, 'high', 1400, 1), 'low', 5000, 1)


def voice(name, T, lu=-14, lo=170, end=.12, rates=(1,)):
    """Takes of (recording, from, to), each once at every pitch. All takes of one file say the same."""
    out = []
    for r in rates:
        for k, a, b in T:
            x = even(clear(gate(flt(load(get('warn_' + k), 1, a, b), 'high', 110), 1.1, .06), lo))
            if r != 1: f = Fraction(1 / r).limit_denominator(60); x = resample_poly(x, f.numerator, f.denominator)
            out.append(fade(x, .008, end))
    put(name, out, lu, [], ceil=-2, kbps=80)


def warn_seen(): voice('warn_seen', [('enemy', a, b) for a, b in ((.21, 1.46), (1.74, 2.95), (3.47, 4.72))], rates=(1, .95))
def warn_flank(): voice('warn_flank', [('go_a', .94, 2.86), ('go_b', .29, 1.33), ('go_c', .71, 2.42)], rates=(1, .95))
def warn_near(): voice('warn_near', [('cover', .06, 1.15)], rates=(1, .95))
def warn_covers(): voice('warn_covers', [('hit', .12, .75)], rates=(1, .95))
def warn_close(): voice('warn_close', [('charge_a', .3, 1.55), ('charge_b', .45, 1.63)], rates=(1, .94))
def warn_grenade(): voice('warn_grenade', [('hole', a, b) for a, b in ((.02, .76), (.7, 1.46), (1.4, 2.2))], rates=(1, .95))
def warn_run(): voice('warn_run', [('take_a', .18, 1.06), ('take_b', .12, .82)], end=.06)
def warn_hold(): voice('warn_hold', [('line', .25, 1.4)], rates=(1, .95, 1.04))
def warn_back(): voice('warn_back', [('fall', 1.69, 3.14)], rates=(1, .95, 1.04))
def warn_load(): voice('warn_load', [('load', .08, .75)], rates=(1, .95))
def warn_mag(): voice('warn_mag', [('mag', .12, 1.0)], rates=(1, .95))
def warn_help(): voice('warn_help', [('off', .02, 1.1), ('off', 1.38, 2.72)])
def warn_search(): voice('warn_search', [('mutter', .06, .8), ('throat', .38, 1.15), ('throat', 1.74, 2.56), ('sigh', 6.86, 8.45), ('sigh', 10.9, 12.5)], -18, 110, .2)
def warn_quit(): voice('warn_quit', [('no', 1.16, 1.98), ('no', 3.14, 3.85)])


USED = dict(warn_seen=('enemy',), warn_flank=('go_a', 'go_b', 'go_c'), warn_near=('cover',), warn_covers=('hit',), warn_close=('charge_a', 'charge_b'), warn_grenade=('hole',), warn_run=('take_a', 'take_b'), warn_hold=('line',), warn_back=('fall',), warn_load=('load',), warn_mag=('mag',), warn_help=('off',), warn_search=('mutter', 'throat', 'sigh'), warn_quit=('no',))
USED = {k: tuple('warn_' + q for q in v) for k, v in USED.items()}
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('warn', names, USED, SRC, {q: 'cut out, filtered, compressed, some at two or three pitches, loudness matched' for q in names})
