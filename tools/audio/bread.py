"""Sounds of Sangar's mission three: bells in the fog, a lantern, a net, a whistle, a hurt wolf, a fire put out, a truck behind a hill.
Usage: python bread.py <folder for the recordings> [names]. Missing recordings are fetched (bread_sources.json and those of the teams before it)."""
import places
from places import *
from things import lines, on
from field import mid, smooth
for f in ('own', 'bodies', 'bread'): SRC.update({k: v for k, v in json.load(open(f'{HERE}/{f}_sources.json')).items() if k not in SRC or f == 'bread'})
for k in ('dog_sleep', 'fire_sizzle'): places.get(k)
one = lambda k, a, b, lo=60, hi=18000: flt(flt(load(get(k), 1, a, b), 'high', lo), 'low', hi)
peak = lambda y, g=1.0: (lambda w: y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g)(n(.05))
slow = lambda x, r: np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def bump(sec, *P): t = np.arange(n(sec)) / SR; return sum(g * np.exp(-.5 * ((t - m) / w) ** 2) for m, w, g in P)
def ring(L, parts):
    """A loop laid out of single sounds: what runs over its end is heard at its beginning."""
    o = np.zeros(n(L))
    for t, y in parts: np.add.at(o, (n(t % L) + np.arange(len(y))) % len(o), y)
    return o


# ---------- the flock: single strokes of its bells, one or two to every step of a sheep ----------
STROKES = (64.025, 67.135, 86.965, 68.885, 85.105, 56.925, 90.4, 25.47, 48.68, 54.085, 63.69, 61.555, 35.265, 39.165, 43.955, 82.625)
BELLS = (1, .84, 1.19, .93, 1.34, .76)
def tonk(i, r, g, hi=16000): return cut('col_flock', STROKES[i % 16], .27 / r, 420, hi, g=g, a=.001, b=.2 / r, rate=r)
def pads(i, r, g): return cut('soil', PADS[i % len(PADS)][0], .15, 85, 5000, g=g, a=.003, b=.1, rate=r)
PADS = pick(feet(get('soil'), 24, 38.6)[1], 14, .22)


def bells_walk():
    """Six sheep that walk slowly: a stroke with a step, a softer one after it, and now and then one stands and eats."""
    g = np.random.default_rng(5); L = 26; P = []
    for q, r in enumerate(BELLS):
        t = g.uniform(0, 2); far = (1, .8, .7, .55, .45, .4)[q]
        while t < L - .4:
            k = far * g.uniform(.35, 1); P.append((t, tonk(g.integers(16), r, k))); t += (.62 + .1 * q) * g.uniform(.8, 1.25)
            if g.random() < .45: P.append((t - g.uniform(.2, .32), tonk(g.integers(16), r, k * .35)))
            if g.random() < .13: t += g.uniform(1.6, 4)
    real = round_(span('col_flock', 60, 32, 300), L, 4).mean(1); y = ring(L, P); y = y / rms(y, 0, L) * rms(real, 0, L); save('sets/bells_walk', level(y + .8 * real, -27, -3), loop=True, kbps=80)
def bells_run():
    """The same bells in fright: each sheep gallops, its bell is thrown to and fro, and many small hooves go over the ground."""
    g = np.random.default_rng(8); L = 12; P = []; H = []
    for q, r in enumerate(BELLS):
        beat = L / round(L / (.4 + .022 * q)); t = g.uniform(0, beat); far = (1, .85, .75, .6, .5, .45)[q]
        while t < L:
            k = far * g.uniform(.6, 1)
            for d, v in ((0, 1), (.19, .6 * (g.random() < .5))): P.append((t + d + g.uniform(-.03, .03), tonk(g.integers(16), r * g.uniform(.99, 1.01), k * v * g.uniform(.6, 1))))
            for d in (0, .06, .15, .2): H.append((t + d + g.uniform(-.012, .012), pads(g.integers(14), 1.35 + .05 * q, far * g.uniform(.4, .9))))
            t += beat
    real = round_(span('sheep_run', 138, 18, 220), L, 4).mean(1); b, h = ring(L, P), ring(L, H); f = lambda x, d: x * db(d) / rms(x, 0, L); save('sets/bells_run', level(f(b, 0) + f(h, -11) + f(real, -14), -22, -3), loop=True, kbps=96)
def bell_sheep():
    """One sheep next to him moves its head: one stroke, two, or a short shake."""
    H = ((0,), (0, .17), (0,), (0, .13, .3), (0, .24), (0, .11, .2, .34)); V = (1, .5, .7, .35)
    put('sets/bell_sheep', [stack(*((t, tonk(3 * i + j, BELLS[i % 4], V[j])) for j, t in enumerate(h))) for i, h in enumerate(H + H[1:4])], -21, [], ceil=-3, kbps=80)
