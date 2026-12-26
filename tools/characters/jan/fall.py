"""Lets a piece of clothing hang and crease: threads that hardly stretch, cloth that does not like to bend.

The cloth starts in its final outline; where its threads are longer than the outline allows, it folds.
"""

import numba as nb
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree


@nb.njit(fastmath=True, cache=True)
def _run(x, w, edges, length, give, hinges, lever, stiff, bp, bn, near, thick, rub, steps, dt, damp, gravity, home, stay, side):
    v = np.zeros_like(x)
    old = x.copy()
    for s in range(steps):
        for i in range(len(x)):
            for a in range(3):
                old[i, a] = x[i, a]
                if w[i] > 0:
                    v[i, a] *= damp
                    if a == 2:
                        v[i, a] -= gravity * dt
                    x[i, a] += v[i, a] * dt + (home[i, a] - x[i, a]) * stay
        for k in range(len(edges)):
            i, j = edges[k, 0], edges[k, 1]
            q = w[i] + w[j]
            if q == 0:
                continue
            a, b, c = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]
            d = np.sqrt(a * a + b * b + c * c) + 1e-12
            g = -(d - length[k]) / (q + give[k] / (dt * dt)) / d
            x[i, 0] += w[i] * g * a
            x[i, 1] += w[i] * g * b
            x[i, 2] += w[i] * g * c
            x[j, 0] -= w[j] * g * a
            x[j, 1] -= w[j] * g * b
            x[j, 2] -= w[j] * g * c
        for k in range(len(hinges)):
            q = stiff[k] / (dt * dt)
            for c in range(4):
                q += w[hinges[k, c]] * lever[k, c] ** 2
            for a in range(3):
                e = 0.0
                for c in range(4):
                    e += lever[k, c] * x[hinges[k, c], a]
                for c in range(4):
                    x[hinges[k, c], a] -= w[hinges[k, c]] * lever[k, c] * e / q
        for i in range(len(x)):
            if w[i] == 0:
                continue
            for m in range(near.shape[1]):
                k = near[i, m]
                d = -thick
                for a in range(3):
                    d += (x[i, a] - bp[k, a]) * bn[k, a]
                if d >= 0 or d < -0.05:
                    continue
                for a in range(3):
                    x[i, a] -= d * bn[k, a]
                    slip = (x[i, a] - old[i, a]) * rub
                    x[i, a] -= slip * (1 - abs(bn[k, a]))
                break
            if side[i] != 0 and x[i, 0] * side[i] < 0.003:
                x[i, 0] = 0.003 * side[i]
        for i in range(len(x)):
            if w[i] > 0:
                for a in range(3):
                    v[i, a] = (x[i, a] - old[i, a]) / dt
                    if v[i, a] > 1.5:
                        v[i, a] = 1.5
                    if v[i, a] < -1.5:
                        v[i, a] = -1.5


def fall(points, faces, pins, body, normal, longer=None, weight=0.35, bend=2e-5, bias=0.004, thick=0.004, rub=0.4, seconds=1.2, side=None, start=None, gravity=1.0, stay=1.0, worn=0.06, seed=1, rough=0.0015):
    """A little of everything holds the cloth where it is (`stay`), as friction does; `worn` is how unevenly old cloth
    has stretched, which creases it. pins: True where the cloth is held. longer(middle, direction) -> how much longer a thread is than its place."""
    F = np.array([f if len(f) == 4 else list(f) + [f[-1]] for f in faces])
    P = np.asarray(points, float)
    rng = np.random.default_rng(seed)
    pairs, kind = {}, []
    for f in F:
        q = list(dict.fromkeys(f.tolist()))
        for i, j in zip(q, q[1:] + q[:1]):
            pairs.setdefault((min(i, j), max(i, j)), 0)
        if len(q) == 4:
            pairs.setdefault((min(q[0], q[2]), max(q[0], q[2])), 1)
            pairs.setdefault((min(q[1], q[3]), max(q[1], q[3])), 1)
    E, soft = np.array(list(pairs)), np.array(list(pairs.values()))
    d = P[E[:, 1]] - P[E[:, 0]]
    L = np.linalg.norm(d, axis=1)
    if longer is not None:
        L = L * longer((P[E[:, 0]] + P[E[:, 1]]) / 2, d / np.maximum(L, 1e-9)[:, None])
    L = L * (1 + worn * (soft_noise((P[E[:, 0]] + P[E[:, 1]]) / 2, 0.05, seed) - 0.35))
    T = np.concatenate([F[:, [0, 1, 2]], F[F[:, 2] != F[:, 3]][:, [0, 2, 3]]])
    area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1) / 2
    mass = np.maximum(sum(np.bincount(T[:, k], area * weight / 3, len(P)) for k in range(3)), 1e-7)
    w = np.where(pins, 0, 1 / mass)
    H, C, K = _hinges(P, T, area, bend)
    o1, o2 = rng.permutation(len(E)), rng.permutation(len(H))
    tree = cKDTree(body)
    x = np.array(P if start is None else start, float)
    x += rng.normal(0, rough, x.shape) * (~pins)[:, None]
    dt = 1 / 60 / 12
    side = np.zeros(len(P)) if side is None else side.astype(float)
    rounds = max(1, int(seconds * 60 / 3))
    v0 = None
    for r in range(rounds):
        near = tree.query(x, 2)[1]
        damp = 0.9992 if r < rounds * 0.75 else 0.99
        _run(x, w, E[o1], L[o1], np.where(soft, bias, 2e-6)[o1], H[o2], C[o2], K[o2], body, normal, near, thick, rub, 36, dt, damp, gravity, P, stay * dt, side)
    got = np.linalg.norm(x[E[:, 1]] - x[E[:, 0]], axis=1) / L
    print('threads: length against wish', np.percentile(got[soft == 0], [1, 10, 50, 90, 99]).round(3), 'moved', np.linalg.norm(x - P, axis=1).max().round(3))
    return x


