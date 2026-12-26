"""Steps, clothes, falls, breath, men and animals, cut from recordings with their full range.
Usage: python bodies.py <folder for the recordings> [names]. Tools and rules: field.py."""
from field import *
SRC.update(json.load(open(HERE + '/bodies_sources.json')))


def peak(y, g=1.0): w = n(.05); return y / (np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same').max()) + 1e-9) * .1 * g


def bright(y, f, k): return y + k * flt(y, 'high', f, 1)


def early(y, db=-28):
    """Without the quiet before the first moment of the sound."""
    w = n(.004); e = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same')); return y[max(0, int(np.argmax(e > e.max() * 10 ** (db / 20))) - n(.004)):]


def swing_(k, t, before=.1, sec=.26, lo=110, hi=9000):
    """One swell near t, its loudest moment `before` seconds after its beginning."""
    x = np.pad(flt(flt(load(get(k), 1, max(0, t - .3), t + sec + .5), 'high', lo), 'low', hi), (n(before), 0)); m = np.sqrt(np.convolve(x ** 2, np.ones(n(.02)) / n(.02), 'same')); j = n(before) + n(min(t, .3)); c = j - n(.06) + int(np.argmax(m[j - n(.06):j + n(.22)]))
    return peak(fade(x[c - n(before):c - n(before) + n(sec)], before * .6, (sec - before) * .75))


def swells(k, a, b, c, sec, lo=120, apart=.3, deep=.5, hi=16000, before=.1):
    """The c clearest rustles of a recording: each from the quiet before it to the quiet after it."""
    x = flt(load(get(k), 1, a, b), 'high', lo); x = flt(x, 'low', hi); h = n(.005); y = band(x, 250, 9000); e = np.sqrt(np.convolve((y[:len(y) // h * h].reshape(-1, h) ** 2).mean(1), np.ones(7) / 7, 'same')) + 1e-9; w = int(apart / .005); out = []
    for i in range(w, len(e) - w):
        if e[i] < e[i - w:i + w].max(): continue
        l = i - w + int(np.argmin(e[i - w:i])); m = int(sec / .005); r = i + int(np.argmin(e[i:min(len(e), max(i + 20, l + m))])); out.append((max(e[l], e[r]) / e[i], l * h, r * h, i * h))
    med = np.median([e[q[3] // h] for q in out]); out = sorted([q for q in out if q[0] < deep and med / 2.5 < e[q[3] // h] < med * 2.5])[:c]; assert len(out) == c, (k, len(out)); T = []
    for _, l, r, i in sorted(out, key=lambda q: q[1]):
        t = max(l, i - n(before)); y = x[t:min(r, t + n(sec))]; T.append(peak(fade(y, min(.07, (i - t) / SR * .7 + .003), min(.14, (len(y) - (i - t)) / SR * .8))))
    return T


def heel(X, t, r): e = edge(X, t, .12, .2) / SR; return e, r - max(0, e - t)


def tread(name, parts, grit, lu, sec, k, weight, strap=None, lo=70, up=.8, under=None, more=None, ceil=-2):
    """Steps of a man: the shoe, his weight under it, the grit it moves, and the strap or sleeve that goes with it."""
    P = [(X, *heel(X, t, r)) for key, a, b, c in parts for X, on in [feet(get(key), a, b, lo)] for t, r in pick(on, c, sec + .03)]; Y, om = feet(get(grit[0]), *grit[1:]); Q = pick(om, len(P), sec); S = strap and strap[0](len(P)); U, ov = feet(get(under[0]), *under[1:]) if under else (0, 0); V = under and pick(ov, len(P), sec); T = []
    f = lambda x, t, r: peak(fade(x[n(t - .008):n(t - .008 + r)], .003, min(.14, r * .55)))
    for i, ((X, t, r), (u, q)) in enumerate(zip(P, Q)):
        a = bright(f(X, t, min(r, sec)), 1800, up); a = a + more[2] * mid(a, *more[:2]) if more else a; T.append(stack((0, a), (0, weight * flt(f(U, *V[i]) if under else a, 'low', 600 if under else 150, 1 if under else 2)), (.004, k * f(Y, u, q)), *([(.02, strap[1] * S[i])] if strap else [])))
    put(name, even_takes(T, .5), lu, [], ceil=ceil, kbps=96)


# ---------- the men round him in mission one ----------
SWOOPS = (.54, 2.58, 6.41, 7.79, 9.8, 12.57, 13.39, 15.21, 18.06, 29.03, 30.89, 34.43, 35.55, 36.3)
def swing():
    """An arm through the air with its sleeve; every fourth time the man breathes out with it."""
    T = []
    for i, t in enumerate(SWOOPS):
        y = bright(stack((0, swing_('swoops', t, .13, .3, 250, 16000)), (0, .6 * swing_('shirt', (.58, 6.84, 8.27, 9.72)[i % 4], .13, .3, 500, 16000))), 1500, 1.5)
        T.append(stack((0, y), (.05, cut('gasp', (19.24, 20.85, 22.72, 24.56)[i // 4], .3, 220, 9000, g=.55, a=.03, b=.2))) if i % 4 == 1 else y)
    put('swing', T, -18.2, [], ceil=-2, kbps=80)
def cloth(): put('cloth', [bright(s, 3000, 1) for s in swells('rustle', 0, 90, 14, .42, 160)], -22.6, [], ceil=-4, kbps=80)
def cloth_big(): put('cloth_big', swells('heavy_cloth', 1, 18, 5, .8, 60, apart=.45, before=.2) + swells('wild_cloth', 1, 70, 4, .8, 80, apart=.45, before=.2), -17.3, [], ceil=-2, kbps=80)
def own_hand():
    W = pick(feet(get('wall'), 2, 61, 60)[1], 9, .24); D = pick(feet(get('soil'), 1, 24)[1], 9, .24); SL = (.06, .97, 1.89, 2.85, 4.08, 4.98, 6.53, 8.09, .97); put('own_hand', [stack((0, cut('slap', SL[i], .1, 500, 16000, g=.5, a=.001, b=.07, rate=.9)), (0, bright(cut('wall', t, .24, 60, b=.15), 1500, 1)), (.012, cut('soil', u, .24, 900, g=.32, a=.006, b=.16))) for i, ((t, _), (u, _)) in enumerate(zip(W, D))], -24, [], ceil=-3, kbps=80)
def heart():
    """Both sounds of one beat, from the skin of a chest."""
    x = flt(flt(load(get('heartbeat'), 1), 'high', 150, 3), 'low', 1600, 1); T = []
    for t in (.2, 1.04, 1.94, 2.86, 9.04, 9.87, 11.64, 14.17, 17.52, 19.22): y = gate(x[n(t - .03):n(t + .6)], 1, .05); T.append(peak(fade(y, .012, .16)))
    put('heart', T, -10.7, [], ceil=-3, kbps=64)
def sleeves(c): return [flt(s, 'high', 500) for s in swells('rustle', 0, 90, c, .25)]
def foe_run(): tread('foe_run', [('paving_run', .4, 25.4, 14)], ('soil', 24, 38.6), -19.1, .3, .22, .7, (sleeves, .22))
def foe_step(): tread('foe_step', [('concrete', .3, 59, 14)], ('soil', 1, 24), -22, .36, .2, .7, (sleeves, .16))
def foe_run_soft(): tread('foe_run_soft', [('path_run', .4, 38, 14)], ('soil', 24, 38.6), -19.1, .3, .3, 1.3, (sleeves, .22), 60, .3, ('concrete_run', .3, 15.5))
def breath_hard():
    """In and out again, the same man as in `breath`."""
    x = flt(load(get('gasp'), 1), 'high', 90); x = x + 1.8 * mid(x, 160, 1100) - .55 * flt(x, 'high', 3500, 1); T = []
    for a, b in ((18.62, 20.08), (20.12, 21.7), (21.78, 23.66), (23.72, 25.46), (25.5, 27.2)): T.append(peak(fade(gate(x[n(a):n(b)], 1.1, .06), .07, .16)))
    put('breath_hard', T, -18.1, [], ceil=-3, kbps=80)
def own_haul(): put('own_haul', [stack((0, a), (.02, 2 * flt(b, 'low', 1300, 1))) for a, b in zip(swells('jacket_b', 26, 69, 7, .62, 90, apart=.5, deep=.6, before=.18), swells('heavy_cloth', 0, 18, 7, .6, 110, apart=.4, deep=.8, before=.18))], -25.1, [], ceil=-3, kbps=80)
def foe_step_soft(): tread('foe_step_soft', [('dirt_road', .3, 49.5, 14)], ('soil', 1, 24), -22.1, .36, .7, 1.7, (sleeves, .16), 260, .2, ('concrete', .3, 59))
JUMPS = (.64, 4.71, 9.88, 13.46, 16.36)
def drop(name, grit, step, lu=-20.1):
    """Two boots come down, one just before the other; the weight of the man under them, then cloth and grit."""
    T = []
    for i in range(7):
        j = cut('jumps', JUMPS[i % 5], .42, 70, g=1, a=.002, b=.26, rate=(1, .93)[i // 5]); w = cut(*(('land_b', .26), ('land_c', .56), ('land_c', 1.54))[i % 3], .34, 45, 420, a=.002, b=.24, rate=(1, .94, 1.05)[i % 3]); T.append(stack((0, j), (0, .7 * w), *step(i), (.02, cut('soil', 24.2 + 1.9 * i, .3, 700, g=grit, a=.004, b=.2))))
    put(name, T, lu, [], ceil=-2, kbps=96)
def boots_(k, a, b, g, gap): _, on = feet(get(k), a, b); P = pick(on, 14, .28); return lambda i: [(0, cut(k, P[i][0], .26, 60, g=g, b=.18)), (gap + .012 * (i % 3), cut(k, P[i + 7][0], .26, 60, g=g * .75, b=.18))]
def own_drop(): drop('own_drop', .3, boots_('paving_run', .4, 25.4, .8, .04))
def own_drop_soft(): drop('own_drop_soft', .8, boots_('boots', 17.5, 30.7, .7, .045))
def own_drop_wood(): drop('own_drop_wood', .05, boots_('wood_run', .3, 20, 1.5, .045))
CATCH = (.27, .87, 1.56, 2.28, 3.01, 3.6, 4.39, 5.12, 5.84)
PADS = (.12, 1.26, 2.43, 3.54)
GRABS = (.55, 3.21, 5.5, 8.12, 10.7, 13.16, 15.77, 18.35)
def block():
    """A forearm catches the fist: the dull body of the arm, sleeve on sleeve, a little cloth behind it."""
    B = [(t, r) for r in (1, .94, 1.06) for t in (2.58, 6.77, 4.61, 8.33)]
    f = lambda y: y + 2.4 * mid(y, 300, 900); put('block', [stack((0, f(cut('smacks', t, .26, 70, 6000, a=.001, b=.18, rate=r))), (.004, cut('catch', CATCH[i % 9], .1, 300, g=.35, a=.001, b=.07)), (.02, cut('grabs', GRABS[i % 8], .2, 300, g=.12, a=.02, b=.14))) for i, (t, r) in enumerate(B) if i not in (2, 9)], -13.6, [], ceil=-2.5, kbps=80)
def parry():
    """An open hand slaps the blow aside, then its grip on the cloth."""
    A = [(t, r) for r in (1, .93, 1.07) for t in (1.89, 2.85, 4.08, 6.53)]; f = lambda y: y + 1.2 * mid(y, 300, 2500)
    put('parry', [stack((0, f(cut('slap', t, .18, 200, 18000, a=.0008, b=.14, rate=r, lead=.002))), (.06, cut('grabs', GRABS[(i * 3 + 2) % 8], .2, 300, g=.2, a=.04, b=.13))) for i, (t, r) in enumerate(A) if i not in (2, 10)], -13.9, [], ceil=-3.5, kbps=80)


# ---------- the wolf Gorgak, and the dogs of the valley ----------
def throat(k, a, b, r, lo, fa, fb): x = flt(load(get(k), 1, a, b + .1), 'high', lo); x = gate(x, 1, .06); y = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)[:n((b - a) / r)]; return peak(fade(y, fa, fb))
def deep(y, k): return y + k * mid(y, 80, 260)
def wolf_growl(): put('wolf_growl', [bright(deep(throat('tug', a, b, r, 45, .08, .35), 2.2), 1300, 3) for a, b, r in ((.52, 1.55, .62), (1.74, 3.28, .66), (3.46, 4.86, .6), (5.04, 6.48, .66), (6.7, 8.42, .63))], -15.9, [], ceil=-2, kbps=80)
def barks(k, L, r, sec): return [cut(k, t, sec, 70, a=.003, b=sec * .55, rate=r) for t in L]
def wolf_bark(): put('wolf_bark', [bright(deep(y, 2.5), 3500, 1.5) for y in barks('bark_a', (.29, 1.42, 2.74, 4.05, 5.08, 5.98, 7.14, 7.64, 8.16), .74, .42)], -10.1, [], ceil=-1.5, kbps=80)
def wolf_pant(): x = flt(load(get('panting'), 2, 2, 23.3), 'high', 130); x = np.stack([gate(x[:, c], 1.1, .05) for c in (0, 1)], 1); y = round_(even(x, 1.5, .6), 20.4, .6); save('wolf_pant', level(y.mean(1), -31.4, -3), loop=True, kbps=80)
def dog():
    """One dog of the valley: one bark, two, or a short row, and no second dog behind it."""
    T = []
    for a, b in ((2.42, 2.95), (3.12, 4.5), (4.73, 5.25), (5.91, 7.3), (7.62, 8.25), (8.46, 10.4), (13.73, 15.2), (18.42, 20.1), (9.84, 10.4)): x = early(gate(flt(load(get('bark_b'), 1, a, b), 'high', 90), 1.1, .05)); T.append(peak(fade(x, .006, .15)))
    put('dog', T, -12.8, [], ceil=-1.5, kbps=80)
def wolf_paws():
    """A pad comes down on dry earth: soft, short, a little grit thrown behind it."""
    G = pick(feet(get('soil'), 24, 38.6)[1], 12, .22); put('wolf_paws', [stack((0, cut('dirt_jog', t, .2, 80, a=.003, b=.13, rate=1.12)), (0, cut('pads', PADS[i % 4], .16, 50, 420, g=.6, a=.004, b=.11, rate=(1.2, 1.32, 1.1)[i % 3])), (.02, cut('soil', u, .18, 1200, g=.3, a=.006, b=.12))) for i, (t, (u, _)) in enumerate(zip((1.59, 2.93, 3.75, 4.63, 5.64, 6.47, 7.47, 7.91, 8.79, 9.62, 10.14, 12.18), G))], -25.1, [], ceil=-6, kbps=80)
# ---------- the grounds he walks on: the same boots as on dirt, over what the ground itself does ----------
def onto(name, parts, sec, lu, weight, k=.15, lo=80, up=.4, grit=None, more=None, ceil=-2):
    run = name[0] == 'r'; tread(name, parts, grit or (('soil', 24, 38.6) if run else ('soil', 1, 24)), lu, sec, k, weight, None, lo, up, ('boots', 17.5, 30.7) if run else ('boots', 0, 17.5), more, ceil)
def step_gravel(): onto('step_gravel', [('gravel_walk', .1, 13, 7), ('gravel_stones', .2, 38, 7)], .44, -17.7, .5)
def run_gravel(): onto('run_gravel', [('gravel_river', .2, 63, 14)], .34, -16.3, 1, up=.2)
def step_rock(): onto('step_rock', [('paving', .5, 60, 14)], .42, -17.4, .5, .4)
def step_water(): onto('step_water', [('splash_walk', .5, 8.6, 11)], .56, -15.5, .2, 0, more=(250, 2500, .8))
def step_grass(): onto('step_grass', [('grass_boots', .9, 69, 14)], .44, -17.9, .15, up=.8)
def step_wood(): onto('step_wood', [('wood_boots', 1, 57, 14)], .42, -17.2, 0, .1, 150, 2)
def step_mud(): onto('step_mud', [('mud_deep', .5, 32, 14)], .48, -16.6, .7, 0, up=0, more=(250, 3000, 1.6), ceil=-4)
def step_snow(): onto('step_snow', [('snow_walk', .1, 38, 14)], .48, -15.3, 0, 0, 160, .5, more=(700, 4000, 1.2))
def run_rock(): onto('run_rock', [('rock_run', 15.4, 30.5, 14)], .33, -15.7, .3, .2, 60, .8, ('gravel_walk', .1, 13))
def run_water(): onto('run_water', [('stomps', 0, 19.9, 6), ('splash_walk', .5, 8.6, 6)], .5, -14.6, .3, 0, more=(250, 2500, 1.5))
def step_carpet(): onto('step_carpet', [('carpet_boots', .5, 28, 12)], .36, -24.1, .5, 0, 70, 0, more=(250, 1000, .8))
def own_step_bags():
    """A boot on a bag of earth: the cloth takes it, the earth inside gives way."""
    tread('own_step_bags', [('carpet_boots', .5, 28, 12)], ('soil', 1, 24), -24, .36, .3, .9, None, 80, 0, ('boots', 0, 17.5), (200, 1000, 1.2))
def own_step_roof():
    """Trodden earth over beams: the step of dirt, and the hollow under it."""
    tread('own_step_roof', [('boots', 0, 17.5, 12)], ('soil', 1, 24), -24.1, .38, .4, 1, None, 80, .2, ('wood_boots', 1, 57))
def scuff(): put('scuff', [y + 1.6 * mid(y, 250, 1200) for y in (swing_('soil_shuffle', t, .13, .44, 130, 16000) for t in (6.85, 8.2, 13.05, 16.4, 19.6, 22, 23.85, 25.65))], -17.4, [], ceil=-3, kbps=80)


USED = dict(run_rock=('rock_run', 'gravel_walk', 'boots'), run_water=('stomps', 'splash_walk', 'boots'), step_carpet=('carpet_boots', 'boots'), own_step_bags=('carpet_boots', 'boots', 'soil'), own_step_roof=('boots', 'wood_boots', 'soil'), scuff=('soil_shuffle',), step_gravel=('gravel_walk', 'gravel_stones', 'boots', 'soil'), run_gravel=('gravel_river', 'boots', 'soil'), step_rock=('paving', 'boots', 'soil'), step_water=('splash_walk', 'boots'), step_grass=('grass_boots', 'boots', 'soil'), step_wood=('wood_boots', 'boots', 'soil'), step_mud=('mud_deep', 'boots'), step_snow=('snow_walk', 'boots'), wolf_paws=('dirt_jog', 'pads', 'soil'), swing=('swoops', 'shirt', 'gasp'), cloth=('rustle',), cloth_big=('heavy_cloth', 'wild_cloth'), own_hand=('wall', 'slap', 'soil'), heart=('heartbeat',), foe_run=('paving_run', 'soil', 'rustle'), foe_run_soft=('path_run', 'soil', 'concrete_run', 'rustle'), breath_hard=('gasp',), own_haul=('jacket_b', 'heavy_cloth'), foe_step_soft=('dirt_road', 'soil', 'concrete', 'rustle'), own_drop=('jumps', 'land_b', 'land_c', 'paving_run', 'soil'), own_drop_wood=('jumps', 'land_b', 'land_c', 'wood_run', 'soil'), own_drop_soft=('jumps', 'land_b', 'land_c', 'boots', 'soil'), block=('smacks', 'catch', 'grabs'), parry=('slap', 'grabs'), wolf_growl=('tug',), wolf_bark=('bark_a',), wolf_pant=('panting',), dog=('bark_b',), foe_step=('concrete', 'soil', 'rustle'))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('bodies', names, USED, SRC)
