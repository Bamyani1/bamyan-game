"""Jan's trousers: dark grey work trousers. Cut as rings round hips and legs, so that waist, fly and crotch lie cleanly. Colour, seams and small creases are laid on by cloth.py."""

import os

import bpy  # noqa: F401  (must come before wear, it brings bmesh)
import cv2
import numpy as np

from fall import fall, soft_noise
from wear import Piece, Surface, button, flap, patch, ribbon, solid

WAIST, BAND, TOP, HEM = 0.962, 0.040, 0.800, 0.200
ARC, INNER = 48, 16  # steps from the middle of the front round the outside to the middle of the back, and along the inside
HIPS, LEG = 26, 92  # rows
LOW, HIGH = 0.190, 0.970  # heights at the two ends of the drawn cloth
RELIEF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "trousers_relief.png")  # heights of the creases, read off the pictures by cloth.py
# half widths and middle over height
HIP = np.array([[0.8, 0.18, 0.128, 0.097], [0.84, 0.172, 0.133, 0.101], [0.88, 0.16, 0.134, 0.099], [0.92, 0.149, 0.133, 0.092], [0.97, 0.142, 0.13, 0.084]])
LIMB = np.array(
    [
        [0.2, 0.117, 0.01, 0.06, 0.079],
        [0.26, 0.1165, 0.016, 0.066, 0.079],
        [0.34, 0.114, 0.018, 0.067, 0.075],
        [0.42, 0.111, 0.013, 0.069, 0.074],
        [0.48, 0.109, 0.004, 0.072, 0.078],
        [0.56, 0.106, -0.008, 0.077, 0.086],
        [0.64, 0.103, -0.019, 0.084, 0.093],
        [0.72, 0.099, -0.025, 0.088, 0.098],
        [0.8, 0.095, -0.022, 0.091, 0.104],
    ]
)


