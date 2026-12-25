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


def alike(takes, at=.055):
    """One gun, several takes: what follows the crack gets the same share in all of them, so that a burst does not flicker."""
    e = lambda y, a, b: np.sqrt((y[n(a):n(b)] ** 2).mean()) + 1e-9; q = np.array([e(y, at, .2) / e(y, 0, at) for y in takes]); m = np.median(q); return [y * (1 + (m / v - 1) / (1 + np.exp(-(np.arange(len(y)) / SR - at) / .006))) for y, v in zip(takes, q)]


# ---------- guns: every shot in three parts, so that the game can place them by distance ----------
def gun(name, near, far, tail, lu=-13, body=.42, low=1.0, sub=None, nmax=7, nf=4, nt=3, same=False):
    """near / far / tail: recordings of the same gun. Body: the shot at the ear. Far: the same shot from down the range. Tail: how the land answers."""
    pick = lambda ks, c: [(k, t) for k in ks for t in onsets(k)][:c]
    # recorded behind the shooter, the bank of the shooting range answers after a tenth of a second: that part is taken back, the game has its own echo
    back = lambda y: y * np.minimum(1, np.exp(-(np.arange(len(y)) / SR - .085) / .05))
    B = [stack((0, back(bit(k, t, body, 45, 17000 if low > .8 else 9000, low, a=.0006, b=body * .75))), (0, bit(k, t, .2, 32, 170, low, .5, a=.001, b=.16)), *([(0, bit(k, t, .05, 1500, 16000, 1, .35, a=.0006, b=.045))] if low < .8 else []), *([(0, bit(sub, onsets(sub)[i % len(onsets(sub))], .35, 28, 160, .8, .55, b=.28))] if sub else [])) for i, (k, t) in enumerate(pick(near, nmax))]
    if same: B = alike(B)
    out('gun_' + name, B, lu, near + ([sub] if sub else []), kbps=96, gap=.03)
    F = [bit(k, t, 1.5, 60, 7000, low, a=.002, b=1.2) for k, t in pick(far, nf)]
    out(f'gun_{name}_far', alike(F) if same else F, lu - 4, far, ceil=-2, kbps=64)
    out(f'gun_{name}_tail', [bit(k, t + .035, 2.3, 60, 6000, low, a=.05, b=2.0) for k, t in pick(tail, nt)], lu - 7, tail, ceil=-4, kbps=56)


def gun_auto(): gun('auto', ['g_C_42', 'g_C_28'], ['g_C_17', 'g_C_23', 'g_C_24'], ['g_C_31', 'g_C_37', 'g_C_38'], body=.34)
def gun_rifle(): gun('rifle', ['g_M_22', 'g_M_21'], ['g_M_23', 'g_M_25'], ['g_M_24', 'g_M_26'], body=.55)
def gun_long(): gun('long', ['g_W_28', 'g_W_29', 'g_W_26'], ['g_W_23', 'g_W_25'], ['g_W_22', 'g_W_24'], body=.55)
def gun_pistol(): gun('pistol', ['g_X_40', 'g_X_41'], ['g_X_31', 'g_X_33'], ['g_X_30', 'g_X_32'], -14, .36)
def gun_shotgun(): gun('shotgun', ['g_K_21', 'g_K_19', 'g_K_22'], ['g_K_16', 'g_K_18'], ['g_K_15', 'g_K_17'], body=.55)
def gun_machine(): gun('machine', ['g_M_20', 'g_M_22'], ['g_M_23', 'g_M_25'], ['g_M_24', 'g_M_26'], body=.3, low=1.07)
def gun_heavy(): gun('heavy', ['g_M_22', 'g_W_28'], ['g_M_25', 'g_W_25'], ['g_M_26', 'g_W_24'], -12, .5, .72, sub='ex10')



