"""The sounds of Tak Tak: a rifle, its echo in the valley, the enemy's guns, tin, wire and stone. All synthesised. Usage: python taktak.py [name ...]"""
import json, sys
from dsp import *

R = np.random.default_rng
ONLY = set(sys.argv[1:]); DONE = {}


def pack(name, takes, lu, ceil=-1.5, gap=.09):
    ts = [level(filt(np.asarray(x, float), 'high', 32, 1), lu, ceil) for x in takes]; slot = max(len(x) for x in ts) + n(gap); slot = int(np.ceil(slot / 441) * 441); y = np.zeros(slot * len(ts))
    for i, x in enumerate(ts): a = i * slot + n(.045); y[a:a + len(x)] = x[:slot - n(.045)]
    save(name, y, slot=slot / SR, takes=len(ts)); DONE[name] = dict(slot=round(slot / SR, 6), takes=len(ts))


def hiss(g, sec, lo, hi, dec, att=.0004):
    k = n(sec); t = np.arange(k) / SR; return filt(g.standard_normal(k), 'band', [lo, min(hi, 20000)], 1) * np.exp(-t / dec) * np.minimum(1, t / att)


def put(y, x, at, g=1.0):
    i = n(at); k = min(len(x), len(y) - i)
    if k > 0: y[i:i + k] += x[:k] * g


def shot(g, sec, crack, body, low, tail, ring=0.0):
    """Muzzle blast: a steep shock wave, the body of the bang, the air that follows, and the walls of the street."""
    y = np.zeros(n(sec)); t = np.arange(n(.03)) / SR; put(y, (1 - t / .0011) * np.exp(-t / .0011), 0, 3.2); put(y, hiss(g, .06, 1800, 15000, .0045), 0, crack); put(y, hiss(g, .35, 160, 2600, .042), .0006, body); k = n(.5); q = np.arange(k) / SR; put(y, np.sin(2 * np.pi * (46 * q + 62 * .035 * (1 - np.exp(-q / .035)))) * np.exp(-q / .085), 0, low)
    for d, a in ((.021, .5), (.037, .34), (.058, .3), (.083, .2), (.124, .15), (.171, .1)): put(y, hiss(g, .16, 300, 5200 - d * 16000, .02), d * g.uniform(.9, 1.1), a * body)
    k = len(y); q = np.arange(k) / SR; put(y, filt(g.standard_normal(k), 'band', [120, 1500], 1) * np.exp(-q / tail), .012, .16 * body)
    if ring: put(y, modal(.2, [(2650, .09, 1), (3970, .06, .6)], g), .004, ring)
    return fade(np.tanh(y * 1.1), .0002, .12)


def rifle(): pack('rifle', [shot(R(100 + i), 1.25, 1.7, 2.6, 1.9, .26, .05) for i in range(4)], -13, -1)
def shot_grey(): pack('shot_grey', [shot(R(120 + i), 1.0, 1.3, 2.2, 1.0, .2) for i in range(4)], -15, -1.5)
def truck_gun(): pack('truck_gun', [shot(R(140 + i), .5, 1.2, 2.6, 2.6, .09, .1) for i in range(5)], -14, -1.2)


def rifle_far():
    """The same shot rolling between the cliffs a second later."""
    out = []
    for i in range(3):
        g = R(160 + i); y = np.zeros(n(3.4)); b = shot(g, .7, .1, 2, 2.2, .12)
        for d, a, f in ((.34, .5, 1500), (.62, .42, 1100), (.95, .3, 850), (1.35, .22, 650), (1.8, .14, 500), (2.3, .08, 400)): put(y, filt(b, 'low', f * g.uniform(.85, 1.15), 2), d + g.uniform(-.05, .05), a)
        t = np.arange(len(y)) / SR; y += filt(g.standard_normal(len(y)), 'band', [70, 420], 1) * np.minimum(1, t / .3) * np.exp(-t / .75) * .1; out.append(fade(y, .02, .5))
    pack('rifle_far', out, -24)


