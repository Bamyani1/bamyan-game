"""Real sounds for the things in the missions (src/audio/sets.ts): telephone, wooden doors, trucks, paper, rope. Cut from CC0 film recordings.
Usage: python sets.py <folder for the recordings> [names]. Missing recordings are fetched. Without names all are made, and sets.ts and the credits are written anew."""
import json, os, sys, tempfile
if len(sys.argv) < 2: sys.exit(__doc__)
WANTED = sys.argv[2:]; sys.argv = sys.argv[:2]
import dsp
dsp.OUT = f'{dsp.ROOT}/public/assets/audio/sets'; dsp.WORK = f'{tempfile.gettempdir()}/bamyan_sets'; os.makedirs(dsp.WORK, exist_ok=True)
import own
from own import *

AUTHOR = 'USC School of Cinematic Arts / Sunset Editorial collection'
def lib(item, **files):
    for key, file in files.items(): own.ALLSRC[key] = dict(title=os.path.basename(file), author=AUTHOR, link=f'https://archive.org/details/{item}', licence='CC0 1.0', item=item, file=file + '.flac')


lib('Red_Library_Communications', t_ring='R19-53-Old Telephone Ringing', t_lift='R20-19-Lift and Hang Up Telephone Receiver', t_hard='R20-22-1930s Telephone Hang Up', t_wave='R18-23-Shortwave Radio Tunes Randomly')
lib('SSE_Library_COMMUNICATIONS', t_crank='TELEPHONE/COMTelph_Cranking an old style telephone; crank &_CS_USC')
lib('GOLD_TAPE_31_Doors', d_wood='G31-08-Wooden Door Sounds', d_slam='G31-02-Wooden Door Open and Slam', d_locked='G31-39-Locked Door')
lib('Red_Library_Creaks', d_creak='R26-05-Very Large Door Creaks', chair='R17-41-Wooden Chair')
lib('Red_Library_Doors', d_parts='R30-22-Wood Door Hardware Variety', d_bang='R09-14-Wooden Bangs')
lib('SSE_Library_MECHANICAL', d_lock='LOCK/MECHLock_Lock opens; could be door; gun or other small_CS_USC', clicks='CLICK/MECHClik_Metal clicks; several takes_CS_USC')
lib('GOLD_TAPE_14_Trucks', e_low='G14-07-Low Rumbling Truck', e_loud='G14-10-Loud Old Truck')
lib('Red_Library_Trucks', e_pass='R03-27-Large Old Truck By Closer', e_stop='R03-33-Large Old Truck In and Stop')

SRC_AT = {}
def on(key, at, win=.25, lo=300, hi=9000):
    """The moment near `at` where the blow begins: the first two thousandths of a second within 20 dB of the loudest."""
    if (key, at) not in SRC_AT:
        x = band(src(key)[n(max(0, at - win)):n(at + win)], lo, hi); h = n(.002); k = len(x) // h; e = np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)); SRC_AT[key, at] = max(0, at - win) + int(np.argmax(e > e.max() * .1)) * h / SR
    return SRC_AT[key, at]


def cut(key, at, sec, lo, hi, *a, **k): return bit(key, on(key, at), sec, lo, hi, *a, **k)
def seam(x, sec):
    """A loop whose end runs into its beginning with an equal-power crossing."""
    k = n(sec); a = np.linspace(0, np.pi / 2, k); y = x[:-k].copy(); y[:k] = y[:k] * np.sin(a) + x[-k:] * np.cos(a); return y
def even(x): return x / np.sqrt((x ** 2).mean()) * .1
def loop(name, x, lu, keys, ceil=-3, kbps=56): save(name, level(x, lu, ceil), loop=True, kbps=kbps); use(name, *keys)