# ---------- the ten known guns: the real one where it was recorded, else its nearest relative in calibre ----------
def gun_m4(): gun('m4', ['g_D_31', 'g_D_32'], ['g_D_23', 'g_D_24'], ['g_D_25', 'g_D_26'], -13.5, .28, 1.04, nf=3, nt=2, same=True)
def gun_m16(): gun('m16', ['g_D_27', 'g_D_29'], ['g_D_24', 'g_D_23'], ['g_D_26', 'g_D_25'], -13, .42, .92, nf=3, nt=2, same=True)
def gun_m249(): gun('m249', ['g_D_28', 'g_D_30'], ['g_D_23', 'g_D_24'], ['g_D_25', 'g_D_26'], -12.5, .3, .82, nf=3, nt=2, same=True)
def gun_scar(): gun('scar', ['g_B_17', 'g_B_18', 'g_B_24'], ['g_B_15', 'g_B_16'], ['g_B_21', 'g_B_22'], -12.5, .42, 1.06, nf=3, nt=2, same=True)
def gun_mp5(): gun('mp5', ['g_G_25', 'g_G_31'], ['g_G_14', 'g_G_20'], ['g_G_13', 'g_G_19'], -15, .24, 1.05, nf=3, nt=2, same=True)
def gun_m24(): gun('m24', ['g_W_26', 'g_W_27'], ['g_W_25', 'g_W_23'], ['g_W_24', 'g_W_22'], -12.5, .7, .93, nf=3, nt=2, same=True)
def gun_m82(): gun('m82', ['g_B_24', 'g_B_23'], ['g_B_16', 'g_B_15'], ['g_B_22', 'g_B_21'], -11, .95, .62, sub='ex10', nf=3, nt=2, same=True)
def gun_pump(): gun('pump', ['g_O_18', 'g_O_20', 'g_O_19'], ['g_O_14', 'g_O_16'], ['g_O_15', 'g_O_17'], -12.5, .55, nf=3, nt=2, same=True)
def gun_m1911(): gun('m1911', ['g_A_41', 'g_A_42', 'g_A_35'], ['g_A_33', 'g_A_34'], ['g_A_39', 'g_A_40'], -13.5, .4, .95, nf=3, nt=2, same=True)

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
def pump_back(): hand('pump_back', [('g_O_0', 1.27, .42), ('g_O_0', 3.66, .42), ('g_O_4', .95, .42)], -20)
def pump_fwd(): hand('pump_fwd', [('g_O_1', 1.4, .42), ('g_O_5', .99, .42)], -20)
def shell_in(): hand('shell_in', [('g_O_3', 1.27, .72), ('g_O_3', 6.71, .76), ('g_O_3', 11.52, .8), ('g_B_14', 1.08, .5), ('g_T_10', .57, .4)], -22)
def breath_in(): out('breath_in', [bit('hbr2', a, d, 250, 8000, a=.12, b=.15, clean=1.2) for a, d in ((1.66, 1.02), (5.05, .92), (8.27, 1.15))], -30, ['hbr2'], -8)
def breath_out(): out('breath_out', [bit('hbr2', a, d, 200, 8000, a=.05, b=.5, clean=1.2) for a, d in ((2.76, 1.05), (6.08, 1.1), (9.75, 1.2))], -29, ['hbr2'], -8)
def scope_up(): out('scope_up', [stack((0, bit('clo4', t, .26, 200, 9000, g=.8, a=.05, clean=1)), (.17, bit('g_C_6', .35, .07, 900, 14000, r, .5, a=.001, b=.05))) for t, r in ((3, 1.3), (8, 1.4), (13, 1.25))], -30, ['clo4', 'g_C_6'], -8)
def hit_tick(): out('hit_tick', [bit(k, t, .045, 1800, 14000, r, a=.0005, b=.035) for k, t, r in (('g_C_3', .352, 1.25), ('g_C_3', 1.18, 1.25), ('g_C_6', .352, 1.2))], -24, ['g_C_3', 'g_C_6'], -4)
def hit_down(): out('hit_down', [stack((0, bit('g_C_3', t, .05, 1200, 12000, .95, .8, a=.0005, b=.04)), (.055, bit('g_C_6', .352, .06, 900, 12000, .75, 1, a=.0005, b=.05)), (.055, bit('softpunch', onsets('softpunch', 60, 3000, .3)[0], .09, 80, 500, 1.2, .7, a=.001, b=.07))) for t in (.352, 1.18)], -22, ['g_C_3', 'g_C_6', 'softpunch'], -3)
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


# ---------- on foot: the heel, the ground under it, the grit that rolls after ----------
def spots(key, a, b, count, apart=.28, lo=120, hi=9000, room=.2):
    """The clearest single blows between a and b, in seconds, in the order they come."""
    x = band(src(key)[n(a):n(b)], lo, hi); e = hits(x, apart, lo, hi); med = np.median([q[1] for q in e]); c = []
    for i, (s, l, q) in enumerate(e):
        free = (e[i + 1][0] - s if i + 1 < len(e) else len(x) - s) / SR
        if free >= room and s > n(.05): c.append((q - 1.2 * abs(l - med) + 8 * min(free, .4), a + s / SR, free))
    c.sort(reverse=True); assert len(c) >= count, (key, len(c)); return sorted((t, f) for _, t, f in c[:count])


def walk(name, parts, lu, heel=.35, grit=None, sec=.36, lo=90, hi=14000, clean=1.3, deep=1.0):
    """parts: (recording, from, to, how many). heel: weight of the body on the ground; grit: (recording, times, level, low cut)."""
    H = spots('muffled', .5, 21, 10, .25, 45, 2600); T = []; K = [p[0] for p in parts] + ['muffled']; i = 0
    for key, a, b, c in parts:
        for t, free in spots(key, a, b, c, .24, 120, 9000, min(.2, sec * .6)):
            d = min(sec, free - .015); L = [(0, bit(key, t, d, lo, hi, a=.003, b=d * .6, lead=.012, clean=clean)), (0, bit('muffled', H[i % len(H)][0], .16, 42, 190, deep, heel, a=.003, b=.12, lead=.012))]
            if grit: g, at, k, cutoff = grit; L.append((.03 + .012 * (i % 4), bit(g, at[i % len(at)], .26, cutoff, 14000, 1.1, k * (.6 + .16 * (i % 5)), a=.02, b=.2)))
            T.append(stack(*L)); i += 1
    out(name, T, lu, K + ([grit[0]] if grit else []), ceil=-2, gap=.04)


