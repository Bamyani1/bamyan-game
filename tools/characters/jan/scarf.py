"""Jan's grey checked shemagh, worn round the neck: two loose rolls, below them the point of the cloth in soft folds, knotted tassels; or pulled over the nose against the dust.

The places are measured in the pictures of the scarf round his neck; cloth.py lays those pictures on it.
"""

import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

from wear import Piece, bend, curve, grid, solid, tube, unbend

WIDE = 0.60  # metres across the flat picture
# middle of the two rolls from the front to the back on his left: place, half thickness, half height, how far the lower side stands out
UPPER = np.array([[0.0, -0.065, 1.470, 0.013, 0.016, 0.5], [0.028, -0.059, 1.477, 0.013, 0.017, 0.4], [0.054, -0.037, 1.493, 0.013, 0.017, 0.3], [0.068, -0.002, 1.510, 0.012, 0.018, 0.2], [0.064, 0.036, 1.520, 0.010, 0.017, 0.1], [0.040, 0.064, 1.528, 0.009, 0.016, 0.1], [0.0, 0.074, 1.531, 0.008, 0.016, 0.1]])
LOWER = np.array([[0.0, -0.079, 1.444, 0.013, 0.018, 0.5], [0.034, -0.072, 1.451, 0.014, 0.019, 0.5], [0.068, -0.050, 1.468, 0.017, 0.022, 0.4], [0.087, -0.010, 1.484, 0.016, 0.025, 0.3], [0.081, 0.036, 1.500, 0.012, 0.023, 0.2], [0.048, 0.072, 1.506, 0.010, 0.022, 0.1], [0.0, 0.084, 1.508, 0.009, 0.021, 0.1]])
# outer edge of the point: half width, height
EDGE = np.array([[0.098, 1.482], [0.093, 1.462], [0.080, 1.416], [0.065, 1.377], [0.049, 1.341], [0.021, 1.303], [0.0, 1.283]])
NECK = np.array([[0.0, 1.440], [0.030, 1.446], [0.060, 1.463], [0.100, 1.487]])  # where it comes out from under the rolls