def ease(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def table(t, z):
    return [np.interp(z, t[:, 0], t[:, i]) for i in range(1, t.shape[1])]


def oval(a, wide, front, back, power):
    """a: 0 at the front, growing to the outside."""
    x, y = np.sin(a), -np.cos(a)
    r = (np.abs(x / wide) ** power + np.abs(y / np.where(y < 0, front, back)) ** power) ** (-1 / power)
    return x * r, y * r


def rings():
    """Points and faces of the plain cut, with column and height of every face corner for the drawn cloth."""
    points, at = [], {}

    def add(key, p):
        if key not in at:
            at[key] = len(points)
            points.append(p)
        return at[key]

    n = ARC + INNER
    t = np.arange(ARC + 1) / ARC
    under = np.pi * np.arange(INNER + 1) / INNER
    index = np.zeros((2, HIPS + LEG + 1, n + 1), int)
    place = np.zeros((HIPS + LEG + 1, n + 1))
    for s, side in enumerate((1, -1)):
        for r in range(HIPS + LEG + 1):
            z = WAIST + (TOP - WAIST) * min(1, r / HIPS)
            wide, front, back = table(HIP, z)
            x, y = oval(np.pi * t, wide, front, back, 2.25)
            zz = np.full(ARC + 1, z)
            if r >= HIPS:
                q = (r - HIPS) / LEG
                mid = (back - front) / 2
                x, y = np.r_[x, np.zeros(INNER)], np.r_[y, mid + (back + front) / 2 * np.cos(under[1:])]
                start = np.r_[np.full(ARC + 1, TOP), TOP - 0.042 * np.sin(under[1:])]
                zz = start + (HEM - start) * q
                cx, cy, w, d = table(LIMB, zz)
                a = np.radians(np.r_[-50 + 280 * t, 230 + 80 * np.arange(1, INNER + 1) / INNER])
                lx, ly = oval(a, w, d, d, 2.15)
                k = ease((start - zz) / 0.13) ** 0.8
                x, y = x * (1 - k) + (cx + lx) * k, y * (1 - k) + (cy + ly) * k
                if q:
                    x = np.maximum(x, 0.004)
            place[r, : len(zz)] = zz
            for c in range(len(zz)):
                shared = r <= HIPS and (c in (0, ARC, n) or c > ARC)
                key = ("both" if shared else side, r, 0 if c == n else c)
                index[s, r, c] = add(key, (max(x[c], 0) * side if not shared else 0.0, y[c], zz[c]))
    faces, flat = [], []
    for s in (0, 1):
        for r in range(HIPS + LEG):
            for c in range(ARC if r < HIPS else n):
                q = [(r, c), (r + 1, c), (r + 1, c + 1), (r, c + 1)]
                q = q if s == 0 else q[::-1]
                faces.append([int(index[s][i]) for i in q])
                over = c >= ARC + INNER // 2  # the front half of the inside belongs before the first column
                flat.append(np.array([spot(j - n if over else j, place[i, j], s) for i, j in q]))
    return np.array(points), faces, flat


def spot(column, z, s):
    """Place in the drawn cloth: left leg in the left half, right leg mirrored in the right half."""
    u = 0.012 + 0.476 * (column + INNER / 2) / (ARC + INNER)
    return (u if s == 0 else 1 - u), (z - LOW) / (HIGH - LOW)


def rows_of(p):
    from collections import defaultdict

    out = defaultdict(set)
    for f, t in zip(p.faces, p.uv):
        for i, (_, v) in zip(f, t):
            out[i].add(v)
    return np.array([max(out[i]) for i in range(len(p.points))]) * (HIGH - LOW) + LOW


def make(suit, bodies=None):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    points, faces, flat = rings()
    body = suit.mesh().without(("Forearm", "Hand", "Finger"))
    tri = np.array([(f[0], f[k], f[k + 1]) for f in body.faces for k in range(1, len(f) - 1)])
    tree = BVHTree.FromPolygons(body.points.tolist(), tri.tolist())
    W = np.zeros((len(points), len(suit.names)))
    for i, q in enumerate(points):
        hit, _, k, _ = tree.find_nearest(Vector(q))
        d = 1 / (np.linalg.norm(body.points[tri[k]] - np.array(hit), axis=1) + 1e-4)
        W[i] = d @ body.weights[tri[k]] / d.sum()
    p = Piece("trousers", points, faces, W, suit.names)
    p.uv = flat
    p.soften(4, 0.5)
    z = rows_of(p)
    side = np.sign(np.round(p.points[:, 0], 6))
    hold = (z > 0.86) | (z < HEM + 0.010)

    def longer(m, d):
        # cut a little longer than its way, so that it hangs loose behind the knee and over the boot; the creases come from the pictures
        much = np.interp(m[:, 2], [HEM, HEM + 0.015, 0.27, 0.36, 0.47, 0.55, 0.68, 0.78, 0.84], [1.0, 1.020, 1.018, 1.006, 1.010, 1.004, 1.004, 1.010, 1.0])
        return 1 + (much - 1) * np.abs(d[:, 2]) ** 1.5 * (0.35 + 1.3 * soft_noise(m, 0.11, 8))

    n = p.normals()
    inner = (p.points - n * np.interp(z, [0.3, 0.6, 0.8], [0.009, 0.005, 0.002])[:, None], n)
    p.points = fall(p.points, p.faces, hold, *inner, longer, weight=0.30, bend=3e-5, stay=0.8, worn=0.03, seconds=1.2, thick=0.0, side=np.where(z < TOP - 0.03, side, 0), seed=3)
    p.soften(1, 0.4)
    p.plain = p.points.copy()  # the pictures are laid on the plain cut
    crease(p)
    p.soften_weights(14)
    follow(p)
    return p.soften_weights(4)


def follow(p):
    """Each leg of the cloth goes with its own thigh, and the crotch between them stays with the hips: no folds through each other when he spreads his legs."""
    x, z = p.plain[:, 0], p.plain[:, 2]
    hips = [i for i, n in enumerate(p.names) if n.endswith("Pelvis")][0]
    down, mid = ease((0.82 - z) / 0.04), (1 - ease(np.abs(x) / 0.075)) * ease((z - 0.63) / 0.16)
    for s, side in ((1, "L"), (-1, "R")):
        for i in [i for i, n in enumerate(p.names) if f"_{side}_" in n.replace(" ", "_") and ("Thigh" in n or "Calf" in n)]:
            give = p.weights[:, i] * np.where(x * s < 0, down, 0.62 * mid)
            p.weights[:, i] -= give
            p.weights[:, hips] += give


def crease(p):
    """Lifts the cloth by the picture of its creases."""
    if not os.path.exists(RELIEF):
        return
    h = (cv2.imread(RELIEF, cv2.IMREAD_UNCHANGED).astype(np.float32) - 32768) / 65535 * 0.024
    n, total, count = p.normals(), np.zeros(len(p.points)), np.zeros(len(p.points))
    for f, t in zip(p.faces, p.uv):
        x, y = np.clip(t[:, 0] * h.shape[1] - 0.5, 0, h.shape[1] - 1), np.clip(t[:, 1] * h.shape[0] - 0.5, 0, h.shape[0] - 1)
        total[f] += cv2.remap(h, x.astype(np.float32)[None], y.astype(np.float32)[None], cv2.INTER_LINEAR)[0]
        count[f] += 1
    p.points = p.points + n * (total / np.maximum(count, 1))[:, None]


def finish(p):
    """Waistband with loops and a button, flat thigh pockets with flaps. Everything else is in the pictures."""
    S, out = Surface(p), []
    v = lambda z: spot(0, z, 0)[1]
    for s in (0, 1):
        line = lambda c, s=s: lambda _: spot(c, 0, s)[0]
        a, b = (line(POCKET[0]), line(POCKET[1])) if s == 0 else (line(POCKET[1]), line(POCKET[0]))
        pleat = lambda u, t: 0.0025 * np.sin(np.pi * u) ** 0.4 * np.sin(np.pi * np.clip(t, 0, 1)) ** 0.5
        out.append(patch("pocket", S, a, b, v(POCKET[2]), v(POCKET[3]), 16, 0, 0.0025, shape=pleat, sink=0.003, steps=[0, 0.02, 0.1, 0.3, 0.5, 0.7, 0.9, 1]))
        out.append(flap("flap", S, a(0) - 0.004, b(0) + 0.004, v(FLAP[1]), (FLAP[1] - FLAP[0]) / (HIGH - LOW), thick=0.0058, corner=0.010 / (HIGH - LOW)))
        lo, hi = sorted((spot(0, 0, s)[0], spot(ARC, 0, s)[0]))
        out.append(patch("band", S, lambda _: lo, lambda _: hi, v(WAIST - BAND), v(WAIST - 0.0005), 36, 0, 0.0024, sink=0.002, steps=[0, 0.05, 0.5, 0.95, 1]))
        for c in (9.5, 23, 36) + ((ARC,) if s == 0 else ()):
            q, n, w = S.at([[spot(c, 0, s)[0], v(z)] for z in np.linspace(WAIST - BAND - 0.007, WAIST - 0.001, 6)])
            lift = 0.0024 + 0.0035 * np.array([0.0, 0.8, 1, 1, 0.9, 0.1])
            out.append(solid("loop", ribbon(q + n * lift[:, None], n, 0.011, 0.0022, 8), w.mean(0), p.names))
            u = spot(20, 0, s)[0]
            out[-1].uv = [np.c_[t[:, 0] / 0.95 + u, t[:, 1] / (HIGH - LOW) + 0.88] for t in out[-1].uv]
    q, n, w = S.at([[spot(2.0, 0, 0)[0], v(WAIST - BAND / 2)]])
    return dict(cotton=[p] + out, horn=[button("b", q[0] + n[0] * 0.0026, n[0], np.array([0, 0, 1.0]), 0.0085, p.names, w[0])])


POCKET, FLAP = (15.5, 33.5, 0.578, 0.745), (0.712, 0.768)
