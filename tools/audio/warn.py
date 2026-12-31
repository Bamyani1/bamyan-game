"""What the soldiers call before they do something: one sound without words for each warning, so that the ear knows what comes (src/audio/battle.ts, WARN). No language is heard until there are real Dari voices.
Usage: python warn.py <folder for the recordings> [names]. Missing recordings are fetched (warn_sources.json)."""
from field import *
from glob import glob
SRC.update(json.load(open(HERE + '/warn_sources.json')))
MAN = json.load(open(AUDIO + 'manifest.json'))


def even(x, over=16, ratio=3.5):
    """The loud vowel is pressed towards the soft consonants: a shout with a full middle carries through shots without higher peaks."""
    e = np.sqrt(np.convolve(x ** 2, np.ones(n(.012)) / n(.012), 'same')) + 1e-9; at = db(20 * np.log10(e.max()) - over); g = np.minimum(1, (e / at) ** (1 / ratio - 1)); return x * np.convolve(g, np.hanning(n(.02)) / np.hanning(n(.02)).sum(), 'same')


BANDS, SHOUT, MOST = ((250, 900), (900, 2200), (2200, 5000), (5000, 9000)), (0, -1, -7, -17), 9
def tone(x):
    """Every speaker is brought to the same balance of low and high tones, by 9 dB at most: they were recorded with a dozen microphones."""
    F = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / SR); e = np.array([10 * np.log10((np.abs(F[(q >= a) & (q < b)]) ** 2).sum() + 1e-12) for a, b in BANDS]); g = np.array(SHOUT) - e; g = np.clip(g - np.average(g, weights=(2, 2, 1, 0)), -MOST, MOST)
    return np.fft.irfft(F * db(np.interp(np.log2(np.maximum(q, 20)), [np.log2((a * b) ** .5) for a, b in BANDS], g)), len(x))


def cry(k, a, b, rate=1, end=.09, like=True):
    """A cry without the room behind it."""
    x = gate(flt(load(get('warn_' + k), 1, a, b), 'high', 140), 1.1, .05); x = tone(x) if like else x
    if rate != 1: x = resample_poly(x, 100, int(round(100 * rate)))
    return level(fade(even(x), .006, end))


def level(x): return x / tenth_(x)
def tenth_(x): return np.sqrt(np.convolve(x ** 2, np.ones(n(.1)) / n(.1), 'same').max()) + 1e-9
def thing(k, a, b, end=.05, rate=1):
    x = flt(load(get('warn_' + k), 1, a, b), 'high', 250); return level(fade(resample_poly(x, 100, int(round(100 * rate))), .002, end))


def ours(name, i):
    """A take of a sound the game already has."""
    q = MAN[name]; return level(fade(flt(load(AUDIO + name + '.m4a', 1, i * q['slot'], (i + 1) * q['slot'] - .02), 'high', 250), .002, .05))


def ting(rate): return thing('ping', 0, .5, .2, rate)
def pure(k, a, b, rate=1, band=(900, 2600), end=.07):
    """A tone alone, without breath and overtones and not pressed: so a whistle stays a whistle under shots."""
    x = resample_poly(load(get('warn_' + k), 1, a, b), 100, int(round(100 * rate))); return level(fade(even(flt(x, 'band', [f * 1. for f in band], 4), 10, 2.5), .015, end))


