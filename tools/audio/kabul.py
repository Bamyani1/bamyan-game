"""Sounds of Kabul: streets, bazaar, generators, birds. Usage: python kabul.py <folder for the recordings> [names]. Missing recordings are fetched (kabul_sources.json)."""
import sys
_mine = sys.argv[2:]; sys.argv = sys.argv[:2]
import places
from places import *
SRC.update(json.load(open(HERE + '/kabul_sources.json')))


def wide_of(k, a, b, sec, lo=120, hi=18000):
    """Two stretches of a recording with one channel, one in each ear."""
    return ears(even(span(k, a, sec, lo, hi), .4, .3), even(span(k, b, sec, lo, hi), .4, .3))


def joined(k, T, lo=120, hi=18000, xf=1.2):
    """Stretches of a recording one after the other, without what lies between them."""
    y = None; w = np.linspace(0, np.pi / 2, n(xf))[:, None]
    for a, b in T:
        x = even(span(k, a, b - a, lo, hi), .4, .3); y = x if y is None else np.concatenate([y[:-n(xf)], y[-n(xf):] * np.cos(w) + x[:n(xf)] * np.sin(w), x[n(xf):]])
    return y


def both(a, b): m = min(len(a), len(b)); return ears(a[:m], b[:m])


# ---------- beds ----------
def k_traffic(): bed('k_traffic', 28, -25, [(even(span('karachi', 146, 32, 110), .5, .4), 0), (even(span('delhi', 42, 32, 130), .4, .5)[:, ::-1], -3)], xf=4, calm=.35)
def k_jam():
    """A junction where everybody wants through at once: lorries, three-wheelers, horns on horns."""
    bed('k_jam', 28, -24, [(even(span('india', 55, 32, 70), .5, .4), 0), (even(span('nepal', 0, 32, 300, 6000), .4, .3), -7)], xf=4, calm=.3)
def k_city():
    """The city from a roof: a hum, and horns that are far away."""
    bed('k_city', 28, -28, [(span('roof_tehran', 142, 33, 70, 6000), 0), (span('jaipur', 2, 33, 260, 4500), -5), (even(span('allahabad', 150, 33, 200, 1100), .6, .6), -6)], xf=4, calm=.4, kbps=80)
def k_night(): bed('k_night', 28, -30, [(span('roof_tehran', 232, 33, 60, 5000), 0), (even(span('tbilisi', 160, 33, 90, 5000), 1, .3), -4)], xf=4, calm=.6, kbps=80)
def k_bazaar():
    """The street before the great bazaar of Tehran, between the calls of its taxi touts, another minute of it in each ear; a market hall in Karachi with it."""
    bed('k_bazaar', 28, -26, [(both(joined('khordad', [(47, 57.2), (59.6, 66), (82, 92), (94.2, 100.3), (107, 111.9)]), joined('khordad', [(114.4, 131), (1, 20)])), 0), (even(span('empress', 82, 33, 160), .4, .4), -1)], xf=4, calm=.35)
def k_lane():
    """A roofed lane: handcarts, steps, voices under a vault."""
    bed('k_lane', 25, -26, [(wide_of('wagons', 2, 32, 29.5), 0), (even(span('inside', 4, 29.5, 160, 7000), .3, .5), -7)], xf=4, calm=.35)
def k_kids(): bed('k_kids', 26, -26, [(even(even(span('kids_hill', 169.7, 30.5, 350, 7000), .25, .5), .8, .4), 0)], xf=4, calm=.4, kbps=80)


# ---------- from one spot ----------
def k_gen():
    """The small petrol generator of a shop, bright, since it is mostly heard across a street."""
    x = span('gen_genset', 2, 28.5, 110); bed('k_gen', 24, -25, [(x + 1.6 * flt(x, 'high', 1100), 0)], xf=4, spot=True)