def click(g, f, d, a=1.0): return modal(.12, [(f, d, a), (f * 1.73, d * .7, a * .6), (f * 2.41, d * .5, a * .35)], g) + .7 * a * np.pad(hiss(g, .02, 1500, 12000, .002), (0, n(.12) - n(.02)))


def bolt():
    out = []
    for i in range(3):
        g = R(180 + i); y = np.zeros(n(.72)); put(y, click(g, 1900, .03), .0, .7); put(y, hiss(g, .12, 900, 6000, .06, .03), .05, .3); put(y, click(g, 1350, .04), .17, 1); put(y, modal(.25, [(4300, .12, 1), (6100, .1, .7), (7900, .07, .4)], g), .26, .16)
        put(y, hiss(g, .1, 900, 6000, .05, .03), .36, .28); put(y, click(g, 1500, .035), .46, .9); put(y, click(g, 1050, .04), .55, 1); out.append(fade(y, .001, .05))
    pack('bolt', out, -22)


def reload():
    out = []
    for i in range(2):
        g = R(190 + i); y = np.zeros(n(2.2)); put(y, click(g, 1500, .035), .06, .8)
        for k in range(5): at = .42 + k * .25 + g.uniform(-.02, .02); put(y, hiss(g, .08, 1100, 7000, .03, .01), at, .35); put(y, click(g, 1750 + 90 * k, .03), at + .07, .7)
        put(y, click(g, 1100, .04), 1.86, 1); out.append(fade(y, .001, .08))
    pack('reload', out, -24)


def dry(): pack('dry', [fade(click(R(200 + i), 2100, .025), .0005, .03) for i in range(2)], -28)


def ricochet():
    out = []
    for i in range(4):
        g = R(210 + i); k = n(.8); t = np.arange(k) / SR; y = np.zeros(k); put(y, hiss(g, .08, 700, 9000, .008), 0, 1.6); f = g.uniform(1500, 2600) * np.exp(-t * g.uniform(1.2, 2.4)); ph = np.cumsum(f * (1 + .03 * np.sin(2 * np.pi * 31 * t))) / SR
        if i != 2: y += np.sin(2 * np.pi * ph) * np.exp(-t / .17) * np.minimum(1, t / .012) * .5 + np.sin(2 * np.pi * ph * 2.02) * np.exp(-t / .1) * .14
        for _ in range(9): put(y, hiss(g, .02, 1500, 8000, .003), g.uniform(.02, .4), g.uniform(.05, .3))
        out.append(fade(y, .0004, .1))
    pack('ricochet', out, -23)


def whizz():
    out = []
    for i in range(4):
        g = R(230 + i); k = n(.34); t = np.arange(k) / SR; c = .09; e = np.exp(-((t - c) / .035) ** 2) + .25 * np.exp(-np.maximum(t - c, 0) / .07) * (t > c); y = filt(g.standard_normal(k), 'band', [1400, 9000], 1) * e; s = np.zeros(k); put(s, hiss(g, .03, 2500, 16000, .0016), c, 3.2); out.append(fade(y + s, .01, .08))
    pack('whizz', out, -23)


def wire_cut():
    out = []
    for i in range(2):
        g = R(240 + i); y = np.zeros(n(1.0)); put(y, hiss(g, .2, 1200, 6000, .09, .06), .1, .22); put(y, click(g, 1700, .03), .42, .8); put(y, click(g, 2500, .02), .47, 1.3); k = n(.5); t = np.arange(k) / SR; put(y, np.sin(2 * np.pi * (240 * t + 60 * np.exp(-t / .05) * .05)) * np.exp(-t / .11) * .5 + np.sin(2 * np.pi * 517 * t) * np.exp(-t / .07) * .3, .475, .8); out.append(fade(y, .002, .15))
    pack('wire_cut', out, -24)


