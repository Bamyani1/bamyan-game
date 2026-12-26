"""Jan's trousers: dark grey work trousers. Cut as rings round hips and legs, so that waist, fly and crotch lie cleanly.

python trousers.py <out dir>  draws their cloth (colour and relief) with all seams, stitches and the fly.
"""

import sys

import bpy  # noqa: F401  (must come before wear, it brings bmesh)
import numpy as np

from fall import fall, soft_noise
from wear import Piece, Surface, button, flap, patch, ribbon, solid

WAIST, BAND, TOP, HEM = 0.962, 0.040, 0.800, 0.200
ARC, INNER = 48, 16  # steps from the middle of the front round the outside to the middle of the back, and along the inside
HIPS, LEG = 26, 92  # rows
LOW, HIGH = 0.190, 0.970  # heights at the two ends of the drawn cloth
# half widths and middle over height
HIP = np.array([[0.80, 0.164, 0.128, 0.097], [0.84, 0.159, 0.133, 0.101], [0.88, 0.152, 0.134, 0.099], [0.92, 0.146, 0.133, 0.092], [0.97, 0.142, 0.130, 0.084]])
LIMB = np.array(
    [
        [0.20, 0.1165, 0.010, 0.057, 0.078],
        [0.26, 0.1155, 0.016, 0.060, 0.076],
        [0.34, 0.1120, 0.018, 0.058, 0.071],
        [0.42, 0.1080, 0.013, 0.058, 0.070],
        [0.48, 0.1060, 0.004, 0.061, 0.074],
        [0.56, 0.1020, -0.008, 0.066, 0.082],
        [0.64, 0.0980, -0.019, 0.073, 0.090],
        [0.72, 0.0940, -0.025, 0.078, 0.096],
        [0.80, 0.0900, -0.022, 0.084, 0.103],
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
                start = np.r_[np.full(ARC + 1, TOP), TOP - 0.058 * np.sin(under[1:])]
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
        # cut longer than its way: gathers above the boot, a few folds behind the knee and at the seat
        much = np.interp(m[:, 2], [HEM, HEM + 0.015, 0.29, 0.38, 0.47, 0.55, 0.68, 0.78, 0.84], [1.0, 1.13, 1.11, 1.06, 1.05, 1.02, 1.015, 1.025, 1.0])
        return 1 + (much - 1) * np.abs(d[:, 2]) ** 1.5 * (0.35 + 1.3 * soft_noise(m, 0.11, 8))

    n = p.normals()
    turn = np.arctan2(p.points[:, 0] - side * 0.11, -p.points[:, 1])
    lean = np.sin(2 * np.pi * z / 0.062 + 2 * turn) + np.sin(2 * np.pi * z / 0.071 - 2 * turn + side)  # folds lean both ways and cross
    begin = p.points + n * (0.0035 * lean * ease((0.60 - z) / 0.15) * ~hold)[:, None]
    inner = (p.points - n * np.interp(z, [0.3, 0.6, 0.8], [0.009, 0.005, 0.002])[:, None], n)
    p.points = fall(p.points, p.faces, hold, *inner, longer, weight=0.30, bend=2.5e-6, stay=0.8, worn=0.09, seconds=1.8, thick=0.0, side=np.where(z < TOP - 0.03, side, 0), seed=3, start=begin)
    p.soften(1, 0.4)
    return p.soften_weights(14)


def finish(p):
    """Waistband with loops and a button, flat thigh pockets with flaps. Everything else is drawn into the cloth."""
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


class Cloth:
    """One leg of the drawn cloth: relief in millimetres and tone, over column and height."""

    N, M = 1024, 2048

    def __init__(self, rng):
        u, v = (np.arange(self.N) + 0.5) / (2 * self.N), (np.arange(self.M) + 0.5) / self.M
        self.col = ((u - 0.012) / 0.476 * (ARC + INNER) - INNER / 2).astype(np.float32)
        self.z = (LOW + v * (HIGH - LOW)).astype(np.float32)
        self.step = np.interp(self.z, [0.2, 0.3, 0.48, 0.64, 0.80, 0.96], [6.8, 7.2, 7.4, 8.4, 9.6, 8.9]).astype(np.float32)  # mm a column
        self.h, self.tone, self.rng = np.zeros((self.M, self.N), np.float32), np.ones((self.M, self.N), np.float32), rng

    def way(self, line):
        """Distance in mm to a line of (column, height), which side, and how far along."""
        q = np.asarray(line, float)
        x, y = self.col[None] * self.step[:, None], self.z[:, None] * 1000
        best, sign, far, gone = np.full(self.h.shape, 1e3, np.float32), np.ones(self.h.shape, np.float32), np.zeros(self.h.shape, np.float32), 0
        for (c0, z0), (c1, z1) in zip(q, q[1:]):
            m = np.interp((z0 + z1) / 2, self.z, self.step)
            a, d = (c0 * m, z0 * 1000), ((c1 - c0) * m, (z1 - z0) * 1000)
            long = np.hypot(*d)
            i = slice(*np.searchsorted(self.z, [min(z0, z1) - 0.014, max(z0, z1) + 0.014]))
            px, py = self.col[None] * m - a[0], y[i] - a[1]
            t = np.clip((px * d[0] + py * d[1]) / long**2, 0, 1)
            e = np.hypot(px - t * d[0], py - t * d[1])
            near = e < best[i]
            best[i] = np.where(near, e, best[i])
            sign[i] = np.where(near, np.sign(px * d[1] - py * d[0]), sign[i])
            far[i] = np.where(near, gone + t * long, far[i])
            gone += long
        return best * sign, far

    def stitch(self, line, off):
        d, s = self.way(line)
        on = np.exp(-(((d - off) / 0.42) ** 2)) * np.clip(1.6 * np.cos(2 * np.pi * s / 3.4) + 0.9, 0, 1)
        self.h += 0.26 * on - 0.30 * np.exp(-(((d - off) / 1.3) ** 2))
        self.tone *= 1 + 0.30 * on

    def seam(self, line, step=0.7, rows=(1.6, 6.5), flip=1):
        """A felled seam: one cloth over the other, with rows of stitches on the upper one."""
        d, _ = self.way(line)
        d = d * flip
        up_ = np.clip(d / 0.8 + 0.5, 0, 1) * np.exp(-np.clip(d, 0, None) / 9)
        pucker = 1 + 0.35 * noise(self.h.shape, 14, self.rng) * np.exp(-np.abs(d) / 8)
        self.h += step * up_ * pucker - 0.35 * np.exp(-(((d + 0.7) / 0.8) ** 2))
        self.tone *= (1 - 0.42 * np.exp(-(((d + 0.8) / 1.0) ** 2))) * (1 + 0.24 * np.exp(-(((d - 0.6) / 0.9) ** 2)))
        for r in rows:
            self.stitch(line, r * flip)

    def fold(self, line, high, wide):
        """A soft fold that begins and ends flat."""
        d, s = self.way(np.asarray(line))
        k = np.clip(np.sin(np.pi * np.clip(s / max(s.max(), 1e-6), 0, 1)), 0, 1) ** 0.8
        self.h += high * k * np.exp(-np.abs(d / wide) ** 1.5)


def noise(shape, size, rng):
    f = np.fft.rfft2(rng.normal(size=shape))
    k = np.hypot(np.fft.fftfreq(shape[0])[:, None], np.fft.rfftfreq(shape[1])[None])
    a = np.fft.irfft2(f * np.exp(-((k * size) ** 2) * 2), s=shape)
    return (a / a.std()).astype(np.float32)


def bow(a, b, sag, n=9):
    t = np.linspace(0, 1, n)[:, None]
    return np.asarray(a) * (1 - t) + np.asarray(b) * t + np.c_[np.zeros(n), sag * np.sin(np.pi * t[:, 0])]


def leg(rng, left):
    c = Cloth(rng)
    end, band = ARC + INNER / 2, WAIST - BAND
    for i in range(9):  # folds that run out from the crotch, over the front and at the seat
        z = 0.735 + 0.012 * i + rng.uniform(-0.004, 0.004)
        reach = rng.uniform(8, 15)
        c.fold(bow((-3 + rng.uniform(0, 3), z - 0.018), (reach, z + rng.uniform(-0.03, 0.018)), rng.uniform(0.0, 0.010)), rng.uniform(0.5, 1.1), rng.uniform(3, 5))
        c.fold(bow((ARC + 2 - rng.uniform(0, 3), z - 0.015), (ARC - reach * 1.1, z + rng.uniform(-0.05, 0.0)), rng.uniform(0.002, 0.014)), rng.uniform(0.7, 1.5), rng.uniform(3.5, 6))
    for i in range(16):  # behind the knee and at the hips
        z, mid = rng.uniform(0.40, 0.60), rng.uniform(34, 50)
        c.fold(bow((mid - 7, z + rng.uniform(-0.02, 0.02)), (mid + 7, z), rng.uniform(-0.012, 0.004)), rng.uniform(0.5, 1.2), rng.uniform(3, 6))
    for i in range(26):  # breaks between knee and hem, leaning to and fro
        z, mid = 0.23 + 0.30 * rng.random() ** 1.3, rng.uniform(-6, 54)
        lean, half = rng.choice([-1, 1]) * rng.uniform(0.006, 0.024), rng.uniform(5, 9)
        c.fold(bow((mid - half, z - lean), (mid + half, z + lean), rng.uniform(-0.008, 0.008)), rng.uniform(0.6, 1.5), rng.uniform(2.6, 5))
    c.h += 0.25 * noise(c.h.shape, 50, rng) + 0.02 * noise(c.h.shape, 12, rng)
    c.seam([(ARC / 2, HIGH), (ARC / 2, FLAP[1])])
    c.seam([(ARC / 2, POCKET[2]), (ARC / 2, LOW)])
    c.seam([(ARC + 0.05, HIGH), (ARC + 0.05, TOP - 0.02)], flip=-1 if left else 1, rows=(1.6, 6.5) if left else ())
    c.seam([(-0.05, HIGH), (-0.05, TOP - 0.02)], step=0.9 if left else 0.2, flip=-1, rows=())
    for e in (-INNER / 2 + 0.25, end - 0.25):
        d, _ = c.way([(e, TOP), (e, LOW)])
        c.tone *= 1 - 0.25 * np.exp(-((d / 1.4) ** 2))
    if left:  # the flat fly with its curved double stitching
        J = [(3.7, band), (3.7, 0.842)] + [(3.7 * np.cos(a), 0.842 - 0.030 * np.sin(a)) for a in np.linspace(0.2, 1.5, 9)]
        c.stitch(J, 0)
        c.stitch(J, -5.0 if c.way(J)[0][np.searchsorted(c.z, 0.88), np.searchsorted(c.col, 1.5)] < 0 else 5.0)
        inside = (c.col[None] > 0) & (c.col[None] < 3.7) & (c.z[:, None] > 0.825)
        c.h += 0.22 * inside
    slant = bow((11.5, band + 0.004), (21.5, 0.822), -0.006)
    c.seam(slant, step=1.2, flip=1 if c.way(slant)[0][np.searchsorted(c.z, 0.86), np.searchsorted(c.col, 8)] > 0 else -1)
    c.seam([(ARC / 2, 0.905), (ARC, 0.893)], flip=-1)
    welt = [(30.5, 0.872), (42.5, 0.867)]
    d, _ = c.way(welt)
    c.h += 0.6 * (np.abs(d) < 5) - 1.2 * np.exp(-((d / 0.9) ** 2))
    c.tone *= 1 - 0.55 * np.exp(-((d / 0.9) ** 2))
    for z, a, b, f in ((0.560, -INNER / 2, ARC / 2, -1), (0.372, -INNER / 2, ARC / 2, 1), (0.482, ARC / 2, end, 1)):
        c.seam([(a, z), ((a + b) / 2, z - 0.004), (b, z)], flip=f)
    # pocket and flap: the sewn-on pieces show the same place of the drawing
    a, b, lo, hi = POCKET
    m = c.step[:, None]
    x, y = c.col[None] * m, c.z[:, None] * 1000
    box = np.maximum(np.maximum(a * m - x, x - b * m), lo * 1000 - y)
    row = lambda d, off: np.exp(-(((d + off) / 0.45) ** 2)) * np.clip(1.6 * np.cos(2 * np.pi * np.where(np.abs(y - lo * 1000) < 12, x, y) / 3.4) + 0.9, 0, 1)
    on = (box < 0) & (c.z[:, None] < FLAP[0] + 0.004)
    for g in (a + (b - a) * 0.30, a + (b - a) * 0.70):
        d = x - g * m
        c.h += on * (0.9 * np.clip(d / 0.7 + 0.5, 0, 1) * np.exp(-np.clip(d, 0, None) / 12) - 0.5 * np.exp(-(((d + 0.8) / 0.8) ** 2)))
        c.tone *= 1 - 0.40 * on * np.exp(-(((d + 0.8) / 0.9) ** 2))
    s = on * (row(box, 2.0) + row(box, 7.5))
    c.h += 0.25 * s
    c.tone *= (1 + 0.28 * s) * (1 - 0.35 * np.exp(-((box / 1.6) ** 2)) * (c.z[:, None] < hi)) * (1 - 0.30 * on * np.exp(-np.clip(FLAP[0] * 1000 + 4 - y, 0, None) / 6))
    lid = (c.z[:, None] > FLAP[0] - 0.002) & (c.z[:, None] < FLAP[1]) & (x > (a - 0.6) * m) & (x < (b + 0.6) * m)
    edge = np.minimum(np.minimum(x - (a - 0.5) * m, (b + 0.5) * m - x), y - FLAP[0] * 1000)
    s = lid * (np.exp(-(((edge - 2.4) / 0.45) ** 2)) + np.exp(-(((edge - 7.5) / 0.45) ** 2)) + np.exp(-(((FLAP[1] * 1000 - y - 3) / 0.45) ** 2)))
    c.h += 0.25 * s
    c.tone *= 1 + 0.22 * s + 0.20 * lid * np.exp(-np.clip(edge, 0, None) / 1.5)
    d = c.z[:, None] * 1000 - band * 1000  # waistband: stitched along both edges
    for off in (2.0, BAND * 1000 - 3):
        c.h += 0.25 * np.exp(-(((d - off) / 0.45) ** 2))
        c.tone *= 1 + 0.22 * np.exp(-(((d - off) / 0.45) ** 2))
    c.tone *= 1 - 0.4 * np.exp(-(((d + 1.0) / 1.3) ** 2))
    d = y - (HEM + 0.026) * 1000  # the gathered hem
    ribs = np.sin(c.col * 5.1 + 1.5 * np.sin(c.col * 1.3))[None]
    c.h += 0.55 * ribs * np.exp(-np.clip(np.abs(d + 12) - 12, 0, None) / 6)
    c.tone *= 1 - 0.35 * np.exp(-((d / 1.4) ** 2))
    return c


def main(out):
    from PIL import Image
    from scipy.ndimage import gaussian_filter

    colour, relief = [], []
    for left in (True, False):
        rng = np.random.default_rng(5 if left else 6)
        c = leg(rng, left)
        x, y = c.col[None] * c.step[:, None], c.z[:, None] * 1000
        twill = np.sin(2 * np.pi * (x + y) / 2.6)
        h = c.h + 0.035 * twill + 0.010 * noise(c.h.shape, 1.2, rng)
        mm = (HIGH - LOW) * 1000 / c.M
        across = 0.5 / c.N / 0.476 * (ARC + INNER) * c.step[:, None]
        dx, dy = np.gradient(h, axis=1) / across, np.gradient(h, axis=0) / mm
        relief.append(np.stack([-dx, -dy, np.ones_like(h)], -1))
        hollow = np.clip((h - gaussian_filter(h, 14)) * 0.16, -0.22, 0.16)
        tone = c.tone * (1 + hollow + 0.045 * twill + 0.035 * noise(h.shape, 1.0, rng) + 0.03 * noise(h.shape, 60, rng))
        base = np.array([0.150, 0.150, 0.170])
        dust = np.exp(-(((c.z - 0.60) / 0.13) ** 2))[:, None] * np.exp(-(((c.col - 9) / 12) ** 2))[None] * np.clip(0.55 + 0.35 * noise(h.shape, 70, rng), 0, 1)
        dust = np.clip(dust + 0.5 * np.exp(-(((c.z - 0.22) / 0.05) ** 2))[:, None], 0, 1)[..., None]
        colour.append((base * (1 - 0.42 * dust) + np.array([0.178, 0.166, 0.140]) * 0.42 * dust) * tone[..., None])
    relief[1] = relief[1][:, ::-1] * [-1, 1, 1]
    colour, relief = np.concatenate([colour[0], colour[1][:, ::-1]], 1), np.concatenate(relief, 1)
    relief = relief / np.linalg.norm(relief, axis=2, keepdims=True) * 0.5 + 0.5
    for name, a in (("trousers_col", colour), ("trousers_nor", relief)):
        Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(f"{out}/{name}.jpg", quality=94)


if __name__ == "__main__":
    main(sys.argv[1])
