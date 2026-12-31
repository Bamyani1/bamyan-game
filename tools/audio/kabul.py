"""Sounds of Kabul: streets, bazaar, sellers, generators, birds. Usage: python kabul.py <folder for the recordings> [names]. Missing recordings are fetched (kabul_sources.json)."""
import sys
_mine = sys.argv[2:]; sys.argv = sys.argv[:2]
import places
from places import *
SRC.update(json.load(open(HERE + '/kabul_sources.json')))


def wide_of(k, a, b, sec, lo=120, hi=18000):
    """Two stretches of a recording with one channel, one in each ear."""
    return ears(even(span(k, a, sec, lo, hi), .4, .3), even(span(k, b, sec, lo, hi), .4, .3))


# ---------- beds ----------
def k_traffic(): bed('k_traffic', 28, -25, [(even(span('karachi', 118, 32, 110), .5, .4), 0), (even(span('delhi', 2, 32, 130), .4, .5)[:, ::-1], -3)], xf=4, calm=.35)
def k_city():
    """The city from a roof: a hum, and horns that are far away."""
    bed('k_city', 28, -30, [(span('roof_tehran', 142, 33, 70, 6000), 0), (span('jaipur', 2, 33, 260, 4500), -5), (even(span('allahabad', 150, 33, 200, 1100), .6, .6), -6)], xf=4, calm=.4, kbps=80)
def k_night(): bed('k_night', 28, -33, [(span('roof_tehran', 232, 33, 60, 5000), 0), (even(span('tbilisi', 160, 33, 90, 5000), 1, .3), -4)], xf=4, kbps=80)
def k_bazaar():
    """The street before the great bazaar of Tehran, another minute of it in each ear, and a market hall in Karachi behind it."""
    bed('k_bazaar', 28, -26, [(wide_of('khordad', 78, 41, 33), 0), (even(span('empress', 58, 33, 160), .4, .4), -4)], xf=4, calm=.35)
def k_lane():
    """A roofed lane: handcarts, steps, voices under a vault."""
    bed('k_lane', 25, -26, [(wide_of('wagons', 2, 32, 29.5), 0), (even(span('inside', 4, 29.5, 160, 7000), .3, .5), -7)], xf=4, calm=.35)
def k_kids(): bed('k_kids', 26, -29, [(even(span('kids_hill', 92, 30.5, 350, 9000), .8, .35), 0)], xf=4, kbps=80)


# ---------- from one spot ----------
def k_gen(): bed('k_gen', 24, -25, [(span('gen_small', 1, 28.5, 60), 0)], xf=4, spot=True)
def k_gen_big(): bed('k_gen_big', 20, -26, [(span('gen_big', 3, 24.5, 35), 0)], xf=4, spot=True)
def k_loft(): bed('k_loft', 24, -27, [(even(span('loft', 74, 28.5, 170), .3, .4), 0)], xf=4, spot=True)
def k_cage(): bed('k_cage', 26, -26, [(even(span('finches', 23, 30.5, 700), .3, .4), 0), (even(span('canary', 3, 30.5, 900), .3, .3), -3)], xf=4, spot=True)
def k_smiths(): bed('k_smiths', 13, -24, [(span('street_smiths', 195.5, 15.3, 140), 0)], xf=2, spot=True)
def k_ice():
    """The tune of an ice cream cart, out of its small horn; then it waits a little."""
    x = flt(flt(span('elise', .15, 13.4, 480, 4800).mean(1), 'high', 480), 'low', 4800); x = np.tanh(2.2 * x / np.abs(x).max()); x = fade(x, .01, .4)
    save('k_ice', level(np.concatenate([x, np.zeros(n(3.6))]), -24, -3), loop=True, kbps=64)


# ---------- single sounds ----------
def k_horn():
    """Horns of small cars, motorbikes and three-wheelers, single and in a row."""
    T = [('horn_rickshaw', 12.86, 1.0), ('horn_rickshaw', 24.86, 1.0), ('horn_rickshaw', 41.76, 1.9), ('horn_rickshaw', 67.06, 1.3)]; B = [('horn_moped', t, d) for t, d in ((.46, .56), (2.52, .48), (3.72, .5))] + [('horn_bike', t, d) for t, d in ((.94, .3), (1.34, .36), (2.6, .7))] + [('horn_small', t, d) for t, d in ((0, .2), (2, .16), (3.88, .36))]
    P = [fade(band(load(get(k), 1, max(0, t), t + d), 260 if k == 'horn_rickshaw' else 180, 9000), .004, .05) for k, t, d in T + B]; P = [p / np.abs(p).max() for p in P]
    P += [stack((0, P[4]), (.7, P[5])), stack((0, P[8]), (.42, P[8])), stack((0, P[11]), (.3, P[11]), (.62, P[12]))]; put('k_horn', P, -15, [], ceil=-3, kbps=72)
