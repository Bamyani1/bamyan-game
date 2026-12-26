"""Jan's shirt: one thin, plain, dark layer that hangs loose over the trousers. Mostly its front shows, between the edges of the jacket."""

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter

import trousers
from fall import fall, skin
from wear import Piece

HEM, TOP = 0.866, 1.465
ROUND, ROWS = 96, 64


def calm(p):
    """Cloth over the hips follows the legs only a little, least at the back; the rest goes with the hips."""
    legs = [i for i, n in enumerate(p.names) if "Thigh" in n]
    share = p.weights[:, legs] * np.interp(p.points[:, 1], [-0.10, 0.03], [0.45, 0.85])[:, None]
    p.weights[:, legs] -= share
    p.weights[:, p.names.index("Pelvis")] += share.sum(1)
    return p


def make(suit, bodies):
    body = suit.mesh().without(("Forearm", "Hand", "Finger"), 0.05).without(("UpperArm",), 0.6)
    tri = np.array([(f[0], f[k], f[k + 1]) for f in body.faces for k in range(1, len(f) - 1)])
    tree = BVHTree.FromPolygons(body.points.tolist(), tri.tolist())
    a = np.arange(ROUND) / ROUND * 2 * np.pi - np.pi  # 0 in front, his left positive
    z = np.linspace(HEM, TOP, ROWS)
    way = np.c_[np.sin(a), -np.cos(a)]
    mid = np.interp(z, [0.86, 1.0, 1.2, 1.40, 1.46], [0.0, 0.0, 0.006, 0.014, 0.012])
    rise = -np.cos(a) * np.interp(z, [HEM, 1.0, 1.25, TOP], [-0.010, 0, 0, 0.036])[:, None]  # shorter in front, higher at the nape
    r = np.zeros((ROWS, ROUND))
    for i, h in enumerate(z):
        for j, d in enumerate(way):
            hit = tree.ray_cast(Vector((d[0] * 0.6, mid[i] + d[1] * 0.6, h + rise[i, j])), Vector((-d[0], -d[1], 0)))
            r[i, j] = 0.6 - hit[3] if hit[0] else 0.08
    r = gaussian_filter(r, (2.5, 3), mode=("nearest", "wrap")) + np.interp(z, [1.20, 1.34, 1.41, TOP], [0.010, 0.0035, 0.006, 0.014])[:, None]
    x, y = trousers.oval(a[None], *(np.array(t)[:, None] for t in trousers.table(trousers.HIP, z)), 2.25)
    r = np.maximum(r, np.hypot(x, y) + np.interp(z, [0.86, 0.90, 1.0, 1.1], [0.0125, 0.0125, 0.010, -0.05])[:, None])
    r = gaussian_filter(r, (1.5, 1.5), mode=("nearest", "wrap"))
    points = np.stack([way[:, 0] * r, mid[:, None] + way[:, 1] * r, z[:, None] + rise], -1)
    turned = points[:2].copy()  # the hem, turned in
    turned[..., :2] -= way * np.array([0.0035, 0.0040])[:, None, None]
    turned[0, :, 2] += 0.0015
    points = np.concatenate([turned[1:], turned[:1], points]).reshape(-1, 3)
    n = ROWS + 2
    faces = [[i * ROUND + j, i * ROUND + (j + 1) % ROUND, (i + 1) * ROUND + (j + 1) % ROUND, (i + 1) * ROUND + j] for i in range(n - 1) for j in range(ROUND)]
    W = np.zeros((len(points), len(suit.names)))
    for i, q in enumerate(points):
        hit, _, k, _ = tree.find_nearest(Vector(q))
        d = 1 / (np.linalg.norm(body.points[tri[k]] - np.array(hit), axis=1) + 1e-4)
        W[i] = d @ body.weights[tri[k]] / d.sum()
    p = Piece("shirt", points, faces, W, suit.names)
    turn = np.append(a, np.pi)
    at = lambda i, j: [(turn[j] / np.pi + 1) / 2, (points[i * ROUND + j % ROUND, 2] - 0.84) / 0.68]  # once round is the whole width
    p.uv = [np.array([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]) for i in range(n - 1) for j in range(ROUND)]
    row = np.repeat(np.arange(n), ROUND)
    longer = lambda m, d: 1 + np.interp(m[:, 2], [HEM, 0.90, 1.0, 1.15, 1.3], [0.0, 0.025, 0.04, 0.02, 0.0]) * np.abs(d[:, 2])
    p.points = fall(p.points, p.faces, points[:, 2] > 1.25, *skin(*bodies), longer, weight=0.15, bend=8e-6, stay=2.5, worn=0.035, seconds=1.0, thick=0.004, seed=7, rough=0.0005)
    edge = p.points[row == 2]
    edge = sum(np.roll(edge, k, 0) for k in range(-3, 4)) / 7  # an even hem line
    lift = edge - p.points[row == 2]
    for i, k in ((0, 1), (1, 1), (2, 1), (3, 0.7), (4, 0.35)):
        p.points[row == i] += lift * k
    p.points[row == 1] = p.points[row == 2] - np.c_[way * 0.004, np.full(ROUND, -0.0015)]
    p.points[row == 0] = p.points[row == 3] - np.c_[way * 0.0035, np.zeros(ROUND)]
    return calm(p.soften_weights(10))
