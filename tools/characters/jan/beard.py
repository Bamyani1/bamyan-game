"""The hairs of his brows, moustache and beard: small cards that lie on the skin, each with a few drawn hairs. The skin below them only has a soft shade (skin.grown).

python beard.py <out folder> draws the picture of the hairs (beard.png)."""

import sys

import numpy as np

import skin
from wear import Piece

soft = skin.soft
KINDS, W, H = 8, 1024, 512  # side by side in the picture: 0-2 thick stubble, 3-4 thin, 5-6 brow, 7 a few brow hairs that stand alone
GAP = {"lip": 0.0017, "chin": 0.0025, "brow": 0.0017}  # metres between two cards


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def picture(folder, seed=11):
    import cv2

    rng, z = np.random.default_rng(seed), 4
    w = W // KINDS
    #       hairs, roots down to, length, lean, bend, thickness in points
    draw = [(13, 0.45, (0.30, 0.55), 0.14, 0.18, 2.2)] * 3 + [(3, 0.60, (0.18, 0.40), 0.22, 0.16, 1.9)] * 2 + [(12, 0.45, (0.38, 0.55), 0.08, 0.12, 2.2)] * 2 + [(3, 0.45, (0.35, 0.55), 0.10, 0.12, 2.0)]
    alpha, tone = np.zeros((H, W), np.float32), np.full((H, W), 0.8, np.float32)
    for k, (many, down, long, lean, bend, thick) in enumerate(draw):
        A = np.zeros((H * z, w * z), np.float32)
        C = np.full_like(A, 0.8)
        for x, y in zip((rng.permutation(many) + rng.uniform(0.1, 0.9, many)) / many * 0.80 + 0.10, rng.uniform(0.01, down, many)):
            t = np.linspace(0, 1, 14)
            far, a, b = rng.uniform(*long), rng.normal(0, lean), rng.normal(0, bend)
            px, py = (np.clip(x + a * t + b * t * t, 0.02, 0.98) * w), (y + far * t) * H
            half = thick * rng.uniform(0.75, 1.15) / 2 * np.interp(t, [0, 0.12, 0.55, 1], [0.7, 1, 0.85, 0.12])
            q = np.round(np.r_[np.c_[px - half, py], np.c_[px + half, py][::-1]] * z * 16).astype(np.int32)
            cv2.fillPoly(A, [q], 1.0, cv2.LINE_AA, 4)
            cv2.fillPoly(C, [q], float(rng.uniform(0.55, 1.15)), cv2.LINE_AA, 4)
        alpha[:, k * w : (k + 1) * w] = cv2.resize(A, (w, H), interpolation=cv2.INTER_AREA)
        tone[:, k * w : (k + 1) * w] = cv2.resize(C, (w, H), interpolation=cv2.INTER_AREA)
    colour = tone[..., None] * np.array([78, 86, 102])  # blue, green, red: a trace browner than the hair of the head
    cv2.imwrite(f"{folder}/beard.png", np.dstack([colour, alpha.clip(0, 1) * 255]).clip(0, 255).astype(np.uint8))


def roots(P, F, dense, gap, rng):
    """Places on the skin, about `gap` apart where the hair stands thick, and further apart where it is thin."""
    A = P[F]
    area = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) / 2
    many = int(area[dense[F].max(1) > 0.02].sum() / gap**2 * 14)
    chance = area * (dense[F].max(1) > 0.02)
    t = rng.choice(len(F), many, p=chance / chance.sum())
    w = rng.dirichlet(np.ones(3), many)
    q, d = (A[t] * w[..., None]).sum(1), (dense[F[t]] * w).sum(1)
    keep = np.zeros((0, 3))
    for x, k in zip(q[d > 0.08], d[d > 0.08]):
        if not len(keep) or np.linalg.norm(keep - x, axis=1).min() > gap / max(k, 0.3) ** 0.6:
            keep = np.r_[keep, x[None]]
    return keep


def way_of(P, m, brow):
    """Which way the hairs grow at a place, before it is laid into the skin."""
    s, ax = np.sign(P[:, 0]), np.abs(P[:, 0])
    if brow is None:
        above = soft((P[:, 2] - m[61][2] + 0.004) / 0.004)  # moustache
        out = s * soft((ax - 0.001) / 0.018) * (0.85 * above + 0.10)
        return np.c_[out, 0.25 * soft((m[152][2] + 0.012 - P[:, 2]) / 0.012), np.full(len(P), -1.0)]
    t, v, _ = skin.brow_at(P, m, brow)
    up = np.interp(t, [-0.1, 0.06, 0.22, 0.55, 1.0, 1.3], [1.5, 1.15, 0.45, 0.12, -0.22, -0.45]) - np.interp(t, [0, 0.25, 0.6], [0, 0.18, 0.34]) * v
    return np.c_[s * np.interp(t, [-0.1, 0.06, 0.2], [0.25, 0.55, 1.0]), 0 * t, up]


