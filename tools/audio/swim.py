"""A swimmer's strokes and his jump into the water.
Usage: python swim.py <folder for the recordings> [names]. Tools and rules: field.py, bodies.py."""
from bodies import *
SRC.update(json.load(open(HERE + '/swim_sources.json')))


def swim(): put('swim', [bright(y, 2500, .5) for y in swells('swimmer', 2.0, 41.5, 7, .95, lo=110, apart=.5, deep=.6, before=.22)], -21, ['swimmer'], ceil=-3)


def plunge():
    x = flt(load(get('jumps'), 1), 'high', 45); T = []
    for a in (.03, 5.24, 9.72): T.append(peak(fade(x[n(a):n(a + 2.3)], .01, 1.5)))
    put('plunge', T, -15, ['jumps'], ceil=-1.5)


if __name__ == '__main__':
    names = MINE or ['swim', 'plunge']; U = dict(swim=['swimmer'], plunge=['jumps'])
    for q in names: globals()[q]()
    finish('swim', names, U, SRC, {})
