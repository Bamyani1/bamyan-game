"""Shared by the scripts beside it: parts of a character as arrays, and pictures in the space of a part."""
import json, numpy as np
from PIL import Image
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
KEYS = (('pos', 3), ('nor', 3), ('uv', 2), ('si', 4), ('sw', 4), ('ix', 3))
class Part:
    def __init__(s, name, pos, nor, uv, si, sw, ix, **more): s.name, s.pos, s.nor, s.uv, s.si, s.sw, s.ix, s.more = name, np.asarray(pos, float), np.asarray(nor, float), np.asarray(uv, float), np.asarray(si, int), np.asarray(sw, float), np.asarray(ix, int), more
    def out(s): return dict(name=s.name, **{k: getattr(s, k).round(6).ravel().tolist() for k, _ in KEYS}, **s.more)
    def copy(s, **more): return Part(s.name, s.pos.copy(), s.nor.copy(), s.uv.copy(), s.si.copy(), s.sw.copy(), s.ix.copy(), **{**s.more, **more})
    def weld(s, eps=1e-4): _, i = np.unique(np.round(s.pos / eps).astype(int), axis=0, return_inverse=True); return i.ravel()
    def smooth(s):
        """normals from the faces, the same on both sides of a seam"""
        i = s.weld(); f = i[s.ix]; p = np.zeros((i.max() + 1, 3)); p[i] = s.pos; c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]); n = np.zeros_like(p); [np.add.at(n, f[:, k], c) for k in range(3)]; s.nor = unit(n)[i]; return s
    def keep(s, tri):
        """only these triangles, and the points they need"""
        ix = s.ix[tri]; u, inv = np.unique(ix, return_inverse=True); return Part(s.name, s.pos[u], s.nor[u], s.uv[u], s.si[u], s.sw[u], inv.reshape(-1, 3), **s.more)
    def charts(s):
        """number of the piece of the picture each point belongs to"""
        l = np.arange(len(s.pos))
        while True:
            m = l[s.ix].min(1); n = l.copy(); [np.minimum.at(n, s.ix[:, k], m) for k in range(3)]; n = n[n]
            if (n == l).all(): return l
            l = n
def join(name, parts, **more):
    at = np.cumsum([0] + [len(p.pos) for p in parts]); return Part(name, *[np.concatenate([getattr(p, k) for p in parts]) for k in ('pos', 'nor', 'uv', 'si', 'sw')], np.concatenate([p.ix + a for p, a in zip(parts, at)]), **more)
class Body:
    def __init__(s, f):
        D = json.load(open(f)); s.joints = D['joints']; s.at = {n: np.array(p) for n, p in zip(D['joints'], D['at'])}; s.parts = {q['name'].split('.')[0].split('_')[-1]: Part(q['name'], *[np.array(q[k]).reshape(-1, n) for k, n in KEYS]) for q in D['parts']}
    def share(s, p, words):
        """how much of a point hangs on bones with one of these words in their names"""
        on = np.array([any(w in n for w in words) for n in s.joints]); return (on[p.si] * p.sw).sum(1) / np.maximum(1e-6, p.sw.sum(1))
def write(f, parts): json.dump(dict(parts=[p.out() for p in parts]), open(f, 'w'))
def raster(p, val, size, uv=None):
    """values of the points of a part, drawn into its picture; also where something was drawn"""
    uv = p.uv if uv is None else uv; k = val.shape[1]; out = np.zeros((size, size, k), np.float32); on = np.zeros((size, size), bool)
    for t, x in zip(uv[p.ix] * size, val[p.ix]):
        lo = np.maximum(np.floor(t.min(0) - .5).astype(int), 0); hi = np.minimum(np.ceil(t.max(0) + .5).astype(int), size - 1); d = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
        if (hi < lo).any() or abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); a, b = X + .5 - t[0, 0], Y + .5 - t[0, 1]; u = (a * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * b) / d; v = ((t[1, 0] - t[0, 0]) * b - a * (t[1, 1] - t[0, 1])) / d; m = (u >= -.02) & (v >= -.02) & (u + v <= 1.02); w = np.stack([1 - u - v, u, v], -1)[m]; out[Y[m], X[m]] = w @ x; on[Y[m], X[m]] = True
    return out, on
def spread(a, on):
    """the empty places take the nearest value"""
    from scipy.ndimage import distance_transform_edt as E
    d, i = E(~on, return_indices=True); return a[i[0], i[1]], d
load = lambda f, size=None: (lambda im: np.asarray(im if size is None else im.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255)(Image.open(f).convert('RGB'))
def save(f, a, q=88): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, method=6); return f
def bumps(h, strength):
    """a normal picture from heights in dots"""
    y, x = np.gradient(h); n = unit(np.dstack([-x * strength, y * strength, np.ones_like(h)])); return n * .5 + .5
def noise(shape, cell, seed=0):
    from scipy.ndimage import zoom
    r = np.random.default_rng(seed).random((shape[0] // cell + 3, shape[1] // cell + 3)); return zoom(r, cell, order=3)[:shape[0], :shape[1]]
