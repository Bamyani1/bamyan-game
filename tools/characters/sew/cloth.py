"""Cloth: flat pieces with warp and weft, sewn together and let fall (extended position based dynamics).

Threads hardly stretch, but cloth gives easily on the bias; without that every fold looks like bent paper.
"""

import time

import bpy  # noqa: F401  brings mathutils
import numba as nb
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from matplotlib.path import Path
from scipy.ndimage import map_coordinates
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

FPS, SUBSTEPS = 60, 20


class Fabric:
    """weight kg/m2, bend N m, give on the bias m/N, thick m. worn: how unevenly washing and wearing left the cloth;
    where it is longer than its surroundings it creases, as old clothes do."""

    def __init__(self, weight, bend, bias=0.03, thick=0.004, rub=0.35, worn=0.0):
        self.weight, self.bend, self.bias, self.thick, self.rub, self.worn = weight, bend, bias, thick, rub, worn


def noise(p, size, seed, octaves=3):
    """Soft noise from 0 to 1 over points p in metres."""
    out, total = 0, 0
    for k in range(octaves):
        g = np.random.default_rng(seed + k).random((64, 64))
        q = np.asarray(p) / size * 2**k + 7.3 * k
        out = out + map_coordinates(g, q.T, order=1, mode="grid-wrap") / 2**k
        total += 1 / 2**k
    return np.clip((out / total - 0.5) * 1.7 + 0.5, 0, 1)


def curve(a, b, n, bow=0.0):
    a, b = np.array(a, float), np.array(b, float)
    t = np.linspace(0, 1, n + 1)
    d = b - a
    return a + t[:, None] * d + (np.sin(np.pi * t) * bow)[:, None] * np.array([-d[1], d[0]])


class Garment:
    def __init__(self, spacing):
        self.h, self.pieces, self.seams, self.knots, self.rng = spacing, [], [], [], np.random.default_rng(3)

    def count(self, a, b):
        return max(2, round(np.linalg.norm(np.subtract(b, a)) / self.h))

    def piece(self, name, sides, place, fabric, back=False):
        """sides: (name, from, to, bow, points or None) round the outline; place: flat points to space around the body."""
        h, outline, edges = self.h, [], {}
        for side, a, b, bow, n in sides:
            n, start = n or self.count(a, b), len(outline)
            outline += list(curve(a, b, n, bow)[:-1])
            edges[side] = list(range(start, start + n + 1))
        m, rim = len(outline), np.array(outline)
        lo, hi = rim.min(0), rim.max(0)
        grid = np.stack(np.meshgrid(np.arange(lo[0] + h / 2, hi[0], h), np.arange(lo[1] + h / 2, hi[1], h)), -1).reshape(-1, 2)
        grid = grid + self.rng.normal(0, h * 0.04, grid.shape)
        grid = grid[Path(rim).contains_points(grid)]
        grid = grid[cKDTree(rim).query(grid)[0] > h * 0.6]
        points = np.r_[rim, grid]
        r = delaunay_2d_cdt([Vector(p) for p in points], [(i, (i + 1) % m) for i in range(m)], [list(range(m))], 1, 1e-7)
        flat = np.array([p[:] for p in r[0]])
        new = {old: i for i, group in enumerate(r[3]) for old in group}
        edges = {k: [new[i % m] for i in line] for k, line in edges.items()}
        tris = np.array(r[2])
        self.pieces.append(dict(name=name, flat=flat, tris=tris[:, ::-1] if back else tris, edges=edges, at=place(flat), fabric=fabric))

    def seam(self, a, side_a, b, side_b, turn=False):
        """Without b, side_b is a list of (piece, side, backwards)."""
        self.seams.append((a, side_a, b, side_b, turn))

    def build(self):
        first, n = {}, 0
        for p in self.pieces:
            first[p["name"]] = n
            n += len(p["flat"])
        by = {p["name"]: p for p in self.pieces}
        line = lambda name, side: [first[name] + i for i in by[name]["edges"][side]]
        pairs = [(0, 0)]
        for a, sa, b, sb, turn in self.seams:
            A = line(a, sa)
            B = line(b, sb) if b else [i for piece, side, back in sb for i in line(piece, side)[:: -1 if back else 1]]
            B = B[::-1] if turn else B
            k = max(len(A), len(B))
            pairs += [(A[round(i * (len(A) - 1) / (k - 1))], B[round(i * (len(B) - 1) / (k - 1))]) for i in range(k)]
        pairs += [tuple(line(name, side)[i] for name, side, i in knot) for knot in self.knots]
        pairs = np.array(pairs)
        return Sewn(self, n, first, pairs)