ROLL = [1.1, 3.3, 5.4, 7.7, 9.6, 12.2, 14.1, 16.7, 19.2]
def step_dirt(): walk('step_dirt', [('dirt1', .5, 24, 9), ('dirt3', .3, 10, 5), ('dirtjog', .5, 17, 4)], -25.5, .45, ('climb', ROLL, .14, 900))
def step_gravel(): walk('step_gravel', [('gravel1', 14, 64, 10), ('gravel3', 1, 41, 8)], -26, .3)
def step_asphalt(): walk('step_asphalt', [('pave1', .5, 16.5, 7), ('outside2', .5, 32, 7)], -25.5, .3, sec=.3)
def step_rock(): walk('step_rock', [('stone', .5, 34.5, 14)], -25.7, .35, ('climb', ROLL, .2, 1200), .32)
def step_wood(): walk('step_wood', [('wood1', .2, 7.8, 5), ('wood3', .5, 25.5, 9)], -25.5, .55, sec=.36, lo=60)
def step_mud(): walk('step_mud', [('mud', 7, 33, 14)], -25.5, .4, sec=.42, lo=80, hi=3800)
def run_dirt(): walk('run_dirt', [('dirtrun', 4.8, 10.3, 7), ('dirtjog', .5, 17, 7)], -23.5, .7, ('climb', [t + 20 for t in ROLL], .3, 800), .3)
def run_gravel(): walk('run_gravel', [('gravelrun', .4, 14, 8), ('sq2', .4, 14, 5)], -24, .55, sec=.3)
def run_rock(): walk('run_rock', [('hard1', .5, 14, 7), ('stone', .5, 34.5, 5)], -24, .6, ('climb', [t + 20 for t in ROLL], .3, 1000), .3)
def run_asphalt(): walk('run_asphalt', [('hard1', .5, 14, 7), ('pave1', .5, 16.5, 6)], -24, .55, sec=.28)
def run_water(): walk('run_water', [('water2', 3.3, 11.5, 9)], -23, .3, sec=.42, lo=80, clean=.8)
def scuff(): out('scuff', [bit('sq1', t, .5, 300, 13000, a=.05, b=.35, clean=1) for t, _ in spots('sq1', 2, 36, 7, .8, 300, 9000, .4)], -27, ['sq1'], -4)
def land(): H = spots('muffled', .5, 21, 6, .25, 45, 2600); D = spots('dirt1', .5, 24, 6); out('land', [stack((0, bit('softpunch', S[0], .3, 40, 900, .8, .8, a=.002)), (0, bit('dirt1', D[i][0], .34, 90, 12000, .92, 1, a=.002, lead=.012)), (.05, bit('dirt1', D[(i + 2) % 6][0], .3, 120, 12000, 1.05, .5, a=.003)), (.02, bit('clo4', 4.2 + i * 2.6, .4, 300, 11000, 1, .4, a=.01, clean=1)), (.08, bit('climb', ROLL[i], .5, 900, 13000, 1, .3, a=.03))) for i, S in enumerate(spots('softpunch', .3, 11, 6, .4, 60, 3000))], -21, ['softpunch', 'dirt1', 'clo4', 'climb'])
def land_hard(): F = [('falldirt', 1), ('fallgravel', 1), ('jump1', 2)]; T = [(k, t) for k, c in F for t, _ in spots(k, 0, len(src(k)) / SR, c, .8, 60, 7000, .5)]; P = spots('softpunch', .3, 11, 4, .4, 60, 3000); out('land_hard', [stack((0, bit('softpunch', P[i][0], .4, 35, 700, .62, 1.1, a=.002)), (0, bit(k, t, .8, 50, 12000, .95, 1, a=.002, lead=.012)), (.1, bit('deb1', 3 + 3 * i, .8, 700, 12000, 1.1, .3, a=.05))) for i, (k, t) in enumerate(T)], -18.5, ['softpunch', 'falldirt', 'fallgravel', 'jump1', 'deb1'])
def cloth(): out('cloth', [bit(k, t, .34, 250, 13000, 1, a=.06, b=.2, clean=1.1) for k, t in [('clo4', t) for t in (.6, 4.1, 7.0, 10.9, 14.6, 17.6, 20.2)] + [('clo3', t) for t in (11.6, 14.2, 19.5, 28.2)]], -30, ['clo4', 'clo3'], -8)
def cloth_big(): out('cloth_big', [bit(k, t, .8, 150, 13000, a=.08, b=.5, clean=1.1) for k, t in (('clo5', 2), ('clo5', 14.5), ('clo5', 11), ('clo6', 6.1), ('clo6', 13), ('clo6', 19.8))], -26, ['clo5', 'clo6'], -5)
def gear(): out('gear', [bit('leath', t, .32, 250, 13000, a=.01, b=.2, clean=1.1) for t, _ in spots('leath', 1, 41, 8, .5, 300, 9000, .25)], -31, ['leath'], -8)
def sack(): out('sack', [stack((0, bit('canvas', t, .5, 60, 11000, a=.004, clean=1)), (0, bit('softpunch', P[0], .25, 45, 600, .8, .6, a=.003))) for (t, _), P in zip(spots('canvas', 1, 40, 5, .8, 100, 8000, .4), spots('softpunch', .3, 11, 5, .4, 60, 3000))], -22, ['canvas', 'softpunch'])
def pickup(): out('pickup', [stack((0, bit('canvas', t, .3, 250, 12000, a=.02, g=.8, clean=1)), (.06, bit('gunhand', q[0], .16, 400, 9000, 1.1, .35, a=.003, clean=1.2))) for (t, _), q in zip(spots('canvas', 1, 40, 5, .6, 300, 9000, .3), spots('gunhand', 1, 25, 5, .4, 400, 9000))], -26, ['canvas', 'gunhand'], -4)
def sherd(): out('sherd', [bit('pott', t, .7, 500, 16000, a=.001, clean=1) for t, _ in spots('pott', .1, 17, 4, .7, 600, 12000, .3)], -24, ['pott'], -4)