# ---------- telephone ----------
def phone_ring(): put('phone_ring', [cut('t_ring', t, 2.85, 260, 12000, a=.002, b=.9, clean=1) for t in (6.45, 12.1, 23.95)], -16, ['t_ring'], -3, 72)
def phone_lift(): put('phone_lift', [cut('t_lift', t, .42, 140, 14000, a=.002, b=.2) for t in (7.55, 10.35, 13.42, 16.62)], -22, ['t_lift'], -3, 72)
def phone_down(): put('phone_down', [*(cut('t_lift', t, .7, 90, 14000, a=.002, b=.3) for t in (5.8, 11.86, 17.9)), cut('t_hard', .26, .45, 70, 12000, a=.002, b=.2)], -20, ['t_lift', 't_hard'], -2, 72)
def phone_crank(): put('phone_crank', [bit('t_crank', .15, 2.8, 120, 12000, a=.01, b=.8)], -20, ['t_crank'], -3, 64)
def wire(sec, seed): return noise_loop(sec, seed, lambda f: np.exp(-(np.log(f / 1100) / .75) ** 2) + .25 * np.exp(-(np.log(f / 450) / .2) ** 2)) * .1  # our own: every tape of a line in these libraries has whistles or voices in it
def line_hum():
    t = t_(8); hum = sum(g * np.sin(2 * np.pi * f * t + p) for f, g, p in ((50, .5, 0), (100, 1, 1), (150, .55, 2), (250, .16, 3), (350, .1, 4))) * .1; loop('line_hum', hum + .45 * wire(8, 1) * slow(8, 2, .6, .6, 1), -27, [], kbps=40)
def line_dead(): put('line_dead', [stack((0, cut('t_hard', .26, .12, 350, 3000, g=1.2, a=.001, b=.08)), (.02, fade(wire(1.95, 3) * .3, .03, 1.2)))], -24, ['t_hard'], -4, 56)


# ---------- wooden doors ----------
CREAK = ((5.62, 1.05), (10.4, 1.0), (18.5, .8), (26.3, .9))
def door_wood_open(): put('door_wood_open', [stack((0, cut('d_wood', l, .32, 120, 9000, g=.8, a=.002, b=.15, clean=1)), (.26, bit('d_creak', t, s, 130, 7000, r, .85, a=.03, b=.3, clean=1)), (.3, bit('d_creak', t + .02, s, 200, 4000, r * .8, .35, a=.08, b=.4, clean=1))) for (t, s), l, r in zip(CREAK, (6.82, 20.35, 7.45, 20.85), (1.08, 1, .94, 1.04))], -20, ['d_wood', 'd_creak'], -3, 72)
def door_wood_shut(): put('door_wood_shut', [stack((0, cut('d_wood', t, .8, 105, 10000, a=.002, b=.35, clean=1)), (q, cut('d_slam', s, .5, 70, 600, g=.7, a=.002, b=.35, clean=1))) for t, q, s in ((2.7, .26, 12.3), (10.2, .13, 17.06), (23.32, .25, 8.1), (16.92, .0, 21.95))], -17, ['d_wood', 'd_slam'], -2, 72)
def door_wood_lock(): put('door_wood_lock', [stack((0, bit('d_lock', a, .8, 250, 14000, r, .8, a=.004, b=.2)), (q, cut('d_parts', w, .3, 110, 9000, .9, .9, a=.002, b=.18))) for a, q, w, r in ((2.42, .54, 9.93, .9), (7.1, .5, 12.73, .92), (16.44, .6, 14.58, .88), (5.2, .4, 18.05, .9))], -21, ['d_lock', 'd_parts'], -3, 72)
def door_wood_blows(): put('door_wood_blows', [stack((0, bit('d_bang', t, .31, 55, 6000, r, 1, a=.002, b=.16)), (.012, bit('d_locked', q, .31, 180, 7000, 1, .4, a=.004, b=.2, clean=1))) for t, q, r in ((.645, 4.5, 1), (1.385, 5.82, 1.03), (3.775, 6.53, .97), (4.505, 7.24, 1), (5.785, 5.82, .95))], -16, ['d_bang', 'd_locked'], -2, 72)