class Sewn:
    """One mesh: points of two sides that are sewn together are one point."""

    def __init__(self, g, n, first, pairs):
        P = g.pieces
        self.h, self.names, self.first = g.h, [p["name"] for p in P], first
        self.fabrics = [p["fabric"] for p in P]
        at = np.concatenate([p["at"] for p in P])
        self.flat = np.concatenate([p["flat"] for p in P])
        self.piece = np.concatenate([np.full(len(p["flat"]), k) for k, p in enumerate(P)])
        self.corners = np.concatenate([p["tris"] + first[p["name"]] for p in P])
        self.weld = connected_components(coo_matrix((np.ones(len(pairs)), pairs.T), shape=(n, n)), directed=False)[1]
        self.n = self.weld.max() + 1
        size = np.bincount(self.weld)
        self.x = np.stack([np.bincount(self.weld, at[:, k]) / size for k in range(3)], 1)
        self.tris = self.weld[self.corners]
        self.of = np.zeros(self.n, int)
        self.of[self.weld] = self.piece
        ok = (self.tris[:, 0] != self.tris[:, 1]) & (self.tris[:, 1] != self.tris[:, 2]) & (self.tris[:, 0] != self.tris[:, 2])
        self.corners, self.tris = self.corners[ok], self.tris[ok]
        self._threads()

    def line(self, name, side, g):
        p = next(p for p in g.pieces if p["name"] == name)
        return self.weld[[self.first[name] + i for i in p["edges"][side]]]

    def _threads(self):
        F, C, W = self.flat, self.corners, self.weld
        rng = np.random.default_rng(5)
        e = np.concatenate([C[:, [0, 1]], C[:, [1, 2]], C[:, [2, 0]]])
        opp = np.concatenate([C[:, 2], C[:, 0], C[:, 1]])
        tri = np.tile(np.arange(len(C)), 3)
        d = F[e[:, 1]] - F[e[:, 0]]
        piece = self.piece[C[tri, 0]]
        fab = lambda f: np.array([getattr(q, f) for q in self.fabrics])
        L = np.linalg.norm(d, axis=1)
        on_bias = (2 * d[:, 0] * d[:, 1] / np.maximum(L, 1e-9) ** 2) ** 2
        q = F[opp] - F[e[:, 0]]
        area = np.abs(d[:, 0] * q[:, 1] - d[:, 1] * q[:, 0]) / 2
        cot0 = np.einsum("ij,ij->i", d, q) / np.maximum(2 * area, 1e-10)
        cot1 = np.einsum("ij,ij->i", -d, F[opp] - F[e[:, 1]]) / np.maximum(2 * area, 1e-10)
        w = W[e]
        swap = w[:, 0] > w[:, 1]
        cot0, cot1 = np.where(swap, cot1, cot0), np.where(swap, cot0, cot1)
        lo, hi = w.min(1), w.max(1)
        order = np.lexsort((hi, lo))
        key = lo[order].astype(np.int64) * self.n + hi[order]
        start = np.flatnonzero(np.r_[True, key[1:] != key[:-1]])
        size = np.diff(np.r_[start, len(key)])
        self.edges = np.stack([lo[order][start], hi[order][start]], 1)
        longer = 1 + fab("worn")[piece] * noise((F[e[:, 0]] + F[e[:, 1]]) / 2 + 1.7 * piece[:, None], 0.055, 8, 2)
        self.length = np.add.reduceat((L * longer)[order], start) / size
        give = 1e-5 + fab("bias")[piece] * on_bias
        self.give = np.add.reduceat(give[order], start) / size
        self.rim = np.zeros(self.n, bool)
        self.rim[self.edges[size == 1].ravel()] = True
        a, b = order[start[size == 2]], order[start[size == 2] + 1]
        self.hinge = np.stack([lo[a], hi[a], W[opp[a]], W[opp[b]]], 1)
        # Bending after Bergou and others 2006: the sum of these four points is zero when the cloth is flat.
        self.lever = np.stack([cot1[a] + cot1[b], cot0[a] + cot0[b], -cot0[a] - cot1[a], -cot0[b] - cot1[b]], 1)
        self.stiff = (area[a] + area[b]) / (3 * (fab("bend")[piece[a]] + fab("bend")[piece[b]]) / 2)
        good = (self.hinge[:, 2] != self.hinge[:, 3]) & (np.abs(self.lever).max(1) < 20)
        self.hinge, self.lever, self.stiff = self.hinge[good], self.lever[good], self.stiff[good]
        p, r = rng.permutation(len(self.edges)), rng.permutation(len(self.hinge))
        self.edges, self.length, self.give = self.edges[p], self.length[p], self.give[p]
        self.hinge, self.lever, self.stiff = self.hinge[r], self.lever[r], self.stiff[r]
        ta = area[: len(C)] * fab("weight")[self.piece[C[:, 0]]]
        self.mass = np.maximum(sum(np.bincount(self.tris[:, k], ta / 3, self.n) for k in range(3)), 1e-7)
        self.thick = fab("thick")[self.of]
        self.rub = fab("rub")[self.of]

    def normals(self, x):
        return normals(x, self.tris)


