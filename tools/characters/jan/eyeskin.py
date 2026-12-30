"""Puts the new eyes of eye.py into the finer skin of the head."""
import numpy as np, lines
from collections import defaultdict
def inside(e, sk, H, p):
    """The faces of the finer skin inside the ninth ring round an eye, and the points of that ring: from the outer corner along the upper half, and back along the lower one; the columns that the upper lid gets; the points inside."""
    from scipy.spatial import cKDTree; base = p[H.lid[e.k]]; near = cKDTree(sk.points); d, i = near.query(base[:, 9]); assert d.max() < 2e-4, d.max()
    link = defaultdict(set); of = defaultdict(list)
    for k, f in enumerate(sk.faces):
        for a, b in zip(f, f[1:] + f[:1]): link[a].add(b); link[b].add(a)
        for a in f: of[a].append(k)
    o = e.own(base * 1000); n = len(base); out = o[:, 9]; T = [e.flat(np.array([e.T['up'][i], e.T['fold'][i]])).mean(0)[1] for i in (0, -1)]; start, end = (np.where(side, np.abs(out[:, 2] - z), 99).argmin() for side, z in zip((out[:, 0] > 9, out[:, 0] < -9), T)); step = 1 if o[(start + 2) % n, 2, 2] > o[(start - 2) % n, 2, 2] else -1; order = [(start + step * j) % n for j in range(n)]; up = 4 * order.index(end)
    ring = []
    for a, b in zip(order, order[1:] + order[:1]): m = [x for x in link[i[a]] & link[i[b]] if x not in i]; m = sorted(m, key=lambda x: np.linalg.norm(sk.points[x] - (sk.points[i[a]] + sk.points[i[b]]) / 2)); ring += [i[a], m[0]]
    wall = set(int(x) for x in ring); s = int(near.query(base[0, 4])[1]); seen, todo = {s}, [s]
    while todo:
        for x in link[todo.pop()]:
            if x not in seen and x not in wall: seen.add(x); todo.append(x)
    assert len(seen) < 3000, len(seen); return np.array([any(a in seen for a in f) for f in sk.faces]), np.array(ring), up, list(seen)


def put(sk, H, p, cam):
    """The skin with both new eyes in it: a Piece like before, and for every eye what eye.build made. px: the pixel of the photo that every new point is painted from."""
    import eye, wear; from scipy.interpolate import RBFInterpolator; from scipy.spatial import cKDTree
    tri = np.array([(f[0], f[j], f[j + 1]) for f in sk.faces for j in range(1, len(f) - 1)]); import skin; normal = skin.normals(sk.points, tri)
    points, weights, faces, uvs, eyes = sk.points, sk.weights, list(sk.faces), list(sk.uv), {}; cut = np.zeros(len(faces), bool); new = []
    for k in 'LR':
        e = eye.Eye(H, p, k, cam); gone, ring, up, old = inside(e, sk, H, p); cut |= gone; free = normal.copy(); free[old] = 0; r = eye.build(e, sk.points, ring, up, free); near = set(ring.tolist()); at = {}
        for _ in range(3):
            more = set()
            for f, u, g in zip(sk.faces, sk.uv, gone):
                if not g and any(a in near for a in f): more.update(f); at.update({a: v for a, v in zip(f, u)})
            near |= more
        i = np.array(sorted(at)); U = np.array([at[a] for a in i]); X = cam(sk.points[i]); sheet = RBFInterpolator(X, U, kernel='thin_plate_spline', smoothing=1e-9)
        uv = sheet(r['px']); m = len(points); idx = np.arange(len(r['points'])) + m; idx[r['base']:r['start']] = ring; uv[r['base']:r['start']] = [at[a] for a in ring]; q = e.back(r['points']) / 1000
        f = [[int(a) for a in idx[g]] if k == 'R' else [int(a) for a in idx[g]][::-1] for g in r['faces']]; u = [uv[g] if k == 'R' else uv[g][::-1] for g in r['faces']]; r['first'] = m; r['uv'] = uv; r['eye'] = e; r['idx'] = idx
        new += list(zip(f, u)); weights = np.r_[weights, sk.weights[ring[cKDTree(sk.points[ring]).query(q)[1]]]]; points = np.r_[points, q]; eyes[k] = r
    faces = [f for f, c in zip(faces, cut) if not c] + [f for f, _ in new]; uvs = [u for u, c in zip(uvs, cut) if not c] + [u for _, u in new]
    low = np.zeros(len(points))
    for r in eyes.values(): b = r['idx'].reshape(-1); low[b[r['start']:]] = .82; low[b[:3 * r['n']]] = .60
    used, inv = np.unique(np.concatenate(faces), return_inverse=True)
    for r in eyes.values(): r['idx'] = np.searchsorted(used, r['idx']); assert r['idx'].max() < len(used)
    cuts = np.cumsum([0] + [len(f) for f in faces]); out = wear.Piece(sk.name, points[used], [inv[a:b].tolist() for a, b in zip(cuts, cuts[1:])], weights[used], sk.names); out.uv = uvs; out.light = low[used]   # so much light from around at least: thin wet skin
    return out, eyes


def rounded(H):
    """The points of the head where they end up in the finer mesh."""
    import wear; used, f = np.unique(H.quads, return_inverse=True); q = wear.Piece('r', H.p[used], [list(dict.fromkeys(a)) for a in f.reshape(-1, 4).tolist()], np.ones((len(used), 1)), ['-']).finer(1).points[:len(used)]; p = H.p.copy(); p[used] = q; return p
