"""Garments cut from the surface of a body, and hard things to carry on them."""
from mesh import *
from scipy.spatial import cKDTree
def cut(p, f):
    """the part of a surface where f(points, part) > 0, cut exactly along the edge"""
    d = np.asarray(f(p.pos, p), float); pos, nor, uv, si, sw = [list(a) for a in (p.pos, p.nor, p.uv, p.si, p.sw)]; made, ix = {}, []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k in made: return made[k]
        a, b = k; t = d[a] / (d[a] - d[b]); w = {}
        for q, s in ((a, 1 - t), (b, t)):
            for j, x in zip(p.si[q], p.sw[q]): w[j] = w.get(j, 0) + x * s
        best = (sorted(w.items(), key=lambda e: -e[1]) + [(0, 0)] * 4)[:4]; tot = sum(x for _, x in best); made[k] = len(pos); pos.append(p.pos[a] * (1 - t) + p.pos[b] * t); nor.append(unit(p.nor[a] * (1 - t) + p.nor[b] * t)); uv.append(p.uv[a] * (1 - t) + p.uv[b] * t); si.append(np.array([j for j, _ in best])); sw.append(np.array([x / tot for _, x in best])); return made[k]
    for t in p.ix:
        out = []
        for k in range(3):
            a, b = t[k], t[(k + 1) % 3]
            if d[a] > 0: out.append(a)
            if (d[a] > 0) != (d[b] > 0): out.append(mid(a, b))
        ix += [(out[0], out[k - 1], out[k]) for k in range(2, len(out))]
    return Part(p.name, pos, nor, uv, si, sw, np.array(ix, int).reshape(-1, 3), **p.more).keep(slice(None))
def fine(p, times=1):
    """every triangle in four, on a rounded surface (Phong tessellation)"""
    for _ in range(times):
        w = p.weld(); e = np.sort(w[np.concatenate([p.ix[:, [0, 1]], p.ix[:, [1, 2]], p.ix[:, [2, 0]]])], 1); u, n = np.unique(e, axis=0, return_counts=True); open_ = {tuple(k) for k in u[n == 1]}  # an open edge stays straight, something may be sewn to it
        made = {}; pos, nor, uv, si, sw = [list(a) for a in (p.pos, p.nor, p.uv, p.si, p.sw)]; ix = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k in made: return made[k]
            m = (p.pos[a] + p.pos[b]) / 2; q = sum(m - ((m - p.pos[c]) @ p.nor[c]) * p.nor[c] for c in (a, b)) / 2; ws = {}
            for c in (a, b):
                for j, x in zip(p.si[c], p.sw[c]): ws[j] = ws.get(j, 0) + x / 2
            best = (sorted(ws.items(), key=lambda e: -e[1]) + [(0, 0)] * 4)[:4]; tot = sum(x for _, x in best); made[k] = len(pos); pos.append(m if tuple(sorted((w[a], w[b]))) in open_ else m * .3 + q * .7); nor.append(unit(p.nor[a] + p.nor[b])); uv.append((p.uv[a] + p.uv[b]) / 2); si.append(np.array([j for j, _ in best])); sw.append(np.array([x / tot for _, x in best])); return made[k]
        for a, b, c in p.ix: x, y, z = mid(a, b), mid(b, c), mid(c, a); ix += [(a, x, z), (x, b, y), (z, y, c), (x, y, z)]
        p = Part(p.name, pos, nor, uv, si, sw, ix, **p.more)
    return p
def soften(p, times=1, k=.5, fixed=None):
    """evens out the surface; points at an open edge stay"""
    i = p.weld(); f = i[p.ix]; n = i.max() + 1; P = np.zeros((n, 3)); P[i] = p.pos; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); s = np.sort(e, 1); u, c = np.unique(s, axis=0, return_counts=True); still = np.zeros(n, bool); still[u[c == 1].ravel()] = True
    if fixed is not None: still[i[fixed]] = True
    for _ in range(times): a = np.zeros((n, 3)); np.add.at(a, u[:, 0], P[u[:, 1]]); np.add.at(a, u[:, 1], P[u[:, 0]]); m = np.bincount(u.ravel(), minlength=n)[:, None]; P = np.where(still[:, None], P, P * (1 - k) + a / np.maximum(1, m) * k)
    p.pos = P[i]; return p.smooth()
def lift(p, d): p.pos = p.pos + p.nor * np.reshape(d, (-1, 1)); return p
def rim(p, deep):
    """the open edges get a turned-in border, so that the cloth looks as thick as it is"""
    w = p.weld(); f = w[p.ix]; e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); o = np.concatenate([p.ix[:, [0, 1]], p.ix[:, [1, 2]], p.ix[:, [2, 0]]]); s = np.sort(e, 1); _, inv, c = np.unique(s, axis=0, return_inverse=True, return_counts=True); b = o[c[inv.ravel()] == 1]; ids = np.unique(b); at = {a: k for k, a in enumerate(ids)}; n = len(p.pos); inn = np.zeros((w.max() + 1, 3))
    for a, q in b: d = unit(p.pos[q] - p.pos[a]); t = np.cross(p.nor[a], d); inn[w[a]] += t; inn[w[q]] += t
    t = unit(inn[w[ids]]); P, N, m = p.pos[ids], p.nor[ids], len(ids); rows = [(P, unit(N * .5 - t)), (P + t * deep * .3 - N * deep * .8, unit(-t - N * .4)), (P + t * deep * 2.5 - N * deep, unit(-N))]; q = Part(p.name, np.concatenate([r[0] for r in rows]), np.concatenate([r[1] for r in rows]), np.tile(p.uv[ids], (3, 1)), np.tile(p.si[ids], (3, 1)), np.tile(p.sw[ids], (3, 1)), [t for a, c in b for r in (0, 1) for t in ((at[c] + r * m, at[a] + r * m, at[a] + (r + 1) * m), (at[c] + r * m, at[a] + (r + 1) * m, at[c] + (r + 1) * m))]); return join(p.name, [p, q], **p.more)
