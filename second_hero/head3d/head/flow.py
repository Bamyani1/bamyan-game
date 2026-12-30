"""The way hair is combed: like water that runs from the hairline to the braid. It never crosses itself and passes over the ear along its edge."""
import numpy as np, cv2
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.ndimage import distance_transform_edt, gaussian_filter1d, map_coordinates
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
ball = lambda A, E: np.stack([np.sin(A) * np.cos(E), -np.cos(A) * np.cos(E), np.sin(E)], -1)
C = ball(np.radians(180.), np.radians(60.)); X = np.array([1., 0, 0]); Y = np.cross(C, X); N, W = 680, 6.0
def flat(d): k = 1 / (1 + d @ C); return np.stack([d @ X * k, d @ Y * k], -1) * 2
def back(q): q = q / 2; r = (q ** 2).sum(-1, keepdims=True); return (2 * q[..., :1] * X + 2 * q[..., 1:] * Y + (1 - r) * C) / (1 + r)
px = lambda q: (q / W + .5) * (N - 1)
def line(points, step=.4):
    """A smooth line through places on the head (degrees), one place about every .4 degrees."""
    d = ball(*np.radians(np.asarray(points, float)).T); s = np.r_[0, np.cumsum(np.degrees(np.linalg.norm(np.diff(d, axis=0), axis=1)))]; g = np.arange(0, s[-1], step); return unit(gaussian_filter1d(np.stack([np.interp(g, s, d[:, k]) for k in range(3)], -1), 2.2 / step, axis=0, mode='nearest'))