def power(name, up):
    g = R(250 + up); y = np.zeros(n(1.5)); put(y, modal(.4, [(74, .3, 1), (151, .16, .8), (410, .06, .5), (1130, .03, .3)], g), .02, 1.4); put(y, hiss(g, .1, 400, 5000, .012), .02, 1); k = n(1.3); t = np.arange(k) / SR; f = 100 * (np.minimum(1, .4 + t * 1.4) if up else np.exp(-t * 1.3)); ph = np.cumsum(f) / SR; h = sum(np.sin(2 * np.pi * ph * m) / m for m in (1, 2, 3, 5)); put(y, h * (np.minimum(1, t / .2) if up else 1) * np.exp(-t / .45) * .28, .05, 1); pack(name, [fade(y, .001, .3)], -24)
def power_off(): power('power_off', 0)
def power_on(): power('power_on', 1)


def stone():
    out = []
    for i in range(4):
        g = R(260 + i); y = np.zeros(n(.8))
        for at, a in ((0, 1), (g.uniform(.13, .18), .5), (g.uniform(.24, .29), .28), (g.uniform(.33, .37), .15)): put(y, modal(.08, [(g.uniform(900, 1300), .025, 1), (g.uniform(2100, 2900), .015, .8)], g) + np.pad(hiss(g, .03, 700, 7000, .004), (0, n(.08) - n(.03))), at, a)
        put(y, hiss(g, .3, 1500, 7000, .09, .05), .2, .06); out.append(fade(y, .0004, .1))
    pack('stone', out, -22)


def metal_hit():
    out = []
    for i in range(4):
        g = R(280 + i); f = g.uniform(310, 420); y = modal(.7, [(f, .3, 1), (f * 1.58, .24, .8), (f * 2.44, .2, .6), (f * 3.9, .12, .5), (f * 6.3, .07, .4)], g); put(y, hiss(g, .06, 900, 9000, .006), 0, 2.4); out.append(fade(y, .0003, .15))
    pack('metal_hit', out, -19)


def gun_ready():
    g = R(300); y = np.zeros(n(.9)); put(y, hiss(g, .2, 500, 4000, .1, .05), 0, .4); put(y, click(g, 760, .05), .2, 1.4); put(y, click(g, 1080, .05), .48, 1.6); put(y, modal(.3, [(210, .15, 1), (333, .1, .6)], g), .48, .6); pack('gun_ready', [fade(y, .002, .1)], -20)


def tin_blow():
    """The tinsmith's hammer on the wall of a big kettle: heard from one end of the bazaar to the other."""
    out = []
    for i in range(6):
        g = R(310 + i); f = 385 * g.uniform(.985, 1.015); y = modal(1.15, [(f, .55, 1), (f * 1.51, .42, .75), (f * 2.27, .36, .7), (f * 2.96, .3, .5), (f * 4.12, .2, .45), (f * 5.6, .14, .32), (f * 8.3, .08, .22)], g); t = np.arange(len(y)) / SR; y *= 1 + .12 * np.sin(2 * np.pi * 27 * t); put(y, hiss(g, .05, 1200, 12000, .0035), 0, 2.6); put(y, modal(.1, [(165, .06, 1)], g), 0, 1.1); put(y, y[:n(.4)].copy(), .072, .16); out.append(fade(y, .0003, .25))
    pack('tin_blow', out, -17)


def line_ring():
    """The bell of a field telephone: two short turns of the crank."""
    g = R(330); y = np.zeros(n(2.4))
    for b in (0, .95):
        for k in range(15): put(y, modal(.35, [((1240, 1580)[k % 2], .22, 1), ((2510, 3170)[k % 2], .14, .5), ((4020, 5050)[k % 2], .07, .25)], g), b + k * .042, g.uniform(.8, 1))
    pack('line_ring', [fade(y, .001, .3)], -22)


ALL = [rifle, rifle_far, shot_grey, truck_gun, bolt, reload, dry, ricochet, whizz, wire_cut, power_off, power_on, stone, metal_hit, gun_ready, tin_blow, line_ring]
if __name__ == '__main__':
    for f in ALL:
        if not ONLY or f.__name__ in ONLY: f()
    p = OUT + '/manifest.json'; raw = open(p).read(); m = json.loads(raw); m.update(DONE); open(p, 'w').write(json.dumps(m, separators=(',', ':')) if '\n' not in raw.strip() else json.dumps(m, indent=(1 if raw.startswith('{\n ') else None)) + '\n')