def place(p, box):
    """its own place in the picture: left, top, width, height"""
    a, b = p.uv.min(0), p.uv.max(0); p.uv = np.array(box[:2]) + (p.uv - a) / np.maximum(1e-9, b - a) * np.array(box[2:]); return p
def block(size, r, box, bone, seg=3, name='x'):
    """a box with round edges; `box` is its place in the picture, the front (+z) takes the upper three quarters of it"""
    h = np.array(size) / 2; g = np.r_[-1, np.linspace(-1, 1, seg + 2)[1:-1], 1]; P, N, U, T = [], [], [], []
    for ax in range(3):
        for s in (-1, 1):
            a, b = [(1, 2), (2, 0), (0, 1)][ax]; row = lambda k: np.unique(np.r_[-h[k], -h[k] + r * .3, -h[k] + r, g[1:-1] * (h[k] - r), h[k] - r, h[k] - r * .3, h[k]]); ra, rb = row(a), row(b); A, B = np.meshgrid(ra, rb, indexing='ij'); q = np.zeros(A.shape + (3,)); q[..., ax], q[..., a], q[..., b] = s * h[ax], A, B; q = q.reshape(-1, 3); c = np.clip(q, -(h - r), h - r); n = unit(q - c); off = sum(len(x) for x in P); P.append(c + n * r); N.append(n); u, v = (q[:, 0] / h[0] + 1) / 2, (1 - q[:, 1] / h[1]) / 2; z = (q[:, 2] / h[2] + 1) / 2
            t = np.c_[u, v * .75] if ax == 2 and s > 0 else np.c_[u if ax else z, .78 + (z if ax == 1 else v) * .20]; U.append(np.array(box[:2]) + np.clip(t, .01, .99) * np.array(box[2:])); I, J = A.shape
            for i in range(I - 1):
                for j in range(J - 1): k = off + i * J + j; T += [(k, k + J, k + 1), (k + 1, k + J, k + J + 1)] if s > 0 else [(k, k + 1, k + J), (k + 1, k + J + 1, k + J)]
    P = np.concatenate(P); n = len(P); return Part(name, P, np.concatenate(N), np.concatenate(U), np.tile([bone, 0, 0, 0], (n, 1)), np.tile([1., 0, 0, 0], (n, 1)), T)
def tube(path, radius, box, bone, around=6, name='x'):
    path = np.array(path, float); t = unit(np.gradient(path, axis=0)); s = unit(np.cross(t, [.31, .17, .93])); o = np.cross(t, s); a = np.linspace(0, 2 * np.pi, around + 1); r = np.broadcast_to(radius, len(path)); n = s[:, None] * np.cos(a)[None, :, None] + o[:, None] * np.sin(a)[None, :, None]; P = path[:, None] + n * r[:, None, None]; k = around + 1; m = len(path); T = [q for i in range(m - 1) for j in range(around) for q in ((i * k + j, i * k + j + 1, i * k + j + k), (i * k + j + 1, i * k + j + k + 1, i * k + j + k))]; u, v = np.meshgrid(np.linspace(0, 1, k), np.linspace(0, 1, m)); N = k * m
    return Part(name, P.reshape(-1, 3), n.reshape(-1, 3), np.array(box[:2]) + np.c_[u.ravel(), v.ravel()] * np.array(box[2:]), np.tile([bone, 0, 0, 0], (N, 1)), np.tile([1., 0, 0, 0], (N, 1)), T)
def move(p, at, turn=(0, 0, 0)):
    """turns about x, y, z in degrees, then carries it to its place"""
    from scipy.spatial.transform import Rotation as R
    M = R.from_euler('xyz', turn, degrees=True).as_matrix(); p.pos = p.pos @ M.T + at; p.nor = p.nor @ M.T; return p
def follow(p, skin):
    """takes over the bones of the nearest point of another surface"""
    _, i = cKDTree(skin.pos).query(p.pos); p.si, p.sw = skin.si[i], skin.sw[i]; return p
def strap(skin, a, b, wide, high, box, arm):
    """a band round the body, through two points as seen from the front"""
    a, b = np.array(a), np.array(b); n = np.array([-(b - a)[1], (b - a)[0]]) / np.linalg.norm(b - a); s = cut(skin, lambda q, p: arm(q, p)); s = cut(s, lambda q, _: wide / 2 - np.abs((q[:, :2] - a) @ n)); s = lift(s, high); along = np.arctan2(s.pos[:, 2] + .02, (s.pos[:, :2] - (a + b) / 2) @ unit(b - a)); s.uv = np.c_[((s.pos[:, :2] - a) @ n) / wide + .5, along / 6.3 + .5]; s.uv = np.array(box[:2]) + np.clip(s.uv, .02, .98) * np.array(box[2:]); return s
