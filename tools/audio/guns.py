"""Guns of other people, what flies past and lands, and hands on a gun, cut from recordings with their full range.
Usage: python guns.py <folder for the recordings> [names]. Missing recordings are fetched (guns_sources.json, field_sources.json)."""
from field import *
SRC.update(json.load(open(HERE + '/guns_sources.json')))


def row(name, T, lu, spread=1.5, ceil=-1.5, kbps=64, gap=.03):
    """Like put, but the takes keep a little of their own loudness: `spread` dB to either side at most."""
    q = np.array([tenth(t) for t in T]); d = np.clip((q - np.median(q)) * .5, -spread, spread); d -= 10 * np.log10(np.mean(10 ** (d / 10))); T = [press(t, lu + e, ceil) for t, e in zip(T, d)]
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


SHOT = tuple(f'ff_{k}' for k in 'C_17 C_19 C_21 C_22 C_23 C_24'.split()); LAND = ('shot_83', 'shot_86'); MOSIN = tuple(f'ff_M_{i}' for i in range(19, 23))
USED = dict(gun_auto_far=(*SHOT, 'burst_echo', 'cannon_far'), gun_machine_far=('ff_M_24', 'ff_M_26', 'ff_W_22', 'ff_W_24', 'burst_echo', 'cannon_far'), gun_rifle_far=('ff_M_23', 'ff_M_25', 'ff_W_23', 'ff_W_25', 'burst_echo', 'cannon_far'),
            gun_auto_tail=('rifles_dist', 'rifles_far', *LAND), gun_machine_tail=('bren_far', 'bren_canyon', 'burst_echo', *LAND), gun_rifle_tail=('rifles_dist', 'rifle_reverb', *LAND), blast_far=('bomb_far', 'burst_echo', 'boom_far'),
            foe_ak=('ak_range', 'ff_C_25', 'ff_C_28'), gun_auto=('ak_range', 'ff_C_25', 'ff_C_28', 'saiga'), gun_machine=('ak_range', 'm240', *MOSIN), gun_rifle=('ak_range', 'g3', 'gunshot_2', *MOSIN))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('guns', names, USED, SRC)
