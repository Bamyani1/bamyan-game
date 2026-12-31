"""Guns of other people, what flies past and lands, and hands on a gun, cut from recordings with their full range.
Usage: python guns.py <folder for the recordings> [names]. Missing recordings are fetched (guns_sources.json, field_sources.json)."""
from field import *
SRC.update(json.load(open(HERE + '/guns_sources.json')))


def row(name, T, lu, spread=1.5, ceil=-1.5, kbps=64, gap=.03, hard=False):
    """Like put, but the takes keep a little of their own loudness: `spread` dB to either side at most. `hard`: nothing stands before the blow."""
    T = [t[max(0, int(np.argmax(np.abs(t) > .1 * np.abs(t[:n(.05)]).max())) - n(.001)):] if len(t) else t for t in T] if hard else T; q = np.array([tenth(t) for t in T]); d = np.clip((q - np.median(q)) * .5, -spread, spread); d -= 10 * np.log10(np.mean(10 ** (d / 10))); T = [press(t, lu + e, ceil) for t, e in zip(T, d)]
    P = n(.004); W = max(len(t) for t in T) + n(gap) + P; o = np.zeros(W * len(T) + n(.03))
    for i, t in enumerate(T): o[i * W + P:i * W + P + len(t)] = t
    save(name, o, slot=round(W / SR, 6), takes=len(T), kbps=kbps)


def die_(y, t, hold=0.0): return y * np.exp(-np.maximum(0, np.arange(len(y)) / SR - hold) / t)


