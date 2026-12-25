"""the light body that is drawn far away and throws the shadow nearby gets the same folds: far.py <before.json> <after.json> <light.json> <mesh> <out.json>, all from open.mjs"""
import sys, json, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from scipy.ndimage import distance_transform_edt as E
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'put.py')).read(); exec(src[src.index('def raster'):src.index('ND=np')])
part = sys.argv[4]; S = 1024
def get(p):
    D = json.load(open(p)); L = [l for l in D['L'] if l['mat'].split('.')[0].endswith(part)][0]; return np.array(D['M']), *[np.array(L[k]).reshape(-1, n) for k, n in (('pos', 3), ('nor', 3), ('uv', 2), ('ix', 3))]
_, a, _, ua, T = get(sys.argv[1]); _, b, nb, ub, Tb = get(sys.argv[2]); M, v, n0, uv, t = get(sys.argv[3]); assert len(a) == len(b) and np.array_equal(T, Tb)
mv = np.zeros((S, S, 6), np.float32); mk = np.zeros((S, S), bool); raster(ub[T] * S, np.c_[b - a, nb][T], mv, mk); d, ni = E(~mk, return_indices=True); mv = mv[ni[0], ni[1]]; i = np.clip((uv * S).astype(int), 0, S - 1); m = mv[i[:, 1], i[:, 0]]; on = (d[i[:, 1], i[:, 0]] < 6) & (np.linalg.norm(m[:, :3], axis=1) > 1e-4)
_, inv = np.unique(np.round(v, 4), axis=0, return_inverse=True); inv = inv.ravel(); c = np.maximum(1, np.bincount(inv[on], minlength=inv.max() + 1)); m = np.stack([np.bincount(inv[on], m[on, k], inv.max() + 1) / c for k in range(6)], -1)[inv]; on = np.bincount(inv[on], minlength=inv.max() + 1)[inv] > 0
new = v + m[:, :3]; nn = m[:, 3:] / np.maximum(1e-6, np.linalg.norm(m[:, 3:], axis=1, keepdims=True)); print(part, 'points', on.sum(), 'of', len(v), 'agree', np.median((nn * n0)[on].sum(1)).round(3), 'moved', np.linalg.norm(m[on, :3], axis=1).mean().round(4))
json.dump(dict(on=np.where(on)[0].tolist(), pos=((new - M[12:15]) / M[[0, 5, 10]])[on].round(6).ravel().tolist(), nor=nn[on].round(4).ravel().tolist()), open(sys.argv[5], 'w'))