def bell_net():
    """A tiny bright bell on a cord, nothing like the dull ones of the sheep: the cord jerks and it rings once."""
    put('sets/bell_net', [stack((0, cut('net_rope', at, .16, 500, g=.16, a=.01, b=.1)), (.03, cut('small_bell', 0, .85, 900, g=1, a=.0006, b=.55, rate=r)), (.03 + d, cut('small_bell', 0, .4, 900, g=.22, a=.0006, b=.3, rate=r))) for at, r, d in ((14.2, .8, .11), (31.7, .86, .08), (52.4, .77, .14), (77.1, .83, .1))], -19, [], ceil=-3, kbps=80)


# ---------- the lantern in a hand ----------
def swing(a, sec, g=1.0): x = gate(one('lantern', a, a + sec, 280), 1.4, .04); return peak(fade(x, .012, sec * .35), g)
def lantern():
    """A step: the wire handle turns in its ears and the glass touches its cage."""
    put('sets/lantern', [swing(a, s) for a, s in ((.18, .28), (.46, .3), (1.38, .32), (1.82, .28), (3.1, .32), (3.5, .2), (3.7, .3), (4.05, .32), (4.4, .34), (5.03, .3), (5.33, .28), (6.3, .36))], -24, [], ceil=-4, kbps=80)
def lantern_up():
    """He lifts it to look: the handle stands up, the glass knocks once, and it swings out."""
    put('sets/lantern_up', [stack((0, slow(swing(2.17, .5), r)), (.19 / r, cut('cup', c, .2, 1500, g=.12, a=.0008, b=.15)), (t, swing(a, .32, .42)), (t + .42, swing(b, .3, .2))) for r, t, a, b, c in ((1, .52, 3.1, 5.33, 3.95), (1.08, .44, 4.05, .46, 5.57), (.92, .57, 5.03, 3.7, 10.12))], -20, [], ceil=-3, kbps=80)


# ---------- the net ----------
def knots(x, k):
    """Hands on a rope never stop rubbing: the single knots are lifted out of it."""
    e = lambda s: smooth(np.stack([x, x], 1), s); return x * np.minimum(e(.004) / e(.07), 2.5) ** k
def rope(a, sec, env, lo=130, hi=15000, r=1.0, k=1.4): x = knots(one('net_rope', a, a + sec * r + .1, lo, hi), k); x = slow(x, r); return peak(x[:n(sec)] * env[:n(sec)])
def patter(j, c, t, w, g): r = np.random.default_rng(j); return [(t + abs(r.normal(0, w)), cut('gravel_stones', STONES[r.integers(14)][0], .1, 220, 6000, g=g * r.uniform(.3, 1), a=.002, b=.07, rate=r.uniform(.6, .9))) for _ in range(c)]
STONES = pick(feet(get('gravel_stones'), 1, 40)[1], 14, .22)
def net_throw():
    """It leaves the arm: the cord slides out of the hand, the knots hum through the air and it opens."""
    T = []
    for a, w, r in ((3.4, .55, .8), (24.6, 6.88, .85), (47.2, .55, .72), (66.3, 6.88, .78)):
        go = rope(a, .95, bump(.95, (.1, .06, 1), (.36, .16, .5), (.68, .13, .22)), 200, 9000, r=.8); air = flt(one('shirt', max(0, w - .1), w + .5, 90), 'low', 5000); air = peak(fade(slow(air, r), .03, .3), .9); T.append(fade(stack((0, go), (.05, air)), .008, .2))
    put('sets/net_throw', T, -17, [], ceil=-2, kbps=80)
def net_fall():
    """Wet cord comes down on a body and on the ground, all its knots a little after each other."""
    put('sets/net_fall', [fade(stack((0, rope(a, .9, bump(.9, (.05, .025, 1), (.13, .05, .7), (.32, .12, .3)), 90, 7000, r=.65)), (.01, cut('heavy_cloth', c, .4, 50, 3500, g=.9, a=.003, b=.3, rate=.8)), *((.03 + .06 * i, pads(i + 3 * j, .8, .7 - .12 * i)) for i in range(4)), *patter(j, 12, .03, .13, .5)), .002, .25) for j, (a, c) in enumerate(((9.1, 1.4), (35.5, 5.7), (58.8, 14.5), (91.4, 2.05)))], -15.5, [], ceil=-2, kbps=80)
