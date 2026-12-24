"""Sounds built from several real recordings on top of each other: body, detail, debris, echo.
Usage: python layers.py <folder with the recordings> [names]   (the folder: see real.py)"""
import sys
NAMES = sys.argv[2:]; sys.argv = [sys.argv[0], sys.argv[1], '-']  # real.py then renders nothing itself
from real import *
import real
from scipy.signal import resample_poly
from fractions import Fraction
USED = real.USED; CACHE = {}


def src(key):
    if key not in CACHE: CACHE[key] = rd(key)
    return CACHE[key]


def onsets(key, lo=60, hi=12000, apart=1.0, up=16, top=16):
    """Where the loud blows of a recording begin, in seconds: sudden, and near the loudest of all."""
    x = band(src(key), lo, hi); h = n(.002); k = len(x) // h; e = 20 * np.log10(np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)) + 1e-7); pk = np.percentile(e, 99.95); out = []
    for i in range(12, k):
        if e[i] > pk - top and e[i] - e[i - 12:i - 2].mean() > up and (not out or i * .002 - out[-1] > apart): out.append(i * .002)
    return out


def bit(key, at, sec, lo=40, hi=15000, rate=1.0, g=1.0, a=.002, b=None, lead=.004, clean=0.0):
    """One piece: cut, filtered, pitched, faded, its loudest 50 ms brought to one level."""
    x = src(key); s = n(at - lead); m = n(sec * rate) + n(.05); y = x[max(0, s):s + m]
    if s < 0: y = np.pad(y, (-s, 0))
    y = band(np.pad(y, (0, max(0, m - len(y)))), lo, min(hi, 20000))
    if clean: y = gate(y, clean, .05)
    if rate != 1: f = Fraction(1 / rate).limit_denominator(60); y = resample_poly(y, f.numerator, f.denominator)
    y = y[:n(sec)]; w = n(.05); r = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9; return fade(y / r * g * .1, a, b if b else sec * .6)


def stack(*parts):
    """(delay in seconds, piece) on top of each other."""
    L = max(n(t) + len(y) for t, y in parts); o = np.zeros(L)
    for t, y in parts: o[n(t):n(t) + len(y)] += y
    return o


def even_takes(takes, spread=.35):
    """Takes keep a third of their natural difference in loudness."""
    r = np.array([np.sqrt(np.convolve(t ** 2, np.ones(n(.05)) / n(.05), 'same').max()) for t in takes]); m = np.exp(np.log(r).mean()); return [t * (m / q) ** (1 - spread) for t, q in zip(takes, r)]


def out(name, takes, lu, keys, ceil=-1.0, kbps=None, gap=.05):
    takes = even_takes(takes); L = max(len(t) for t in takes) + n(gap); o = np.zeros(L * len(takes) + n(.03))
    for i, t in enumerate(takes): o[i * L:i * L + len(t)] = t
    save(name, level(o, lu, ceil), slot=round(L / SR, 6), takes=len(takes), kbps=kbps); use(name, *keys)


# ---------- guns: every shot in three parts, so that the game can place them by distance ----------
def gun(name, near, far, tail, lu=-13, body=.42, low=1.0, sub=None, nmax=7):
    """near / far / tail: recordings of the same gun. Body: the shot at the ear. Far: the same shot from down the range. Tail: how the land answers."""
    pick = lambda ks, c: [(k, t) for k in ks for t in onsets(k)][:c]
    # recorded behind the shooter, the bank of the shooting range answers after a tenth of a second: that part is taken back, the game has its own echo
    back = lambda y: y * np.minimum(1, np.exp(-(np.arange(len(y)) / SR - .085) / .05))
    B = [stack((0, back(bit(k, t, body, 45, 17000, low, a=.0006, b=body * .75))), (0, bit(k, t, .2, 32, 170, low, .5, a=.001, b=.16)), *([(0, bit(sub, onsets(sub)[i % len(onsets(sub))], .35, 28, 160, .8, .55, b=.28))] if sub else [])) for i, (k, t) in enumerate(pick(near, nmax))]
    out('gun_' + name, B, lu, near + ([sub] if sub else []), kbps=96, gap=.03)
    out(f'gun_{name}_far', [bit(k, t, 1.5, 60, 7000, low, a=.002, b=1.2) for k, t in pick(far, 4)], lu - 4, far, ceil=-2, kbps=64)
    out(f'gun_{name}_tail', [bit(k, t + .035, 2.3, 60, 6000, low, a=.05, b=2.0) for k, t in pick(tail, 3)], lu - 7, tail, ceil=-4, kbps=56)