# name: loudness, takes; a take is a sound or several as (s, share of the level, sound). Few kinds, each of another stuff, so that they can be told apart in a fight: metal, a whistle, magazines, a radio, a shout, a war cry, fear
T = dict(
    # pin and lever ring alone, then he throws: his grunt ends as it flies, 1.1 s after the first ring (combat/mind)
    warn_grenade=(-12, lambda: [[(0, .8, thing('click', .05, .24)), (0, 1, ting(1.5)), (.2, 1, ting(1.2)), (.46, .8, cry('strain_a', 0, .62, r))] for r in (1, .94)]),
    # one open shout, half a second
    warn_seen=(-14, lambda: [cry('ah', .38, 1.04), cry('ah', .38, 1.04, 1.06)]),
    # a signal whistle, three short even pips, low: somebody moves on you, round you or straight. Shots break a long note into a shriek
    warn_flank=(-14, lambda: [[(t, 1, pure('pipe', .45, .59, r, (800, 2000), .03)) for t in (0, g, 2 * g)] for r, g in ((.76, .26), (.72, .28))]),
    # a long war cry
    warn_close=(-14, lambda: [cry('war', 1.15, 2.6, end=.2), cry('war', 1.15, 2.6, .92, .2)]),
    # fear, short and low: he starts back from the grenade or the wolf, or gives up
    warn_run=(-15, lambda: [cry('fright', .1, .56, .88, .12), cry('fright', .1, .56, .82, .12)]),
    # magazine out, a grunt, magazine in
    warn_load=(-13, lambda: [[(0, 1, ours('mag_out', i)), (.22, .5, cry('push', a, b)), (.62, 1, ours('mag_in', i))] for i, a, b in ((0, .04, .34), (1, .74, 1.14))]),
    warn_mag=(-13, lambda: [[(0, 1, ours('mag_out', i)), (.2, .5, cry('effort', .02, .68)), (.8, 1, ours('mag_in', i)), (1.2, .8, ours('own_ak_bolt', i))] for i in (2, 3)]),
    # a radio: it opens, hisses, and its tones end the call
    warn_help=(-15, lambda: [[(0, .8, ours('radio_on', i)), (.05, .55, level(fade(flt(flt(load(get('warn_static'), 1, a, a + .42), 'high', 700), 'low', 3600), .01, .04))), (.46, 1, thing('beep', 0, .42, .04))] for i, a in ((0, .3), (2, 1.9))]),
    # calm: a question into the dark, a hum to himself, a sigh
    warn_who=(-16, lambda: [cry('huh', .15, .72), cry('huh', .15, .72, .92)]),
    warn_search=(-17, lambda: [cry('hum_a', 0, .92, like=False), cry('hum_b', .05, .74, like=False)]),
    warn_clear=(-21, lambda: [cry('sigh', .08, 1.2, end=.25)]),
)
# shouts of soldiers in the fights of missions one and two, in place of the spoken lines: as long as those were, since the words on the screen stand until the voice ends (docs/voices.md)
LINES = {
    's01/3.x': (2.94, [(0, 1, 'seen', 0)]), 's01/4.6': (2.82, [(0, 1, 'who', 0)]), 's01/4.7': (1.83, [(0, 1, 'run', 0)]), 's01/4.x': (2.6, [(0, 1, 'seen', 1)]), 's01/7.x': (4.36, [(0, 1, 'seen', 1), (1.1, .9, 'flank', 0)]),
    's02/4.x': (2.65, [(0, 1, 'seen', 1)]), 's02/4.y': (2.9, [(0, 1, 'who', 1), (1.1, .8, 'flank', 0)]), 's02/7.2': (3.93, [(0, 1, 'seen', 1), (.9, .9, 'flank', 0)]), 's02/7.3': (1.54, [(0, 1, 'who', 0)]),
    's02/7.4': (1.66, [(0, 1, 'seen', 0)]), 's02/7.5': (6.74, [(0, 1, 'who', 1), (1.5, .9, 'clear', 0)]), 's02/7.6': (3.58, [(0, 1, 'flank', 1)]),
}
FROM = {}


def say(f, sec, parts):
    x = stack(*[(t, g * level(mono(T['warn_' + q][1]()[i]))) for t, g, q, i in parts]); x = np.pad(x, (0, max(0, n(sec) - len(x))))[:n(sec)]; x = resample_poly(press(x, -12.5, -1), 80, 147)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '40k', '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'ipod', f'{AUDIO}voice/{f}.m4a'], input=x.astype('<f4').tobytes(), check=True)


def mono(x): return x if isinstance(x, np.ndarray) else stack(*[(t, g * y) for t, g, y in x])


def names_of(q):
    """Which recordings a sound uses: noted while it is made."""
    seen = []; g0, o0 = globals()['get'], globals()['ours']
    globals()['get'] = lambda k: (seen.append(k), g0(k))[1]; globals()['ours'] = lambda name, i: (seen.append('own ' + name), o0(name, i))[1]
    try: takes = T[q][1]()
    finally: globals()['get'], globals()['ours'] = g0, o0
    return takes, sorted(set(seen))


if __name__ == '__main__':
    names = MINE or list(T)
    for f in sorted(glob(ROOT + '/docs/credits/*.json')):
        for e in (lambda r: r if isinstance(r, list) else [])(json.load(open(f))):
            k = 'own ' + str(e.get('what'))[6:-4] if isinstance(e, dict) else ''
            if k in ('own mag_out', 'own mag_in', 'own own_ak_bolt', 'own radio_on', 'own radio_off'): SRC[f"{k} {e['title']}"] = e
    for f, (sec, parts) in LINES.items():
        if not MINE or f in MINE: say(f, sec, parts)
    names = [q for q in names if q in T]
    for q in names:
        takes, seen = names_of(q); FROM[q] = [k for s in seen for k in ([s] if s in SRC else [j for j in SRC if j.startswith(s + ' ')])]
        put(q, [mono(x) for x in takes], T[q][0], [], ceil=-2, kbps=80)
    finish('warn', names, FROM, SRC, {q: 'cut out, filtered, compressed, tone and loudness matched' for q in names})