# ---------- from other streets: first the blow, dull and low, then what the slopes send back ----------
BURST = (4.01, 8.88, 11.77, 16.55); CANNON = (7.0, 12.56, 14.34, 28.93)
def far(name, shots, lu, rate, low):
    """One round from down the range, whole, and under it the low push that a microphone at a rifle misses. No echo of its own: with one, rounds of a burst run into each other and the night covers them."""
    T = []
    for i, (k, t) in enumerate(shots):
        r = rate * (1, 1.02, .985, 1.01, .97, 1.03)[i % 6]; push = cut('burst_echo', BURST[i % 4], .5, 45, 260, a=.002, b=.3, rate=r * (1, .92, 1.08)[i % 3]) if i % 2 else cut('cannon_far', CANNON[i // 2 % 4], .5, 45, 260, a=.002, b=.3, rate=1.5 * r)
        T.append(stack((0, cut(k, t, 1.2, 60, 17000, a=.0006, b=.8, rate=r)), (.001, die_(push, .1) * low)))
    row(name, T, lu)
def gun_auto_far(): far('gun_auto_far', [('ff_C_22', 1.513), ('ff_C_17', .337), ('ff_C_19', 3.085), ('ff_C_22', 5.346), ('ff_C_24', .77), ('ff_C_19', 9.047), ('ff_C_21', 9.433), ('ff_C_17', 4.402), ('ff_C_22', 9.327), ('ff_C_23', 1.022), ('ff_C_21', 1.323), ('ff_C_19', 15.094)], -8.5, 1, .1)
def gun_machine_far(): far('gun_machine_far', [('ff_M_24', .784), ('ff_M_26', 2.105), ('ff_W_22', .682), ('ff_M_24', 9.7), ('ff_W_24', .752), ('ff_M_26', 10.392), ('ff_M_24', 18.452), ('ff_W_22', 9.554), ('ff_M_26', 20.126), ('ff_W_24', 7.381)], -8.5, 1.05, .12)
def gun_rifle_far(): far('gun_rifle_far', [('ff_M_23', .972), ('ff_M_25', 1.072), ('ff_W_23', .92), ('ff_M_23', 9.892), ('ff_W_25', .706), ('ff_M_25', 9.359), ('ff_M_23', 18.636), ('ff_W_23', 9.792), ('ff_M_25', 18.771), ('ff_W_25', 7.339)], -8.5, .96, .18)


def answer(k, t, sec, lo=80, hi=9000, rate=1.0, a=.03, wait=0.0, hold=1.0, sink=.7):
    """What comes back after a shot, from `wait` behind it to the silence."""
    x = load(get(k), 1, max(0, t + wait - .01), t + wait + sec * rate + .1); y = flt(flt(x, 'high', lo), 'low', hi)
    if rate != 1: y = np.interp(np.arange(0, len(y) - 1, rate), np.arange(len(y)), y)
    y = die_(y[:n(sec)], sink, hold); w = n(.05); return fade(y / np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) * .1, a, min(sec * .45, 1.2))
BREN = (1.45, 7.25, 13.1, 19.65); LONG = ('shot_83', .1), ('shot_86', .06)
def valley(parts, top=.4):
    """A shot that was really recorded from far away, without its first tenth of a second; what old tape lacks of high tones comes from two longer shots of today."""
    return [stack((0, answer(k, t, 2.7 / r, rate=r, wait=.1, hold=h, sink=.6)), (.02, top * answer(*LONG[i % 2], 3, 300, 14000, wait=.12, hold=.9))) for i, (k, t, r, h) in enumerate(parts)]
def gun_auto_tail(): row('gun_auto_tail', valley((('rifles_dist', 1.88, 1.12, .7), ('rifles_far', 10.48, 1, .7), ('rifles_dist', 14.59, 1.06, .7), ('rifles_far', 19.87, 1.05, .7), ('rifles_dist', 23.81, 1.16, .7))), -8.2, .8, -3)
def gun_machine_tail():
    """The end of four real bursts from far away, and once a cliff that throws one back after a second; the low part and the edge, which those old recordings lack, from two others."""
    T = []
    for i, (k, t, sec, r) in enumerate([('bren_far', t, 2.3, 1) for t in BREN] + [('bren_far', BREN[2], 2.5, .9), ('bren_canyon', 1.4, 3.3, 1)]):
        q, u = LONG[i % 2]; T.append(stack((0, answer(k, t, sec, rate=r, hold=1.2 if sec < 3 else 2.2)), (0, .22 * answer('burst_echo', BURST[i % 4], 2.2, 60, 260, wait=.08, hold=.5, rate=(1, .92, 1.08)[i % 3])), (0, .3 * flt(answer(q, u, 2.4, 1500, 14000, wait=.1, hold=.6), 'high', 3000))))
    row('gun_machine_tail', T, -10.2, .8, -3)
def gun_rifle_tail(): row('gun_rifle_tail', valley((('rifles_dist', 4.99, 1, 1.2), ('rifles_dist', 11.09, .93, 1.2), ('rifles_dist', 20.73, 1.04, 1.2), ('rifle_reverb', .12, 1, 1.2), ('rifles_dist', 26.82, .97, 1.2))), -9.9, .8, -3)


def blast_far():
    """A bomb far down the valley: the push at once, then seconds of rolling."""
    T = []
    for i, (t, r) in enumerate(((15.4, 1), (25.69, 1.06), (36.67, .95), (47.81, 1), (61.4, 1.1))):
        roll = answer('bomb_far', t, 5.6, 45, 5000, rate=r, a=.004, hold=1.2, sink=1.0); body = cut('burst_echo', BURST[i % 4], 2.4, 60, 3000, a=.002, b=1.6, rate=(.8, .86, .75, .9, .83)[i]); deep = cut('boom_far', .87, 3, 28, 110, a=.003, b=2, rate=r)
        T.append(stack((0, body), (0, roll), (0, .5 * deep)))
    row('blast_far', T, -7.7, 1, -2, 56)


# ---------- the same guns near: a real shot with the air round it, and the hard edge of a closer microphone ----------
def close_(k, t, sec, lo, g, r=1.0, t60=.03): return die_(cut(k, t, sec, lo, 18000, a=.0004, b=.1, rate=r), t60) * g
def near(name, T, lu, ceil=-1, kbps=96):
    """All takes equally strong: in a burst a louder one would stand out."""
    row(name, [fade(y + .4 * flt(y, 'high', 3800, 1), .0004, .12) for y in T], lu, .5, ceil, kbps)
OPEN = (.06, 4.62, 10.15, 14.77, 19.64, 21.66, 24.11, 26.33)
def body(i, sec, lo, r): return cut('ak_range', OPEN[i % 8], sec, lo, 18000, a=.0006, b=sec * .5, rate=r)
FRONT = [('ff_C_25', t) for t in (.794, 4.025, 7.523, 11.234, 14.874)] + [('ff_C_28', t) for t in (1.088, 4.258, 7.146, 9.909, 13.044)]
HARD = [('ff_M_22', 1.175), ('ff_M_20', 1.836), ('ff_M_21', 1.032), ('ff_M_22', 8.251), ('ff_M_19', 2.377), ('ff_M_20', 10.606), ('ff_M_22', 16.169), ('ff_M_21', 8.106), ('ff_M_20', 18.729), ('ff_M_19', 11.147)]
def foe_ak():
    """Heard from the front, and without the blow that only he feels in his shoulder."""
    near('foe_ak', [stack((0, body(i, .33, 95, r)), (0, close_(*FRONT[i], .3, 900, .7, r))) for i, r in enumerate((1, .97, 1.02, .985, 1.03, .96, 1.01, .99, 1.045, .945))], -12, -2)
def gun_auto(): near('gun_auto', [stack((0, body(i, .34, 55, r)), (0, close_(*FRONT[(i * 3) % 10], .3, 900, .62, r)), (0, die_(cut('saiga', (.09, 4.33, 9.76)[i % 3], .34, 38, 170, a=.0006), .07) * .5)) for i, r in enumerate((1, .98, 1.02, .99, 1.01, .97, 1.03, 1))], -6.5)
def gun_machine():
    """A heavier round than the assault rifle's: a machine gun of that calibre, and a long rifle that fires the very same one."""
    near('gun_machine', [stack((0, .8 * body(i + 3, .32, 60, .88 * r)), (0, .75 * cut('m240', .07, .32, 60, 18000, a=.0005, b=.18, rate=r * (1, 1.05, .95)[i % 3])), (0, close_(*HARD[i], .3, 700, .7, r))) for i, r in enumerate((1, .975, 1.02, .99, 1.03, .965, 1.01, .98, 1.015, .955))], -8)
def gun_rifle():
    """One round, long and hard, with nothing of a spring or a bolt that runs by itself."""
    near('gun_rifle', [stack((0, .7 * body(i + 5, .52, 50, .78 * r)), (0, .8 * cut(*(('g3', .024), ('gunshot_2', .024))[i % 2], .55, 45, 18000, a=.0005, b=.35, rate=(.9, 1.06)[i % 2] * r)), (0, close_(*HARD[(i * 3 + 1) % 10], .4, 500, .8, .96 * r, .05))) for i, r in enumerate((1, .97, 1.03, .985, 1.02, .955, 1.01))], -7.5)

# ---------- what flies past and lands ----------
def knocks(k, T, *a, **o): return [cut(k, t, *a, **o) for t in T]
STONES = (.088, 1.395, 2.514, 3.506, 6.3, 7.978, 8.586, 9.455, 11.37, 13.445, 14.687, 17.007); HITS = (7.41, 6.589, 8.16, 10.25, 8.4, 7.11); DIRT = (2.077, 3.769, 5.482, 10.279, .277, 7.024, 13.575, 8.72, 12.091)
CHIPS = (.17, 1.5, 4.2, 5.46); FALL = (.03, 4.02, 8.0)
def spit(i, sec, g, wait=.02, lo=900, rate=1.1):
    """The bits that fly off and come down after the blow."""
    k, t = (('pebbles', CHIPS[i // 2 % 4]), ('rubble', FALL[i // 2 % 3]))[i % 2]; return wait, cut(k, t + .02, sec, lo, 17000, a=.012, b=sec * .7, rate=rate * (1, .94, 1.07)[i % 3]) * g
def smack(i, g, rate=1.0): return 0, die_(cut('hits', HITS[i % 6], .12, 1200, 18000, a=.0004, b=.05, rate=rate), .035) * g
def thud(i, g, sec=.2, rate=1.0, hi=700): return 0, die_(cut('dirt', DIRT[i % 9], sec, 60, hi, a=.0008, b=sec * .6, rate=rate), .05) * g


def land(name, T, lu, kbps=80): row(name, T, lu, 1, -2, kbps, hard=True)


def bullet_by():
    """Faster than sound: a hard crack at the ear, as the end of a whip makes it too, and the air closing behind it."""
    AIR = (('by_air', 5.208), ('by_long', .088), ('by_air', 6.781), ('by_low', .591), ('by_air', 1.431), ('by_long', 1.223), ('by_air', 3.061)); T = []
    for i, r in enumerate((1, 1.08, .94, 1.15, 1.03, .9, 1.12, .97, 1.2, 1.05, .92, 1.17)):
        crack = cut(*(('whip', .922), ('by_whip', .02), ('whip', 2.826), ('by_real', .02), ('whip', 6.122))[i % 5], .055, 600, 18000, a=.0003, b=.03, rate=r)
        T.append(stack((0, die_(crack, .02, .008)), (.0, .8 * die_(cut(*AIR[i % 7], .36, 500, 18000, a=.001, b=.25, rate=r), .08, .06))))
    land('bullet_by', T, -12.2)
def bullet_stone(): land('bullet_stone', [stack((0, die_(cut('stones', STONES[i], .2, 200, 18000, a=.0005, b=.1, rate=r), .035)), smack(i, .8, r), thud(i, .45), spit(i, .62, .3)) for i, r in enumerate((1.05, 1.2, .95, 1.1, 1.25, 1, 1.15, .9, 1.3, 1.07, .97, 1.18))], -8.7, 80)
def bullet_mudbrick():
    """Dried mud gives way: a dull blow, dust, and crumbs that run down the wall."""
    land('bullet_mudbrick', [stack(thud(i, 1, .24, r, 2500), (0, die_(cut('stones', STONES[(i * 5 + 2) % 12], .2, 150, 5000, a=.0006, b=.1, rate=.75 * r), .03) * .7), smack(i + 3, .3, .8 * r), spit(i + 1, .8, .3, .03, 350, .85)) for i, r in enumerate((1, .92, 1.08, .96, 1.04, .88, 1.12, 1, .94, 1.06))], -9.7)
def bullet_earth(): land('bullet_earth', [stack((0, cut('dirt', DIRT[i % 9], .22, 60, 18000, a=.0006, b=.12, rate=r)), thud(i + 4, .8, .22, .7 * r, 300), smack(i + 1, .25, .7), spit(i, .42, .16, .02, 700, .9)) for i, r in enumerate((.9, .82, .96, .86, 1, .8, .93, .88, .98, .84))], -11.4, 80)
SPLIT = (.8, 1.01, 1.18, 3.58, 6.03, 6.93, 7.41, 12.6)
def bullet_wood(): land('bullet_wood', [stack((0, cut(f'knock_{"abc"[i % 3]}', (.17, .066, .092)[i % 3], .14, 80, 18000, a=.0005, b=.1, rate=r)), thud(i, .7, .2, 1.1 * r, 500), smack(i + 2, .35, .9), (.006, cut('ply', SPLIT[i % 8], .2, 700, 18000, a=.001, b=.15, rate=r) * .45)) for i, r in enumerate((.85, .8, .9, .75, .95, .7, .88, .82, .92, .78))], -12.2, 80)
SHEET = (('sheet_a', .162), ('sheet_c', .02), ('sheet_a', .79), ('sheet_b', 6.441), ('sheet_a', 1.453), ('sheet_b', 8.052), ('sheet_b', 10.161))
def bullet_glass(): land('bullet_glass', [stack(smack(i, .6), (.0, cut('window', t, .9, 400, 18000, a=.0006, b=.6))) for i, t in enumerate((1.658, .124, 6.112, 10.574, 7.718, 3.84, 9.053, 13.294))], -10.7, 96)
OFF = (1.78, 3.614, 5.188, 11.49, 8.181, .188, 9.65)
def whine(i, r):
    """A real round that leaves a rock turning over itself; the old tape ends at 6 kHz, two others give the air."""
    k, t = (('rico', .02), ('by_long', 2.68), ('rico_22', 1.924), ('by_long', 2.209))[i % 4]; return (.0, cut('rico_rifle', OFF[i % 7], .85, 500, 7500, a=.002, b=.6, rate=r)), (.004, cut(k, t, .6, 1500, 18000, a=.002, b=.45, rate=r) * .6)
def ricochet(): land('ricochet', [stack((0, die_(cut('stones', STONES[i], .2, 300, 18000, a=.0005, b=.1, rate=1.1 * r), .03)), smack(i, .6), *whine(i, r), spit(i, .5, .15)) for i, r in enumerate((1, 1, .82, 1, 1.05, 1.2, 1, 1.1, 1, .92))], -11.2, 80)
GALLERY = (1.618, 2.84, 5.346, 8.445, 11.065, 12.879, 15.122, 17.023, 19.771, 21.759)
def bullet_metal(): land('bullet_metal', [stack((0, cut('on_metal', t, .5, 150, 9000, a=.0005, b=.35, rate=r)), smack(i, .3), (0, die_(cut(*(('steel', .02), ('steel_b', .02), ('sheet_c', .02))[i % 3], .4, 2500, 18000, a=.0005, b=.25, rate=r), .12) * .45)) for i, (t, r) in enumerate(zip(GALLERY, (1, 1.1, .95, 1.05, 1.15, .9, 1.08, 1, 1.12, .97)))], -11.7)
WET = (.952, 2.782, 4.224, 5.623, 6.896, 8.584, 9.925, 11.095, 12.41, 13.661); THROWN = (4.995, 7.832, .104, 10.76)
def bullet_water(): land('bullet_water', [stack((0, cut('in_water', t, .6, 90, 9000, a=.0008, b=.35, rate=r)), (.004, die_(cut('splash_a', .038, .7, 250, 18000, a=.001, b=.4, rate=r * (1.2, 1, .85)[i % 3]), .16, .05) * .7), (.03, cut('splash_b', THROWN[i % 4] + .05, .6, 700, 18000, a=.03, b=.4, rate=1.25 * r) * .35)) for i, (t, r) in enumerate(zip(WET, (1, 1.08, .93, 1.04, .97, 1.1, .9, 1.02, 1.06, .95)))], -12)
def bullet_cloth(): land('bullet_cloth', [stack((0, die_(cut('coat', (.148, 2.409, 4.779)[i % 3], .2, 130, 18000, a=.0008, b=.12, rate=1.3 * r), .05)), smack(i, .12, .8), (.004, cloth_(i, .22, .5))) for i, r in enumerate((1, 1.1, .92, 1.16, .97, 1.05, .88, 1.13))], -16.2, 64)
def bullet_body():
    """A blow that a coat takes: dull, short, nothing wet."""
    land('bullet_body', [stack((0, die_(cut('coat', (.148, 2.409, 4.779)[i % 3], .26, 80, 14000, a=.0008, b=.15, rate=1.1 * r), .06)), (0, .8 * die_(cut('boxing', (.098, 1.68, 3.432, 6.184, 7.699, 10.536, 12.328, 14.18)[i % 8], .26, 90, 14000, a=.0008, b=.15, rate=r), .06)), (0, die_(cut('smack', (1.008, 4.007, 7.006)[i % 3], .1, 900, 16000, a=.0006, b=.06, rate=r), .03) * .2)) for i, r in enumerate((1.1, 1.2, 1, 1.15, 1.25, 1.05, .95, 1.18, 1.3, 1.08))], -13.7, 64)
def bullet_leaves(): land('bullet_leaves', [stack((0, die_(cut(k, t, .4, 500, 18000, a=.001, b=.3, rate=r), .09, .03)), (.0, .7 * die_(cut('stalks', u, .42, 900, 18000, a=.002, b=.3), .1, .04)), (0, cut('ply', SPLIT[i], .06, 1500, 18000, a=.0006, b=.04, rate=1.4) * .3)) for i, (k, t, r, u) in enumerate((('leaves_a', .024, 1, 3.251), ('leaves_b', .539, 1.1, 5.998), ('leaves_c', .3, 1.3, 7.2), ('leaves_a', .024, 1.25, 10.237), ('leaves_b', .85, 1, 10.95), ('leaves_c', .75, 1.1, 15.235), ('leaves_a', .024, .85, 18.179), ('leaves_b', 1.407, 1.2, 21.695)))], -18.3, 64)
BARREL = (.152, 1.417, 2.692, 4.141, 5.45, 6.836, 8.209, 9.506)
LAST = (2.682, 8.134, 11.58, 18.935, 31.421, 36.936, 39.54, 40.703)
def metal_hit(): land('metal_hit', [stack((0, cut('hammer', t, .7, 90, 18000, a=.0006, b=.45)), (0, .4 * cut(*(('steel', .02), ('plate', 9.79), ('steel_b', .02), ('plate', 12.747))[i % 4], .4, 800, 18000, a=.0006, b=.3))) for i, t in enumerate(LAST)], -10.7)
def tin_blow():
    """Somebody bangs on an old sheet or a barrel: the blow, and the thin metal that shakes after it."""
    land('tin_blow', [stack((0, cut(*SHEET[i % 7], .75, 90, 18000, a=.0008, b=.5, rate=r)), (0, .55 * cut('barrel', BARREL[i], .6, 120, 9000, a=.001, b=.4, rate=1.2 * r))) for i, r in enumerate((1, 1.05, .95, 1.1, 1.03, .92, 1.08, .97))], -7.8, 88)
def stone(): land('stone', [stack((0, die_(cut('stones', STONES[i], .3, 120, 16000, a=.0008, b=.2, rate=r), .05)), thud(i, .4), (.02, cut('pebbles', CHIPS[i % 4], .85, 200, 17000, a=.003, b=.4, rate=r) * .8)) for i, r in enumerate((.8, .9, .75, .85, .95, .82, .88, .78))], -11.1)
CASES = (.098, 4.5, 6.836, 8.315, 11.187, 13.074, 16.838, 19.017, 20.974, 23.241, 25.975, 27.915, 36.946, 39.299)
def shell(): row('shell', [cut('cases', t, .85, 600, 18000, a=.0008, b=.25, rate=r) for t, r in zip(CASES, (.8, .74, .85, .78, .72, .82, .76, .88, .8, .74, .84, .77, .81, .75))], -20.4, 1, -3, 72, hard=True)


# ---------- Kaka's old rifle, in his own hands ----------
OLD_AIR = (1.453, 3.293, 5.001, 6.629, 8.411); OLD_NEAR = (('ff_M_20', 1.836), ('ff_M_22', 1.175), ('ff_M_20', 10.606), ('ff_M_22', 8.251), ('ff_M_20', 18.729), ('ff_M_22', 16.169), ('ff_M_22', 31.654))
def wide_cut(k, t, sec, rate=1.0, lo=60):
    """Like cut, in stereo, and it starts at the blow itself."""
    x = load(get(k), 2, t - .1, t + sec * rate + .2); y = flt(x[max(0, edge(x, .1) - n(.0012)):][:n(sec * rate) + 2], 'high', lo); q = np.arange(0, len(y) - 1, rate)
    y = np.stack([np.interp(q, np.arange(len(y)), y[:, c]) for c in (0, 1)], 1)[:n(sec)]; return y / rms(y, 0, .1)
def pair(x): return np.stack([x, x], 1)
def own_kaka():
    """A long rifle on an open range, the edge from a microphone beside one as old as his, and the push in the shoulder: heavier and slower than the AK."""
    T = []; t = np.arange(n(.5)) / SR
    for i, r in enumerate((.94, .97, .92, .955, .985, .93, .965, .945)):
        real = wide_cut('range_rifle', OLD_AIR[i * 3 % 5], .5, r) * np.exp(-np.maximum(0, t - .06) / .13)[:, None]; near_ = flt(wide_cut(*OLD_NEAR[i % 7], .5, .9 * r), 'high', 700); near_ = near_ / rms(near_, 0, .04) * np.exp(-t / .035)[:, None]
        woods = flt(wide_cut('woods', .668, .5, r * 1.02), 'low', 1500); woods = woods / rms(woods, 0, .1) * np.exp(-np.maximum(0, t - .05) / .12)[:, None]; low = cut('saiga', (.09, 4.33, 9.76)[i % 3], .5, 36, 150, a=.001, rate=.88 * r, lead=.001) * np.exp(-t / .09); low = low / rms(low, 0, .1)
        y = real + .8 * near_ + .4 * woods + .4 * pair(low); T.append(fade(y + .5 * flt(y, 'high', 3800, 1), .0005, .2))
    put('own_kaka', T, -8, [], ceil=-1.5, kbps=192)
# ---------- a bolt, worked by hand: up, back, forward, down ----------
WORK = ((.094, .391, .76, 1.155), (5.769, 6.048, 6.393, 6.729), (7.637, 7.916, 8.275, 8.596), (9.405, 9.752, 10.099, 10.41), (11.101, 11.622, 12.166, 12.715), (13.42, 13.557, 13.767, 13.99))
def layer(*parts):
    """stack, in stereo."""
    o = np.zeros((max(n(t) + len(y) for t, y in parts), 2))
    for t, y in parts: o[n(t):n(t) + len(y)] += y if y.ndim == 2 else pair(y)
    return o
def beat(i, k, at, sec=.24, g=1.0, r=1.0): t = WORK[i % 6][k]; x = load(get('bolt_work'), 2, max(0, t - .02), t + sec * r + .02); y = flt(x[n(min(t, .02) - .004):][:n(sec * r)], 'high', 90); q = np.arange(0, len(y) - 1, r); y = np.stack([np.interp(q, np.arange(len(y)), y[:, c]) for c in (0, 1)], 1); return at, fade(y, .002, .1) * g
def own_kaka_bolt():
    """To the movement of his hand: the case flies out at .16 s, the bolt is home at .6."""
    put('own_kaka_bolt', [layer(beat(i, 0, .01, .13, .8, r), beat(i, 1, .12, .3, 1, r), beat(i, 2, .42, .19, 1, r), beat(i, 3, .58, .32, 1, r)) for i, r in enumerate((1, .97, 1.03, 1, .96, 1))], -19, [], ceil=-2, kbps=112)
def mono(T): return [t.mean(1) for t in T]
def bolt_back(): land('bolt_back', mono([layer(beat(i, 0, .01, .13, .8, r), beat(i, 1, .13, .3, 1, r)) for i, r in enumerate((1, .97, 1.03, 1, .96, 1))]), -11.6)
def bolt_fwd(): land('bolt_fwd', mono([layer(beat(i, 2, .01, .19, 1, r), beat(i, 3, .17, .32, 1, r)) for i, r in enumerate((1, .97, 1.03, 1, .96, 1))]), -12.3)
def bolt(): land('bolt', mono([layer(beat(i, 0, .01, .13, .8, r), beat(i, 1, .12, .3, 1, r), beat(i, 2, .42, .19, 1, r), beat(i, 3, .58, .32, 1, r)) for i, r in enumerate((1, .97, 1.03, 1, .96, 1))]), -12.5)


# ---------- a gun taken off the back, put away, raised: cloth, sling, loose metal, the butt against the coat ----------
def soft(k, t, sec, lo, g=1.0, a=.03, b=None, r=1.0):
    """A stretch without a first blow, its loudest 50 ms brought to one level."""
    x = flt(load(get(k), 2, t, t + sec * r + .05), 'high', lo); q = np.arange(0, len(x) - 1, r); y = np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)[:n(sec)]; w = n(.05)
    return fade(y / np.sqrt(np.convolve((y ** 2).mean(1), np.ones(w) / w, 'same').max() + 1e-12) * .1 * g, a, b or sec * .4)
SHAKE = (46.65, 47.4, 50.15, 50.55, 51.05, 52.45, 53.05, 53.85, 56.05, 58.45, 62.45, 63.15); CLACK = (('gun_moved', 2.1), ('gun_foley', 12.35), ('gun_moved', 1.35), ('gun_foley', 15.15), ('gun_foley', 18.25), ('gun_moved', 4.3))
def cloth2(i, sec, g=1.0, lo=180, r=1.0): return soft('jacket', 1.5 + 2.1 * (i % 17), sec, lo, g, .05, sec * .5, r)
def shake(i, sec, g, r=1.0): return soft('gun_foley', SHAKE[i % 12], sec, 500, g, .004, sec * .5, r)
def clack(i, g, r=1.0): return soft(*CLACK[i % 6], .22, 250, g, .004, .1, r)
def butt(i, g, r=1.0): return die_(cut('coat', (.148, 2.409, 4.779)[i % 3], .2, 80, 6000, a=.0015, b=.12, rate=r), .05) * g
RATE = (1, .95, 1.05, .98, 1.03, .93, 1.07, 1.01)
def draw_(i, r, wood): return layer((0, cloth2(i, .62, .9)), (.1, shake(i, .3, .4, r)), (.36, clack(i, .8, r * wood)), (.42, butt(i, .7, r)))
def away_(i, r, wood): return layer((0, shake(i + 5, .35, .4, r)), (.03, cloth2(i + 5, .7, 1)), (.44, clack(i + 3, .4, r * wood)), (.5, butt(i + 1, .5, r)))
def raise_(i, r, wood): return layer((0, cloth2(i + 9, .36, .9, 220)), (.07, shake(i + 2, .2, .45, r * wood)), (.15, butt(i + 2, .55, 1.15 * r)))
def own_ak_draw(): put('own_ak_draw', [draw_(i, r, 1.08) for i, r in enumerate(RATE[:6])], -23.2, [], -4, 80)
def own_ak_away(): put('own_ak_away', [away_(i, r, 1.08) for i, r in enumerate(RATE[:6])], -24.6, [], -4, 80)
def own_ak_raise(): put('own_ak_raise', [raise_(i, r, 1.1) for i, r in enumerate(RATE)], -27.4, [], -6, 80)
def own_kaka_draw(): put('own_kaka_draw', [draw_(i + 6, r, .82) for i, r in enumerate(RATE[:6])], -23.6, [], -4, 80)
def own_kaka_away(): put('own_kaka_away', [away_(i + 6, r, .82) for i, r in enumerate(RATE[:6])], -23.7, [], -4, 80)
def own_kaka_raise(): put('own_kaka_raise', [raise_(i + 4, r, .85) for i, r in enumerate(RATE)], -26.5, [], -6, 80)
def gun_up(): row('gun_up', mono([draw_(i + 3, r, 1) for i, r in enumerate(RATE[:6])]), -21.1, .5, -4)
def gun_down(): row('gun_down', mono([away_(i + 3, r, 1) for i, r in enumerate(RATE[:6])]), -20.6, .5, -4)
def gun_aim(): row('gun_aim', mono([raise_(i, r, 1) for i, r in enumerate(RATE)]), -24.9, .5, -6)


# ---------- the guns of later missions: near, from other streets, and what the land sends back ----------
def ff(letter, **shots): return [(f'ff_{letter}_{k[1:]}', t) for k, l in shots.items() for t in l]
CLOSE = dict(D=ff('D', _31=(7.17, 12.545), _32=(.7, 5.645)), D2=ff('D', _27=(.501, 4.785, 10.159), _29=(.631, 5.573)), B=ff('B', _24=(1.305, 6.729), _23=(1.044, 4.635)), W=ff('W', _29=(.575, 11.53), _27=(.74, 8.828)), M=ff('M', _19=(2.377, 11.147), _21=(1.032, 8.106)), G=ff('G', _31=(.307, 3.498, 6.725), _25=(.188, 2.977)), A=ff('A', _42=(.938, 4.999), _41=(1.141, 5.053, 10.001)), X=ff('X', _41=(1.006, 4.905, 9.0), _40=(1.752, 5.653, 10.089)), O=ff('O', _19=(1.199, 21.326), _18=(1.475, 21.599), _20=(1.137, 5.21)), K=ff('K', _22=(.84, 7.443), _21=(.68, 4.22)))
DOWN = dict(D=ff('D', _25=(.742, 4.214), _23=(.491, 3.576), _26=(.415, 3.642), _24=(.547, 3.907)), B=ff('B', _21=(1.81, 6.902), _15=(.533, 9.271), _22=(1.495, 6.579), _16=(1.604, 6.97)), W=ff('W', _23=(.92, 9.792), _22=(.682, 9.554), _25=(.706, 7.339), _24=(.752, 7.381)), M=ff('M', _23=(.972, 9.892), _24=(.784, 9.7), _25=(1.072, 9.359), _26=(2.105, 10.392)), G=ff('G', _13=(.231, 2.999, 5.811), _19=(.527, 2.438), _14=(.445, 3.211), _20=(.345,)), A=ff('A', _39=(1.042, 5.114), _33=(1.335, 5.406), _40=(.982, 6.096), _34=(1.539, 6.653)), X=ff('X', _32=(1.048, 5.488), _30=(1.379, 5.535), _33=(.93, 5.37), _31=(1.082, 5.24)), O=ff('O', _15=(1.09, 7.413), _14=(1.225, 7.551), _17=(.896, 6.767), _16=(1.159, 7.032)), K=ff('K', _17=(.904, 7.054), _15=(.611, 5.521), _18=(.77, 3.346), _16=(.966, 5.877)))
JIT = (1, .975, 1.02, .99, 1.015, .965, 1.03, .985); RANGE = tuple(('range_rifle', t) for t in OLD_AIR); GLOCK = tuple(('glock', t) for t in (.024, 1.63, 3.197)); SAIGA = tuple(('saiga', t) for t in (.09, 4.33, 9.76))
#            air of a real place     its own shot   air   own   edge  push  length  near / far / answer in dB            the answer: rate, low
GUNS = dict(m4=((('ar_a', .074),), 'D', 1.06, 1.04, .7, 1.2, .32, -7.2, -10, -10.8, 1.12, .1), m16=((('ar_a', .074),), 'D2', .97, .95, .65, 1.2, .34, -6.4, -9.5, -10.1, 1.05, .12), m249=((('m240', .07),), 'D', 1.1, .9, .7, .8, .3, -6.6, -9, -9.7, 1.02, .2),
            scar=((('g3', .024),), 'B', 1.06, 1.05, .65, 1.1, .36, -6.1, -9, -8.8, 1, .2), m24=(RANGE, 'W', 1, .97, .7, 1.3, .48, -6.2, -8.4, -9.2, .95, .25), long=(RANGE, 'M', 1.1, 1.05, .7, 1, .42, -6.2, -9, -9, .98, .22), m82=((('fifty', .024),), 'B', .82, .68, .7, 4.5, .55, -3, -7, -8.5, .8, .45),
            heavy=((('fifty', .024),), 'M', 1.02, .78, .7, 2.8, .4, -4.6, -7.5, -9, .86, .4), mp5=(GLOCK, 'G', 1.12, 1.05, .7, .6, .26, -8.6, -11, -10, 1.2, 0), m1911=(GLOCK, 'A', .86, .95, .7, .95, .34, -6.7, -11, -11.8, 1.12, .08), pistol=(GLOCK, 'X', 1, 1, .7, .5, .3, -7.6, -12, -10, 1.16, 0),
            pump=(SAIGA, 'O', 1.04, 1, .6, .6, .45, -4.6, -9.5, -8.5, .92, .3), shotgun=(SAIGA, 'K', .95, .95, .65, .3, .42, -6.1, -10, -7.9, .96, .25))
def other(g):
    """Its own shot from a close microphone, the air of a place where such a round was really fired, and the push below."""
    air, own, ra, ro, edge_, push, sec, lu = GUNS[g][:8]; T = []
    for i, r in enumerate(JIT):
        k, t = air[i % len(air)]; c = CLOSE[own]
        T.append(stack((0, die_(cut(k, t, sec, 50, 18000, a=.0006, b=sec * .5, rate=ra * r, lead=.001), .11, .05)), (0, die_(cut(*c[i % len(c)], .3, 500, 18000, a=.0004, b=.1, rate=ro * r, lead=.001), .035) * edge_), (0, die_(cut(*SAIGA[i % 3], sec, 32, 170, a=.0006, rate=.85 * r, lead=.001), .09) * push)))
    near('gun_' + g, T, lu)
def other_far(g): own = GUNS[g][1][0]; far(f'gun_{g}_far', DOWN[own], GUNS[g][8], GUNS[g][3], min(.14, .05 + .03 * GUNS[g][5]))
LANDS = (('rifles_dist', 1.88, .7), ('rifles_far', 10.48, .7), ('rifles_dist', 14.59, .7), ('rifles_dist', 4.99, 1.1), ('rifles_dist', 20.73, 1.1), ('rifles_far', 19.87, .7))
def other_tail(g):
    lu, rate, low = GUNS[g][9:12]; j = list(GUNS).index(g); T = valley([(k, t, rate * r, h) for (k, t, h), r in zip((LANDS + LANDS)[j % 6:][:4], (1, .96, 1.04, .98))])
    if low: T = [stack((0, y), (.02, low * answer('burst_echo', BURST[i % 4], 2.4, 45, 300, rate=rate * .9, wait=.06, hold=.6))) for i, y in enumerate(T)]
    row(f'gun_{g}_tail', T, lu, .8, -3)
for g_ in GUNS:
    for tail_, f_ in (('', other), ('_far', other_far), ('_tail', other_tail)): globals()[f'gun_{g_}{tail_}'] = lambda f=f_, g=g_: f(g)


# ---------- what hands do to other guns: every take another real one ----------
OUT = [('ff_D_3', t) for t in (1.457, 3.813, 5.735)] + [('ff_G_9', .467), ('ff_D_5', 1.223), ('ff_W_5', 1.086), ('ff_G_9', 1.213), ('ff_C_11', .297)]
IN = [('ff_D_4', .952), ('ff_W_4', 1.014), ('ff_G_8', 1.72), ('ff_D_2', 7.748), ('ff_W_2', .951), ('ff_D_2', 1.85), ('ff_G_8', .373), ('ff_C_10', .305)]
def piece(k, t, sec, r=1.0, lo=60): return cut(k, max(.02, t - .012), sec, lo, 18000, a=.002, b=min(.14, sec * .4), rate=r, lead=.003)
def hands(name, spots_, sec, lu, r=1.0): land(name, [piece(k, t, sec, r) for k, t in spots_], lu, 72)
def mag_out(): hands('mag_out', OUT, .5, -10)
def mag_in(): hands('mag_in', IN, .5, -11.7)
def pistol_mag_out(): hands('pistol_mag_out', [('ff_A_3', 1.151), ('ff_X_5', 1.357), ('ff_X_3', .818), ('ff_A_5', .202), ('ff_X_5', 3.628)], .55, -14)
def pistol_mag_in(): hands('pistol_mag_in', [('ff_A_4', .898), ('ff_X_2', .724), ('ff_A_2', .896), ('ff_X_4', 3.017), ('ff_A_4', 2.955), ('ff_A_2', 2.277), ('ff_X_4', .89)], .5, -14.3)
def slide_back(): hands('slide_back', [('ff_A_6', 2.017), ('ff_X_6', .812), ('ff_A_7', .247), ('ff_X_7', 1.092), ('ff_A_8', .453), ('ff_X_8', .876), ('ff_A_7', 1.082), ('ff_X_6', 2.881)], .42, -12.1)
def slide_fwd(): hands('slide_fwd', [('ff_X_10', .81), ('ff_A_11', .744), ('ff_X_9', 3.005), ('ff_A_10', .647), ('ff_X_11', .764), ('ff_A_11', 2.574), ('ff_X_10', 3.079)], .42, -12.1)
def pump_back(): hands('pump_back', [('ff_O_0', 1.313), ('ff_K_0', 1.383), ('ff_O_4', 1.055), ('ff_O_0', 3.718), ('ff_K_0', 4.196)], .4, -11.5)
def pump_fwd(): hands('pump_fwd', [('ff_O_1', 1.439), ('ff_K_1', .956), ('ff_O_2', 4.176), ('ff_O_5', 1.082), ('ff_K_5', 1.098), ('ff_O_6', 1.295)], .4, -10.1)
def break_open(): hands('break_open', [('break_gun', 3.672), ('ff_K_0', 1.383), ('ff_K_4', 1.37), ('ff_K_0', 4.196), ('ff_K_4', 4.4)], .42, -11.8, .94)
def break_shut(): hands('break_shut', [('ff_K_5', 1.098), ('break_gun', 5.39), ('ff_K_2', 1.032), ('ff_K_1', .956), ('ff_K_2', 4.047)], .42, -11.2, .94)
def shell_in(): land('shell_in', [piece(k, t, s) for k, t, s in (('ff_O_3', 1.385, .62), ('ff_O_7', .186, .5), ('ff_O_3', 7.0, .55), ('ff_O_3', 11.695, .65), ('ff_O_7', 1.586, .42), ('ff_O_3', 14.95, .5))], -12.7, 72)
def clip_in():
    """A strip of rounds pushed down into the rifle, whole."""
    land('clip_in', [piece('ff_M_1', t, s) for t, s in ((3.3, .95), (5.878, .85), (.961, .7))], -13.2, 80)
def belt_in():
    """A real belt of a machine gun laid into it, link by link."""
    land('belt_in', [cut('m60_belt', t, 1.05, 120, 18000, a=.001, b=.5, rate=r) for t, r in ((.3, 1), (2.06, 1), (4.62, .97), (1.29, 1.02), (.3, .93))], -13.8, 88)
def switch(): hands('switch', [('ff_C_6', .359), ('ff_D_19', .321), ('ff_C_3', .363), ('ff_D_20', .365), ('ff_C_5', .812), ('ff_D_19', 1.972), ('ff_C_3', 1.185), ('ff_D_19', 1.092)], .22, -19)
def gun_dry(): hands('gun_dry', [('ff_C_7', .329), ('ff_X_19', .83), ('ff_M_10', 1.207), ('ff_D_16', .369), ('ff_T_7', .764), ('ff_X_19', 2.917), ('ff_G_3', 2.405), ('ff_W_13', .415)], .28, -18.1)
def gun_ready():
    """The big gun on the truck made ready: a whole pull and return of a real bolt, slowed to its weight."""
    land('gun_ready', [piece(k, t, .85, r, 60) for k, t, r in (('ff_G_2', .939, .8), ('ff_C_14', .305, .72), ('ff_C_2', .296, .72), ('ff_C_14', 1.277, .75))], -9.9)
BLOWS = (.143, 1.601, 3.511, 4.981, 5.496, 6.958, 8.878, 10.324); BOARD = (.651, 1.388, 3.781, 4.515, 5.059, 5.781, .998, 4.126); CLICKS = (('ff_C_6', .359), ('ff_C_3', .363), ('ff_C_3', 1.185))
def tap(k, t, sec, lo, hi, r, g, at=0.0): return at, fade(cut(k, t, sec, lo, hi, a=.0005, b=sec * .7, rate=r, lead=.001), .0004, sec * .7) * g
def lvl(q): return q[0], q[1] / (np.abs(q[1]).max() + 1e-9)
def mix(*P): return stack(*[(at, lvl((at, y))[1] * g) for (at, y), g in P])
def own_hit():
    """Short and dry: a knock with a little wood in it, and an edge on top that a shot does not have. It must stand at once."""
    land('own_hit', [mix((tap('softpunch', BLOWS[i], .1, 140, 900, 1.6, 1), 1), (tap('tapes', BOARD[i], .07, 600, 5000, 1.5, 1), .5), (tap(*CLICKS[0], .05, 1800, 12000, 1.1 + .02 * i, 1), 1.5)) for i in range(8)], -20, 80)
def own_hit_last():
    """Two knocks, the second deeper and longer: it falls where own_hit stands still."""
    land('own_hit_last', [mix((tap('softpunch', BLOWS[i], .1, 150, 900, 1.5, 1), .8), (tap(*CLICKS[1 + i % 2], .05, 1500, 12000, 1, 1), 1.5), (tap('softpunch', BLOWS[(i + 4) % 8], .3, 90, 420, .8, 1, .11), 1.3), (tap('ff_C_13', .15 + .06 * (i % 2), .22, 500, 6000, .7, 1, .11), .9), (tap('tapes', BOARD[i], .1, 400, 3000, 1, 1, .11), .4)) for i in range(6)], -19, 80)
def own_snap():
    """Loaded right on the beat: the heel of the hand drives the magazine home and the steel locks behind it, closer and harder than any other loading sound."""
    LOCK = (('ff_X_10', .81), ('ff_A_11', .744), ('ff_X_9', 3.005), ('ff_A_10', .647), ('ff_X_11', .764), ('ff_A_11', 2.574))
    SEAT = (('ff_D_4', .952), ('ff_W_4', 1.014), ('ff_D_2', 7.748), ('ff_W_2', .951), ('ff_D_2', 1.85), ('ff_W_4', 1.014))
    land('own_snap', [mix((tap('softpunch', BLOWS[i], .12, 110, 900, 1.25, 1), .8), (tap(*SEAT[i], .16, 300, 14000, 1.06 - .02 * (i > 4), 1), 1), (tap(*LOCK[i], .3, 900, 16000, 1.12, 1, .06), 1.1)) for i in range(6)], -14, 80)
def hit_tick(): land('hit_tick', [tap(*CLICKS[i % 3], .045, 1800, 14000, 1.2 + .03 * i, 1)[1] for i in range(6)], -20.2)
def hit_down(): land('hit_down', [mix((tap(*CLICKS[1 + i % 2], .05, 1200, 12000, .95 + .02 * i, 1), .7), (tap(*CLICKS[0], .06, 900, 12000, .75 + .02 * i, 1, .055), 1), (tap('softpunch', BLOWS[i], .09, 80, 500, 1.2, 1, .055), .4)) for i in range(4)], -16.1)


# ---------- a hand grenade, and a tyre ----------
def grenade_bounce():
    """Iron on stony ground: the thing itself, the stone it strikes, the dirt under it."""
    D_ = (3.293, 6.689, 9.975, 12.725, 15.477); land('grenade_bounce', [stack((0, piece('dropob', D_[i % 5], .28, (1.1, 1.02, 1.16)[i % 3], 150)), smack(i, .35, 1.1), thud(i, .4, .16, 1.1)) for i in range(8)], -16.3)
def lead_(y, sec, g): return y * g / (np.sqrt((y[:n(sec)] ** 2).mean()) + 1e-9)
def blast_small():
    """A grenade: one hard crack, the push of a real charge that sinks at once, and earth and stones that come down."""
    T = []
    for i, r in enumerate((1, .93, 1.06, .97, 1.03, .9)):
        crack = cut('cracker', .176, .5, 900, 18000, a=.0005, b=.4, rate=.9 * r, lead=.001); push = cut(*(('new_year', .024), ('mortar', .02))[i % 2], 1.5, 32, 14000, a=.0005, b=.9, rate=r, lead=.001); body_ = die_(cut('ex7', (8.794, 16.026, 22.078, 28.715, 31.7, 29.475)[i], 1.6, 40, 7000, a=.001, b=1, rate=1.1 * r), .4, .15); fall = cut('rubble', .5 + 1.7 * i, 1.7, 300, 16000, a=.25, b=1)
        T.append(stack((0, lead_(push, .2, .1)), (0, lead_(crack, .05, .06)), (0, lead_(body_, .2, .12)), (.18, lead_(fall, 1.2, .009))))
    row('blast_small', T, -6.5, 1, -1, 96, hard=True)
def tyre_burst():
    """The skin tears with a bang, the air is gone in a moment."""
    T = []
    for i, (t, p, r) in enumerate(((.03, 6.17, 1), (2.861, 4.057, 1.03), (.03, 7.124, 1.12), (2.861, 5.025, .96))):
        bang = cut('tblow', t, 1.0, 60, 16000, a=.0005, b=.7, rate=r); pop = cut('tyre_pop', p, .5, 50, 9000, a=.0005, b=.3, rate=.95 * r); edge_ = die_(cut('cracker', .176, .25, 2500, 18000, a=.0004, b=.2, rate=r, lead=.001), .04)
        T.append(stack((0, lead_(bang, .15, .1)), (0, lead_(pop, .1, .035)), (0, lead_(edge_, .03, .05))))
    row('tyre_burst', T, -9.6, 1, -1, 88, hard=True)


SHOT = tuple(f'ff_{k}' for k in 'C_17 C_19 C_21 C_22 C_23 C_24'.split()); LAND = ('shot_83', 'shot_86'); MOSIN = tuple(f'ff_M_{i}' for i in range(19, 23))
USED = dict(gun_auto_far=(*SHOT, 'burst_echo', 'cannon_far'), gun_machine_far=('ff_M_24', 'ff_M_26', 'ff_W_22', 'ff_W_24', 'burst_echo', 'cannon_far'), gun_rifle_far=('ff_M_23', 'ff_M_25', 'ff_W_23', 'ff_W_25', 'burst_echo', 'cannon_far'),
            gun_auto_tail=('rifles_dist', 'rifles_far', *LAND), gun_machine_tail=('bren_far', 'bren_canyon', 'burst_echo', *LAND), gun_rifle_tail=('rifles_dist', 'rifle_reverb', *LAND), blast_far=('bomb_far', 'burst_echo', 'boom_far'),
            foe_ak=('ak_range', 'ff_C_25', 'ff_C_28'), gun_auto=('ak_range', 'ff_C_25', 'ff_C_28', 'saiga'), gun_machine=('ak_range', 'm240', *MOSIN), gun_rifle=('ak_range', 'g3', 'gunshot_2', *MOSIN),
            bullet_by=('by_air', 'by_long', 'by_low', 'by_whip', 'by_real', 'whip'), bullet_stone=('stones', 'hits', 'dirt', 'pebbles', 'rubble'), bullet_mudbrick=('stones', 'hits', 'dirt', 'pebbles', 'rubble'), bullet_earth=('hits', 'dirt', 'pebbles', 'rubble'), bullet_wood=('knock_a', 'knock_b', 'knock_c', 'ply', 'hits', 'dirt'),
            bullet_glass=('window', 'hits'), ricochet=('stones', 'hits', 'rico_rifle', 'rico', 'rico_22', 'by_long', 'pebbles', 'rubble'), shell=('cases',),
            bullet_metal=('on_metal', 'hits', 'steel', 'steel_b', 'sheet_c'), bullet_water=('in_water', 'splash_a', 'splash_b'), bullet_cloth=('coat', 'hits', 'jacket'), bullet_body=('coat', 'boxing', 'smack'),
            bullet_leaves=('leaves_a', 'leaves_b', 'leaves_c', 'stalks', 'ply'), metal_hit=('hammer', 'steel', 'steel_b', 'plate'), tin_blow=('sheet_a', 'sheet_b', 'sheet_c', 'barrel'), stone=('stones', 'dirt', 'pebbles'),
            own_kaka=('range_rifle', 'ff_M_20', 'ff_M_22', 'woods', 'saiga'), own_kaka_bolt=('bolt_work',), bolt=('bolt_work',), bolt_back=('bolt_work',), bolt_fwd=('bolt_work',),
            own_ak_raise=('jacket', 'gun_foley', 'coat'), own_kaka_raise=('jacket', 'gun_foley', 'coat'), gun_aim=('jacket', 'gun_foley', 'coat'),
            **{q: ('jacket', 'gun_foley', 'gun_moved', 'coat') for q in ('own_ak_draw', 'own_ak_away', 'own_kaka_draw', 'own_kaka_away', 'gun_up', 'gun_down')})
USED.update(own_snap=('softpunch', 'ff_D_4', 'ff_W_4', 'ff_D_2', 'ff_W_2', 'ff_X_10', 'ff_A_11', 'ff_X_9', 'ff_A_10', 'ff_X_11'), mag_out=('ff_C_11', 'ff_D_3', 'ff_D_5', 'ff_G_9', 'ff_W_5'), mag_in=('ff_C_10', 'ff_D_2', 'ff_D_4', 'ff_G_8', 'ff_W_2', 'ff_W_4'), pistol_mag_out=('ff_A_3', 'ff_A_5', 'ff_X_3', 'ff_X_5'), pistol_mag_in=('ff_A_2', 'ff_A_4', 'ff_X_2', 'ff_X_4'), slide_back=('ff_A_6', 'ff_A_7', 'ff_A_8', 'ff_X_6', 'ff_X_7', 'ff_X_8'), slide_fwd=('ff_A_10', 'ff_A_11', 'ff_X_10', 'ff_X_11', 'ff_X_9'), pump_back=('ff_K_0', 'ff_O_0', 'ff_O_4'), pump_fwd=('ff_K_1', 'ff_K_5', 'ff_O_1', 'ff_O_2', 'ff_O_5', 'ff_O_6'), break_open=('break_gun', 'ff_K_0', 'ff_K_4'), break_shut=('break_gun', 'ff_K_1', 'ff_K_2', 'ff_K_5'), shell_in=('ff_O_3', 'ff_O_7'), clip_in=('ff_M_1',), belt_in=('m60_belt',), switch=('ff_C_3', 'ff_C_5', 'ff_C_6', 'ff_D_19', 'ff_D_20'), gun_dry=('ff_C_7', 'ff_D_16', 'ff_G_3', 'ff_M_10', 'ff_T_7', 'ff_W_13', 'ff_X_19'), gun_ready=('ff_C_14', 'ff_C_2', 'ff_G_2'), own_hit=('ff_C_6', 'softpunch', 'tapes'), own_hit_last=('ff_C_13', 'ff_C_3', 'softpunch', 'tapes'), hit_tick=('ff_C_3', 'ff_C_6'), hit_down=('ff_C_3', 'ff_C_6', 'softpunch'), grenade_bounce=('dirt', 'dropob', 'hits'), blast_small=('cracker', 'ex7', 'mortar', 'new_year', 'rubble'), tyre_burst=('cracker', 'tblow', 'tyre_pop'))
for g_, v_ in GUNS.items(): USED[f'gun_{g_}'] = tuple({k for k, _ in (*v_[0], *CLOSE[v_[1]], *SAIGA)}); USED[f'gun_{g_}_far'] = ('burst_echo', 'cannon_far', *{k for k, _ in DOWN[v_[1][0]]}); USED[f'gun_{g_}_tail'] = ('rifles_dist', 'rifles_far', *LAND, *(('burst_echo',) if v_[11] else ()))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('guns', names, USED, SRC)
