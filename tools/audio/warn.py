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
def thing(k, a, b, end=.05): return level(fade(flt(load(get('warn_' + k), 1, a, b), 'high', 250), .002, end))


def ours(name, i):
    """A take of a sound the game already has."""
    q = MAN[name]; return level(fade(flt(load(AUDIO + name + '.m4a', 1, i * q['slot'], (i + 1) * q['slot'] - .02), 'high', 250), .002, .05))


def pin(): return thing('pin', .44, .7)


# name: loudness, takes; a take is a sound or several as (s, share of the level, sound)
T = dict(
    # one short bright shout
    warn_seen=(-14, lambda: [cry('ai', 0, .62), cry('ai', 0, .62, .93)]),
    warn_seen_b=(-14, lambda: [cry('ha', .15, .58, 1.06), cry('ha', .15, .58)]),
    # one long whistle: he goes round
    warn_flank=(-15, lambda: [cry('whistle_long', .35, 1.45, like=False), cry('whistle_mid', .22, 1.12, like=False)]),
    # two beats
    warn_near=(-14, lambda: [cry('hup', 0, 1.42), cry('hup', 0, 1.42, .94)]),
    # low and short, the answer
    warn_covers=(-15, lambda: [cry('bark', 0, .6, .84), cry('bark', 1.74, 2.38, .84)]),
    # a long war cry
    warn_close=(-14, lambda: [cry('war_a', 1.15, 2.6, end=.2)]),
    warn_close_b=(-14, lambda: [cry('war_b', 10.7, 12.7, end=.35)]),
    # the pin, the strain of the arm, the yell as it goes off
    warn_grenade=(-13.5, lambda: [[(0, 1, pin()), (.17, .6, cry('strain_a', .04, .6)), (.6, 1, cry('throw_yell', 0, .92))], [(0, 1, pin()), (.17, .6, cry('strain_b', .02, .62)), (.68, 1, cry('throw_cry', .36, .92))]]),
    # fright
    warn_run=(-14, lambda: [cry('panic_a', 0, 1.02), cry('panic_b', 0, 1.0)]),
    # deep and long, as to a horse
    warn_hold=(-15, lambda: [cry('oh', .02, 1.9, .82, .5)]),
    # three short whistles
    warn_back=(-15, lambda: [[(t, 1, cry('whistle_short', .02, .22, r, .05, False)) for t, r in ((0, 1.06), (.24, 1), (.48, .94))]]),
    # magazine out, a grunt, magazine in
    warn_load=(-15, lambda: [[(0, 1, ours('mag_out', i)), (.22, .7, cry('push', a, b)), (.62, 1, ours('mag_in', i))] for i, a, b in ((0, .04, .34), (1, .74, 1.14))]),
    warn_mag=(-15, lambda: [[(0, 1, ours('mag_out', i)), (.2, .7, cry('effort', .02, .68)), (.8, 1, ours('mag_in', i)), (1.2, .8, ours('own_ak_bolt', i))] for i in (2, 3)]),
    # two long cries for help
    warn_help=(-14, lambda: [cry('fear', .08, 2.4, end=.12)]),
    # calm: a question to himself, and one to the dark
    warn_search=(-17, lambda: [cry('hm_a', .74, 1.24), cry('hm_b', .03, .7)]),
    warn_who=(-16, lambda: [cry('huh', .15, .72), cry('huh', .15, .72, .92)]),
    warn_clear=(-21, lambda: [cry('sigh', .08, 1.2, end=.25)]),
    # a mate falls
    warn_down=(-15, lambda: [cry('fright', .1, .92), cry('fright', .1, .92, .92)]),
    # the rifle falls, and he weeps
    warn_quit=(-15, lambda: [[(0, 1, thing('rifle', a, b, .15)), (.42, .9, cry('sob', c, d, end=.15))] for a, b, c, d in ((.32, 1.0, 2.94, 3.9), (4.44, 5.2, 4.29, 5.12))]),
)
# shouts of soldiers in the fights of missions one and two, in place of the spoken lines: as long as those were, since the words on the screen stand until the voice ends (docs/voices.md)
LINES = {
    's01/3.x': (2.94, [(0, 1, 'seen', 0)]), 's01/4.6': (2.82, [(0, 1, 'who', 0)]), 's01/4.7': (1.83, [(0, 1, 'down', 0)]), 's01/4.x': (2.6, [(0, 1, 'seen_b', 1)]), 's01/7.x': (4.36, [(0, 1, 'seen', 1), (1.1, .9, 'seen_b', 0)]),
    's02/4.x': (2.65, [(0, 1, 'seen', 1)]), 's02/4.y': (2.9, [(0, 1, 'who', 1), (1.1, .8, 'covers', 0)]), 's02/7.2': (3.93, [(0, 1, 'seen_b', 1), (.9, .9, 'flank', 0)]), 's02/7.3': (1.54, [(0, 1, 'who', 0)]),
    's02/7.4': (1.66, [(0, 1, 'covers', 1)]), 's02/7.5': (6.74, [(0, 1, 'down', 1), (1.6, .8, 'who', 1)]), 's02/7.6': (3.58, [(0, 1, 'near', 0)]),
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
    for f in sorted(glob(ROOT + '/docs/credits/*sound*.json')):
        for e in json.load(open(f)):
            k = 'own ' + e['what'][6:-4]
            if k in ('own mag_out', 'own mag_in', 'own own_ak_bolt'): SRC[f"{k} {e['title']}"] = e
    for f, (sec, parts) in LINES.items():
        if not MINE or f in MINE: say(f, sec, parts)
    names = [q for q in names if q in T]
    for q in names:
        takes, seen = names_of(q); FROM[q] = [k for s in seen for k in ([s] if s in SRC else [j for j in SRC if j.startswith(s + ' ')])]
        put(q, [mono(x) for x in takes], T[q][0], [], ceil=-2, kbps=80)
    finish('warn', names, FROM, SRC, {q: 'cut out, filtered, compressed, tone and loudness matched' for q in names})
