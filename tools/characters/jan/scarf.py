"""Jan's grey checked shemagh, worn round the neck: a loose roll, a pointed front in two layers, five tassels."""

import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

from wear import Piece, bend, curve, grid, solid, tube, unbend

TIP = 1.285
# middle of the roll from the front to the back on his left: place, half thickness, half height
ROLL = np.array([[0.0, -0.064, 1.452, 0.021, 0.027], [0.036, -0.056, 1.457, 0.021, 0.027], [0.066, -0.030, 1.472, 0.021, 0.028], [0.079, 0.008, 1.490, 0.018, 0.027], [0.066, 0.050, 1.505, 0.013, 0.024], [0.036, 0.074, 1.512, 0.010, 0.021], [0.0, 0.082, 1.514, 0.009, 0.020]])


def roll(n=120, m=28):
    whole = np.r_[ROLL, (ROLL * [-1, 1, 1, 1, 1])[1:-1][::-1]]
    a, b = curve(whole[:, :3], n, True), curve(np.c_[whole[:, 3:], whole[:, 0]], n, True)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    near = lambda k: np.interp(t, np.linspace(0, 2 * np.pi, len(whole) + 1), np.r_[whole[:, k], whole[0, k]])
    thick, high = near(3), near(4)
    way = np.roll(a, -1, 0) - np.roll(a, 1, 0)
    out = np.cross(way, [0, 0, 1.0])
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    c = np.linspace(0, 2 * np.pi, m, endpoint=False)
    p = np.zeros((n, m, 3))
    for i in range(n):
        # three folds that wander round the roll
        turn = c + 0.55 * np.sin(t[i] - 0.6) + 0.25 * np.sin(2 * t[i])
        fold = 1 - 0.20 * np.abs(np.sin(1.5 * turn + 0.4)) ** 6 - 0.10 * np.abs(np.cos(2.5 * turn + 1.2 * np.sin(t[i]))) ** 8
        r = fold * (1 + 0.08 * noise.noise(Vector((np.cos(t[i]) * 3, np.sin(t[i]) * 3, 1.0))))
        x, z = np.sign(np.cos(c)) * np.abs(np.cos(c)) ** 0.8 * thick[i] * r, np.sign(np.sin(c)) * np.abs(np.sin(c)) ** 0.9 * high[i] * r
        # the outer side hangs a little lower than the inner one
        p[i] = a[i] + out[i] * x[:, None] + np.array([0, 0, 1.0]) * (z - 0.25 * x)[:, None]
    bump = np.array([noise.noise(Vector(q * 38)) for q in p.reshape(-1, 3)]).reshape(n, m)
    p += out[:, None] * (bump * 0.0025 * np.cos(c)[None])[..., None]
    faces = [[i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)]
    p = p.reshape(-1, 3)
    f = faces[0]
    if np.cross(p[f[1]] - p[f[0]], p[f[2]] - p[f[0]]) @ (p[f[0]] - a[0]) < 0:
        faces = [q[::-1] for q in faces]
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(a, axis=0), axis=1))]
    ring = np.linalg.norm(p.reshape(n, m, 3)[0] - np.roll(p.reshape(n, m, 3)[0], 1, 0), axis=1).sum()
    uv = np.c_[np.repeat(way, m), np.tile(c / (2 * np.pi) * ring, n)]
    return p, faces, uv