def gun_auto(): gun('auto', ['g_C_42', 'g_C_28'], ['g_C_17', 'g_C_23', 'g_C_24'], ['g_C_31', 'g_C_37', 'g_C_38'], body=.34)
def gun_rifle(): gun('rifle', ['g_M_22', 'g_M_21'], ['g_M_23', 'g_M_25'], ['g_M_24', 'g_M_26'], body=.55)
def gun_long(): gun('long', ['g_W_28', 'g_W_29', 'g_W_26'], ['g_W_23', 'g_W_25'], ['g_W_22', 'g_W_24'], body=.55)
def gun_pistol(): gun('pistol', ['g_X_40', 'g_X_41'], ['g_X_31', 'g_X_33'], ['g_X_30', 'g_X_32'], -14, .36)
def gun_shotgun(): gun('shotgun', ['g_K_21', 'g_K_19', 'g_K_22'], ['g_K_16', 'g_K_18'], ['g_K_15', 'g_K_17'], body=.55)
def gun_machine(): gun('machine', ['g_M_20', 'g_M_22'], ['g_M_23', 'g_M_25'], ['g_M_24', 'g_M_26'], body=.3, low=1.07)
def gun_heavy(): gun('heavy', ['g_M_22', 'g_W_28'], ['g_M_25', 'g_W_25'], ['g_M_26', 'g_W_24'], -12, .5, .72, sub='ex10')


# ---------- hands on the gun ----------
def hand(name, parts, lu=-21, sec=.3, lo=90, hi=16000):
    """parts: (recording, from, how long) or (recording, which onset)."""
    T = []; K = []
    for p in parts:
        if len(p) == 3: k, a, s = p
        else: k, i = p; a, s = onsets(k, 200, 15000, .05, 12, 20)[i] - .03, sec
        T.append(bit(k, a, s, lo, hi, a=.004, b=min(.12, s * .4))); K.append(k)
    out(name, T, lu, K, ceil=-3, kbps=72)


def gun_dry(): hand('gun_dry', [('g_C_7', 0), ('g_M_10', 0), ('g_X_19', 0)], -24, .16)
def mag_out(): hand('mag_out', [('g_C_11', .22, .55)])
def mag_in(): hand('mag_in', [('g_C_10', .22, .5)])
def slide_back(): hand('slide_back', [('g_C_0', .28, .45), ('g_C_12', .2, .45)])
def slide_fwd(): hand('slide_fwd', [('g_C_1', .28, .4), ('g_C_13', .15, .4)])
def pistol_mag_out(): hand('pistol_mag_out', [('g_X_3', .7, .6)], -23)
def pistol_mag_in(): hand('pistol_mag_in', [('g_X_2', .6, .5)], -23)
def pistol_slide(): hand('pistol_slide', [('g_X_21', .65, .4), ('g_X_21', 2.59, .4)], -23)
def bolt_back(): hand('bolt_back', [('g_M_4', .78, .5), ('g_M_3', .6, .5)])
def bolt_fwd(): hand('bolt_fwd', [('g_M_6', .7, .5), ('g_M_5', .76, .5)])
def clip_in(): hand('clip_in', [('g_M_1', 3.2, 1.15), ('g_M_1', 5.8, 1.1)], -23)
def break_open(): hand('break_open', [('g_K_0', 1.3, .5), ('g_K_0', 4.1, .5)])
def break_shut(): hand('break_shut', [('g_K_1', .95, .45), ('g_K_5', 1.0, .5)])
def belt_in(): hand('belt_in', [('g_C_15', .4, 1.1), ('g_C_16', .4, 1.1)], -23)
def switch(): hand('switch', [('g_C_6', 0), ('g_C_3', 0), ('g_C_5', 1)], -25, .16)
def gun_up(): out('gun_up', [stack((0, bit('clo5', a, .5, 150, 9000, g=.7, a=.05, clean=1)), (.16, bit('gunhand', b, .4, 150, 12000, g=.55, a=.02, clean=1.2))) for a, b in ((2, 4), (6, 9), (11, 15))], -27, ['clo5', 'gunhand'], -4)
def gun_down(): out('gun_down', [stack((0, bit('gunhand', b, .4, 150, 9000, g=.45, a=.02, clean=1.2)), (.12, bit('clo5', a, .5, 150, 8000, g=.7, a=.05, clean=1))) for a, b in ((4, 6.5), (8.5, 12), (14, 20))], -28, ['clo5', 'gunhand'], -4)
def gun_aim(): out('gun_aim', [bit('clo4', a, .34, 150, 8000, a=.06, clean=1) for a in (3, 8, 13, 18)], -32, ['clo4'], -8)