def ways(front, ear, nape, knot, nf=176, m=30, r=2.5, fan=2.2, low=.5, lean=1.6, drop=.84):
    """front, ear, nape: her left half of the hairline as (degrees from the middle of the face, height), from the forehead to the middle of the neck. Gives directions (nf, m, 3) from the hairline to the knot and which columns run along an ear."""
    half = np.concatenate([line(np.concatenate([front, ear, nape]))]); s_ = lambda p: np.argmin(np.linalg.norm(half - ball(*np.radians(p)), axis=1)); i0, i1 = s_(ear[0]), s_(ear[-1]); ring = np.concatenate([half, (half * [-1, 1, 1])[::-1][1:-1]]); n = len(ring); kind = np.zeros(n, int); kind[i0:i1 + 1] = 1; kind[1:][::-1][i0 - 1:i1] = 2
    q = px(flat(ring)); mask = np.zeros((N, N), np.uint8); cv2.fillPoly(mask, [np.round(q * 16).astype(np.int32)], 1, shift=4); gy, gx = np.mgrid[0:N, 0:N]; d = back((np.stack([gx, gy], -1) / (N - 1.) - .5) * W); sink = np.degrees(np.arccos(np.clip(d @ knot, -1, 1))) < r; inside = (mask > 0) & ~sink
    from scipy.spatial import cKDTree; near = cKDTree(q).query(np.stack([gx, gy], -1).reshape(-1, 2))[1].reshape(N, N); wall = mask == 0
    A_ = np.abs(np.degrees(np.arctan2(ring[:, 0], -ring[:, 1]))); g = np.clip(1 - A_ / 55, 0, 1); much = np.where(kind > 0, .06, np.where(np.arange(n) < i0, 1 + fan * g, np.where((np.arange(n) > i1) & (np.arange(n) < n - i1), low, 1 + fan * g)))[near] / (1 + (((np.stack([gx, gy], -1) / (N - 1.) - .5) * W) ** 2).sum(-1) / 4)   # how much hair begins at each place of the edge
    no = -np.ones((N, N), int); no[inside] = np.arange(inside.sum()); I, J_, V = [], [], []; b = np.zeros(inside.sum()); own = np.zeros(inside.sum())
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        o = np.roll(no, (-dy, -dx), (0, 1)); wl = np.roll(wall, (-dy, -dx), (0, 1)); me = no[inside]; ot, w1 = o[inside], wl[inside]; own += ~w1; b[me[w1]] += np.roll(much, (-dy, -dx), (0, 1))[inside][w1]; k = ot >= 0; I.append(me[k]); J_.append(ot[k]); V.append(-np.ones(k.sum()))
    I.append(no[inside]); J_.append(no[inside]); V.append(own); phi = np.zeros((N, N)); phi[inside] = spsolve(coo_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J_)))).tocsc(), b); pass
    ii = distance_transform_edt(mask == 0, return_distances=False, return_indices=True); phi = np.where(wall, phi[ii[0], ii[1]], phi); phi = cv2.GaussianBlur(phi, (0, 0), 1.2); Gy, Gx = np.gradient(phi); goal = px(flat(knot)); deep = cv2.erode(mask, np.ones((3, 3), np.uint8)); jj = distance_transform_edt(deep == 0, return_distances=False, return_indices=True)
    def keep(x): r_ = np.round(x).astype(int).clip(0, N - 1); o = deep[r_[:, 1], r_[:, 0]] == 0; return np.where(o[:, None], np.stack([jj[1][r_[:, 1], r_[:, 0]], jj[0][r_[:, 1], r_[:, 0]]], -1), x)
    def trace(x):
        out = [x.copy()]; x = keep(x); out.append(x.copy()); done = np.zeros(len(x), bool); g = lambda x: unit(-np.stack([map_coordinates(Gx, x.T[::-1], order=1), map_coordinates(Gy, x.T[::-1], order=1)], -1) * 1e6)
        for _ in range(900):
            v = g(x + .5 * g(x)); y = keep(x + v); y = np.where((np.degrees(np.arccos(np.clip(back((y / (N - 1.) - .5) * W) @ knot, -1, 1))) < r + .8)[:, None] | done[:, None], x, y); done |= (y == x).all(1); x = y; out.append(x.copy())
        return np.stack(out, 1), np.degrees(np.arccos(np.clip(back((x / (N - 1.) - .5) * W) @ knot, -1, 1))) < r + 2
    x, ok = trace(q); D = back((x / (N - 1.) - .5) * W)
    for a, b, go in ((i0, i1, -1), (n - i0, n - i1, 1)):   # over an ear all hair follows the lowest way that comes from the temple
        k = a + 3 * go
        while not ok[k]: k += go
        best = D[k]; late = D.shape[1]; run = np.r_[0, np.cumsum(np.degrees(np.linalg.norm(np.diff(best, axis=0), axis=1)))]
        for c in range(min(k, b), max(k, b) + 1):
            if c != k: j = np.argmin(np.linalg.norm(best - ring[c], axis=1)); f = np.minimum((run[j:] - run[j]) / 26, 1)[:, None]; f = f * f * (3 - 2 * f); w = best[j:] * f + unit(ring[c] + (best[j:] - best[j])) * (1 - f); D[c] = np.concatenate([w, np.repeat(w[-1:], late - len(w), 0)])[:late]
    L = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(D, axis=1), axis=-1), 1)], 1); D[:, 1:] = unit(gaussian_filter1d(D, 5, axis=1, mode='nearest'))[:, 1:]; t = np.linspace(0, 1, m); way = np.empty((n, m, 3))
    for k in range(n): a = L[k] / L[k, -1]; way[k] = np.stack([np.interp(t, a, D[k, :, c]) for c in range(3)], -1)
    ok = ok | (kind > 0); good = np.where(ok)[0]; near_ = lambda k: (good[np.searchsorted(good, k) - 1], good[np.searchsorted(good, k) % len(good)])
    for k in np.where(~ok)[0]: i, j = near_(k); u = ((k - i) % n) / max((j - i) % n, 1); way[k] = way[i] * (1 - u) + way[j] * u; way[k] += (ring[k] - way[k, 0]) * (1 - t[:, None])
    k = np.arange(n); far = np.minimum(k, n - k); f = np.where(far < i0, drop * i0 * (far / i0) ** lean, np.where(far <= i1, i1 - (i1 - drop * i0) * (i1 - far) / (i1 - i0), far)); at = np.where(k <= n // 2, f, n - f) % n; i = at.astype(int); u = (at % 1)[:, None]; begin = ring[i] * (1 - u) + ring[(i + 1) % n] * u; g = np.clip(1 - t / .5, 0, 1); way = way + (begin - way[:, 0])[:, None] * (g * g * (3 - 2 * g))[None, :, None]   # at the forehead the hair begins nearer to the middle and leans outwards, at the temple it begins higher and falls back over the ear
    way = unit(way); gap = np.linalg.norm(np.roll(way, -1, 0) - way, axis=-1)[:, :int(.8 * m)]; w = .5 * gap.mean(1) + .5 * gap[:, 0]; w = np.where(kind > 0, .8 * gap[:, 0], w); w = gaussian_filter1d(w, 3, mode='wrap'); c = np.r_[0, np.cumsum(w)]; at = np.interp(np.arange(nf) / nf * c[-1], c, np.arange(n + 1)); i = at.astype(int) % n; u = (at % 1)[:, None, None]; out = unit(way[i] * (1 - u) + way[(i + 1) % n] * u)
    for _ in range(3): out[:, 1:-1] = unit((out[:, :-2] + 2 * out[:, 1:-1] + out[:, 2:]) / 4)
    return out, kind[i]
