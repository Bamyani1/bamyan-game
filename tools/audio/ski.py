"""Skis on snow: gliding, an edge that cuts, a stop that throws the snow up, a push with the poles, a boot that locks in.
Usage: python ski.py <folder for the recordings> [names]. Tools and rules: field.py, bodies.py."""
from bodies import *
from things import chain
SRC.update(json.load(open(HERE + '/ski_sources.json')))


def bits(k, T, lo, win, flat):
    x = flt(load(get(k), 1), 'high', lo); return [(lambda y: y / rms(y, 0, len(y) / SR) * .1)(even(x[n(a):n(b)][:, None], win, flat)[:, 0]) for a, b in T]


def ski_glide(): save('ski_glide', level(chain(bits('down', ((19.1, 21), (28.7, 31.1), (25.2, 27.6), (46.2, 48.2)), 320, .2, .9), .5), -26, -3), loop=True, kbps=80)
def ski_carve(): save('ski_carve', level(chain(bits('down', ((13.9, 15.9), (22.1, 25.3), (9.2, 10.3), (33, 34.3), (5, 6.5)), 180, .25, .8), .35), -22, -2), loop=True, kbps=80)
def ski_stop():
    x = flt(load(get('pass'), 1), 'high', 140); y = flt(load(get('down'), 1), 'high', 140); put('ski_stop', [peak(fade(a[n(t):n(t + s)], .05, s * .6)) for a, t, s in ((x, .38, 1.25), (y, 13.75, 1.2), (y, 32.85, 1.1), (y, 22, 1.2))], -18, [], ceil=-2)
def ski_push(): put('ski_push', swells('strides', .2, 11.4, 5, .62, lo=300, apart=.4, deep=.5, before=.12), -22, [], ceil=-3)
def ski_click(): put('ski_click', [peak(fade(early(flt(load(get('boots'), 1, t, t + .5), 'high', 60)), .001, .3)) for t in (.42, 1.62, 4.32, 7.33)], -17, [], ceil=-1.5)


if __name__ == '__main__':
    U = dict(ski_glide=['down'], ski_carve=['down'], ski_stop=['pass', 'down'], ski_push=['strides'], ski_click=['boots']); names = MINE or list(U)
    for q in names: globals()[q]()
    finish('ski', names, U, SRC, {})