def normals(x, tris):
    q = np.cross(x[tris[:, 1]] - x[tris[:, 0]], x[tris[:, 2]] - x[tris[:, 0]])
    n = np.stack([np.bincount(tris.ravel(), np.repeat(q[:, k], 3), len(x)) for k in range(3)], 1)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


@nb.njit(fastmath=True, cache=True)
def pull(x, w, edges, length, give, dt):
    for k in range(len(edges)):
        i, j = edges[k, 0], edges[k, 1]
        a, b, c = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]
        s = w[i] + w[j]
        if s == 0.0:
            continue
        d = (a * a + b * b + c * c) ** 0.5 + 1e-12
        g = -(d - length[k]) / (s + give[k] / (dt * dt)) / d
        x[i, 0] += w[i] * g * a
        x[i, 1] += w[i] * g * b
        x[i, 2] += w[i] * g * c
        x[j, 0] -= w[j] * g * a
        x[j, 1] -= w[j] * g * b
        x[j, 2] -= w[j] * g * c


@nb.njit(fastmath=True, cache=True)
def unbend(x, w, hinge, lever, stiff, dt):
    for k in range(len(hinge)):
        s = stiff[k] / (dt * dt)
        for c in range(4):
            s += w[hinge[k, c]] * lever[k, c] ** 2
        for a in range(3):
            v = 0.0
            for c in range(4):
                v += lever[k, c] * x[hinge[k, c], a]
            for c in range(4):
                x[hinge[k, c], a] -= w[hinge[k, c]] * lever[k, c] * v / s


@nb.njit(fastmath=True, cache=True)
def lean_on(x, old, w, near, bp, bn, bv, thick, rub, most):
    """Keeps every point outside the nearest place of the body and of the clothes below."""
    slip = np.zeros(3)
    for i in range(len(x)):
        k = near[i]
        if k < 0 or w[i] == 0.0:
            continue
        d = -thick[i]
        for a in range(3):
            d += (x[i, a] - bp[k, a]) * bn[k, a]
        if d >= 0 or d < -0.06:
            continue
        d = max(d, -most)
        along = 0.0
        for a in range(3):
            x[i, a] -= d * bn[k, a]
            slip[a] = x[i, a] - old[i, a] - bv[k, a]
            along += slip[a] * bn[k, a]
        size = 0.0
        for a in range(3):
            slip[a] -= along * bn[k, a]
            size += slip[a] ** 2
        f = min(1.0, rub[i] * (-d) / (size**0.5 + 1e-12))
        for a in range(3):
            x[i, a] -= f * slip[a]