def net_drag():
    """Two men pull it over stony ground, pull after pull, with a heavy body in it."""
    g = np.random.default_rng(4); L = 9.6; k = 8; t = [L / k * i + g.uniform(-.06, .06) for i in range(k)]; w = bump(L + 2, *((q + d, .24, .8 + .2 * (-1) ** i) for i, q in enumerate(t) for d in (.4, L + .4))) + .1
    a = slow(knots(one('net_rope', 80, 82 + L, 120, 7000), 1.2), .8)[:n(L + 1.6)]; a = a * w[:len(a)]
    y = round_(peak(a)[:, None], L, 1.5)[:, 0]; G = ring(L, [(q + g.uniform(.1, .7), cut('gravel_stones', STONES[g.integers(14)][0], .24, 160, 9000, g=g.uniform(.2, .75), a=.004, b=.16, rate=g.uniform(.75, 1.1))) for q in t for _ in range(4)]); D = ring(L, [(q + .22, cut('heavy_cloth', (1.4, 5.1, 9.2, 13.9)[i % 4], .6, 45, 900, g=.55, a=.12, b=.3, rate=.7)) for i, q in enumerate(t)])
    save('sets/net_drag', level(y + G + D, -23, -3), loop=True, kbps=80)
KNIFE = (.63, 1.09, 1.6, 1.75, 2.1, 2.48, 2.82, 3.07, 3.43)
def net_cut():
    """The knife saws two or three times and the wet cord springs apart."""
    s = lambda i, g: cut('rope_cut', KNIFE[i], .2, 260, 17000, g=g, a=.012, b=.08); e = lambda t, r: cut('rope_cut', t, .4, 90, 17000, g=1.15, a=.001, b=.28, rate=r)
    put('sets/net_cut', [stack((0, s(a, .5)), (.17, s(b, .7)), *(((.34, s(c, .85)),) if c is not None else ()), (.34 if c is None else .52, e(t, r))) for a, b, c, t, r in ((0, 3, 4, 11.77, 1), (1, 7, None, 8.12, .95), (6, 2, 8, 11.77, .86), (5, 4, None, 5.2, 1), (2, 8, 7, 8.12, 1.1))], -16.5, [], ceil=-2, kbps=80)


# ---------- the whistle and the wolf ----------
def whistle_soft():
    """Through the teeth, so that it carries twenty steps and not two hundred: more air than tone."""
    T = []
    for a, s, r in ((2.16, .27, .94), (4.84, .3, .9), (7.3, .32, 1), (8.66, .42, .95), (10.2, .3, .97)):
        x = one('whistle', a, a + s * r + .1, 500); air = flt(flt(x, 'high', 4600, 8), 'low', 11000); tone = mid(x, 900, 3600); T.append(fade(slow(peak(tone, .75) + peak(air, .55), r)[:n(s)], .03, .11))
    put('sets/whistle_soft', T, -25, [], ceil=-6, kbps=80)
