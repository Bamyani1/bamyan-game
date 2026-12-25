"""What the simulation made of a dress goes back into it: the large folds into the points, the small ones into a normal picture, the shade between them into the colour.
fold.py <name> <body.json from take.mjs> <new.json> <size>; before it: pose.mjs, prep.py, pin.py, sim.py. shade.py then needs <name>_posed.npz, which is written here; run once more with the word 'shade' to use its result."""
import os, sys; WORK = os.environ['WORK']; H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, H + '/../cloth']
from mesh import *; from base import load as posed; from scipy.spatial import cKDTree; from scipy.ndimage import gaussian_filter as G
name, src, out, size = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]); W = f'{WORK}/sew/'; o = posed(W + name + '.json'); b = o[[k for k in o if k.endswith('_body')][0]]; Z = np.load(W + name + '_prep.npz'); P = b['p'].copy(); T = b['ix']; n = len(P); cl = b['bd'][:, 3].round().astype(int); on = np.isin(cl, (0, 3))
def normals(v, f, m=None): N = np.zeros((m or len(v), 3)); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(N, f[:, k], c) for k in range(3)]; return unit(N)
class Flat:  # for raster(): corners that share no points
    def __init__(s, uv, f): s.uv = uv.reshape(-1, 2); s.ix = np.arange(len(f) * 3).reshape(-1, 3)
high = np.zeros((size, size, 3), np.float32); has = np.zeros((size, size), bool); sims = {}
for part in ('trouser', 'shirt'):
    s = np.load(W + f'{name}_{part}_sim.npz'); v, f, R = s['v'], s['f'], s['rest']; k = np.zeros(len(R))
    if part == 'shirt':  # neck and armpits stay where they were
        k = sm(R[:, 1].max() - .07, R[:, 1].max() - .02, R[:, 1])
        for side in 'LR': a = o['J'][f'Bip01_{side}_UpperArm']; c = a + [-.03 * np.sign(a[0]), -.10, .03]; k = np.maximum(k, .9 * sm(.12, .05, np.linalg.norm(R - c, axis=1)))
    v = v * (1 - k[:, None]) + R * k[:, None]; back = Z[part + '_back']; use = back >= 0; q = P[use]; d = v[back[use]] - q; dd, ii = cKDTree(q).query(q, k=60); w = np.exp(-.5 * (dd / .010) ** 2); P[use] = q + (d[ii] * w[..., None]).sum(1) / w.sum(1)[:, None]
    F = Flat(s['uv'].reshape(-1, 3, 2), f); c, m = raster(F, normals(v, f)[f].reshape(-1, 3), size); high[m] = c[m]; has |= m; sims[part] = (v, f)
u, inv = np.unique(np.round(b['p'], 4), axis=0, return_inverse=True); inv = inv.ravel(); N = np.zeros((n, 3))
for c in (0, 3): f = T[(cl[T] == c).all(1)]; vv = np.zeros((len(u), 3)); vv[inv[f.ravel()]] = P[f.ravel()]; q = cl == c; N[q] = normals(vv, inv[f], len(u))[inv[q]]
f = T[on[T].all(1)]; p0, p1, p2 = (P[f[:, k]] for k in range(3)); a0, a1, a2 = (b['uv'][f[:, k]] for k in range(3)); d1, d2 = a1 - a0, a2 - a0; g = np.cross(p1 - p0, p2 - p0); A = np.maximum((g * g).sum(1, keepdims=True), 1e-18); w1, w2 = np.cross(p2 - p0, g) / A, np.cross(g, p1 - p0) / A; gu, gv = (d1[:, k:k + 1] * w1 + d2[:, k:k + 1] * w2 for k in (0, 1))
F, m = raster(Flat(b['uv'][f], f), np.concatenate([np.repeat(gu[:, None], 3, 1), np.repeat(gv[:, None], 3, 1), N[f]], 2).reshape(-1, 9), size); m &= has; nl = unit(F[m][:, 6:]); t, e = (F[m][:, k:k + 3] for k in (0, 3)); t = t - (t * nl).sum(1, keepdims=True) * nl; e = e - (e * nl).sum(1, keepdims=True) * nl; sc = 1 / np.sqrt(np.maximum((t * t).sum(1), (e * e).sum(1)))[:, None]
r = np.linalg.solve(np.stack([t * sc, -e * sc, nl], -1) + np.eye(3) * 1e-6, high[m][..., None])[..., 0]; sl = np.zeros((size, size, 2), np.float32); sl[m] = np.clip(r[:, :2] / np.maximum(r[:, 2:], .3), -1.1, 1.1); sl, dist = spread(sl, m); sl = np.dstack([G(sl[..., k], size / 1024 * .8) for k in (0, 1)]) * (dist < 8)[..., None]
save(W + f'{name}_n.webp', np.dstack([unit(np.dstack([sl, np.ones((size, size))]))]) * .5 + .5, 90); np.save(W + f'{name}_mask.npy', dist < 8); print('covered', m.mean().round(3), 'slope', np.abs(sl[m]).mean().round(3), 'moved', np.linalg.norm(P - b['p'], axis=1)[on].mean().round(4))
np.savez(W + f'{name}_posed.npz', P=P, T=T, uv=b['uv'], on=on, **{k + '_v': v[0] for k, v in sims.items()}, **{k + '_f': v[1] for k, v in sims.items()})
I = np.linalg.inv(b['S']); q = np.einsum('vij,vj->vi', I[:, :3, :3], P) + I[:, :3, 3]; nb = unit(np.einsum('vji,vj->vi', b['S'][:, :3, :3], N)); old = np.einsum('vij,vj->vi', I[:, :3, :3], b['p']) + I[:, :3, 3]
B = Body(src); p = B.parts['body']; _, j = cKDTree(np.c_[b['uv'] * 9, b['pos'] / np.ptp(b['pos'], 0)]).query(np.c_[p.uv * 9, p.pos * 0 + (p.pos - p.pos.min(0)) / np.ptp(p.pos, 0) + (b['pos'] / np.ptp(b['pos'], 0)).min(0)]); print('match', np.abs(b['uv'][j] - p.uv).max()); step = b['pos'].copy(); scale = np.ptp(p.pos, 0) / np.ptp(b['pos'], 0); print('scale', scale.round(4))
use = on[j]; p.pos[use] += ((q - old)[j] * scale)[use]; keep = p.nor.copy(); p.smooth(); p.nor[~use] = keep[~use]; p.more['like'] = 'c_dress2_body'; write(out, [p])