def shell(): ev = onsets('shel1', 2500, 15000, .5, 14, 22)[:6]; out('shell', [bit('shel1', t, .5, 900, 16000, b=.3) for t in ev], -29, ['shel1'], -6)


# ---------- where bullets land ----------
def grains(key, lo=60, hi=12000, apart=.25, up=12, top=24): return onsets(key, lo, hi, apart, up, top)


def bullet_stone():
    a, r = grains('deb4', 300), [t for t in onsets('bul5', 300, 11000, .5, 10, 20)]
    out('bullet_stone', [stack((0, bit('deb4', a[i * 2 % len(a)], .16, 500, 16000, 1.5, 1, a=.0006)), (.0, bit('bul7', 8.45 if i % 2 else 15.1, .05, 1500, 16000, 1.3, .5, a=.0006)), (.03, bit('deb1', 5.7 + i * .9, .7, 900, 14000, 1.2, .3, a=.01)), *([(.012, bit('bul5', r[i % len(r)] + .05, .8, 900, 11000, 1, .4, a=.01))] if i % 3 == 0 else [])) for i in range(9)], -19, ['deb4', 'bul7', 'deb1', 'bul5'])


def bullet_mudbrick(): a = grains('deb4', 80, 6000); out('bullet_mudbrick', [stack((0, bit('deb4', a[(i * 3 + 1) % len(a)], .22, 90, 6000, 1.15, 1, a=.0008)), (.02, bit('deb1', .7 + i * 2.6, .9, 300, 9000, 1.0, .42, a=.02))) for i in range(8)], -19.5, ['deb4', 'deb1'])
def bullet_earth(): a = grains('falldirt', 60, 5000, .4); out('bullet_earth', [stack((0, bit('falldirt', a[i % len(a)], .16, 80, 4500, 1.5, 1, a=.001)), (.012, bit('deb1', 11 + i * 1.7, .45, 500, 9000, 1.25, .5, a=.008))) for i in range(8)], -20.5, ['falldirt', 'deb1'])
def bullet_wood(): a, s = grains('tapes', 100), grains('splint', 400, 12000, .3); out('bullet_wood', [stack((0, bit('tapes', a[i % len(a)], .2, 120, 9000, 1.35 + .05 * i, 1, a=.0008)), (.008, bit('splint', s[i % len(s)], .3, 600, 13000, 1.1, .5))) for i in range(6)], -20, ['tapes', 'splint'])
def bullet_metal(): a = onsets('bul7', 300, 15000, 1.2, 14, 14); out('bullet_metal', [bit('bul7', t, .5, 250, 16000, 1.05, b=.4, a=.0006) for t in a[:8]], -20, ['bul7'])
def bullet_water(): a = onsets('bul3', 200, 12000, .8, 12, 16); out('bullet_water', [bit('bul3', t, .55, 120, 14000, b=.35, a=.001) for t in a[:8]], -21, ['bul3'])
def bullet_cloth(): a = grains('padhits', 100, 9000, .4); out('bullet_cloth', [bit('padhits', a[i % len(a)], .18, 200, 7000, 1.3, a=.001) for i in range(5)], -23, ['padhits'])
def bullet_body(): a = grains('softpunch', 60, 3000, .3); out('bullet_body', [bit('softpunch', a[i % len(a)], .24, 60, 1800, 1.1, a=.001) for i in range(6)], -21, ['softpunch'])
def bullet_glass(): a = onsets('glass1', 1000, 16000, 1.5, 14, 14); out('bullet_glass', [bit('glass1', t, .9, 300, 17000, b=.6, a=.0008) for t in a[:6]], -20, ['glass1'])
def glass_break(): a = onsets('glass3', 300, 16000, 1.2, 12, 14); out('glass_break', [bit('glass3', t, 1.4, 150, 17000, b=.9, a=.001) for t in a[:3]], -18, ['glass3'])
def bullet_leaves(): out('bullet_leaves', [bit('splint', t, .22, 1500, 14000, 1.6, a=.002, clean=1) for t in grains('splint', 1500, 14000, .3)[:6]], -25, ['splint'])


