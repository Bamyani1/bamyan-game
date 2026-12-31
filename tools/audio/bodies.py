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


def struck(k, t, sec, lo=50, hi=16000, r=1.0, g=1.0):
    """A blow from its own first moment, without the swing or the rustle before it."""
    m = n(min(t, .15)); x = flt(flt(load(get(k), 1, max(0, t - .15), t + sec * r + .3), 'high', lo), 'low', hi); w = n(.002); e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')); a = max(0, m - n(.08)); i = a + int(np.argmax(e[a:m + n(.16)])); v = e[i] * .18
    while i > 0 and e[i] > v: i -= 1
    y = x[max(0, i - n(.002)):][:n(sec * r) + 1]; y = np.interp(np.arange(0, len(y) - 1, r), np.arange(len(y)), y) if r != 1 else y; return peak(fade(y[:n(sec)], .001, sec * .65), g)


def heel(X, t, r): e = edge(X, t, .12, .2) / SR; return e, r - max(0, e - t)


def unlike(X, on, c, sec):
    """The c clearest steps that differ from each other: some recordings were pasted together from the same few steps."""
    P = pick(on, sum(min(sec, (on[i + 1][0] if i + 1 < len(on) else t + sec) - t) > .2 for i, (t, _) in enumerate(on)), sec); T, F = [], []
    for t, r in P:
        y = np.diff(X[n(t):n(t + .2)]); f = np.fft.rfft(y, 2 ** 15) / np.sqrt((y ** 2).sum() + 1e-12)
        if len(T) < c and all(np.abs(np.fft.irfft(f * np.conj(g))).max() < .58 for g in F): T.append((t, r)); F.append(f)
    assert len(T) == c, (c, len(T)); return T