# ---------- trucks ----------
def trucks_far():
    """Three engines a way off: only what comes round corners and over walls."""
    S, X = 12, 2; T = n(S + X); go = lambda key, at, r, lo, hi: even(band(np.interp(np.arange(T) * r, np.arange(n((S + X) * r) + 9), src(key)[n(at):n(at) + n((S + X) * r) + 9]), lo, hi))
    P = [(go('e_low', 4, 1, 45, 520), 1, 1), (go('e_low', 24, .83, 45, 420), .8, 2), (go('e_loud', 20, .8, 110, 650), .75, 3), (go('e_loud', 84, .68, 110, 480), .5, 4)]
    loop('trucks_far', filt(sum(g * seam(y, X) * slow(S, s, .5, .35, 1) for y, g, s in P), 'low', 700, 1), -22, ['e_low', 'e_loud'], kbps=64)


def truck_pass():
    """Six seconds: here after 2.6, gone at the end, its tone a little lower once it is past."""
    t = t_(6); d = np.hypot(5, 9 * (t - 2.6)); near = 5 / d; at = np.cumsum(1 - .026 * np.tanh((t - 2.6) / .5)) / SR; take = lambda key, s: np.interp(at * SR, np.arange(n(6.4)), src(key)[n(s):n(s) + n(6.4)])
    body = even(band(take('e_pass', 20.7), 60, 9000)); body = body * near ** .7; dull = filt(body, 'low', 900, 1); k = near ** .8; low = even(band(take('e_low', 8), 34, 82)) * near ** .8; grit = even(band(take('e_loud', 58), 900, 7000)) * near ** 1.6
    put('truck_pass', [fade(dull * (1 - k) + body * k + .8 * low + .12 * grit, .5, 1.1)], -13, ['e_pass', 'e_low', 'e_loud'], -2, 80)


def truck_stop(): put('truck_stop', [bit('e_stop', 5.5, 5.0, 50, 9000, a=.5, b=.5)], -17, ['e_stop'], -2, 72)


# name: how loud, full loudness within so many metres, how important, bus if not sfx, spread of the pitch
PLAY = {
    'phone_ring': (.8, 7, 9, 0), 'phone_lift': (.7, 3, 6), 'phone_down': (.8, 3, 6), 'phone_crank': (.7, 4, 6, 0), 'line_hum': (.35, 3, 6, 0), 'line_dead': (.7, 3, 8, 0),
    'door_wood_open': (.7, 4, 5), 'door_wood_shut': (.8, 5, 6), 'door_wood_lock': (.7, 3, 6), 'door_wood_blows': (.9, 6, 7, .06),
    'trucks_far': (.6, 60, 6, 0), 'truck_pass': (1, 14, 8, .02), 'truck_stop': (.9, 12, 6, .02),
}


def write():
    man = json.load(open(f'{dsp.WORK}/index_parts.json')); rows = []
    for k, (vol, ref, prio, *jit) in PLAY.items():
        if not os.path.exists(f'{dsp.OUT}/{k}.m4a'): print('NOT MADE:', k); continue
        m = {'url': f"'sets/{k}.m4a'", **{a: b for a, b in man[k].items()}, 'vol': vol, 'ref': ref, 'prio': prio, **({'jit': jit[0]} if jit else {})}; rows.append(f'  {k}: {{ ' + ', '.join(f'{a}: {b}' for a, b in m.items()) + ' },\n')
    open(f'{ROOT}/src/audio/sets.ts', 'w').write("import type { OwnSound } from './mixer';\n\n/** Real sounds for the things in the missions. Written by tools/audio/sets.py: change the numbers there. `url` is counted from assets/audio/. */\nexport const SETS: Record<string, OwnSound> = {\n" + ''.join(rows) + '};\n')
    how = 'cut out, filtered, pitched, faded, put on top of each other, loudness matched'; cp = f'{ROOT}/docs/credits/part1_sets.json'; old = json.load(open(cp)) if os.path.exists(cp) else []; new = {f'audio/sets/{q}.m4a' for q in real.USED}
    rec = [r for r in old if r['what'] not in new] + [dict(what=f'audio/sets/{q}.m4a', **{a: own.ALLSRC[k][a] for a in ('title', 'author', 'link', 'licence')}, changes=how) for q, ks in real.USED.items() for k in ks]
    json.dump(sorted(rec, key=lambda r: (r['what'], r['title'])), open(cp, 'w'), indent=1, ensure_ascii=False)


for q in WANTED or PLAY: globals()[q]()
write()