def cards(name, P, F, N, tree, q, way, long, wide, kind, lift, weights, names, rng, parts=3):
    """One card for every root: both edges follow the skin, the tip stands a little off."""
    from mathutils import Vector

    n, on = len(q), lambda x: np.array([[*a, *b] for a, b in ((r[0], r[1]) for r in (tree.find_nearest(Vector(p)) for p in x))])
    way = way + rng.normal(0, 0.10, (n, 3)) * np.linalg.norm(way, axis=1, keepdims=True)
    line, dirs = [], []
    at = q.copy()
    for k in range(parts + 1):
        r = on(at)
        g = unit(r[:, 3:])
        d = unit(way - g * (way * g).sum(1, keepdims=True))
        across = np.cross(d, g)
        for s in (-1, 1):
            e = on(at + across * s * wide[:, None] / 2)
            line.append(e[:, :3] + unit(e[:, 3:]) * (0.00012 + lift * (k / parts) ** 1.4 * rng.uniform(0.7, 1.3, n))[:, None])
        dirs.append((d, g))
        at = r[:, :3] + d * long[:, None] / parts
    p = np.stack(line, 1).reshape(-1, 3)  # root to tip, left and right
    base = (np.arange(n)[:, None] * (parts + 1) * 2 + np.arange(parts)[None] * 2)
    f = np.stack([base, base + 1, base + 3, base + 2], -1).reshape(-1, 4)
    flip = rng.random(n) < 0.5
    side = np.stack([np.where(flip, 0.99, 0.01), np.where(flip, 0.01, 0.99)], 1)[:, None]
    uv = np.stack(np.broadcast_arrays((kind[:, None, None] + side) / KINDS, np.linspace(0.004, 0.996, parts + 1)[None, :, None]), -1).reshape(-1, 2)
    x = Piece(name, p, f.tolist(), np.broadcast_to(weights, (len(p), len(weights))).copy(), names)
    x.uv = [uv[i] for i in f]
    x.normal = np.repeat(np.stack([g for _, g in dirs], 1), 2, 1).reshape(-1, 3)
    x.colour = np.repeat(np.stack([d for d, _ in dirs], 1), 2, 1).reshape(-1, 3) * 0.5 + 0.5
    x.shade = np.repeat(rng.uniform(0.75, 1.05, n), (parts + 1) * 2)
    x.sheet, x.grown = "beard", True  # its picture, and that every card goes with the skin it stands on
    return x


def make(P, faces, H, weights, names, seed=3):
    """P, faces: the finer skin; H: skin.Head."""
    from mathutils.bvhtree import BVHTree

    rng, m = np.random.default_rng(seed), H.mark
    near = (P[:, 1] < -0.02) & (P[:, 2] > m[152][2] - 0.03) & (P[:, 2] < m[9][2] + 0.04)
    F = np.array([(f[0], f[j], f[j + 1]) for f in faces if near[f].all() for j in range(1, len(f) - 1)])
    N = skin.normals(P, F)
    tree = BVHTree.FromPolygons(P.tolist(), F.tolist())
    out = []
    dense = skin.stands(P, m) * (N[:, 1] < 0.35)
    lip = soft((P[:, 2] - m[17][2] + 0.008) / 0.004)
    for name, d in (("lip", dense * lip), ("chin", dense * (1 - lip))):
        q = roots(P, F, d, GAP[name], rng)
        n, thick = len(q), skin.stands(q, m)
        long = rng.uniform(0.0050, 0.0085, n) * (0.60 + 0.40 * thick)
        wide = rng.uniform(0.0034, 0.0046, n) * (1.25 if name == "chin" else 1.0)
        kind = np.where(rng.random(n) < soft((thick - 0.25) / 0.6), rng.integers(0, 3, n), rng.integers(3, 5, n))
        out.append(cards(name, P, F, N, tree, q, way_of(q, m, None), long, wide, kind, 0.0011 if name == "chin" else 0.0008, weights, names, rng))
    for line, s in zip(skin.BROWS, (-1, 1)):
        t, v, _ = skin.brow_at(P, m, line)
        top = lambda t: np.interp(t, [0, 0.35, 0.65], [0.58, 0.66, 0.95])  # near the nose they grow upwards, out of the brow
        d = soft((np.where(v > 0, top(t), 1.0) - np.abs(v)) / 0.5) * soft((t + 0.06) / 0.22) * soft((1.06 - t) / 0.20) * np.interp(t, [0, 0.2, 0.7, 1.1], [0.8, 1, 0.9, 0.7]) * (P[:, 0] * s > 0) * (P[:, 1] < -0.05)
        q = roots(P, F, d * (d > 0.2), GAP["brow"], rng)
        t, v, _ = skin.brow_at(q, m, line)
        on = v < top(t) - 0.1
        n, q, t, v = on.sum(), q[on], t[on], v[on]
        long = rng.uniform(0.0060, 0.0085, n) * np.interp(t, [-0.05, 0.10, 0.28, 0.8, 1.05], [0.45, 0.62, 1, 1, 0.62]) * (1 - 0.35 * soft((np.abs(v) - 0.3) / 0.6))  # short at the edges, so that no hair stands alone
        kind = np.where(rng.random(n) < np.interp(t, [0, 0.12, 0.3, 0.9, 1.1], [0.15, 0.4, 0.85, 0.75, 0.4]), rng.integers(5, 7, n), 7)
        out.append(cards("brow", P, F, N, tree, q, way_of(q, m, line), long, rng.uniform(0.0026, 0.0036, n), kind, 0.0006, weights, names, rng))
    return out


if __name__ == "__main__":
    picture(sys.argv[1])