def k_horn_bus(): put('k_horn_bus', [fade(band(load(get('horn_bus'), 1, t, t + d), 240, 7000), .01, .08) for t, d in ((3.18, 2.66), (2.18, .76), (11.36, .78))], -15, [], ceil=-3, kbps=72)
def cries(name, T, lo, hi, lu, tail=.25, kbps=72): put(name, [fade(band(load(get(k), 1, max(0, t - .06), t + d + .1), lo, hi), .06, tail) for k, t, d in T], lu, [], ceil=-3, kbps=kbps)
def k_seller(): cries('k_seller', [('rasht', t, d) for t, d in ((4.31, 2.32), (17.9, 2.66), (30.62, 2.78), (43.13, 1.62))] + [('khordad', t, d) for t, d in ((32.39, 2.62), (43.7, 2.15), (66.42, 3.29), (79.56, 2.23), (100.55, 2.59))], 220, 8000, -17)
def k_speaker():
    """A man with a loudspeaker on his cart goes through the lanes and buys old things."""
    T = [gate(band(load(get('scrap'), 1, t - .4, t + d + .3), 380, 4200), 1, .05) for t, d in ((8.44, 7.18), (36.92, 5.27), (52.12, 6.49))]; put('k_speaker', [fade(np.tanh(2 * x / np.abs(x).max()), .1, .4) for x in T], -18, [], ceil=-3, kbps=64)
def k_shutter(): blows('k_shutter', [('steel_down', t, d) for t, d in ((1.3, 2.4), (5.75, 1.5), (9.8, 2.2), (13.4, 1.5), (15.5, 1.4))] + [('steel_up', .96, 1.4)], -15, lo=90, tail=.3, look=.4)


def k_myna(): voices('k_myna', [('myna_a', .32, 1.88), ('myna_a', 1.12, .78), ('myna_a', 2.64, .5), ('myna_b', 2.38, 1.04), ('myna_b', 3.3, 1.24), ('myna_c', .48, 1.52), ('myna_d', 37.64, 2.42), ('myna_d', 40.56, 1.94), ('myna_d', 49.04, 1.68)], -18, 700, 12000)
def k_dove(): voices('k_dove', [('ldove_a', t, d) for t, d in ((.56, 1.12), (2.68, 1.3), (4.86, 1.34), (9.28, 1.3), (11.44, 1.3))] + [('ldove_b', t, d) for t, d in ((.3, 1.14), (2.72, 1.14), (5.12, 1.2), (7.82, 1.18))], -20, 300, 5000, clean=.8, tail=.2)
def k_hawk(): voices('k_hawk', [('hawk_a', .62, 1.46), ('hawk_a', 2.88, .85), ('hawk_b', .52, 2.1)], -19, 1200, 10000, tail=.25)
def k_whistle(): voices('k_whistle', [('lips', t, d) for t, d in ((.36, .98), (3.22, .58), (5.18, 1.06), (8.76, .46), (11.26, 1.08))], -17, 700, 9000, clean=0, tail=.2)


places.USED = USED = dict(k_traffic=('karachi', 'delhi'), k_city=('roof_tehran', 'jaipur', 'allahabad'), k_night=('roof_tehran', 'tbilisi'), k_bazaar=('khordad', 'empress'), k_lane=('wagons', 'inside'), k_kids=('kids_hill',), k_gen=('gen_small',), k_gen_big=('gen_big',), k_loft=('loft',),
                          k_cage=('finches', 'canary'), k_smiths=('street_smiths',), k_ice=('elise',), k_horn=('horn_rickshaw', 'horn_moped', 'horn_bike', 'horn_small'), k_horn_bus=('horn_bus',), k_seller=('rasht', 'khordad'), k_speaker=('scrap',), k_shutter=('steel_down', 'steel_up'),
                          k_myna=('myna_a', 'myna_b', 'myna_c', 'myna_d'), k_dove=('ldove_a', 'ldove_b'), k_hawk=('hawk_a', 'hawk_b'), k_whistle=('lips',))
if __name__ == '__main__':
    names = _mine or list(USED)
    for q in names: globals()[q]()
    finish('kabul', names, USED, SRC)