def tread(name, parts, grit, lu, sec, k, weight, strap=None, lo=70, up=.8, under=None, more=None, ceil=-2, apart=.2):
    """Steps of a man: the shoe, his weight under it, the grit it moves, and the strap or sleeve that goes with it."""
    P = [(X, *heel(X, t, r)) for key, a, b, c in parts for X, on in [feet(get(key), a, b, lo, apart=apart)] for t, r in unlike(X, on, c, sec + .03)]; Y, om = feet(get(grit[0]), *grit[1:]); Q = pick(om, len(P), sec); S = strap and strap[0](len(P)); U, ov = feet(get(under[0]), *under[1:], apart=apart) if under else (0, 0); V = under and pick(ov, len(P), sec); T = []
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
def run_gravel(): onto('run_gravel', [('gravel_river', .2, 63, 13)], .34, -16.3, 1, up=.2)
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
# ---------- landings, breath, hands and small things ----------
def land():
    """Something with weight comes down: boots or a coil of rope, the ground under it, dust after it."""
    put('land', [stack((0, cut('jumps', JUMPS[i % 5], .56, 50, g=1, a=.0015, b=.36, rate=(1, .9)[i // 5])), (0, cut(*(('land_b', .26), ('land_c', .56), ('land_c', 1.54))[i % 3], .4, 45, 600, a=.0015, b=.28, rate=(1, .92, 1.06)[i % 3])), (.02, cut('soil', 24.2 + 1.5 * i, .4, 500, g=.35, a=.006, b=.28)), (.05, .3 * SL[i])) for SL in (swells('heavy_cloth', 1, 18, 5, .5, 200, apart=.45, before=.1) * 2,) for i in range(9)], -11.9, [], ceil=-1.5, kbps=96)
def land_hard():
    """A long fall ends: two boots, the body behind them, dirt thrown aside."""
    F = (('fall_a', .35, 1), ('fall_b', .44, 1), ('fall_c', .02, 1), ('fall_d', .84, 1), ('fall_d', 8.46, 1), ('fall_a', .35, .9)); put('land_hard', [deep(stack((0, cut('jumps', JUMPS[i % 5], .5, 45, g=.8, a=.0015, b=.3)), (.012, cut('jumps', JUMPS[(i + 2) % 5], .45, 50, g=.55, a=.0015, b=.3, rate=.92)), (0, cut(*(('land_b', .26), ('land_c', .56), ('land_c', 1.54))[i % 3], .5, 35, 400, g=1.2, a=.0015, b=.35, rate=.86)), (.05, cut(k, t, .85, 45, 18000, g=.8, a=.004, b=.45, rate=r)), (.06, cut('gravel_river', 5.76 + .67 * i, .5, 400, g=.3, a=.01, b=.35))), .9) for i, (k, t, r) in enumerate(F)], -8.2, [], ceil=-1.5, kbps=96)
def sack(): put('sack', [stack((0, y + .8 * mid(y, 200, 1500)), (.004, .35 * swing_('heavy_cloth', (2.2, 5, 8, 11, 14)[i % 5], .05, .5, 150, 16000))) for i, y in enumerate(struck('bag_drop', t, .6, r=r) for t, r in ((1.3, 1), (12.89, 1), (17.99, 1), (21.31, 1), (26.71, 1), (35.06, 1), (40.7, 1), (12.89, .93)))], -12.7, [], ceil=-1.5, kbps=80)
def pickup(): put('pickup', swells('rustle', 0, 90, 10, .34, 200), -18.2, [], ceil=-3, kbps=80)
def sip(): put('sip', [throat('tea', a, b, 1, 130, .06, .18) for a, b in ((.45, 2.55), (3.42, 4.95), (6.36, 7.7), (9.22, 10.85), (12.3, 13.7))], -19.7, [], ceil=-5, kbps=80)
def clap():
    """Four or five people clap, each in his own time, and stop one after the other."""
    H = (2.75, 3.19, 3.63, 4.04, 4.47, 4.87, 5.3, 5.73, 6.16, 6.58, 6.98, 7.41, 7.81, 8.21, 10.3, 14.71, 15.02, 15.34, 15.67, 16.74); T = []
    for i in range(6):
        r = np.random.default_rng(70 + i); P = []
        for m in range(5):
            f, w, t = (.88, .95, 1, 1.07, 1.15)[m], r.uniform(.2, .27), .02 * m + (0 if m == i % 5 else r.uniform(.03, .2)); g = (1, .8, .7, .55, .45)[(m + i) % 5]
            while t < 1.35 - .12 * ((m + i) % 5): P.append((t, cut('one_claps', H[int(r.integers(20))], .2, 250, a=.0008, b=.15, rate=f, g=g * r.uniform(.7, 1.05)))); t += w * r.uniform(.94, 1.06)
        T.append(stack(*sorted(P, key=lambda q: q[0])))
    put('clap', T, -16, [], ceil=-2, kbps=96)
# ---------- horses ----------
def horse(): put('horse', [throat(k, a, b, r, 260, .02, .25) for k, a, b, r in (('whinny_a', 3.34, 5.42, 1), ('whinny_b', 1.28, 3.72, 1), ('whinny_a', 5.5, 6.88, .94), ('whinny_b', 1.28, 3.72, .9), ('whinny_a', 3.34, 5.42, 1.07))], -17.2, [], ceil=-3, kbps=80)
def snort(): put('snort', [early(throat(k, a, b, 1, 100, .012, .14), -24) for k, a, b in (('snorts_a', 2, 2.5), ('snorts_a', 4.34, 4.84), ('snorts_a', 6.16, 6.74), ('snorts_a', 8.52, 9.04), ('snorts_b', .12, .74), ('snorts_b', 7.84, 8.42), ('snorts_b', 5.14, 5.58), ('snort_c', .13, .98))], -18.2, [], ceil=-3, kbps=80)
def horse_breath():
    """One blow through the nostrils for each breath of a galloping horse."""
    put('horse_breath', [throat('nostrils', a, b, r, 130, .06, .2) for a, b, r in ((5.72, 6.2, 1), (6.56, 7.02, 1), (7.36, 7.82, 1), (8.08, 8.52, 1), (8.86, 9.32, 1), (10.3, 11, 1), (11.17, 11.95, 1), (12.3, 12.88, 1), (13.15, 13.85, 1))], -20.9, [], ceil=-5, kbps=80)
# ---------- the animals of the valley ----------
def beasts(name, L, lu, lo, fa=.02, fb=.15, low=0): put(name, [fade(early((lambda y: y + low * mid(y, 200, 900))(throat(k, a, b, r, lo, fa, fb)), -30), .004, .02) for k, a, b, r in L], lu, [], ceil=-3, kbps=80)
def donkey(): beasts('donkey', [('bray_a', .08, 9.4, 1), ('bray_b', .02, 9.3, 1), ('bray_c', .4, 9.6, .88)], -10.3, 180, .01, .5)
def goat(): beasts('goat', [('goats', a, b, 1) for a, b in ((.3, 1.42), (3.15, 4.2), (6.44, 7.85), (9.58, 10.55), (16.9, 17.95), (19.7, 20.88), (25.36, 26.72), (28.98, 30.1), (35.88, 37.1), (43, 44.15))], -18.3, 220, low=3)
def sheep(): beasts('sheep', [('ewe_a', 1.08, 2.02, 1), ('ewe_a', 9.02, 9.92, 1), ('ewe_b', .16, 1.72, 1), ('ewe_b', 2.54, 3.44, 1), ('ewe_c', 6, 6.95, 1), ('ewe_c', 30.6, 32.76, 1), ('ewe_c', 38.24, 39.5, 1), ('ewe_d', .01, 1.25, 1)], -16.4, 220)
def cow(): beasts('cow', [('cows', a, b, r) for a, b, r in ((4.3, 5.85, 1), (8.25, 10.15, 1), (10.75, 13.6, 1), (14, 15.32, 1), (8.25, 10.15, .92))], -16.3, 90, .15, .3)
# ---------- hooves, the rider's whistle, leather ----------
def hoof_(name, parts, grit, lu, sec, k, weight, lo=60, up=.3, under=('hoof_trot', 0, 22.6), more=None): tread(name, parts, grit, lu, sec, k, weight, None, lo, up, under, more, apart=.06)
TROT, WALK = ('hoof_trot', 0, 22.6, 14), ('hoof_walk', 0, 8.7, 12)
def hoof(): hoof_('hoof', [WALK], ('soil', 1, 24), -18.1, .26, .25, 0)
def hoof_dirt(): hoof_('hoof_dirt', [TROT], ('soil', 24, 38.6), -16.1, .28, .5, 0)
def hoof_grass(): hoof_('hoof_grass', [('hoof_mud', 0, 11, 12)], ('grass_boots', .9, 69), -18, .3, .5, .5, 90, 0)
def hoof_gravel(): hoof_('hoof_gravel', [TROT], ('gravel_stones', .2, 38), -17.6, .3, .9, 0)
def hoof_hard(): hoof_('hoof_hard', [('hoof_road', 18.1, 24.2, 5), ('hoof_road', 8.4, 15.2, 7)], ('soil', 24, 38.6), -16.1, .24, .08, .6, 300, 0)
def hoof_water(): hoof_('hoof_water', [('stomps', 0, 19.9, 12)], ('splash_walk', .5, 8.6), -19.9, .42, .4, 1, 90, 0, more=(200, 2000, 1.2))
def hoof_wood(): hoof_('hoof_wood', [('wood_run', .3, 20, 14)], ('wood_boots', 1, 57), -17.2, .3, .3, 1.2, 60, 0, more=(80, 400, .8))
def horse_call(): beasts('horse_call', [('whistles', a, b, 1) for a, b in ((.9, 2.5), (2.58, 3.5), (3.53, 5.28))], -16.3, 1000, .01, .2)
def saddle(): put('saddle', [stack((0, .5 * throat('creak_b', a, b, 1.15, 150, .06, .25)), (.1, throat('creak_a', c, c + .8, .9, 90, .05, .3))) for a, b, c in ((.15, 1.4, .3), (1.65, 2.8, 2.1), (3.35, 4.35, 4.3), (6.1, 7.2, 7.1), (9.95, 10.6, 8.6), (11.25, 11.95, 9.7))], -21.2, [], ceil=-3, kbps=80)
def gear(): put('gear', swells('creak_a', 0, 14.8, 6, .36, 200) + swells('belt', 14.3, 34, 7, .36, 300), -22.8, [], ceil=-4, kbps=80)


def well_done():
    """One man claps twice, close together: whoever watches the work liked what he saw."""
    H = (2.75, 3.63, 4.47, 5.3, 6.16, 6.98, 7.81, 8.21, 10.3, 14.71, 15.02, 15.67); C = lambda t, g, r: cut('one_claps', t, .2, 200, a=.0008, b=.16, rate=r, g=g)
    put('well_done', [stack((0, C(H[2 * i], .85, .92 + .02 * i)), (.17 + .008 * i, C(H[2 * i + 1], 1, .94 + .02 * i))) for i in range(6)], -15, [], ceil=-2, kbps=96)

# ---------- the yards ----------
def rooster(): beasts('rooster', [('cock_a', 2.1, 4.6, 1)] + [('cock_c', a, b, 1) for a, b in ((10.75, 13.3), (14.66, 17.95), (19.7, 22), (23.84, 27.1), (27.52, 30.8), (31.72, 34.8), (36.6, 39.15), (39.55, 41.95))], -14.5, 380)
def hen(): beasts('hen', [('hens', a, b, 1) for a, b in ((.44, 1.76), (1.8, 3.1), (3.15, 4.5), (4.5, 6.05), (11.04, 12.55), (13.1, 14.6))] + [('hens_b', 4.55, 5.3, 1), ('hens_b', 11.5, 12.4, 1)], -18.3, 350, .008)
def cat(): beasts('cat', [('cat_a', a, b, 1) for a, b in ((.1, 1.42), (1.82, 2.65), (6.2, 7), (12.05, 13.6))] + [('cat_b', a, b, 1) for a, b in ((.05, 1.3), (2.92, 3.85), (5.55, 6.48), (7.05, 8), (8.5, 9), (9.75, 10.55))], -19.1, 200)


USED = dict(well_done=('one_claps',), hoof=('hoof_walk', 'soil'), hoof_dirt=('hoof_trot', 'soil'), hoof_grass=('hoof_mud', 'hoof_trot', 'grass_boots'), hoof_gravel=('hoof_trot', 'gravel_stones'), hoof_hard=('hoof_road', 'hoof_trot', 'soil'), hoof_water=('stomps', 'hoof_trot', 'splash_walk'), hoof_wood=('wood_run', 'hoof_trot', 'wood_boots'), horse_call=('whistles',), saddle=('creak_a', 'creak_b'), gear=('creak_a', 'belt'), rooster=('cock_a', 'cock_c'), hen=('hens', 'hens_b'), cat=('cat_a', 'cat_b'), donkey=('bray_a', 'bray_b', 'bray_c'), goat=('goats',), sheep=('ewe_a', 'ewe_b', 'ewe_c', 'ewe_d'), cow=('cows',), horse=('whinny_a', 'whinny_b'), snort=('snorts_a', 'snorts_b', 'snort_c'), horse_breath=('nostrils',), sack=('bag_drop', 'heavy_cloth'), pickup=('rustle',), sip=('tea',), clap=('one_claps',), land=('jumps', 'land_b', 'land_c', 'soil', 'heavy_cloth'), land_hard=('jumps', 'land_b', 'land_c', 'fall_a', 'fall_b', 'fall_c', 'fall_d', 'gravel_river'), run_rock=('rock_run', 'gravel_walk', 'boots'), run_water=('stomps', 'splash_walk', 'boots'), step_carpet=('carpet_boots', 'boots'), own_step_bags=('carpet_boots', 'boots', 'soil'), own_step_roof=('boots', 'wood_boots', 'soil'), scuff=('soil_shuffle',), step_gravel=('gravel_walk', 'gravel_stones', 'boots', 'soil'), run_gravel=('gravel_river', 'boots', 'soil'), step_rock=('paving', 'boots', 'soil'), step_water=('splash_walk', 'boots'), step_grass=('grass_boots', 'boots', 'soil'), step_wood=('wood_boots', 'boots', 'soil'), step_mud=('mud_deep', 'boots'), step_snow=('snow_walk', 'boots'), wolf_paws=('dirt_jog', 'pads', 'soil'), swing=('swoops', 'shirt', 'gasp'), cloth=('rustle',), cloth_big=('heavy_cloth', 'wild_cloth'), own_hand=('wall', 'slap', 'soil'), heart=('heartbeat',), foe_run=('paving_run', 'soil', 'rustle'), foe_run_soft=('path_run', 'soil', 'concrete_run', 'rustle'), breath_hard=('gasp',), own_haul=('jacket_b', 'heavy_cloth'), foe_step_soft=('dirt_road', 'soil', 'concrete', 'rustle'), own_drop=('jumps', 'land_b', 'land_c', 'paving_run', 'soil'), own_drop_wood=('jumps', 'land_b', 'land_c', 'wood_run', 'soil'), own_drop_soft=('jumps', 'land_b', 'land_c', 'boots', 'soil'), block=('smacks', 'catch', 'grabs'), parry=('slap', 'grabs'), wolf_growl=('tug',), wolf_bark=('bark_a',), wolf_pant=('panting',), dog=('bark_b',), foe_step=('concrete', 'soil', 'rustle'))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('bodies', names, USED, SRC)