@nb.njit(cache=True)
def close_pairs(x, cell, reach, flat, piece, h, most):
    n, H = len(x), 1 << 18
    head, nxt = np.full(H, -1, np.int64), np.empty(n, np.int64)
    out, c = np.empty((most, 2), np.int64), 0
    key = lambda a, b, d: ((a * 73856093) ^ (b * 19349663) ^ (d * 83492791)) & (H - 1)
    q = np.floor(x / cell).astype(np.int64)
    for i in range(n):
        k = key(q[i, 0], q[i, 1], q[i, 2])
        for t in range(27):
            j = head[key(q[i, 0] + t % 3 - 1, q[i, 1] + (t // 3) % 3 - 1, q[i, 2] + t // 9 - 1)]
            while j >= 0:
                if (x[i, 0] - x[j, 0]) ** 2 + (x[i, 1] - x[j, 1]) ** 2 + (x[i, 2] - x[j, 2]) ** 2 < reach * reach:
                    far = piece[i] != piece[j] or (flat[i, 0] - flat[j, 0]) ** 2 + (flat[i, 1] - flat[j, 1]) ** 2 > (2.1 * h) ** 2
                    if far and c < most:
                        out[c, 0], out[c, 1] = i, j
                        c += 1
                j = nxt[j]
        nxt[i] = head[k]
        head[k] = i
    return out[:c]


@nb.njit(fastmath=True, cache=True)
def apart(x, old, pairs, r, w, rub):
    for k in range(len(pairs)):
        i, j = pairs[k, 0], pairs[k, 1]
        a, b, c = x[i, 0] - x[j, 0], x[i, 1] - x[j, 1], x[i, 2] - x[j, 2]
        e = a * a + b * b + c * c
        s = w[i] + w[j]
        if e >= r * r or e < 1e-14 or s == 0.0:
            continue
        d = e**0.5
        g = min(r - d, 0.001) / d / s
        for q, v in ((0, a), (1, b), (2, c)):
            x[i, q] += w[i] * g * v
            x[j, q] -= w[j] * g * v
            old[i, q] += 0.9 * w[i] * g * v
            old[j, q] -= 0.9 * w[j] * g * v
            slip = (x[i, q] - old[i, q]) - (x[j, q] - old[j, q])
            x[i, q] -= rub * slip * w[i] / s
            x[j, q] += rub * slip * w[j] / s


class Under:
    """What lies below: the moving body and finished garments, each with its place in every frame."""

    def __init__(self):
        self.parts, self.skip = [], np.zeros(0, int)

    def add(self, frames, tris, skip=None, soft=0):
        """skip: 1 or 2 for places that only the left or right sleeve can touch, so that a hand does not drag the shirt along.
        soft: how often a garment is smoothed; cloth on top catches in sharp folds."""
        if soft:
            n = frames.shape[1]
            i, j = tris.ravel(), np.roll(tris, 1, 1).ravel()
            links = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr()
            links.data[:] = 1
            links = diags(1 / np.maximum(np.asarray(links.sum(1)).ravel(), 1)) @ links
            frames = frames.astype(np.float64)
            for at in frames:
                for _ in range(soft):
                    at[:] = (at + links @ at) / 2
        self.parts.append((np.asarray(frames), tris))
        self.skip = np.r_[self.skip, np.zeros(frames.shape[1], int) if skip is None else skip]

    def at(self, f):
        P, N = [], []
        for frames, tris in self.parts:
            i = min(max(f, 0), len(frames) - 1)
            P.append(frames[i].astype(float))
            N.append(normals(P[-1], tris))
        return np.concatenate(P), np.concatenate(N)


def nearest(places, x, reach):
    d, i = cKDTree(places).query(x, distance_upper_bound=reach, workers=4)
    return np.where(np.isfinite(d), i, -1)


def air(x, t):
    """Slow uneven air, so that the left side does not fall like the right one."""
    s = np.zeros_like(x)
    for k, (a, b, d) in enumerate(((5.1, 2.3, 7.7), (9.7, 6.1, 4.3), (15.1, 11.3, 13.9))):
        p = x[:, 0] * a + x[:, 1] * b + x[:, 2] * d + t * (2.1 + k) + k
        s += np.c_[np.sin(p), 0 * p, np.cos(1.3 * p + 2)] / (k + 1)
    return s


def drape(c, under, sewing, total, hold=None, start=None, over=None, inside=None, sleeve=None, blow=(0, 0, 0), log=""):
    """Sews for `sewing` frames, then lets the cloth fall and follow until `total`. Returns its place in every frame.

    hold(frame) -> (points, places): what a drawn waist or a hand keeps in place.
    sleeve: 1 or 2 for the points of the left or right sleeve.
    over: finished clothes on top; they press down the points `inside`, the others lie on them. blow: air in m/s2 and its first and last frame."""
    dt = 1 / FPS / SUBSTEPS
    x, v, w = (c.x if start is None else start).astype(float).copy(), np.zeros_like(c.x), 1 / c.mass
    flat = np.zeros((c.n, 2))
    flat[c.weld] = c.flat
    r, film, t0 = c.h * 0.8, [], time.time()
    if hold:
        w[hold(0)[0]] = 0
    for f in range(total):
        p0, _ = under.at(f - 1)
        p1, pn = under.at(f)
        if over:
            o1, on = over.at(f)
        step = (p1 - p0) / SUBSTEPS
        g = -9.81 * (np.clip((f / sewing - 0.5) / 0.3, 0, 1) if sewing else 1)
        wind = blow[0] * air(x, f / FPS) if blow[1] <= f < blow[2] else 0
        for s in range(SUBSTEPS):
            body = p0 + step * (s + 1)
            if s % 5 == 0:
                near = np.full(len(x), -1)
                for k in np.unique(sleeve):
                    may, mine = np.flatnonzero((under.skip == 0) | (under.skip == k)), sleeve == k
                    hit = nearest(body[may], x[mine], 0.05)
                    near[mine] = np.where(hit < 0, -1, may[hit])
                if over:
                    lid = nearest(o1, x, 0.06)
                    out_, in_ = np.where(inside, -1, lid), np.where(inside, lid, -1)
                pairs = close_pairs(x, c.h * 1.35, c.h * 1.35, flat, c.of, c.h, c.n * 24)
            old = x.copy()
            v[:, 1] += g * dt
            v += wind * dt
            v *= 0.9994 if f > sewing else 0.97
            speed = np.linalg.norm(v, axis=1)
            fast = speed > 3
            v[fast] *= (3 / speed[fast])[:, None]
            x += v * dt
            if hold:
                q, to = hold(f)
                x[q] = old[q] + (to - old[q]) * 0.05
            pull(x, w, c.edges, c.length, c.give, dt)
            pull(x, w, c.edges[::-1], c.length[::-1], c.give[::-1], dt)
            unbend(x, w, c.hinge, c.lever, c.stiff, dt)
            if f > sewing * 0.25:
                apart(x, old, pairs, r, w, 0.15)
            if over:
                still = np.zeros_like(o1)
                lean_on(x, old, w, in_, o1, -on, still, c.thick, c.rub, 0.0004)
                lean_on(x, old, w, out_, o1, on, still, c.thick, c.rub, 0.0004)
            lean_on(x, old, w, near, body, pn, step, c.thick, c.rub, 0.05)
            v = (x - old) / dt
        film.append(x.astype(np.float32))
        if f % 30 == 0 or f == total - 1:
            print(f"{log} frame {f} {time.time() - t0:.0f} s, speed {np.linalg.norm(v, axis=1).mean():.3f}", flush=True)
    stretch = np.linalg.norm(x[c.edges[:, 0]] - x[c.edges[:, 1]], axis=1) / c.length
    straight = c.give < 0.001
    print(log, c.n, "points, threads against the pattern: mean", stretch[straight].mean().round(3), "5 to 95 %", np.percentile(stretch[straight], [5, 95]).round(3))
    return np.array(film)