def bullet_by():
    """Faster than sound: a hard crack at the ear, and the air closing behind it."""
    c = [(k, t) for k in ('whip2', 'whip3', 'whip4') for t in onsets(k, 800, 16000, .4, 14, 12)][:7]; w = onsets('whsw', 500, 9000, .8, 6, 14)
    out('bullet_by', [stack((0, bit(k, t, .09, 900, 18000, 1.25, 1, a=.0004, b=.06)), (.004, bit('whsw', w[i % len(w)], .22, 1200, 12000, 1.7, .22, a=.004))) for i, (k, t) in enumerate(c)], -20, ['whip2', 'whip3', 'whip4', 'whsw'])


# ---------- blasts ----------
def blast(): out('blast', [stack((0, bit(k, t, 3.2, 28, 14000, r, a=.001, b=2.6)), (.25, bit(d, q, 2.6, 250, 9000, 1, .16, a=.2, b=1.8))) for k, t, r, d, q in (('ex10', 3.19, .9, 'deb1', 1), ('ex10', 9.76, .95, 'deb1', 9), ('ex10', 24.68, .88, 'deb1', 18), ('ex13', 19.98, .95, 'deb1', 13))], -11, ['ex10', 'ex13', 'deb1'], kbps=96)
def blast_small(): ev = onsets('ex7', 60, 12000, 1.2, 14, 14); out('blast_small', [stack((0, bit('ex7', t, 1.7, 40, 15000, 1.08, a=.0008, b=1.4)), (.1, bit('deb1', 2 + 3 * i, 1.5, 500, 11000, 1.1, .16, a=.1))) for i, t in enumerate(ev[:5])], -12.5, ['ex7', 'deb1'], kbps=88)
def blast_far(): out('blast_far', [bit(k, t, 3.4, 28, 1400, .92, a=.01, b=2.8) for k, t in (('ex14', .45), ('ex14', 6.7), ('ex6', 2.07))], -15, ['ex14', 'ex6'], kbps=56)
def pin(): hand('pin', [('g_X_15', .6, .25), ('g_X_17', 1.1, .25)], -28, lo=700)
def grenade_bounce(): a = grains('dropob', 150, 9000, .2); out('grenade_bounce', [bit('dropob', a[i % len(a)], .22, 200, 9000, 1.1, a=.001) for i in range(5)], -23, ['dropob'])
def tyre_burst(): t = onsets('tblow', 60, 15000, .5, 10, 14)[0]; out('tyre_burst', [bit('tblow', t, 1.1, 50, 14000, a=.0008, b=.8), bit('tblow', t, 1.0, 50, 14000, 1.12, a=.0008, b=.8)], -16, ['tblow'])


if __name__ == '__main__':
    F = {k: f for k, f in list(globals().items()) if callable(f) and k != 'stack' and getattr(f, '__module__', '') == '__main__' and f.__code__.co_argcount == 0}
    for q in NAMES or F:
        try: F[q]()
        except Exception as e: print('FAILED', q, repr(e)[:200])
    finish()