def roll(shape, seed, n=112, m=22):
    whole = np.r_[shape, (shape * [-1, 1, 1, 1, 1, 1])[1:-1][::-1]]
    whole = np.roll(whole, len(whole) // 2, 0)  # begins at the back
    a = curve(whole[:, :3], n, True)
    t = np.linspace(0, 1, n, endpoint=False)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[whole, whole[:1]][:, :3], axis=0), axis=1))]
    thick, high, lean = (np.interp(t * d[-1], d, np.r_[whole[:, k], whole[0, k]]) for k in (3, 4, 5))
    way = np.roll(a, -1, 0) - np.roll(a, 1, 0)
    out = np.cross(way, [0, 0, 1.0])
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    out *= np.sign((out * (a - [0, 0.01, 0]))[:, :2].sum(1, keepdims=True))
    c = np.linspace(0, 2 * np.pi, m, endpoint=False) + np.pi  # the cut lies inside, at the neck
    p = np.zeros((n, m, 3))
    for i in range(n):
        q = 2 * np.pi * t[i]
        turn = c + 0.7 * np.sin(q + seed) + 0.35 * np.sin(2 * q + 2 * seed)
        fold = 1 - 0.24 * np.abs(np.sin(1.5 * turn + seed)) ** 7 - 0.12 * np.abs(np.cos(2.5 * turn + 1.3 * np.sin(q + seed))) ** 9
        slack = 1 + 0.16 * noise.noise(Vector((np.cos(q) * 2.2, np.sin(q) * 2.2, seed)))
        x = np.sign(np.cos(c)) * np.abs(np.cos(c)) ** 0.85 * thick[i] * fold * slack
        z = np.sign(np.sin(c)) * np.abs(np.sin(c)) ** 0.9 * high[i] * fold * slack
        p[i] = a[i] + out[i] * (x - lean[i] * z * 0.5)[:, None] + np.array([0, 0, 1.0]) * z[:, None]
    bump = np.array([noise.noise(Vector(q * 34 + seed)) for q in p.reshape(-1, 3)]).reshape(n, m)
    p += out[:, None] * (bump * 0.0030 * np.maximum(np.cos(c), 0)[None])[..., None]
    faces = [[i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m] for i in range(n) for j in range(m)]
    p = p.reshape(-1, 3)
    f = faces[m // 2]
    if np.cross(p[f[1]] - p[f[0]], p[f[2]] - p[f[0]]) @ (p[f[0]] - a[0]) < 0:
        faces = [q[::-1] for q in faces]
    along, ring = d[-1] / n, 2 * np.pi * np.hypot(thick, high).mean() / 1.2
    uv = [np.array([[(i + (1 if i == 0 and wrap else 0) * n) * along, (j + (1 if j == 0 and up else 0) * m) / m * ring] for i, j in ij]) for ij, wrap, up in (([(k // m, k % m) for k in q], any(k // m == n - 1 for k in q), any(k % m == m - 1 for k in q)) for q in faces)]
    return p, faces, uv


def point(below, gap=0.0075, nu=57, nv=44):
    """The hanging point, lying on the shirt: u from his right to his left edge, v from the neck down."""
    u, v = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
    U, V = np.meshgrid(u, v)
    x, z = np.zeros_like(U), np.zeros_like(U)
    order = np.argsort(EDGE[:, 1])
    for i in range(nu):  # every thread runs from the neck to a place on the lower edge
        s = abs(u[i])
        far = np.interp(s, [0, 0.12, 0.34, 0.55, 0.76, 0.92, 1], np.arange(7)[::-1])
        ex, ez = np.interp(far, np.arange(7), EDGE[:, 0]), np.interp(far, np.arange(7), EDGE[:, 1])
        nx = 0.100 * s
        nz = np.interp(nx, NECK[:, 0], NECK[:, 1])
        x[:, i], z[:, i] = np.sign(u[i]) * (nx + (ex - nx) * v), nz + (ez - nz) * v
    y = np.zeros_like(x)
    for i in np.ndindex(x.shape):
        hit = below.ray_cast(Vector((x[i], -0.6, z[i])), Vector((0, 1, 0)))
        y[i] = min(hit[0][1], 0.0) if hit[0] else 0.0
    y[0] = np.interp(np.abs(x[0]), LOWER[:, 0][:4], LOWER[:, 1][:4])  # tucked into the lower roll
    floor = y - gap
    y = floor.copy()
    for _ in range(90):  # taut cloth: bridges hollows, never sinks in
        s = y.copy()
        s[1:-1, 1:-1] = (y[2:, 1:-1] + y[:-2, 1:-1] + y[1:-1, 2:] + y[1:-1, :-2]) / 4
        y = np.minimum(s, floor)
    half = np.interp(z, EDGE[order, 1], EDGE[order, 0])
    e = (half - np.abs(x)) * 0.80  # metres from the outer edge, along which the folds run
    side = np.sign(x)
    wander = 0.0035 * np.sin(z * 55 + side * 1.7) + 0.002 * np.sin(z * 110 + side)
    ridge = lambda at, wide: np.exp(-(((e + wander - at) / wide) ** 2))
    fade = np.clip((z - 1.300) / 0.05, 0, 1) * np.clip((e - 0.001) / 0.006, 0, 1)
    folds = 0.0052 * ridge(0.010, 0.0042) + 0.0048 * ridge(0.024 + 0.004 * side, 0.0052) + 0.0040 * ridge(0.043, 0.0075) * np.clip((z - 1.36) / 0.04, 0, 1)
    bow = np.sin(2 * np.pi * ((z - np.interp(np.abs(x), NECK[:, 0], NECK[:, 1])) / 0.030 + 0.1)) * np.exp(-np.maximum(np.interp(np.abs(x), NECK[:, 0], NECK[:, 1]) - z, 0) / 0.028)
    rough = np.array([noise.noise(Vector((a * 24, b * 17, 3.1))) for a, b in zip(x.ravel(), z.ravel())]).reshape(x.shape)
    y -= folds * fade + 0.0034 * np.maximum(bow, -0.4) * np.clip(1 - np.abs(x) / 0.07, 0, 1) + 0.0030 * (rough + 0.4)
    y[:3] += np.array([0.004, 0.002, 0.001])[:, None]
    p = np.stack([x, y, z], -1)
    q = p + np.array([0, 0.0018, 0])
    n, f, a = nu * nv, grid(nu, nv), p.reshape(-1, 3)
    if np.cross(a[f[0][1]] - a[f[0][0]], a[f[0][2]] - a[f[0][0]])[1] > 0:  # a face looks to the front (-y)
        f = [g[::-1] for g in f]
    i = np.arange(n).reshape(nv, nu)
    rim = i[-1]
    faces = f + [[k + n for k in g[::-1]] for g in f] + [[int(rim[k]), int(rim[k]) + n, int(rim[k + 1]) + n, int(rim[k + 1])] for k in range(len(rim) - 1)]
    uv = np.c_[x.ravel() + 0.11, z.ravel() - 1.28]
    return np.r_[a, q.reshape(-1, 3)], faces, np.r_[uv, uv], p


def tassel(at, long, seed, lean=0.0):
    """A knot and under it a tied bundle of threads."""
    rng = np.random.default_rng(seed)
    top = np.asarray(at, float)
    line = curve([top + [0, 0, 0.005], top - [0, 0, 0.004], top - [lean * 0.3, 0.001, 0.014], top - [lean, 0.001, long]], 13)
    p, f, uv = tube(line, np.interp(np.arange(13), [0, 1, 2, 3, 4, 7, 11, 12], [0.0012, 0.0030, 0.0042, 0.0036, 0.0026, 0.0040, 0.0056, 0.0050]), 14, flat=0.7)
    q = p.reshape(13, 14, 3)
    threads = np.where(np.arange(14) % 2, 0.72, 1.12)[None] + rng.normal(0, 0.07, (13, 14))
    low = np.clip((np.arange(13) - 4) / 3, 0, 1)[:, None]
    q[:] = line[:, None] + (q - line[:, None]) * (1 + (threads - 1) * low)[..., None]
    q[-1, :, 2] += rng.uniform(-0.004, 0.003, 14)
    out = [(q.reshape(-1, 3), f, uv)]
    for k in range(4):
        a = rng.uniform(0, 2 * np.pi)
        d = np.array([np.cos(a), np.sin(a) * 0.7, 0])
        e = line[-1] + d * rng.uniform(0.004, 0.008) - [0, 0, rng.uniform(-0.002, 0.006)]
        out.append(tube(curve([line[5] + d * 0.002, (line[5] + e) / 2 + d * 0.003, e], 5), np.linspace(0.0010, 0.0005, 5), 4))
    return out


def mask(suit, pose, n=104, m=36):
    """The scarf pulled over the nose: one taut turn from below the eyes, under the ears, down into the roll; bows of cloth under the chin."""
    from head import NAPE, SIZE

    names = suit.names
    size = (1 + (SIZE - 1) * np.clip((suit.points[:, 2:] - 1.44) / 0.07, 0, 1))
    tree = BVHTree.FromPolygons(bend(NAPE + (suit.points - NAPE) * size, suit.weights, pose).tolist(), suit.skin.tolist())
    a = np.linspace(-np.pi, np.pi, n, endpoint=False)
    deg = np.abs(np.degrees(a))
    top = np.interp(deg, [0, 8, 18, 38, 62, 86, 110, 145, 180], [1.6215, 1.6195, 1.6130, 1.6110, 1.6010, 1.5790, 1.5600, 1.5380, 1.5300])
    low = np.interp(deg, [0, 40, 90, 180], [1.440, 1.448, 1.476, 1.500])
    v = np.linspace(0, 1, m)
    z = top[:, None] + (low - top)[:, None] * v
    way = np.stack([np.sin(a), -np.cos(a)], -1)
    mid = np.array([0.0, 0.004])
    floor = np.zeros((n, m))
    for i, j in np.ndindex(n, m):
        d = Vector((*way[i], 0))
        hit = tree.ray_cast(Vector((*mid, z[i, j])) + d * 0.3, -d)[3]
        floor[i, j] = 0.3 - (hit or 0.25) + 0.0028
        if 70 < deg[i] < 118 and z[i, j] > 1.545:  # behind the ears it lies on the neck
            floor[i, j] = min(floor[i, j], 0.078)
    roll_ = np.interp(deg, [0, 30, 62, 96, 130, 180], [0.082, 0.082, 0.085, 0.080, 0.072, 0.080])  # ends inside the roll
    floor[:, -1] = roll_
    r = floor.copy()
    c, s_ = way[:, None, 0], way[:, None, 1]
    for _ in range(600):  # taut cloth: bridges hollows, never sinks in
        p = np.stack([r * c, r * s_], -1)
        q = p.copy()
        q[:, 1:-1] = (np.roll(p, 1, 0) + np.roll(p, -1, 0))[:, 1:-1] * 0.25 + (p[:, 2:] + p[:, :-2]) * 0.25
        q[:, 0] = (np.roll(p, 1, 0) + np.roll(p, -1, 0))[:, 0] / 2
        r = np.maximum(np.linalg.norm(q, axis=-1), floor)
        r[:, -1] = roll_
    # pleats fan out from behind the ear to the nose and the chin, two soft bows hang under the chin
    A = np.degrees(a)[:, None]
    side = np.sign(A)
    fan = v * 6.2 + 0.55 * np.sin(np.radians(A * 1.7) + side * 0.8) + 0.25 * np.sin(np.radians(A * 4.1))
    pleat = np.abs(np.sin(np.pi * fan)) ** 1.6
    much = np.interp(np.abs(A), [0, 22, 50, 85, 125, 180], [0.0, 0.10, 0.55, 1.0, 0.8, 0.4]) * (0.75 + 0.25 * np.sin(v * 9 + side))
    chin = np.clip((1.545 - z) / 0.035, 0, 1) * np.clip((1 - v) / 0.15, 0, 1) * np.interp(np.abs(A), [0, 45, 80], [1, 0.8, 0])
    sag = z - 0.036 * (1 - np.cos(np.radians(np.clip(A, -90, 90)))) + 0.004 * np.sin(np.radians(A * 2 + 30))
    bow = np.sin(2 * np.pi * (sag - 1.452) / 0.036)
    rough = np.array([noise.noise(Vector((x * 26, y * 26, w * 26))) for x, y, w in np.stack([r * c, r * s_, z], -1).reshape(-1, 3)]).reshape(n, m)
    edge = np.clip(v / 0.07, 0, 1)
    lip = 0.0016 * np.exp(-(((v - 0.10 - 0.03 * np.sin(np.radians(A * 3 + 40))) / 0.035) ** 2)) * np.clip((np.abs(A) - 10) / 15, 0, 1)
    r = r + (0.0040 * pleat * much + lip + 0.0022 * (rough + 0.3)) * edge * np.clip((1 - v) / 0.06, 0, 1) + (0.0055 * np.maximum(bow, -0.3) + 0.0012) * chin
    # the hem is turned in
    r, z = np.c_[floor[:, 1] - 0.0012, floor[:, 0] - 0.0010, r[:, 0] - 0.0006, r], np.c_[z[:, 1] - 0.002, top - 0.0030, top + 0.0014, z]
    m += 3
    p = np.stack([mid[0] + r * way[:, :1], mid[1] + r * way[:, 1:], z], -1)
    faces = [[i * m + j, i * m + j + 1, (i + 1) % n * m + j + 1, (i + 1) % n * m + j] for i in range(n) for j in range(m - 1)]
    k = p[:, m // 2]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(k, axis=0), axis=1))]
    whole = along[-1] + np.linalg.norm(k[0] - k[-1])
    down = np.cumsum(np.c_[np.zeros(n), np.linalg.norm(np.diff(p, axis=1), axis=2)], 1)
    p = p.reshape(-1, 3)
    f = faces[(n // 2) * (m - 1) + m // 2]  # in front, must look at -y
    if np.cross(p[f[1]] - p[f[0]], p[f[2]] - p[f[0]])[1] > 0:
        faces = [q[::-1] for q in faces]
    t = lambda x: x * x * (3 - 2 * x)
    chin = np.repeat(np.interp(deg, [0, 50, 95], [1.462, 1.472, 1.500]), m)  # in front it goes along with the chin when he looks down
    head, neck = t(np.clip((p[:, 2] - chin) / 0.055, 0, 1)), t(np.clip((p[:, 2] - 1.445) / 0.055, 0, 1))
    w = np.zeros((len(p), len(names)))
    for b, x in (("Head", head), ("Neck", (1 - head) * (0.55 + 0.45 * neck)), ("Spine2", (1 - head) * 0.45 * (1 - neck))):
        w[:, names.index(b)] = x
    seam = [np.array([[along[k // m] + (whole if k // m == 0 and any(q_ // m == n - 1 for q_ in q) else 0), down[k // m, k % m]] for k in q]) for q in faces]
    x = solid("mask", (p, faces, np.zeros((len(p), 2))), w, names)
    x.uv = [(q + [0.01, 0.01]) / WIDE for q in seam]  # its own picture
    x.points = unbend(x.points, x.weights, pose)
    return x


def make(suit, pose, under, over=False):
    """under: pieces the front lies on, such as the shirt; over: pulled over the nose."""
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

    def picture(made, at):
        """Its place in the one flat picture of the scarf."""
        for x in done["scarf"][-1:]:
            x.uv = [(np.asarray(t) + at) / WIDE for t in made]

    p, f, uv = roll(LOWER, 1.3)
    add("scarf", "lower", (p, f, np.zeros((len(p), 2))), collar)
    picture(uv, (0.01, 0.225))
    if over:
        done["scarf"].append(mask(suit, pose))
    else:
        p, f, uv = roll(UPPER, 4.1)
        add("scarf", "roll", (p, f, np.zeros((len(p), 2))), collar)
        picture(uv, (0.01, 0.345))
    p, f, uv, g = point(below)
    t = np.clip((p[:, 2:3] - 1.40) / 0.06, 0, 1)
    add("scarf", "point", (p, f, uv / WIDE), collar * t + chest * (1 - t))
    low = g[-1]
    for i, (u, long, lean) in enumerate(((28, 0.050, 0.0), (23, 0.044, 0.002), (33, 0.045, -0.003), (17, 0.040, 0.003), (39, 0.042, -0.002))):
        for part in tassel(low[u] - [0, 0.0015, 0.003], long, i, lean):
            add("fringe", "tassel", part, chest)
    return done