def k_gen_big(): bed('k_gen_big', 20, -26, [(span('gen_big', 3, 24.5, 35), 0)], xf=4, spot=True)
def k_loft(): bed('k_loft', 24, -27, [(even(span('loft', 74, 28.5, 170), .3, .4), 0)], xf=4, spot=True)
def k_cage(): bed('k_cage', 26, -26, [(even(span('finches', 23, 30.5, 700), .3, .4), 0), (even(span('canary', 3, 30.5, 900), .3, .3), -3)], xf=4, spot=True)
def k_anvil():
    """Smiths at a bare anvil that rings: heavy blows with light ones between them, no two rows alike; the weight comes from a hammer on iron."""
    A = [blow('anvil_a', t, 1.1, 250, 16000, tail=.7) for t in (.21, 2.38, 4.16, 5.73, 10.49, 12.15, 13.76, 15.43, 16.99, 18.67)]; W = [blow('nail_a', t, .35, 90, 2600, tail=.15) for t in (.28, .98, 1.58, 2.15, 2.7, 3.25)]; A = [stack((0, .6 * a / np.abs(a).max()), (0, 1.1 * W[i % 6] / np.abs(W[i % 6]).max())) for i, a in enumerate(A)]; R = np.random.default_rng(7); T = []
    for i in range(8):
        t, o = 0, []
        for k in range(5 + i % 3): o.append((t, A[(3 * i + 2 * k) % 10] * (1 if k % 2 == 0 else .45) * R.uniform(.8, 1))); t += (.5 + .05 * (i % 4)) * R.uniform(.72, 1.25) + (R.uniform(.5, .9) if R.random() < .22 else 0)
        T.append(fade(stack(*o), .001, .4))
    put('k_anvil', T, -15, [], ceil=-3, kbps=80)
def k_forge():
    """A coal fire that roars whenever the bellows breathe into it."""
    fire = joined('coals', [(.3, 11.5), (.6, 11.7), (.4, 11.6)], 350, 9000)[:n(28)]; air = np.concatenate([span('bellows', 1, 26, 140, 6000), np.zeros((n(2), 2))]); g = np.abs(air).mean(1); k = n(.25); g = np.convolve(g, np.ones(k) / k, 'same'); g = .35 + .65 * np.clip(g / np.percentile(g, 92), 0, 1.2)
    m = min(len(fire), len(air)); bed('k_forge', 20, -25, [(fire[:m] * g[:m, None], -8), (air[:m], 0), (even(span('stove_open', 60, 28, 200), .03, .5)[:m], 0)], xf=4, spot=True)
def k_file():
    """A rasp on iron, some strokes at a time."""
    put('k_file', [fade(band(load(get('filing'), 1, t, t + d), 300, 14000), .03, .3) for t, d in ((2, 2.1), (6.4, 1.6), (11, 2.6), (16.2, 1.8), (21.5, 2.3), (30.8, 2))], -18, [], ceil=-3, kbps=72)
def k_works():
    """A main road mended at night: a roller goes to and fro and beeps when it backs, a pneumatic hammer now and then."""
    h = span('jackhammer', 40, 28, 90, 6000); g = np.interp(np.arange(len(h)) / SR, [0, 3, 3.2, 9, 9.3, 17, 17.2, 21, 21.3, 28], [0, 0, 1, 1, 0, 0, 1, 1, 0, 0]); h = np.concatenate([h * g[:, None], np.zeros((n(4), 2))])
    x = span('roller', 20, 32, 60, 7000)
    for f in (1355.8, 2711.6): x = flt(x, 'bandstop', (f - 60, f + 60), 3)
    bed('k_works', 28, -24, [(x, 0), (h, -5)], xf=4, spot=True)
def k_ice():
    """The tune of an ice cream cart, out of its small horn; then it waits a little."""
    x = flt(flt(span('elise', .15, 13.4, 480, 4800).mean(1), 'high', 480), 'low', 4800); x = np.tanh(2.2 * x / np.abs(x).max()); x = fade(x, .01, .4)
    save('k_ice', level(np.concatenate([x, np.zeros(n(3.6))]), -24, -3), loop=True, kbps=64)


