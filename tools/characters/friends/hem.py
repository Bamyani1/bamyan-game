"""The long dress of the street ends at the knee, for somebody who has to run: hem.py <body.json from take.mjs> <new.json> [y of the hem]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mesh import *; from scipy.spatial import cKDTree
B = Body(sys.argv[1]); p = B.parts['body']; END = float(sys.argv[3]) if len(sys.argv) > 3 else .435; TOP = .90
low = B.share(p, ['Hand', 'Finger', 'Foot', 'Toe']); lab = p.charts(); arm = B.share(p, ['Arm', 'Forearm', 'Hand']); cloth = np.zeros(len(lab), bool)
for k in np.unique(lab):
    m = lab == k; q = p.pos[m]; cloth[m] = q[:, 1].max() > .8 and q[:, 1].min() < .26 and q[:, 1].min() > .15 and low[m].mean() < .1  # front, back and the two sides of the slits
y = p.pos[:, 1].copy(); hem = y[cloth].min(); m = cloth & (y < TOP) & (arm < .3); t = (TOP - y[m]) / (TOP - hem); new = p.pos.copy(); new[m, 1] = TOP - (TOP - END) * t
c = np.array([0, 0, -.03]); f = 1 - .16 * t[:, None] ** 1.5; new[m, 0::2] = c[0::2] + (new[m, 0::2] - c[0::2]) * f  # less wide as well
ids = np.where(m)[0]; tree = {k: (lambda s: (s, cKDTree(p.pos[s])))(np.where(cloth & (lab == k))[0]) for k in np.unique(lab[m])}
si, sw = p.si.copy(), p.sw.copy()
for i in ids: s, tr = tree[lab[i]]; j = s[tr.query(new[i] / [f.min() ** .5, 1, f.min() ** .5] + [0, 0, 0])[1]]; si[i], sw[i] = p.si[j], p.sw[j]
p.pos, p.si, p.sw = new, si, sw; p.smooth(); p.name = p.name.replace('c_dress2', 'c_dress3'); print('hem', hem.round(3), '->', new[cloth, 1].min().round(3), m.sum(), 'points'); write(sys.argv[2], [p])
