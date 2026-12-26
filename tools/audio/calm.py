"""The notes of the quiet pieces for walking about, one for each kind of hour and place: our own tunes, played freely, with long rests. score.py plays them on recorded strings and a recorded reed flute (PLAY)."""
from dsp import *
PLAY = {}  # rubab and dambura(midi, kind, take); ney(phrase); hum(chord, sec, seed); room


class Calm:
    def __init__(s, name, sec, seed, scale): s.name, s.L, s.g, s.scale = name, n(sec), np.random.default_rng(seed), scale; s.b = {}; s.t = 0.

    def bus(s, k): return s.b.setdefault(k, np.zeros((s.L, 2)))

    def put(s, k, y, t, v, pan=0.):
        i = n(t)
        if i < s.L: add(s.bus(k), y[:s.L - i], i, v, pan)

    def pick(s, k, t, m, v, kind='d', pan=0.):
        r = int(s.g.integers(21)); s.put(k, PLAY[k](m, kind, r), max(0, t + s.g.normal(0, .006)), v * s.g.uniform(.9, 1.08), pan)

    def say(s, k, phrase, beat, vel=.7, drone=None, pan=0., trill=.25, slow=1.25):
        """A phrase, played as one would speak it: (note, beats). It leans on long notes and slows down at the end. A note of 0 is a rest. Long notes may be kept alive with light repeated strokes."""
        N = len(phrase); t = s.t
        for i, (m, d) in enumerate(phrase):
            u = i / max(1, N - 1); w = d * beat * (1 + (slow - 1) * u ** 3) * s.g.uniform(.96, 1.05)
            if m:
                v = vel * (.8 + .3 * np.sin(np.pi * min(1, .15 + .8 * u))) * (1.08 if d >= 2 else .92)
                if d >= 1.5 and i and s.g.random() < trill: s.pick(k, t - .075, m + s.up(m), v * .5, 'u' if k == 'rubab' else 's', pan)
                s.pick(k, t, m, v, 'd' if d >= 1 or not i else 'u', pan)
                if drone and d >= 2: s.pick(k, t + .02 + s.g.uniform(0, .02), drone, v * .45, 's', pan)
                if d >= 3 and s.g.random() < .75:  # the string is kept alive: strokes that start wide apart, close up and fade
                    q = t + w * .42; gap = .24
                    while q < t + w * .86: s.pick(k, q, m, v * .3 * (1 - (q - t) / w * .6), 'u' if k == 'rubab' else 's', pan); q += gap; gap = max(.115, gap * .88)
            t += w
        s.t = t; return s

    def up(s, m):
        k = [q for q in s.scale if q > (m - 50) % 12]; return (k[0] if k else 12) - (m - 50) % 12

    def rest(s, sec): s.t += sec; return s

    def blow(s, phrase, v=.5, pan=.15):
        """One of the four phrases of the ney, as the man played it."""
        y = PLAY['ney'](phrase); s.put('ney', y, s.t, v, pan); s.t += len(y) / SR; return s

    def hum(s, a, sec, chord): s.put_wide(PLAY['hum'](tuple(chord), sec, int(s.g.integers(1 << 30))), max(0, a)); return s

    def put_wide(s, y, t): i = n(t); k = min(len(y), s.L - i); s.bus('pad')[i:i + k] += y[:k]

    def finish(s, mix, target=-20, wet=.26):
        h = PLAY['room']; out = np.zeros((s.L, 2)); send = out.copy()
        for k, (lu, w) in mix.items(): x = s.b[k] * db(lu - lufs(s.b[k])); out += x; send += x * w
        out += reverb(send, h, False) * wet; end = min(s.L, n(s.t + 5)); out = filt(out[:end], 'high', 45, 2); k = n(3.5); out[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None] ** 2; return level(out, target, -3)


# D is the ground note of all of them, as in the other pieces of the score. Scales are steps above D.
MINOR, BRIGHT, DARK = (0, 2, 3, 5, 7, 9, 10), (0, 2, 4, 5, 7, 9, 10), (0, 1, 3, 5, 7, 8, 10)