# ---------- single sounds ----------
def k_horn():
    """Horns of small cars, motorbikes and three-wheelers, single and in a row."""
    T = [('horn_rickshaw', 12.86, 1.0), ('horn_rickshaw', 24.86, 1.0), ('horn_rickshaw', 41.76, 1.9), ('horn_rickshaw', 67.06, 1.3)]; B = [('horn_moped', t, d) for t, d in ((.46, .56), (2.52, .48), (3.72, .5))] + [('horn_bike', t, d) for t, d in ((.94, .3), (1.34, .36), (2.6, .7))] + [('horn_small', t, d) for t, d in ((0, .2), (2, .16), (3.88, .36))] + [('horns_cars', t, d) for t, d in ((.2, 1.1), (2.54, .8), (5.5, .44), (7.1, .44))] + [('horn_fabia', .3, .32)] + [('horns_street', t, d) for t, d in ((4.24, .3), (20.28, .62), (33.6, .84), (51.7, 1.3), (54.18, .8))]
    P = [fade(band(load(get(k), 1, max(0, t), t + d), 260 if k == 'horn_rickshaw' else 180, 9000), .004, .05) for k, t, d in T + B]; P = [p / np.abs(p).max() for p in P]
    P += [stack((0, P[17]), (.42, P[17])), stack((0, P[16]), (.55, P[15]))]; P += [stack((0, P[4]), (.7, P[5])), stack((0, P[8]), (.42, P[8])), stack((0, P[11]), (.3, P[11]), (.62, P[12]))]; put('k_horn', P, -15, [], ceil=-3, kbps=72)
def k_horn_bus(): put('k_horn_bus', [fade(band(load(get('horn_bus'), 1, t, t + d), 240, 7000), .01, .08) for t, d in ((3.18, 2.66), (2.18, .76), (11.36, .78))], -15, [], ceil=-3, kbps=72)
def k_shutter(): blows('k_shutter', [('steel_down', t, d) for t, d in ((1.3, 2.4), (5.75, 1.5), (9.8, 2.2), (13.4, 1.5), (15.5, 1.4))] + [('steel_up', .96, 1.4)], -15, lo=90, tail=.3, look=.4)


def k_myna(): voices('k_myna', [('myna_a', .32, 1.88), ('myna_a', 1.12, .78), ('myna_a', 2.64, .5), ('myna_b', 2.38, 1.04), ('myna_b', 3.3, 1.24), ('myna_c', .48, 1.52), ('myna_d', 37.64, 2.42), ('myna_d', 40.56, 1.94), ('myna_d', 49.04, 1.68)], -18, 700, 12000)
def k_dove(): voices('k_dove', [('ldove_a', t, d) for t, d in ((.56, 1.12), (2.68, 1.3), (4.86, 1.34), (9.28, 1.3), (11.44, 1.3))] + [('ldove_b', t, d) for t, d in ((.3, 1.14), (2.72, 1.14), (5.12, 1.2), (7.82, 1.18))], -20, 300, 5000, clean=.8, tail=.2)
def k_hawk(): voices('k_hawk', [('hawk_a', .62, 1.46), ('hawk_a', 2.88, .85), ('hawk_b', .52, 2.1)], -19, 1200, 10000, tail=.25)
def k_whistle(): voices('k_whistle', [('lips', t, d) for t, d in ((.36, .98), (3.22, .58), (5.18, 1.06), (8.76, .46), (11.26, 1.08))], -17, 700, 9000, clean=0, tail=.2)


places.USED = USED = dict(k_traffic=('karachi', 'delhi'), k_city=('roof_tehran', 'jaipur', 'allahabad'), k_night=('roof_tehran', 'tbilisi'), k_bazaar=('khordad', 'empress'), k_lane=('wagons', 'inside'), k_kids=('kids_hill',), k_gen=('gen_genset',), k_gen_big=('gen_big',), k_loft=('loft',),
                          k_cage=('finches', 'canary'), k_ice=('elise',), k_works=('roller', 'jackhammer'), k_forge=('coals', 'bellows', 'stove_open'), k_file=('filing',), k_anvil=('anvil_a', 'nail_a'), k_jam=('india', 'nepal'), k_horn=('horn_rickshaw', 'horn_moped', 'horn_bike', 'horn_small', 'horns_cars', 'horn_fabia', 'horns_street'), k_horn_bus=('horn_bus',), k_shutter=('steel_down', 'steel_up'),
                          k_myna=('myna_a', 'myna_b', 'myna_c', 'myna_d'), k_dove=('ldove_a', 'ldove_b'), k_hawk=('hawk_a', 'hawk_b'), k_whistle=('lips',))
if __name__ == '__main__':
    names = _mine or list(USED)
    for q in names: globals()[q]()
    finish('kabul', names, USED, SRC)
