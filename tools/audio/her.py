"""The voice of Laila while she is played: breath, effort and pain, for each sound of Arman's own voice one with `her_` before its name.
Usage: python her.py <folder for the recordings> [names]. Tools and rules: field.py."""
from field import *
SRC.update(json.load(open(HERE + '/her_sources.json')))


def airs(name, k, T, lu, lo=90, end=.12):
    """Breaths without voice, each with its own beginning and end."""
    out = []
    for t, d in T: s = max(0, t - .3); x = gate(flt(load(get(k), 1, s, t + d + .3), 'high', lo), 1.1, .06); out.append(fade(x[n(max(0, t - .02 - s)):n(t + d - s)], .02, end))
    put(name, out, lu, [], ceil=-3, kbps=80)


def her_breath(): airs('her_breath', 'her_run', [(t, .34) for t in (.14, .8, 1.57, 2.2, 2.9, 3.6, 4.92, 5.55, 6.33)] + [(8.1, .42)], -26.2, 150)
def her_breath_in(): airs('her_breath_in', 'her_calm', ((.14, .55), (1.47, .45), (2.68, .44), (4.86, .46), (7.34, .48)), -30, 150)
def her_breath_out(): airs('her_breath_out', 'her_run', ((9.27, .55), (10.68, .6), (12.13, .62), (13.8, .7)), -29, 150, .3)
def her_breath_hard(): airs('her_breath_hard', 'her_calm', ((1.49, 1.2), (2.68, 1.02), (4.86, 1.12), (7.34, 1.02), (12.6, 1.3)), -18.1, 120, .16)
def her_grunt(): cries('her_grunt', [('her_efforts', t, d) for t, d in ((5.46, .16), (9.08, .22), (33.4, .2), (45.55, .3), (46.4, .3), (51.54, .42), (54.44, .24), (66.72, .4), (72.13, .36))], -18.5)
def her_hurt(): cries('her_hurt', [('her_blows', t, d) for t, d in ((37.37, .4), (38.92, .32), (43.08, .3), (44.62, .46), (67.1, .38), (68.42, .46), (65.44, .58), (97.62, .34))], -16)


USED = dict(her_breath=('her_run',), her_breath_in=('her_calm',), her_breath_out=('her_run',), her_breath_hard=('her_calm',), her_grunt=('her_efforts',), her_hurt=('her_blows',))
if __name__ == '__main__':
    names = MINE or list(USED)
    for q in names: globals()[q]()
    finish('her', names, USED, SRC)