def deg(scale, *q):
    """Phrases in steps of the scale: 0 is D, 7 the D above; (step or None, beats)."""
    return [(0 if k is None else 50 + 12 * (k // 7) + scale[k % 7], d) for k, d in q]


def morning():
    """First light: a rubab alone, bright, rising a little further each time."""
    p = Calm('morning', 90, 11, BRIGHT); q = lambda *a: deg(BRIGHT, *a); A = q((4, 1), (5, .5), (6, .5), (7, 3)); B = q((7, 1), (6, .5), (5, .5), (4, 1), (2, .5), (3, .5), (4, 3)); p.t = .6
    p.hum(0, 26, [38, 45]).say('rubab', A, .56, .62, 38).rest(1.7).say('rubab', B, .54, .66, 38).rest(2.1)
    p.say('rubab', q((4, 1), (5, .5), (6, .5), (7, 1), (8, .5), (9, 1.5), (8, 3)), .54, .7, 45).rest(1.4).say('rubab', q((9, 1), (8, .5), (7, .5), (6, .5), (7, .5), (5, 1), (4, 3)), .52, .68, 38).rest(2.8)
    p.hum(p.t - 2, 24, [38, 45, 54]).say('rubab', q((2, .5), (4, .5), (7, 1), (9, 1), (11, 3)), .56, .72, 45).rest(.9).say('rubab', q((11, .5), (10, .5), (9, 1), (8, .5), (9, .5), (7, 3)), .54, .66, 38).rest(2)
    p.say('rubab', q((4, .5), (5, .5), (4, .5), (2, .5), (3, 1), (1, 1), (0, 4)), .58, .6, 38, slow=1.5).rest(1.5).say('rubab', q((4, 1), (7, 4)), .7, .42, 38); return p.finish(dict(rubab=(-21, .8), pad=(-25, .3)), -21)


def noon():
    """The day at work: a dambura strolls along, never hurried, and stops to look."""
    p = Calm('noon', 90, 23, MINOR); q = lambda *a: deg(MINOR, *a); p.t = .5; R = q((4, 1), (4, .5), (3, .5), (2, 1), (3, 1), (4, 2)); S = q((4, 1), (5, .5), (4, .5), (3, 1), (2, .5), (1, .5), (0, 3))
    p.say('dambura', R, .42, .7, 45, slow=1.05).say('dambura', S, .42, .7, 38, slow=1.2).rest(1.2).say('dambura', R, .42, .72, 45, slow=1.05).say('dambura', q((6, 1), (5, .5), (4, .5), (3, .5), (4, .5), (2, 1), (4, 3)), .42, .7, 38).rest(2.4)
    p.say('dambura', q((7, 1), (7, .5), (6, .5), (5, 1), (6, 1), (4, 2)), .42, .74, 45, slow=1.05).say('dambura', q((5, .5), (6, .5), (5, .5), (4, .5), (3, 1), (2, 1), (3, 2)), .42, .7, 43, slow=1.1).say('dambura', q((4, 1), (3, .5), (2, .5), (1, .5), (2, .5), (0, 4)), .44, .66, 38).rest(3.2)
    p.say('dambura', q((0, .5), (2, .5), (3, 1), (4, 2), (3, .5), (2, .5), (0, 2)), .43, .6, 38, slow=1.1).rest(.8).say('dambura', S, .45, .6, 38, slow=1.5).rest(1.4).say('dambura', q((0, 3)), .5, .4, 38); return p.finish(dict(dambura=(-21, .7)), -21, .2)


def evening():
    """The sun goes behind the ridge: rubab and ney take turns."""
    p = Calm('evening', 100, 37, MINOR); q = lambda *a: deg(MINOR, *a); p.t = .8; p.hum(0, 34, [38, 45, 50])
    p.say('rubab', q((7, 2), (6, .5), (5, .5), (4, 3)), .6, .6, 38).rest(1.1).say('rubab', q((5, 1), (4, .5), (3, .5), (2, 1), (3, 3)), .58, .6, 43).rest(1.2).blow(2).rest(1.5)
    p.say('rubab', q((4, .5), (5, .5), (7, 1), (6, .5), (5, .5), (4, 1), (2, 3)), .56, .62, 38).rest(1.3).hum(p.t, 30, [36, 43, 50]).say('rubab', q((3, 1), (4, .5), (3, .5), (2, .5), (1, .5), (2, 3)), .58, .58, 43).rest(1)
    p.blow(3).rest(1.4).say('rubab', q((4, 1), (3, .5), (2, .5), (1, 1), (0, 5)), .66, .5, 38, slow=1.5); return p.finish(dict(rubab=(-21, .9), ney=(-25, 1.5), pad=(-20, .4)), -21, .3)


def night():
    """Stars over the valley: a few low notes with nothing between them."""
    p = Calm('night', 100, 41, DARK); q = lambda *a: deg(DARK, *a); p.t = 1; p.hum(0, 80, [38, 45])
    for ph, r in ((((0, 4),), 1.6), (((1, 1), (0, 4)), 2.2), (((3, 1), (2, .5), (1, .5), (0, 4)), 2.8), (((4, 3), (3, .5), (4, .5), (5, 1), (4, 4)), 2.4), (((5, .5), (4, .5), (3, 1), (1, 1), (2, 4)), 2.6), (((2, .5), (3, .5), (2, 1), (1, 2), (0, 5)), 3.4), (((7, 3), (5, 1), (4, 4)), 2.2), (((1, 1), (0, 6)), 2)):
        p.say('rubab', q(*ph), .74, .5, 38, trill=.4, slow=1.35).rest(r)
    return p.finish(dict(rubab=(-22, 1.1), pad=(-21, .4)), -22.5, .34)


def cliff():
    """Before the great niches: one reed flute, answered by the rock."""
    p = Calm('cliff', 100, 53, MINOR); p.t = 1.2; p.hum(0, 26, [38, 45, 50]).blow(0).rest(5).blow(1).rest(5.5); p.hum(p.t - 4, 24, [36, 43, 50]).blow(2).rest(5).blow(3).rest(2); return p.finish(dict(ney=(-23, 2.2), pad=(-20, .5)), -22.5, .5)


def lakes():
    """Blue water behind its white walls: a high rubab in small falling figures."""
    p = Calm('lakes', 95, 67, BRIGHT); q = lambda *a: deg(BRIGHT, *a); p.t = .6; p.hum(0, 36, [45, 50, 57]); F = lambda a, *e: q((a, .5), (a - 1, .5), (a - 3, .5), (a - 2, .5), *e)
    p.say('rubab', F(11, (9, .5), (7, 3)), .46, .55, 50, slow=1.1).rest(1.2).say('rubab', F(11, (9, .5), (8, 3)), .46, .56, 45, slow=1.1).rest(1.2).say('rubab', F(12, (11, 1), (9, .5), (7, .5), (4, 3)), .46, .6, 50).rest(2.6)
    p.hum(p.t - 2, 34, [43, 50, 55]).say('rubab', q((4, .5), (7, .5), (9, 1), (8, .5), (7, .5), (9, 3)), .48, .6, 43).rest(1.1).say('rubab', F(10, (7, .5), (5, 3)), .47, .56, 43, slow=1.1).rest(1.3).say('rubab', F(11, (9, .5), (7, 3)), .48, .54, 50).rest(2.4)
    p.say('rubab', q((7, 1), (6, .5), (4, .5), (5, 1), (2, 1), (4, 4)), .52, .5, 45).rest(1.2).say('rubab', q((4, .5), (2, .5), (1, 1), (0, 5)), .6, .46, 38, slow=1.5); return p.finish(dict(rubab=(-21, 1), pad=(-21, .4)), -21.5, .32)
