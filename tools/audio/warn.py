"""What the soldiers call before they do something: one recording for each warning, so that the ear knows what comes (src/audio/battle.ts, WARN).
Usage: python warn.py <folder for the recordings> [names]. Missing recordings are fetched (warn_sources.json)."""
from field import *
SRC.update(json.load(open(HERE + '/warn_sources.json')))


def voice(name, T, lu=-16, lo=110, end=.12, rates=(1,)):
    """Takes of (recording, from, to), each once at every pitch. All takes of one file say the same."""
    out = []
    for r in rates:
        for k, a, b in T:
            x = gate(flt(load(get('warn_' + k), 1, a, b), 'high', lo), 1.1, .06)
            if r != 1: f = Fraction(1 / r).limit_denominator(60); x = resample_poly(x, f.numerator, f.denominator)
            out.append(fade(x, .01, end))
    put(name, out, lu, [], ceil=-2, kbps=80)


def warn_seen(): voice('warn_seen', [('hey', a, b) for a, b in ((1.4, 2.32), (4.06, 5.08), (7.8, 8.68), (10.78, 11.54), (15.04, 15.98))])
def warn_flank(): voice('warn_flank', [('whistle', .98, 2.56)], -17, 700, .2, (1, .94, 1.07))
def warn_near(): voice('warn_near', [('cover', .06, 1.15)], rates=(1, .95))
def warn_covers(): voice('warn_covers', [('hit', .12, .75)], rates=(1, .95))
def warn_close(): voice('warn_close', [('men', a, b) for a, b in ((0, 1.4), (6, 7.55), (7.5, 8.75), (8.7, 10.15))])
def warn_grenade(): voice('warn_grenade', [('hole', a, b) for a, b in ((.02, .76), (.7, 1.46), (1.4, 2.2))], -15, rates=(1, .95))
def warn_run(): voice('warn_run', [('take_a', .18, 1.06), ('take_b', .12, .82)], -15, end=.06)
def warn_hold(): voice('warn_hold', [('hold', a, b) for a, b in ((2, 2.82), (3.34, 4.2), (6.98, 7.74), (8.2, 9.02), (9.66, 10.56))])
def warn_back(): voice('warn_back', [('yell', .2, 1.8), ('yell', 12.47, 14.1)], end=.45)
def warn_load(): voice('warn_load', [('load', .08, .75)], rates=(1, .95))
def warn_mag(): voice('warn_mag', [('mag', .12, 1.0)], rates=(1, .95))
def warn_help(): voice('warn_help', [('off', .02, 1.1), ('off', 1.38, 2.72)])
def warn_search(): voice('warn_search', [('mutter', .06, .8), ('throat', .38, 1.15), ('throat', 1.74, 2.56), ('sigh', 6.86, 8.45), ('sigh', 10.9, 12.5)], -22, 80, .2)
def warn_quit(): voice('warn_quit', [('no', 1.16, 1.98), ('no', 3.14, 3.85)])


USED = dict(warn_seen=('hey',), warn_flank=('whistle',), warn_near=('cover',), warn_covers=('hit',), warn_close=('men',), warn_grenade=('hole',), warn_run=('take_a', 'take_b'), warn_hold=('hold',), warn_back=('yell',), warn_load=('load',), warn_mag=('mag',), warn_help=('off',), warn_search=('mutter', 'throat', 'sigh'), warn_quit=('no',))
USED = {k: tuple('warn_' + q for q in v) for k, v in USED.items()}
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('warn', names, USED, SRC, {q: 'cut out, filtered, two or three pitches, loudness matched' for q in names})