def front(below, tip, half, gap, seed, nu=49, nv=40):
    """The pointed front, lying on the shirt."""
    u, v = np.linspace(-1, 1, nu), np.linspace(0, 1, nv) ** 0.9
    U, V = np.meshgrid(u, v)
    w = half * (1 - V) * (1 + 0.16 * V) + 0.0035
    x = tip[0] * V + U * w
    low = 1.462 + (tip[1] - 1.462) * V
    z = low + 0.022 * (U * (1 - V)) ** 2 + 0.010 * (1 - np.abs(U)) * 0 - 0.006 * np.abs(U) * V
    y = np.zeros_like(x)
    for i in np.ndindex(x.shape):
        hit = below.ray_cast(Vector((x[i], -0.6, z[i])), Vector((0, 1, 0)))
        y[i] = min(hit[0][1], 0.0) if hit[0] else 0.0
    # taut cloth: bridges hollows, never sinks in
    floor = y - gap
    y = floor.copy()
    for _ in range(60):
        s = y.copy()
        s[1:-1, 1:-1] = (y[2:, 1:-1] + y[:-2, 1:-1] + y[1:-1, 2:] + y[1:-1, :-2]) / 4
        s[0], s[-1] = y[0], floor[-1]
        y = np.minimum(s, floor)
    # folds: hanging bows under the roll, and soft ridges that run to the point
    bow = np.sin(2 * np.pi * (V * 5.2 - 1.1 * (1 - U**2) + 0.12 * seed)) * np.exp(-V * 3.2) * (1 - U**4)
    ridge = np.cos(np.pi * (U * 2.6 + 0.35 * np.sin(3 * V + seed))) * (0.35 + V) * (1 - V) ** 0.5
    rough = np.array([noise.noise(Vector((a * 30, b * 22, seed * 3.1))) for a, b in zip(x.ravel(), z.ravel())]).reshape(x.shape)
    y -= 0.0042 * np.maximum(bow, -0.3) + 0.0026 * np.maximum(ridge, -0.4) + 0.0022 * (rough + 0.5)
    p = np.stack([x, y, z], -1)
    q = p + np.array([0, 0.0016, 0])
    n = nu * nv
    f = grid(nu, nv)
    # a face looks to the front (-y)
    a = p.reshape(-1, 3)
    if np.cross(a[f[0][1]] - a[f[0][0]], a[f[0][2]] - a[f[0][0]])[1] > 0:
        f = [g[::-1] for g in f]
    i = np.arange(n).reshape(nv, nu)
    rim = np.r_[i[:, 0], i[-1, 1:], i[:-1, -1][::-1]]
    faces = f + [[k + n for k in g[::-1]] for g in f] + [[int(rim[k]), int(rim[k]) + n, int(rim[k + 1]) + n, int(rim[k + 1])] for k in range(len(rim) - 1)]
    # flat picture: metres from the two edges of the point, along which the bands are woven
    e = np.arctan2(half, 1.462 - tip[1])
    dx, dz = x - tip[0], z - tip[1]
    uv = np.stack([dz * np.sin(e) + dx * np.cos(e), dz * np.sin(e) - dx * np.cos(e)], -1).reshape(-1, 2)
    return np.r_[a, q.reshape(-1, 3)], faces, np.r_[uv, uv], p


def tassel(at, long, seed):
    rng = np.random.default_rng(seed)
    top = np.asarray(at, float)
    out = [tube(curve([top + [0, 0, 0.004], top - [0, 0, 0.004], top - [0, 0, 0.011]], 6), [0.0012, 0.0022, 0.0030, 0.0032, 0.0026, 0.0024], 7)]
    for k in range(9):
        a = 2 * np.pi * k / 9
        d = np.array([np.cos(a), np.sin(a) * 0.8, 0])
        s = top - [0, 0, 0.009] + d * 0.0014
        e = top + d * rng.uniform(0.003, 0.0065) - [0, 0, long * rng.uniform(0.9, 1.08)]
        out.append(tube(curve([s, (s + e) / 2 + d * 0.0016 + rng.normal(0, 0.0008, 3), e], 7), np.linspace(0.0016, 0.0007, 7), 5))
    return out


def make(suit, pose, under):
    """under: pieces the front lies on, such as the shirt."""
    names = suit.names
    one = lambda **k: np.array([k.get(n, 0.0) for n in names])
    V, W, G, k = [], [], [], 0
    pieces = [Piece("body", suit.points, suit.skin.tolist(), suit.weights, names)] + list(under)
    for x in pieces:
        V.append(bend(x.points, x.weights, pose))
        W.append(x.weights)
        G += [[i + k for i in f] for f in x.faces]
        k += len(x.points)
    below = BVHTree.FromPolygons(np.concatenate(V).tolist(), G)
    chest, collar = one(Spine2=1.0), one(Spine2=0.45, Neck=0.55)
    done = {}

    def add(kind, name, made, w):
        x = solid(name, made, w, names)
        x.points = unbend(x.points, x.weights, pose)
        done.setdefault(kind, []).append(x)

    add("scarf", "roll", roll(), collar)
    mix = lambda p: (lambda t: collar * t + chest * (1 - t))(np.clip((p[:, 2:3] - 1.40) / 0.06, 0, 1))
    for name, tip, half, gap, seed in (("under", (0.026, TIP + 0.022), 0.096, 0.0045, 2.0), ("front", (-0.002, TIP), 0.094, 0.0095, 0.0)):
        p, f, uv, g = front(below, tip, half, gap, seed)
        add("scarf", name, (p, f, uv), mix(p))
        for i, (row, col) in enumerate(((39, 24), (31, 0), (32, 48)) if name == "front" else ((35, 48), (39, 24))):
            for part in tassel(g[row, col] - [0, 0.0005, 0.001], 0.052 if row == 39 else 0.044, i + 7 * int(seed)):
                add("fringe", "tassel", part, chest)
    return done
