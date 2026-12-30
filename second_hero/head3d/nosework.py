"""Her nose and the line of her face from the side: the wings with their fold, the tip, the root of the lip, the forehead. The front picture stays, because it is painted on afterwards. nosework.py <in folder> <out folder>"""
import bpy, sys; sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']
import linesher, lines, numpy as np, skin, mass, sil; from rounder import rounder; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
I, O = sys.argv[1:3]; H = skin.Head(I + '/body.npz', I + '/face3.npz', 64); p0 = H.p.copy(); r0 = rounder(H); tw = lines.twins(H.raw, H.quads); used = np.unique(H.quads); soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
# her left wing in mm: to her left, forward, up from 1.6 m. The fold lies where the photos have it, the wing stands out before it
WING = {11703: (12.9, 104.0, 4.1), 6973: (15.0, 101.3, 1.4), 7052: (14.3, 102.0, -.5), 7053: (14.6, 101.8, -3.6), 11669: (14.7, 102.1, -6.2), 7057: (13.8, 103.6, -8.3), 7119: (11.6, 106.6, -9.1), 7121: (9.4, 108.6, -9.3), 7120: (7.4, 110.2, -8.8), 7077: (5.4, 112.6, -7.4),
        7051: (14.8, 104.3, -.8), 7102: (15.4, 103.8, -3.2), 11673: (15.3, 104.2, -5.1), 7099: (14.4, 105.9, -6.9), 7101: (15.3, 105.6, -1.5), 11672: (15.1, 106.9, -3.3), 7098: (14.0, 108.2, -5.0), 7080: (12.5, 108.3, -7.2),
        11708: (13.4, 105.6, 1.9), 11709: (13.8, 107.2, .7), 11711: (14.0, 108.4, -.2), 11746: (13.4, 109.9, -1.8), 11710: (12.1, 112.0, -3.4), 7050: (11.0, 109.0, 3.8), 7049: (11.2, 111.0, 2.1), 7100: (10.8, 112.7, .6), 11674: (10.2, 114.3, -.7), 7097: (9.3, 116.3, -2.3),
        7047: (8.8, 115.7, 2.8), 7046: (8.2, 117.3, 1.1), 11668: (7.8, 118.2, -.3), 7045: (7.5, 118.6, -2.1), 7062: (5.3, 120.7, -1.9), 7066: (4.9, 120.0, -3.3), 7070: (4.4, 119.3, -4.5),
        7065: (6.5, 118.2, -4.0), 7044: (7.2, 118.0, -3.4), 7127: (8.8, 116.0, -3.5), 7056: (9.9, 113.6, -4.3), 7081: (10.7, 111.2, -5.2), 7088: (10.6, 109.8, -5.6), 7055: (9.9, 109.5, -5.8), 7095: (8.9, 110.4, -5.7), 7054: (7.8, 111.6, -5.5), 7076: (6.8, 112.9, -5.2), 7073: (5.9, 115.5, -5.0), 7069: (6.1, 114.6, -5.3)}
KEEP = [6939, 7048, 11685, 11753, 6978, 11750, 11690, 11760, 6960, 11860, 6977]
inside = np.setdiff1d(np.array(lines.nostril(H.quads)[0]), lines.RIM); ids, goal = [], []
for i, (x, y, z) in WING.items():
    q = np.array([x, -y, 1600 + z]) / 1000; ids += [i, tw[i]]; goal += [q, q * [-1, 1, 1]]
wing = len(ids); ids += [k for i in KEEP for k in (i, tw[i])]; goal += [r0[k] for i in KEEP for k in (i, tw[i])]
# the middle line, moved forward or back until its outline is the one of the photo
photo = sil.photo(); mid = np.array([i for i in used if abs(r0[i, 0]) < .0036 and r0[i, 1] < -.080 and 1.545 < r0[i, 2] < 1.700]); see = mass.cam(r0, sil.V)
need = np.zeros(720)
def gap(p):
    s = sil.shape(H, p); y = np.array(sorted(photo)); g = np.array([(s[k] - photo[k]) / sil.PX for k in y]); hide = ((y > 366) & (y < 394)) | ((y > 400) & (y < 424)); g[hide] = np.interp(y[hide], y[~hide], g[~hide]); return y, np.convolve(np.pad(g, 3, 'edge'), np.hanning(9)[1:-1] / np.hanning(9).sum(), 'valid')
ids, goal = np.array(ids), np.array(goal); far = np.setdiff1d(used, np.r_[ids, mid]); c = np.array([0, -.105, 1.598]); e = np.array([H.ball[k][0] for k in 'LR'])
calm = (np.abs(r0[far, 0]) > .021) | (r0[far, 1] > -.070) | (r0[far, 2] < 1.538); calm |= (np.linalg.norm(r0[far][:, None] - e, axis=-1).min(1) < .0275); rest = far[calm]; near = cKDTree(r0[np.r_[ids, mid]]).query(r0[rest])[0]; rest = rest[near < .05]
p = p0.copy(); want = np.zeros((len(mid), 3))
for turn in range(7):
    y, g = gap(p); print('outline off mm', np.abs(g[y < 700]).mean().round(2), np.abs(g).max().round(2), flush=True)
    row = mass.cam(rounder(H, p), sil.V)[mid, 1]; want[:, 1] -= .8 * np.interp(row, y, g) / 1000 * soft((row - 226) / 24) * soft((700 - row) / 20)   # forward is -y; over the hairline it fades out
    own = ~np.isin(mid, ids); C = np.r_[r0[ids], r0[mid[own]], r0[rest]]; D = np.r_[goal - r0[ids], want[own], np.zeros((len(rest), 3))]; u = np.unique(np.round(C, 5), axis=0, return_index=True)[1]
    if turn == 0: off = np.zeros_like(D)
    f = RBFInterpolator(C[u], (D + off)[u], kernel='linear', neighbors=60); move = np.zeros_like(p0); k = used[(r0[used, 1] < -.055) & (r0[used, 2] > 1.53) & (r0[used, 2] < 1.72)]; move[k] = f(r0[k]); p = p0 + move
    a, b = np.array(lines.RIM), inside
    for rim, cave in ((a, b), (tw[a], tw[b])): d, k = cKDTree(p0[rim]).query(p0[cave], 4); w = 1 / (d + 2e-4); w /= w.sum(1, keepdims=True); p[cave] = p0[cave] + ((p[rim] - p0[rim])[k] * w[..., None]).sum(1) + np.c_[0 * d[:, :2], np.minimum(d[:, 0] * .5, .0015)]
    n = len(ids) + own.sum(); at = np.r_[ids, mid[own]]; off[:n] += .7 * (D[:n] - (rounder(H, p)[at] - r0[at]))
y, g = gap(p); r = rounder(H, p); print('at the end', np.abs(g).mean().round(2), 'wings off mm', (np.linalg.norm(r[ids[:wing]] - goal[:wing], axis=1).mean() * 1000).round(2), 'moved most mm', (np.linalg.norm(p - p0, axis=1).max() * 1000).round(1))
z = dict(np.load(I + '/body.npz')); q = z['points']; z['points'] = np.c_[p[:, 0], p[:, 2], -p[:, 1]].astype(q.dtype); np.savez(O + '/body.npz', **z)