def soft_noise(p, size, seed, octaves=2):
    """Even noise in space from 0 to 1, for points p in metres."""
    out, total = 0, 0
    for k in range(octaves):
        g = np.random.default_rng(seed + k).random((24, 24, 24))
        out = out + map_coordinates(g, (p / size * 2**k + 7.3 * k).T, order=1, mode="grid-wrap") / 2**k
        total += 1 / 2**k
    return np.clip((out / total - 0.5) * 1.7 + 0.5, 0, 1)


def _hinges(P, T, area, bend):
    """Bending after Bergou and others 2006: the sum over four points is zero when the cloth lies flat."""
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]])
    opp, tri = np.concatenate([T[:, 2], T[:, 0], T[:, 1]]), np.tile(np.arange(len(T)), 3)
    cot = lambda a, b, c: np.einsum("ij,ij->i", P[b] - P[a], P[c] - P[a]) / np.maximum(2 * area[tri], 1e-10)
    lo, hi = e.min(1), e.max(1)
    c0, c1 = cot(lo, hi, opp), cot(hi, lo, opp)
    order = np.lexsort((hi, lo))
    key = lo[order].astype(np.int64) * len(P) + hi[order]
    same = np.flatnonzero(key[1:] == key[:-1])
    a, b = order[same], order[same + 1]
    H = np.stack([lo[a], hi[a], opp[a], opp[b]], 1)
    C = np.stack([c1[a] + c1[b], c0[a] + c0[b], -c0[a] - c1[a], -c0[b] - c1[b]], 1)
    K = (area[tri[a]] + area[tri[b]]) / (3 * bend)
    ok = (H[:, 2] != H[:, 3]) & (np.abs(C).max(1) < 20)
    return H[ok], C[ok], K[ok]


def skin(points, faces, spacing=0.006):
    """Many places on a body with their normals, for the cloth to lie on."""
    F = np.array([f if len(f) == 4 else list(f) + [f[-1]] for f in faces])
    T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    A, B, C = points[T[:, 0]], points[T[:, 1]], points[T[:, 2]]
    n = np.cross(B - A, C - A)
    size = np.linalg.norm(n, axis=1)
    ok = size > 1e-10
    vn = np.stack([np.bincount(T[ok].ravel(), np.repeat(n[ok][:, k], 3), len(points)) for k in range(3)], 1)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    T, size = T[ok], size[ok]
    rng = np.random.default_rng(0)
    many = np.maximum(1, np.ceil(size / 2 / spacing**2)).astype(int)
    t = np.repeat(np.arange(len(T)), many)
    r = rng.random((len(t), 2))
    r = np.where((r.sum(1) > 1)[:, None], 1 - r, r)
    w = np.c_[1 - r.sum(1), r]
    p = np.einsum("ij,ijk->ik", w, points[T[t]])
    m = np.einsum("ij,ijk->ik", w, vn[T[t]])
    return p, m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-12)