# ---------- fists: the blow is a deep thud, skin and cloth at once ----------
def hit(): A = spots('punchhits', 0, 36, 10, .35, 60, 8000); B = spots('softpunch', .3, 11, 8, .4, 60, 3000); C = spots('slaploud', .3, 24, 8, .4, 200, 9000); out('hit', [stack((0, bit('punchhits', A[i][0], .34, 60, 12000, 1, 1, a=.001)), (0, bit('softpunch', B[i % 8][0], .3, 38, 420, .72, .95, a=.002)), (.003, bit('slaploud', C[i % 8][0], .12, 700, 13000, 1, .32, a=.001)), (.02, bit('clo4', 1 + i * 2.3, .3, 400, 11000, 1, .22, a=.01, clean=1))) for i in range(10)], -18, ['punchhits', 'softpunch', 'slaploud', 'clo4'])
def hit_hard(): A = spots('punchshort', .3, 15.5, 6, .4, 60, 8000); B = spots('softpunch', .3, 11, 6, .4, 60, 3000); W = spots('tapes', .1, 6.5, 4, .4, 100, 8000); out('hit_hard', [stack((0, bit('punchshort', A[i][0], .4, 50, 13000, .9, 1, a=.001)), (0, bit('softpunch', B[i][0], .45, 32, 300, .55, 1.2, a=.002)), (.004, bit('tapes', W[i % 4][0], .1, 500, 9000, 1.5, .28, a=.001)), (.03, bit('clo5', 2 + i * 2.8, .5, 300, 11000, 1, .3, a=.02, clean=1))) for i in range(6)], -16.5, ['punchshort', 'softpunch', 'tapes', 'clo5'])
def swing(): W = spots('swordwh', 2, 21.5, 8, .5, 160, 2400); out('swing', [stack((0, bit('swordwh', W[i][0], .26, 160, 5000, .85, 1, a=.06, b=.12, lead=.09)), (.02, bit('clo4', 1 + i * 2.9, .24, 500, 11000, 1.1, .4, a=.04, clean=1))) for i in range(8)], -26, ['swordwh', 'clo4'], -3)
def block(): A = spots('padhits', 1, 14, 5, .4, 70, 5000) + spots('softpunch', .3, 11, 4, .4, 60, 3000); out('block', [stack((0, bit('padhits' if i < 5 else 'softpunch', t, .26, 60, 6500, 1, 1, a=.001)), (0, bit('clo4', 2 + i * 2.4, .28, 400, 11000, 1, .4, a=.004, clean=1))) for i, (t, _) in enumerate(A)], -21, ['padhits', 'softpunch', 'clo4'])


# ---------- the men themselves: effort and pain, no words ----------
def voices(key, a, b, count, sec, apart=.35, lo=150, hi=9000):
    """Whole cries: from the silence before one to the silence after it."""
    x = band(src(key)[n(a):n(b)], lo, hi); h = n(.01); k = len(x) // h; e = 20 * np.log10(np.sqrt((x[:k * h].reshape(k, h) ** 2).mean(1)) + 1e-7); e = np.convolve(e, np.ones(5) / 5, 'same'); lim = np.percentile(e, 98) - 22; o = []; i = 0
    while i < k:
        if e[i] > lim:
            j = i
            while j < k and e[j:j + 6].max() > lim: j += 1
            if .08 < (j - i) * .01 < sec: o.append((e[i:j].max(), a + i * .01, (j - i) * .01))
            i = j
        i += 1
    o.sort(reverse=True); assert len(o) >= count, (key, len(o)); return [(t, d) for _, t, d in o[:count]]


def men(name, parts, lu, sec, rate=1.0): T = [(k, *v) for k, a, b, c in parts for v in voices(k, a, b, c, sec)]; out(name, [bit(k, t - .02, d / rate + .12, 90, 11000, rate, a=.012, b=.1, clean=1) for k, t, d in T], lu, [p[0] for p in parts], -3)
def grunt(): men('grunt', [('grunt4', 1.2, 16, 5), ('grunt8', 7, 15.6, 5)], -24, .32)
def hurt(): men('hurt', [('grunt1', .2, 9.8, 6), ('grunt6', 1.5, 18.5, 3)], -21, .75)
def breath(): T = voices('breath1', 1.2, 48, 8, 1.1, lo=300); out('breath', [bit('breath1', t - .03, d + .1, 250, 9000, a=.05, b=.12, clean=1) for t, d in T], -31, ['breath1'], -8)



# ---------- cars ----------
def at(name, lu, parts, ceil=-2, kbps=None, lo=60, hi=15000, a=.003):
    """parts: (recording, from, how long): whole pieces as they are."""
    out(name, [bit(k, t, d, lo, hi, a=a, b=d * .4, lead=.01) for k, t, d in parts], lu, [p[0] for p in parts], ceil, kbps)