OUT = (14.36, 18.68, 23.05, 27.81, 32.49, 40.95, 45.22, 50.32); IN = (13.72, 17.95, 22.4, 27.25, 31.95, 36.2, 40.3, 44.6); CRY = ((4.38, .32, .72), (3.03, .3, .7), (.91, .24, .68), (4.38, .32, .64))
def hurt():
    """One and a half minutes of a tired dog, laid closer together: short in, long and rough out, a catch, and a whine that he tries to hold back."""
    g = np.random.default_rng(3); L = 22; P = []; t = .1; i = 0
    while t < L - 1.2:
        o = OUT[(i * 3) % 8]; d = g.uniform(.44, .58); a = g.uniform(.75, 1); x = one('dog_sleep', o, o + .62, 150, 9000); x = x + 2.2 * flt(x, 'high', 700, 1); x = slow(x, .84); inn = one('dog_sleep', OUT[(i * 5 + 1) % 8], OUT[(i * 5 + 1) % 8] + .4, 380, 9000); inn = slow(inn + 2 * flt(inn, 'high', 1500, 1), 1.12)
        P += [(t, peak(fade(inn, .17, .13), .42 * a)), (t + .37, peak(fade(x[:n(d)], .05, d * .55), a))]
        if i % 4 == 2: k, s, r = CRY[(i // 4) % 4]; c = one('dog_whimper', k, k + s, 260, 7000); P.append((t + .62, peak(fade(slow(gate(c, 1.2, .05), r), .05, .16), .5 * a)))
        t += g.uniform(1.12, 1.4) + (.75 if i % 4 == 3 else 0); i += 1
    return L, ring(L, P)
def wolf_hurt():
    """Close to him."""
    L, y = hurt(); save('sets/wolf_hurt', level(y, -27, -4), loop=True, kbps=80)
def wolf_hurt_far():
    """The same breath twenty metres away in fog: no body and no spit in it, only what comes through, and soft."""
    L, y = hurt(); y = mid(y, 320, 2300, 1); late = sum(np.roll(y, n(d)) * g for d, g in ((.031, .3), (.052, .22), (.083, .15))); y = y + flt(late, 'low', 1300, 1); e = smooth(np.stack([y, y], 1), .3); m = np.percentile(e, 80); y = y * (m / np.maximum(e, m * .2)) ** .35; save('sets/wolf_hurt_far', level(y, -29, -5), loop=True, kbps=64)


# ---------- his hands: the fire and the bandage ----------
def fire_earth():
    """Earth is thrown on a small fire: it falls, the embers hiss under it and go still."""
    T = []
    for a, b, h, k in ((5.45, 9.84, .3, 1), (13.84, 17.92, 2.2, .85), (9.84, 5.45, 4.6, .7)):
        z = one('fire_sizzle', h, h + 2.1, 500); t = np.arange(len(z)) / SR; z = peak(z * np.minimum(1, t / .05) * np.exp(-t / .55), .55 * k); T.append(fade(stack((0, cut('dig_a', a, .4, 55, 14000, g=1, a=.004, b=.25, rate=.9)), (.13, cut('dig_a', b, .35, 90, 14000, g=.5, a=.004, b=.22)), (.03, z)), .003, .5))
    put('sets/fire_earth', T, -17.5, [], ceil=-2, kbps=80)
def cloth_tear():
    """Old cotton is torn in one pull, and in two."""
    put('sets/cloth_tear', [fade(peak(one('cloth_tear', a, a + s, 140)), .006, .06) for a, s in ((.34, .86), (1.45, 1.05), (2.95, 1.1), (4.32, .92), (5.9, 1.12))], -18.5, [], ceil=-2.5, kbps=80)
def bandage():
    """The strip goes round the leg, twice and three times, and is pulled tight."""
    T = []
    for a, k in ((.3, 2), (3.0, 3), (6.0, 2), (9.4, 3)):
        x = one('rustle', a, a + .76 * k, 150); T.append(fade(stack((0, x / rms(x, 0, .7 * k) * .05), (.72 * k, cut('heavy_cloth', (4.6, 5.62, 9.1, 14.4)[k + int(a) % 2 - 2], .3, 120, g=.7, a=.02, b=.2))), .04, .12))
    put('sets/bandage', T, -24, [], ceil=-3, kbps=80)


# ---------- the truck ----------
def truck_cold():
    """Behind a hill: the starter turns a cold motor over and it dies, turns it again and it coughs, and the third time it runs, badly."""
    def crank(secs, r0, r1):
        a = load(get('chl'), 1, 1.08, 1.3); s = load(get('chl'), 1, 1.3, 1.6); y = a
        while len(y) < n(secs): y = on(y, s, .03)
        return fade(np.interp(np.cumsum(np.linspace(r0, r1, n(secs))), np.arange(len(y)), y), .003, .16)
    go = slow(load(get('stut'), 1, .27, 9), .82); t = np.arange(len(go)) / SR; go = go * np.interp(t, (0, 7, 10.4), (1, 1, 0)); cough = fade(slow(load(get('stut'), 1, .62, 1.25), .8), .02, .4)
    y = stack((0, peak(crank(2.0, .86, .6), .8)), (3.1, peak(crank(1.5, .84, .7), .8)), (4.35, peak(cough, .8)), (6.3, peak(go))); y = flt(flt(y, 'high', 48), 'low', 1500, 1); hill = sum(np.pad(y, (n(d), 0))[:len(y)] * g for d, g in ((.21, .22), (.37, .15), (.62, .09))); y = y + flt(hill, 'low', 700, 1)
    save('sets/truck_cold', level(fade(y, .004, .6), -22, -3), kbps=80)


USED = dict(bells_walk=('col_flock',), bells_run=('col_flock', 'sheep_run', 'soil'), bell_sheep=('col_flock',), bell_net=('small_bell', 'net_rope'), lantern=('lantern',), lantern_up=('lantern', 'cup'), net_throw=('net_rope', 'shirt'), net_fall=('net_rope', 'heavy_cloth', 'soil'),
            net_drag=('net_rope', 'gravel_stones', 'heavy_cloth'), net_cut=('rope_cut',), whistle_soft=('whistle',), wolf_hurt=('dog_sleep', 'dog_whimper'), wolf_hurt_far=('dog_sleep', 'dog_whimper'), fire_earth=('dig_a', 'fire_sizzle'), cloth_tear=('cloth_tear',), bandage=('rustle', 'heavy_cloth'), truck_cold=('chl', 'stut'))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    lines({k: dsp.INDEX.pop(k) for k in list(dsp.INDEX) if k.startswith('sets/')}); finish('bread', ['sets/' + q for q in names], {'sets/' + q: USED[q] for q in names}, SRC)
