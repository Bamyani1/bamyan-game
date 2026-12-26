"""Sounds of doors, cars, telephones, tools and the other things people handle, cut from recordings with their full range.
Usage: python things.py <folder for the recordings> [names]. Missing recordings are fetched (things_sources.json).
A name with sets/ in front belongs to src/audio/sets.ts: its cuts are written there, its loudness and distance are kept."""
from field import *
import re
SRC.update(json.load(open(HERE + '/things_sources.json'))); os.makedirs(AUDIO + 'sets', exist_ok=True); SETS_TS = ROOT + '/src/audio/sets.ts'


# ---------- wooden doors ----------
def door_wood_open():
    """The latch, the leaf that comes free of its frame, the hinge, and a last small knock where it comes to rest."""
    T = [stack((0, cut('cottage', l, .3, 70, a=.0008, b=.18)), (0, cut('spanish', w, .7, 45, 1500, g=.75, b=.5)), (at, cut('cottage', c, s, 200, g=k, a=.03, b=.3, rate=r)), (e, cut('cottage', z, .3, 80, 5000, g=.22, b=.2)))
         for l, w, at, c, s, k, r, e, z in ((8.004, 19.6, .13, 11.806, .95, .5, .94, 1.12, 28.622), (14.048, 22.34, .16, 9.227, .44, .42, .72, .92, 9.688), (18.608, 27.08, .1, 29.438, 1.3, .55, 1.0, 1.3, 27.67), (16.136, 7.95, .2, 6.44, 1.18, .38, .86, 1.3, 27.036))]
    put('sets/door_wood_open', T, -20, [], ceil=-2, kbps=96)
def door_wood_lock():
    """The key or the hand works in the old lock, then the bolt falls and the wood answers."""
    T = [stack((0, cut('keys', k, q, 200, g=.8, a=.004, b=.08)), (q - .04, cut('castle', b, .55, 60, g=1, a=.0008, b=.4)), (q - .04, cut('keys', c, .3, 500, g=.45, a=.0005, b=.2)))
         for k, q, b, c in ((3.023, .36, 40.787, 10.803), (8.715, .3, 43.115, 9.588), (1.235, .3, 45.018, 14.165), (24.305, .3, 38.53, 19.179), (6.892, .26, 48.258, 25.978))]
    put('sets/door_wood_lock', T, -21, [], ceil=-2, kbps=96)
POUND = (2.988, 5.228, 8.284, 10.953, 14.485, 22.15, 24.412, 26.602, 29.134, 32.157, 37.597, 47.118, 52.087, 57.327)
def door_wood_blows():
    """A fist on old planks from inside, each blow with all its wood, and the latch that jumps in its hook."""
    put('sets/door_wood_blows', [stack((0, cut('pound', t, .62, 58, g=1, a=.0008, b=.42)), (0, cut('pound', t, .5, 350, g=.45, a=.0008, b=.35)), (.012, cut('rattle', q, .16, 700, g=.2, a=.002, b=.1))) for t, q in zip(POUND, (.41, .61, .79, .99, 1.75, 1.93, 2.99, 3.15, 3.58, 3.75, 4.95, 5.21, .61, 3.15))], -16, [], ceil=-1.5, kbps=96)


# ---------- the telephone in his hand, the trucks of the night ----------
def phone_ring():
    """His own phone: it buzzes in the hand and rings out of its small speaker, and stops as he answers."""
    ring = cut('huawei', .075, .98, 250, 16000, a=.0015, b=.05); buzz = cut('buzz', 1.86, .98, 90, 9000, g=.55, a=.004, b=.05); put('sets/phone_ring', [stack((0, ring), (.01, buzz))], -16, [], ceil=-3, kbps=112)
PASS = ('army', 14.2, 1), ('convoy', 94.5, 1), ('army', 55.6, 1), ('hill', 8.55, 1), ('convoy', 48.6, .94)

def truck_pass():
    """Seven seconds of a truck that comes, is there after 2.6 and goes: five different ones, for five go by."""
    T = []
    for k, at, r in PASS:
        x = load(get(k), 1, at - 2.6 * r, at + 4.6 * r); x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)[:n(6.8)]; x = flt(x, 'high', 38); t = np.arange(len(x)) / SR; near = 5 / np.hypot(5, 7 * (t - 2.6))
        x = x + .5 * flt(x, 'high', 2500, 1); x = x / rms(x, 2.4, 2.8) * .1; T.append(fade(x * near ** .55, .8, 2))
    put('sets/truck_pass', T, -13, [], ceil=-1.5, kbps=96)

def trucks_far():
    """The same column long before it is there: motors behind walls, no single one of them."""
    x = load(get('convoy'), 2, 3.4, 44.2); x = flt(flt(x, 'high', 42), 'low', 1700, 1); x = even(x, 1.6, .85); save('sets/trucks_far', level(round_(x, 36, 4).mean(1), -22, -3), loop=True, kbps=80)

def wolf_eat():
    """Gorgak eats bread out of a hand: teeth, crust and a wet mouth."""
    put('sets/wolf_eat', [cut('chew', t, 1.7, 130, 18000, a=.012, b=.35, rate=r) for t, r in ((1.12, .9), (3.68, .88), (5.02, .92))], -22, [], ceil=-3, kbps=96)


USED = {'sets/door_wood_open': ('cottage', 'spanish'), 'sets/door_wood_lock': ('keys', 'castle'), 'sets/door_wood_blows': ('pound', 'rattle'),
        'sets/phone_ring': ('huawei', 'buzz'),
        'sets/truck_pass': ('army', 'convoy', 'hill'),
        'sets/trucks_far': ('convoy',),
        'sets/wolf_eat': ('chew',)}


def lines(parts):
    """The cuts of the sounds in sets.ts: slot, takes, loop and half are new, the numbers somebody chose stay."""
    t = open(SETS_TS).read()
    for k, m in parts.items():
        k = k[5:]; q = re.search(rf"^  {k}: \{{ url: '[^']*', (.*?) \}},\n", t, re.M); keep = re.sub(r'(slot|takes|half): [\d.]+(, )?|loop: \[[^\]]*\](, )?', '', q[1]); t = t.replace(q[0], f"  {k}: {{ url: 'sets/{k}.m4a', " + ', '.join(f'{a}: {b}' for a, b in m.items()) + f', {keep} }},\n')
    open(SETS_TS, 'w').write(t)


if __name__ == '__main__':
    names = [next(k for k in USED if k.split('/')[-1] == q.split('/')[-1]) for q in MINE] or list(USED)
    for q in names: globals()[q.split('/')[-1]]()
    lines({k: dsp.INDEX.pop(k) for k in list(dsp.INDEX) if k.startswith('sets/')}); finish('things', names, USED, SRC)