def door_open(): at('door_open', -23, [('cdoor5', 8.24, .85), ('cdoor5', 10.12, .95), ('cdoor1', .5, .6), ('cdoor1', 5.3, .6)])
def door_close(): out('door_close', [stack((0, bit(k, t, .55, 45, 15000, a=.002, b=.35, lead=.01)), (0, bit('softpunch', P[0], .25, 40, 300, .7, .5, a=.002))) for (k, t), P in zip((('cdoor2', 3.28), ('cdoor2', 7.1), ('cdoor2', 11.55), ('cdoor1', 2.22), ('cdoor1', 8.25)), spots('softpunch', .3, 11, 5, .4, 60, 3000))], -20.5, ['cdoor2', 'cdoor1', 'softpunch'])
def shift(): at('shift', -27, [('shift', t, .4) for t, _ in spots('shift', 1.5, 33, 7, .6, 100, 9000, .3)], -4)
def handbrake(): at('handbrake', -26, [('hbrake', 11.0, .5), ('hbrake', 16.8, .5)], -4)
def engine_off(): out('engine_off', [bit('truckidle', 41.6, 1.9, 40, 9000, 1.25, a=.08, b=.5)], -24, ['truckidle'])
def kick(): out('kick', [stack((0, bit('moto10', 6.05, 1.2, 50, 12000, a=.02, b=.5)), (.0, bit('shift', 5.4, .3, 100, 9000, 1, .5)))], -22, ['moto10', 'shift'])
def suspension(): H = spots('muffled', .5, 21, 7, .25, 45, 2600); out('suspension', [stack((0, bit('muffled', H[i][0], .24, 40, 400, .75, 1, a=.002, lead=.012)), (.01, bit('int3', 7.2 + i * .8, .3, 500, 8000, 1.05, .35, a=.005)), (.02, bit('cdoor8', 8.5 + i * .55, .3, 300, 7000, 1, .22, a=.01, clean=1))) for i in range(7)], -22.5, ['muffled', 'int3', 'cdoor8'])
HOOD = [5.18, 7.62, 8.02, 9.65, 12.25]
def crash_light(): M = [.32, 3.45, 6.9]; out('crash_light', [stack((0, bit('crsh10', t, .6, 60, 14000, 1.05 - .04 * i, a=.001, b=.4)), (.01, bit('int3', 8 + i, .35, 700, 8000, 1.1, .3, a=.004)), *([(0, bit('metl1', M[i // 2 % 3], .5, 200, 7000, 1.1, .3, a=.002))] if i % 2 == 0 else [])) for i, t in enumerate(HOOD)], -20, ['crsh10', 'int3', 'metl1'])
def crash_mid(): P = [('crsh8', 15.4, 1.5), ('crsh6', 10.98, 1.3), ('crashcans', 7.34, 1.4), ('crsh7', 6.95, 1.5), ('crsh4', .33, 1.4)]; G = onsets('glass1', 1000, 16000, 1.5, 14, 14); out('crash_mid', [stack((0, bit(k, t, d, 45, 14000, a=.001, b=.7)), (0, bit('crsh10', HOOD[i], .5, 40, 5000, .75, .8, a=.001)), (.06, bit('glass1', G[i], .9, 800, 15000, 1, .22, a=.002))) for i, (k, t, d) in enumerate(P)], -15.5, ['crsh8', 'crsh6', 'crashcans', 'crsh7', 'crsh4', 'crsh10', 'glass1'], kbps=80)
def crash_heavy(): P = [('crsh1', .06, 2.6), ('crsh3', .33, 2.6), ('crashtruck', 13.74, 2.1), ('crashrail', 6.85, 1.85)]; B = onsets('ex10'); out('crash_heavy', [stack((0, bit(k, t, d, 40, 15000, a=.001, b=1.1)), (0, bit('ex10', B[i % len(B)], .7, 28, 200, .9, .8, a=.002)), (.12, bit('glass3', onsets('glass3', 300, 16000, 1.2, 12, 14)[i % 3], 1.3, 600, 16000, 1, .25, a=.002))) for i, (k, t, d) in enumerate(P)], -14, ['crsh1', 'crsh3', 'crashtruck', 'crashrail', 'ex10', 'glass3'], kbps=88)
def wreck(): out('wreck', [stack((0, bit('crashroll', 1.22, 4.2, 40, 14000, a=.002, b=1.6)), (0, bit('crsh2', .2, 2.1, 40, 15000, 1, .8, a=.001))), stack((0, bit('crashroll', 4.4, 4.2, 40, 14000, a=.002, b=1.6)), (0, bit('crsh1', .62, 2.4, 40, 15000, 1, .8, a=.001)))], -14, ['crashroll', 'crsh2', 'crsh1'], kbps=88)
def bike_bell(): at('bike_bell', -24, [('bikebell', t, 1.7) for t in (.25, 8.33, 16.55)], -4, lo=700)
def shutter_roll(): at('shutter_roll', -24, [('roll2', t, 2.9) for t in (5.2, 17.0, 29.05)], -3, a=.03)
def horn(name, key, a, d, lu, lo, hi, rate=1.0): out(name, [bit(key, a, d, lo, hi, rate, a=.012, b=.05, lead=0)], lu, [key])
def horn_car(): horn('horn_car', 'horna', 6.45, .62, -16.3, 200, 9000)
def horn_truck(): horn('horn_truck', 'horni', 5, .97, -15, 90, 6000, .85)
def horn_moto(): horn('horn_moto', 'hornc', 5.12, .47, -18.4, 250, 10000, 1.12)


def loop(name, lu, L, parts, xf=1.5, kbps=64, flat=.7, wide=None):
    """parts: (recording, from, low cut, high cut, level) mixed; wide: seconds between the left and the right ear's piece of the same recording."""
    def side(shift):
        o = 0
        for k, a, lo, hi, g in parts: x = band(even(src(k)[n(a + shift):n(a + shift + L + xf + .5)], flat), lo, hi, 1); assert len(x) >= n(L + xf), (name, k, len(x) / SR); o = o + x / (np.sqrt((x ** 2).mean()) + 1e-9) * g * .1
        return seamless(o, L, xf)
    save(name, level(np.stack([side(0), side(wide)], 1) if wide else side(0), lu, -3), loop=True, kbps=kbps); use(name, *[p[0] for p in parts])


def skid_asphalt(): loop('skid_asphalt', -20, 1.3, [('sk1', .55, 250, 9000, 1), ('sk5', 7.8, 180, 6000, .35)], .3, flat=.9)
def roll_dirt(): loop('roll_dirt', -23.8, 9, [('climb', 27, 200, 11000, 1), ('truckgravel', 16, 300, 6000, .7)], 1.2, flat=.9)
def roll_asphalt(): loop('roll_asphalt', -24, 9, [('int2', 4, 140, 6000, 1)], 1.2, flat=.9)
def cabin(): loop('cabin', -24, 9, [('int2', 16, 35, 420, 1), ('int3', 6.5, 300, 5000, .16)], 1.0, flat=.9)
def steam(): loop('steam', -29, 2.2, [('steam1', 13.8, 900, 11000, 1)], .5, flat=.9)
def plane(): loop('plane', -26, 14, [('cess2', 14, 60, 4500, 1)], 2)
def eng_single_0(): real.motor('eng_single_0', 'gocart', 4, 24, 13.6, 1632, -20, -22)
def eng_single_2(): real.motor('eng_single_2', 'moto8', 10.2, 15.3, 88, 5280, -20, -22, hi=6000, L=2.4)
def eng_buggy_0(): real.motor('eng_buggy_0', 'caridle', 2.5, 13.5, 28.95, 870, -20, -21, hi=13000)
def eng_buggy_1(): real.motor('eng_buggy_1', 'buggy', 58.2, 62.8, 25, 3060, -20, -21, hi=11000, L=2.2)
def eng_buggy_2(): real.motor('eng_buggy_2', 'buggy', 64, 67.6, 32, 4164, -20, -21, hi=11000, L=1.6)
def eng_twostroke_0(): real.motor('eng_twostroke_0', 'moto9', 28.3, 33.4, 27.2, 1632, -20, -22, L=2.4)
def eng_twostroke_1(): real.motor('eng_twostroke_1', 'moto5', .2, 7.3, 36.6, 2190, -20, -22, L=2.4)
def eng_twostroke_2(): real.motor('eng_twostroke_2', 'moto1', 40, 50, 78.5, 4710, -20, -22)


# ---------- wind and dry grass ----------
def wind(): loop('wind', -26, 22, [('gwsteady', 11.5, 60, 9000, 1)], 2.5, 96, .5, 24)
def wind_high(): loop('wind_high', -24, 20, [('warctic', 6, 80, 11000, 1), ('gwdes', 8, 60, 6000, .5)], 2.5, 96, .4, 26)
def gust(): loop('gust', -26, 24, [('gwblow', 6, 60, 12000, 1)], 2.5, 96, 0, 27)
def wheat(): loop('wheat', -28, 14, [('hgrass', .6, 900, 10000, 1), ('gwlight', 8, 500, 9000, .5)], 2, 80, .85, 2.3)
def dust_hiss(): loop('dust_hiss', -28, 14, [('gwdry', 20, 900, 13000, 1), ('climb', 30, 2500, 14000, .35)], 2, 80, .6, 12)



def siren(): loop('siren', -20, .2971 * 14, [('siren1', 3, 350, 9000, 1)], .2971 * 2, flat=.8)
def coins(): at('coins', -26, [('coin1', .32, .55), ('coin1', .8, 1.1), ('coin1', 2.8, .9)], -4, lo=600)



# ---------- the wolf ----------
def wolf_howl(): at('wolf_howl', -21, [('wolfh', t, 4.7) for t in (1.15, 6.95, 12.4, 17.15)], -3, 80, lo=180, hi=12000, a=.05)
def wolf_growl(): out('wolf_growl', [bit('growl3', t, d, 45, 8000, .9, a=.2, b=.7, lead=0, clean=1.1) for t, d in ((12.4, 2.5), (16.7, 2.3), (20.9, 2.4), (47.6, 2.4))], -23, ['growl3'], -4)
def wolf_bark(): out('wolf_bark', [bit('big1', t, .42, 70, 11000, .84, a=.004, b=.2, lead=.02, clean=1) for t in (.18, 3.78, 4.38, 5.14, 7.92)], -19, ['big1'], -3)
def wolf_yelp(): out('wolf_yelp', [bit('whim1', t, d, 250, 12000, .9, a=.01, b=.1, lead=.01, clean=1.1) for t, d in ((1.02, .36), (1.88, .28), (2.38, .4), (3.6, .3))], -21, ['whim1'], -4)
def wolf_pant(): loop('wolf_pant', -29, 9, [('pant1', 5, 150, 6500, 1)], .8, flat=.5)
def wolf_paws(): walk('wolf_paws', [('light', .2, 7, 10)], -31, .25, sec=.16, lo=110, hi=5000)



# ---------- the first fights of Sangar: guns that play as one sound, and what belongs to its nights ----------
def whole(k, t, body, tail, tt, low=1.0, g=.3): return stack((0, bit(k, t, body, 40, 17000, low, a=.0006, b=body * .7)), (0, bit(k, t, .2, 32, 170, low, .5, a=.001, b=.16)), (.03, bit(tail, tt + .035, 1.9, 60, 6000, low, g, a=.05, b=1.7)))


def shots(name, near, tail, lu, body, low=1.0, g=.3, c=5):
    N = [(k, t) for k in near for t in onsets(k)][:c]; T = [(k, t) for k in tail for t in onsets(k)]
    out(name, [whole(k, t, body, *T[i % len(T)], low, g) for i, (k, t) in enumerate(N)], lu, near + tail, kbps=88)


def rifle(): shots('rifle', ['g_W_28', 'g_W_29', 'g_W_26'], ['g_W_22', 'g_W_24'], -13, .5)
def shot_grey(): shots('shot_grey', ['g_C_42', 'g_C_28'], ['g_C_31', 'g_C_37'], -14, .34, g=.35)
def truck_gun(): shots('truck_gun', ['g_M_22', 'g_W_28'], ['g_M_26', 'g_W_24'], -12, .45, .72, .25)
def rifle_far(): out('rifle_far', [bit(k, t, 3, 50, 3200, .9, a=.02, b=2.5) for k in ('g_W_22', 'g_W_24', 'g_W_23') for t in onsets(k)[:1]], -21, ['g_W_22', 'g_W_24', 'g_W_23'], -4, 56)
def bolt(): out('bolt', [stack((0, bit('g_M_4', .78, .42, 90, 16000, 1.1, b=.1)), (.36, bit('g_M_6', .7, .42, 90, 16000, 1.1, b=.1))), stack((0, bit('g_M_3', .6, .42, 90, 16000, 1.1, b=.1)), (.36, bit('g_M_5', .76, .42, 90, 16000, 1.1, b=.1)))], -21, ['g_M_3', 'g_M_4', 'g_M_5', 'g_M_6'], -3)
def reload(): out('reload', [stack((0, bit('g_M_4', .78, .5, 90, 16000, b=.1)), (.6, bit('g_M_1', a, 1.15, 90, 16000, b=.2)), (1.65, bit('gunhand', q, .4, 150, 12000, g=.5, a=.02, clean=1.2))) for a, q in ((3.2, 4), (5.8, 9))], -22, ['g_M_4', 'g_M_1', 'gunhand'], -3)
def dry(): hand('dry', [('g_C_7', 0), ('g_M_10', 0), ('g_X_19', 0)], -24, .16)
def gun_ready(): out('gun_ready', [stack((0, bit('g_M_4', .78, .5, 60, 12000, .72, b=.12)), (.42, bit('g_M_6', .7, .55, 60, 12000, .72, b=.2)))], -18, ['g_M_4', 'g_M_6'], -2)
def whizz(): w = onsets('whsw', 500, 9000, .8, 6, 14); c = [(k, t) for k in ('whip2', 'whip3', 'whip4') for t in onsets(k, 800, 16000, .4, 14, 12)][:6]; out('whizz', [stack((0, bit(k, t, .09, 900, 18000, 1.2, 1, a=.0004, b=.06)), (.004, bit('whsw', w[i % len(w)], .3, 1000, 12000, 1.5, .3, a=.004))) for i, (k, t) in enumerate(c)], -20, ['whip2', 'whip3', 'whip4', 'whsw'])
def ricochet(): a = grains('deb4', 300); r = onsets('bul5', 300, 11000, .5, 10, 20); out('ricochet', [stack((0, bit('deb4', a[i * 2 % len(a)], .16, 500, 16000, 1.5, .8, a=.0006)), (0, bit('bul5', t, .8, 500, 12000, 1.05, .8, a=.001, b=.7)), (.03, bit('deb1', 5.7 + i * .9, .6, 900, 14000, 1.2, .25, a=.01))) for i, t in enumerate(r[:7])], -20, ['deb4', 'bul5', 'deb1'])
def metal_hit(): a = onsets('bul7', 300, 15000, 1.2, 14, 14); c = onsets('crsh10', 60, 9000, 1.2, 12, 14); out('metal_hit', [stack((0, bit('bul7', t, .5, 250, 16000, b=.4, a=.0006)), (0, bit('crsh10', c[i % len(c)], .5, 80, 5000, 1.25, .55, a=.001))) for i, t in enumerate(a[:6])], -19, ['bul7', 'crsh10'])
def stone(): a = grains('deb4', 200, 9000); out('stone', [stack((0, bit('deb4', a[(i * 3 + 1) % len(a)], .2, 200, 12000, 1.2, 1, a=.001)), (.2 + .03 * i, bit('deb4', a[(i * 3 + 2) % len(a)], .15, 300, 13000, 1.45, .5, a=.001)), (.33 + .04 * i, bit('deb4', a[(i * 3 + 4) % len(a)], .12, 400, 14000, 1.6, .28, a=.001))) for i in range(5)], -21, ['deb4'])
def tin_blow(): c, a = onsets('barrel', 150, 9000, .45, 10, 14), onsets('anvil', 300, 14000, .4, 10, 14); out('tin_blow', [stack((0, bit('barrel', c[i], .5, 200, 8000, 1.35, 1, a=.001, b=.35)), (0, bit('anvil', a[i * 3], .45, 500, 9000, .75, .6, a=.001, b=.35))) for i in range(6)], -17, ['barrel', 'anvil'], -2)
def wire_cut(): out('wire_cut', [stack((0, bit('gunhand', q, .35, 300, 9000, g=.3, a=.05, clean=1.2)), (.4, bit('msw', t, .14, 300, 16000, 1.5, 1, a=.0008)), (.41, bit('g_C_7', onsets('g_C_7', 200, 15000, .05, 12, 20)[0], .12, 400, 16000, 1.2, .8, a=.0008)), (.55, bit('chain1', c, .4, 1500, 14000, 1.1, .16, a=.002, b=.3))) for q, t, c in ((4, 1.55, 2.72), (9, 2.27, 5.1))], -23, ['gunhand', 'msw', 'g_C_7', 'chain1'], -3)
def line_ring(): out('line_ring', [stack((0, bit('alarm', 4, .75, 300, 9000, .85, 1, a=.008, b=.05)), (1.1, bit('alarm', 9.72, 1.35, 300, 9000, .85, 1, a=.008, b=.7)))], -22, ['alarm'], -3)
def relay(t, low): return stack((0, bit('msw', t, .3, 60, 12000, low, 1, a=.0008)), (0, bit('g_M_6', .95, .25, 60, 5000, .6, .5, a=.001)))
def power_off(): h = bit('ehum', 3, .5, 60, 1500, g=.45, a=.02, b=.02); out('power_off', [stack((0, h), (.45, relay(1.55, .7)), (.47, bit('ehum', 5, .5, 60, 700, .8, .35, a=.01, b=.45)))], -22, ['msw', 'g_M_6', 'ehum'], -3)
def power_on(): out('power_on', [stack((0, relay(2.27, .75)), (.05, bit('stat', 6.3, .12, 600, 5000, g=.3, a=.002)), (.06, bit('ehum', 3, 1.6, 60, 2500, g=.5, a=.25, b=.7)), (.31, bit('stat', 8.1, .08, 600, 5000, g=.22, a=.002)))], -22, ['msw', 'g_M_6', 'stat', 'ehum'], -3)


# ---------- a checkpoint: the stamp on a paper, the loudspeaker on its pole ----------
def stamp(): out('stamp', [stack((0, bit('typap', p, .14, 500, 11000, a=.02, g=.3, clean=1)), (.1, bit('tapes', t, .16, 90, 5000, 1.3, 1, a=.001, b=.12)), (.1, bit('softpunch', q[0], .14, 60, 700, 1.15, .6, a=.001)), (.27, bit('typap', p + .1, .16, 700, 11000, a=.02, g=.2, clean=1))) for p, t, q in zip((4.2, 4.35, 9.4, 1.6), (.63, 1.38, 3.77, 5.78), spots('softpunch', .3, 11, 4, .4, 60, 3000))], -22, ['typap', 'tapes', 'softpunch'], -3)
CLICK = .545
def speaker_on(): out('speaker_on', [stack((0, bit('ehum', CLICK, .05, 300, 5000, g=.8, a=.0005, lead=.002)), (.02, bit('stat', t, 1.3, 450, 3600, g=.5, a=.01, b=.7)), (.03, bit('ehum', 3 + i, 1.3, 200, 2500, g=.35, a=.05, b=.5)), (.12, bit('feed', .22, .9, 500, 3800, 1.25 + .1 * i, .4, a=.05, b=.6))) for i, t in enumerate((6.05, 7.4, 9.2))], -21, ['ehum', 'stat', 'feed'])
def speaker_off(): out('speaker_off', [stack((0, bit('stat', t, .2, 450, 3600, g=.5, a=.01, b=.06)), (.18, bit('ehum', CLICK, .06, 200, 5000, r, a=.0005, lead=.002))) for t, r in ((6.3, 1), (8.1, .85))], -24, ['stat', 'ehum'])


# ---------- a fight around him: men who call out without words, and his own body ----------
def call(): c = 'act_cattle2'; at('call', -22, [(c, a - .02, b - a + .12) for a, b in ((.16, .58), (1.58, 1.94), (5.28, 5.6), (9.76, 10.14), (10.82, 11.2), (11.34, 11.66), (15.3, 15.64), (16.18, 16.56), (17.94, 18.3), (20.72, 21.1))], -3, lo=130, hi=9000, a=.008)
def call_long(): at('call_long', -22, [('act_cattle', 7.34, .56), ('act_cattle', 8.9, .72), ('act_cattle', 10.26, .8), ('act_men', 7.55, 1.2)], -3, lo=130, hi=8000, a=.01)
def call_hurt(): at('call_hurt', -22, [('act_groan', .4, .5), ('act_groan', 2.9, 1.0), ('act_groan', 9.54, .95), ('act_pain', 13.52, .5), ('act_pain', 17.24, .55), ('act_grunts', 3.22, .5), ('act_mgrunt', 2.0, .7)], -3, lo=110, hi=8000, a=.01)
def heart(): out('heart', [bit('act_heart', t, .62, 28, 260, a=.012, b=.15, lead=.02, clean=1) for t in (.74, 1.8, 3.96, 5.02, 7.16)], -20, ['act_heart'], -4)
def breath_hard(): out('breath_hard', [bit('act_puff', t, d, 250, 8000, a=.08, b=.25, lead=0, clean=1.1) for t, d in ((5.36, 1.4), (6.76, 1.6), (2.9, 1.1), (1.74, 1.2))], -28, ['act_puff'], -6)

if __name__ == '__main__':
    F = {k: f for k, f in list(globals().items()) if callable(f) and k != 'stack' and getattr(f, '__module__', '') == '__main__' and f.__code__.co_argcount == 0}
    for q in NAMES or F:
        try: F[q]()
        except Exception as e: print('FAILED', q, repr(e)[:200])
    finish()
