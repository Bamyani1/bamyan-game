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


def voice(name, cuts, lu=-14, lo=170, end=.12):
    """Takes of (recording, from, to). All takes of one file say the same."""
    put(name, [fade(even(clear(gate(flt(load(get('warn_' + k), 1, a, b), 'high', 110), 1.1, .06), lo)), .008, end) for k, a, b in cuts], lu, [], ceil=-2, kbps=80)


# one speaker in a file; _b and _c are other men with the same meaning (sound, in src/combat/calls.ts)
T = dict(
    warn_seen=[('enemy', .21, 1.46), ('enemy', 1.74, 2.95), ('enemy', 3.47, 4.72)],
    warn_seen_b=[('look', .03, 1.3)],
    warn_seen_c=[('look_q', .12, 1.68)],
    warn_flank=[('go_a', .94, 2.86), ('go_b', .29, 1.33), ('go_c', .71, 2.42)],
    warn_flank_b=[('tactic', 7.46, 9.02), ('tactic', 17.76, 19.28)],
    warn_near=[('cover', .06, 1.15)],
    warn_near_b=[('cover_d', .03, .8)],
    warn_covers=[('hit', .12, .75)],
    warn_covers_b=[('shoot', 4.6, 5.32)],
    warn_covers_c=[('tactic', .28, 1.46), ('tactic', 21.05, 22.26)],
    warn_close=[('charge_a', .3, 1.55), ('charge_b', .45, 1.63)],
    warn_close_b=[('stop', 4.18, 5.88)],
    warn_grenade=[('hole', .02, .76), ('hole', .7, 1.46), ('hole', 1.4, 2.2)],
    warn_run=[('take_a', .18, 1.06), ('take_b', .12, .82)],
    warn_run_b=[('tactic', 2, 3.08), ('tactic', 22.95, 23.9)],
    warn_hold=[('line', .25, 1.4)],
    warn_back=[('fall', 1.69, 3.14)],
    warn_load=[('load', .08, .75)],
    warn_mag=[('mag', .12, 1.0)],
    warn_help=[('off', .02, 1.1), ('off', 1.38, 2.72)],
    warn_search=[('where', .46, 1.85), ('where', 2.57, 4), ('where', 4.7, 6.15)],
    warn_search_b=[('who', .4, 1.1), ('who', 3.35, 3.98), ('who', 5.84, 6.52)],
    warn_quit=[('done', 5.75, 7.32), ('done', 9.93, 11.98), ('done', 14.95, 16.5)],
)
if __name__ == '__main__':
    names = MINE or list(T)
    for q in names: voice(q, T[q])
    finish('warn', names, {q: sorted({'warn_' + k for k, *_ in T[q]}) for q in names}, SRC, {q: 'cut out, filtered, compressed, loudness matched' for q in names})
