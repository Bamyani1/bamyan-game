"""Jan's hair: locks that rise from the parting, fall back and to the sides in long waves and turn out at the neck. Each lock is one ribbon or two, a little round, with drawn strands that part into small wisps at its tip.

python hair.py <out dir> draws the picture of the strands (strands.png).
"""

import sys

import bpy  # brings the whole of mathutils
import numpy as np
from mathutils import Vector, noise
from scipy.interpolate import RectBivariateSpline
from scipy.spatial import cKDTree

from skin import ears
from wear import Piece

MID = np.array([0.0, 0.004, 1.655])
PART, KINDS = 0.004, 8  # strips side by side in the picture: 0-1 full, 2-3 with gaps, 4-5 run to one point, 6 short hairs of the hairline, 7 single hairs
STEP = 0.0070


def soft(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Skull:
    """The head without ears and face as a smooth shape: how far a place stands off it, and which way is out."""

    def __init__(self, tree):
        self.a, self.e = np.radians(np.arange(-180, 181, 6)), np.radians(np.arange(-24, 91, 6))
        r = np.zeros((len(self.a), len(self.e)))
        for i, a in enumerate(self.a):
            for j, e in enumerate(self.e):
                d = Vector((np.sin(a) * np.cos(e), -np.cos(a) * np.cos(e), np.sin(e)))
                hit = tree.ray_cast(Vector(MID) + d * 0.3, -d)[3]
                r[i, j] = 0.3 - (hit or 0.2)
        ear = (np.abs(np.degrees(self.a)) > 74) & (np.abs(np.degrees(self.a)) < 112)
        r[np.ix_(ear, np.degrees(self.e) < 12)] = np.minimum(r[np.ix_(ear, np.degrees(self.e) < 12)], 0.080)
        for _ in range(8):
            r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
            r[0] = r[-1] = (r[1] + r[-2] + 2 * r[0]) / 4
            r[:, 1:-1] = (r[:, :-2] + 2 * r[:, 1:-1] + r[:, 2:]) / 4
        self.r, self.fine = r, RectBivariateSpline(self.a, self.e, r)

    def radius(self, a, e):
        return self.fine.ev(np.clip(a, -np.pi, np.pi), np.clip(e, self.e[0], self.e[-1]))

    def off(self, p):
        """Height over the head and the way out; below the ears the hair hangs as round a column."""
        d = p - MID
        low = d[:, 2] < -0.030
        flat = np.hypot(d[:, 0], d[:, 1])
        a, e = np.arctan2(d[:, 0], -d[:, 1]), np.arctan2(np.maximum(d[:, 2], -0.030), flat)
        r = self.radius(a, e)
        r = r - 0.013 * soft((-0.040 - d[:, 2]) / 0.055)  # in towards the neck
        far = np.where(low, np.hypot(flat, 0.030), np.linalg.norm(d, axis=1))
        n = unit(d * np.where(low, 0.0, 1.0)[:, None] * [0, 0, 1] + d * [1, 1, 0])
        return far - r, n


def volume(p):
    """How far the outer hair stands off the head."""
    d = p - MID
    top = soft((d[:, 2] - 0.02) / 0.06)
    front = soft((-d[:, 1] - 0.02) / 0.06)
    low = soft((0.052 - d[:, 2]) / 0.105)
    behind = soft((d[:, 1] - 0.03) / 0.05)
    corner = soft((np.abs(d[:, 0]) - 0.026) / 0.036) * soft((d[:, 2] + 0.012) / 0.085)  # round, not a box
    return 0.016 - 0.001 * corner + 0.010 * top + 0.004 * top * front + 0.019 * low * (1 - 0.40 * behind - 0.45 * soft((0.015 - d[:, 1]) / 0.05)) + 0.008 * behind


def comb(p, side):
    """The way the hair is combed at a place: from the parting to the sides and back, over the ears back and down, behind straight down."""
    d = p - MID
    top = soft((d[:, 2] - 0.030) / 0.055)
    behind = soft((d[:, 1] - 0.010) / 0.050)
    low = soft((0.010 - d[:, 2]) / 0.045)
    ahead = soft((0.030 - d[:, 1]) / 0.090)
    lines = np.stack([side * (0.45 + 0.45 * ahead), 0.80 - 0.10 * ahead, 0.0 * side], 1) * (top * (1 - 0.75 * behind))[:, None]
    lines += np.stack([side * 0.08, np.full(len(p), 0.78), np.full(len(p), -0.55) - 0.45 * low], 1) * ((1 - top) * (1 - behind))[:, None]
    lines += np.stack([side * 0.10, np.full(len(p), 0.10), np.full(len(p), -1.0)], 1) * (behind * (1 - 0.55 * top))[:, None]
    return unit(lines)


def grow(skull, inside, roots, layer, end, phase, wave, curl, turn, long, lean, lift, cross, loose, steps=48, last=10, sink=0.0):
    """Lines of the locks: each step follows the comb, keeps its height and swings in waves; the last steps bend up in the shape of a C."""
    n = len(roots)
    side = np.where(roots[:, 0] > PART + 0.003 * np.sin(roots[:, 1] * 160), 1.0, -1.0) * cross
    side = side * (1 - 0.9 * soft((roots[:, 1] + 0.020) / 0.050) * (1 - np.clip(np.abs(roots[:, 0]) / 0.06, 0, 1)))  # the parting ends at the crown
    q = roots.copy()
    _, out = skull.off(q)
    d = unit((out + np.array([0, 0.15, 1.1]) * lift[:, None]) * lift[:, None] + (comb(q, side) * (1 - sink) + np.array([0, 0.30, -1.0]) * sink) * (1.1 - lift)[:, None] + np.array([0, 0, 0.30 * (1 - sink)]))
    side = side * (0.35 + 0.65 * soft((np.abs(roots[:, 0] - PART) - 0.002) / 0.016))  # in the middle of the front up and back
    line, stage, length = [q.copy()], np.full(n, -1), np.full(n, steps)
    down, over = d.copy(), out.copy()
    for k in range(1, steps):
        s = k * STEP
        h, out = skull.off(q)
        way = comb(q, side) * (1 - sink) + np.array([0, 0.30, -1.0]) * sink
        way = unit(way - out * (way * out).sum(1, keepdims=True))
        ahead = q[:, 1] < 0.0
        way = unit(way + (np.array([0, 0.75, 0.45]) - out * (out @ np.array([0, 0.75, 0.45]))[:, None]) * (soft((5 - inside(q)) / 7) * ahead * loose)[:, None])  # not over the bare skin of temple and forehead
        swing = wave * (0.25 + 0.75 * soft((MID[2] + 0.030 - q[:, 2]) / 0.070)) * np.sin(2 * np.pi * s / long + phase) + lean
        across = np.cross(out, way)
        way = way * np.cos(swing)[:, None] + across * np.sin(swing)[:, None]
        want = layer * volume(q) * (1 - np.exp(-s / (0.018 - 0.010 * lift))) * (1 + 0.16 * wave * np.sin(2 * np.pi * s / long + phase + 1.9)) + 0.0015
        keep = 0.45 + 0.35 * np.exp(-s / 0.020) * lift  # stiff at the root
        free = unit(d * keep[:, None] + way * (1 - keep)[:, None])
        free = unit(free + out * np.clip((want - h) * 40, -0.9, 0.7)[:, None])
        new = (stage < 0) & ((q[:, 2] < end + 0.030) | (k > steps - last - 1))
        down[new], stage[new] = free[new], 0
        back = soft((q[:, 1] - 0.020) / 0.050)
        bend = out * 0.55 + np.stack([np.sign(q[:, 0]) * 0.75 * back, 0.75 * (1 - back), 0 * back], 1) * np.where(np.abs(turn) < 0.8, 1, -0.6)[:, None] + across * turn[:, None] * 0.5  # most turn out and back, a few the other way
        over[new] = unit(bend - down * (bend * down).sum(1, keepdims=True))[new]
        t = np.clip(stage, 0, last) / last
        angle = curl * t**1.3 - 0.50 * np.sin(np.pi * np.clip(t * 2, 0, 1))
        c = down * np.cos(angle)[:, None] + over * np.sin(angle)[:, None]
        d = np.where((stage >= 0)[:, None], c, free)
        q = np.where((stage >= last)[:, None], q, q + d * STEP)
        line.append(q.copy())
        length[stage == last - 1] = k + 1
        stage = np.where(stage >= 0, np.minimum(stage + 1, last), stage)
    return np.stack(line, 1), length


def flat_top(skull, line, most=0.98):
    """No lock stands up out of the others on top of the head."""
    p = line.reshape(-1, 3)
    h, out = skull.off(p)
    much = np.maximum(h - most * volume(p), 0) * soft((p[:, 2] - MID[2] - 0.030) / 0.040)
    return (p - out * 0.9 * much[:, None]).reshape(line.shape)


def even(line, length, m):
    """The same line in m parts, closer together where it bends, and how far along it each point lies (0..1)."""
    out, far = np.zeros((len(line), m, 3)), np.zeros((len(line), m))
    for i, (c, k) in enumerate(zip(line, length)):
        c = c[:k].copy()
        c[1:-1] = c[1:-1] * 0.5 + (c[2:] + c[:-2]) * 0.25
        d = np.diff(c, axis=0)
        bend = np.r_[0, np.degrees(np.arccos(np.clip((unit(d[1:]) * unit(d[:-1])).sum(1), -1, 1)))]
        w = np.r_[0, np.cumsum(1 + 0.14 * np.convolve(np.r_[bend[0], bend, bend[-1]], [0.25, 0.5, 0.25], "valid"))]
        t = np.interp(np.linspace(0, w[-1], m), w, np.arange(k))
        a = np.minimum(t.astype(int), k - 2)
        out[i], far[i] = c[a] + (c[a + 1] - c[a]) * (t - a)[:, None], t / (k - 1)
    return out, far


def frame(skull, line):
    """Along each line: its way, across it and off the head, carried on from point to point so that nothing flips where it turns straight out."""
    n, m = line.shape[:2]
    way = unit(np.gradient(line, axis=1))
    out = skull.off(line.reshape(-1, 3))[1].reshape(n, m, 3)
    lean = np.cross(way, out)
    side = unit(lean)
    for i in range(1, m):
        s = side[:, i - 1] - way[:, i] * (side[:, i - 1] * way[:, i]).sum(1, keepdims=True)
        side[:, i] = unit(unit(s) + 0.35 * lean[:, i] * np.where((lean[:, i] * s).sum(1, keepdims=True) < 0, 0, 1))
    return way, side, unit(np.cross(side, way)), out


def strips(skull, name, line, far, side, normal, way, width, kind, shade, weights, names, bulge=0.13):
    """Ribbons along the lines, a little round across: three points wide, or two when bulge is 0."""
    n, m = line.shape[:2]
    at = np.array([-1.0, 0, 1]) if bulge else np.array([-1.0, 1])
    c = len(at)
    p = line[:, :, None] + (side[:, :, None] * at[:, None] / 2 + normal[:, :, None] * ((1 - np.abs(at)) * bulge)[:, None]) * width[..., None, None]
    p = flat_top(skull, p.reshape(-1, 3), 1.0)
    base = (np.arange(n)[:, None, None] * m * c + np.arange(m - 1)[None, :, None] * c + np.arange(c - 1)).reshape(-1)
    f = np.stack([base, base + 1, base + c + 1, base + c], -1)
    u = (kind[:, None, None] + 0.5 + 0.48 * at) / KINDS
    uv = np.stack(np.broadcast_arrays(u, 0.004 + 0.992 * far[..., None]), -1).reshape(-1, 2)
    piece = Piece(name, p, f.tolist(), np.broadcast_to(weights, (len(p), len(weights))).copy(), names)
    piece.uv = [uv[q] for q in f]
    piece.normal = unit(normal[:, :, None] + side[:, :, None] * at[:, None] * 0.42).reshape(-1, 3)
    piece.colour = np.repeat(way.reshape(-1, 3), c, 0) * 0.5 + 0.5  # the way of the hairs, for the shine
    piece.shade = np.repeat(np.clip(shade, 0.05, 1.25).reshape(-1), c)
    return piece


def spread(points, faces, over, gap, rng, most):
    """Roots, evenly spaced on the scalp."""
    p = points[faces]
    area = np.linalg.norm(np.cross(p[:, 2] - p[:, 0], p[:, 3] - p[:, 1]), axis=1) * (over > 0)
    at = rng.choice(len(faces), most * 60, p=area / area.sum())
    w = rng.dirichlet(np.ones(4), len(at))
    q = (p[at] * w[..., None]).sum(1)
    keep = []
    for i in range(len(q)):
        if not keep or np.min(np.linalg.norm(q[keep] - q[i], axis=1)) > gap:
            keep.append(i)
        if len(keep) >= most:
            break
    return q[keep]


def make(tree, points, faces, over, weights, names, seed=5):
    """over: how many degrees each face lies above the hairline."""
    skull = Skull(tree)
    field = lambda p, k, s: np.array([noise.noise(Vector(q * k) + Vector((s, 0, 0))) for q in p])
    ways, line = cKDTree(unit(points[faces].mean(1) - MID)), over
    inside = lambda q: line[ways.query(unit(q - MID))[1]]  # degrees above the hairline
    out = []

    def lay(name, gap, most, cards, layer, wide, m, kinds, loose=1.0, short=(0.0, 0.0), only=None, reach=None, dark=1.0, lift=None, free=0.0, root=0.6, up=0.0, sink=0.0, tip=0.5, bulge=0.13, cover=False):
        """One layer of locks. layer: how high in the hair they lie; wide: width of a ribbon; reach: length in steps instead of down to the neck; up: the roots lie on the hair below, this high in it; sink: how far they hang straight down instead of following the comb."""
        rng = np.random.default_rng([seed, len(out)])  # each layer by itself, so that a change to one leaves the others
        roots = spread(points, faces, over if only is None else only, gap, rng, most)
        n = len(roots)
        roots = roots + skull.off(roots)[1] * up * volume(roots)[:, None]
        high, ahead = soft((roots[:, 2] - 1.66) / 0.07), soft((-0.035 - roots[:, 1]) / 0.035)
        end = np.where(roots[:, 1] > 0.03, 1.528, 1.545) + 0.009 * rng.normal(size=n) + (short[0] + (short[1] - short[0]) * rng.random(n)) * high + 0.03 * rng.random(n) ** 2
        phase = field(roots, 9, 3.1) * 6 + rng.normal(0, 0.30, n)
        wave = np.clip(0.78 + 0.45 * field(roots, 20, 9.0), 0.4, 1.25) * loose
        tall = layer[0] + (layer[1] - layer[0]) * rng.random(n)
        near = 1 - soft((np.abs(roots[:, 0] - PART) - 0.004) / 0.022)
        tall = tall * (1 - 0.12 * near) * (1 - 0.10 * ahead * high)
        rise = (0.18 + 0.72 * np.maximum(ahead, near * soft((0.02 - roots[:, 1]) / 0.03)) * high) * rng.uniform(0.8, 1.15, n) if lift is None else np.full(n, lift)
        lines, length = grow(skull, inside, roots, tall, end, phase, wave, rng.uniform(0.7, 2.1, n), rng.uniform(-0.8, 0.8, n), rng.uniform(0.125, 0.19, n), rng.normal(0, 0.11, n) * loose, rise, np.where(rng.random(n) < 0.22 * near, -0.6, 1), np.where(rng.random(n) < free, 0.0, 1.6), sink=sink)
        if reach:
            length = np.minimum(length, rng.integers(reach[0], reach[1], n))
        body, own = wide * rng.uniform(0.75, 1.25, n), rng.uniform(0.80, 1.14, n)
        P, A, S, N, T, W, K, H = [], [], [], [], [], [], [], []
        for c in range(cards):  # the ribbons of a lock lie beside and over each other and come together at its end
            base, t = even(lines, np.maximum(5, length - (rng.integers(0, 4, n) if c else 0)), m)
            way, across, up_, o = frame(skull, base)
            aside = (np.linspace(-0.62, 0.62, cards)[c] if cards > 1 else 0.0) + rng.normal(0, 0.12, n) * (cards > 1)
            line = base + (across * aside[:, None, None] * np.interp(t, [0, 0.12, 0.55, 0.85, 1], [0.6, 1.0, 1.0, 0.62, 0.35])[..., None] - up_ * (0.10 * abs(c - (cards - 1) / 2) + 0.05 * c)) * body[:, None, None]
            line = flat_top(skull, line)
            turn = rng.normal(0, 0.16, n)[:, None] + aside[:, None] * 0.45 + rng.normal(0, 0.5, n)[:, None] * np.clip(t - 0.55, 0, 1)  # only its end twists
            face, flat = up_ * np.cos(turn)[..., None] + across * np.sin(turn)[..., None], across * np.cos(turn)[..., None] - up_ * np.sin(turn)[..., None]
            P.append(line), A.append(t), S.append(flat), N.append(unit(face * 0.6 + o * 0.6)), T.append(unit(np.gradient(line, axis=1))), K.append(rng.choice(kinds, n))
            W.append(body[:, None] * np.interp(t, [0, 0.10, 0.60, 0.88, 1], [root, 1.0, 0.95, 0.72, tip]))
            h = skull.off(line.reshape(-1, 3))[0].reshape(n, m) / np.maximum(volume(line.reshape(-1, 3)).reshape(n, m), 1e-4)
            H.append(dark * own[:, None] * np.interp(h, [0.1, 0.5, 0.9, 1.3], [0.45, 0.72, 1.0, 1.12]) * np.interp(t, [0, 0.12, 0.3], [0.78, 0.92, 1.0]))
        P, A, S, N, T, W, K, H = (np.concatenate(x) for x in (P, A, S, N, T, W, K, H))
        if cover:
            P = drape(P)
        bad = ((np.abs(P[..., 0]) < 0.062) & (P[..., 1] < -0.045) & (P[..., 2] < 1.668)).any(1)
        near = (np.abs(P[..., 0]) > 0.060) & (np.abs(P[..., 1] - 0.004) < 0.034) & (P[..., 2] > 1.575) & (P[..., 2] < 1.675)
        low = np.zeros(P.shape[:2])
        for i, j in np.argwhere(near):  # nothing goes through an ear: it falls behind or before it
            at, n_, _, _ = tree.find_nearest(Vector(P[i, j]))
            low[i, j] = (Vector(P[i, j]) - at).dot(n_) < 0.0008 and (A[i, j] > 0.12 or ears(np.array(at)[None])[0])
        over_ = (np.abs(P[..., 0]) > 0.066) & (np.abs(P[..., 1] - 0.002) < 0.017) & (P[..., 2] > 1.575) & (P[..., 2] < 1.628)
        ear = low.any(1) | (over_.any(1) & (wide > 0.0101))  # only thin wisps hang over it
        q = ~bad & (~ear | cover)
        out.append(strips(skull, name, P[q], A[q], S[q], N[q], T[q], W[q], K[q], H[q], weights, names, bulge))
        print(name, n, "locks", q.sum(), "ribbons", q.sum() * (m - 1) * (4 if bulge else 2), "triangles")

    def drape(P):
        """Lays ribbons over the ear like a cloth: where one would run through it or under it, it goes outside of it."""
        up = np.zeros(P.shape[:2])
        for i, j in np.argwhere((np.abs(P[..., 0]) > 0.050) & (np.abs(P[..., 1] - 0.004) < 0.045) & (P[..., 2] > 1.565) & (P[..., 2] < 1.70)):
            s = np.sign(P[i, j, 0])
            at = tree.ray_cast(Vector((s * 0.16, P[i, j, 1], P[i, j, 2])), Vector((-s, 0, 0)))[0]
            up[i, j] = max(0.0, abs(at[0]) + 0.0022 - abs(P[i, j, 0])) if at else 0
        wide = np.maximum.reduce([up, np.c_[up[:, 1:], up[:, -1:]] * 0.8, np.c_[up[:, :1], up[:, :-1]] * 0.8])
        P = P.copy()
        P[..., 0] += np.sign(P[..., 0]) * np.maximum(up, (np.c_[wide[:, 1:], wide[:, -1:]] + 2 * wide + np.c_[wide[:, :1], wide[:, :-1]]) / 4)
        return P

    above = np.where((over > 10) | (points[faces].mean(1)[:, 1] > -0.02), over, -1)  # only fine strips grow at the line itself
    lay("under", 0.0130, 100, 1, (0.40, 0.80), 0.027, 12, [0, 1], 0.6, only=above, dark=0.9, lift=0.12)
    lay("edge", 0.0034, 430, 1, (0.20, 0.80), 0.0085, 7, [6], 1.5, only=np.where(over < 13, over, -1), reach=(8, 17), root=1.0, free=0.15, bulge=0)
    mid = points[faces].mean(1)
    angle = np.degrees(np.abs(np.arctan2(mid[:, 0], 0.004 - mid[:, 1])))
    lay("middle", 0.0042, 60, 1, (0.35, 0.80), 0.0095, 13, [6], 0.7, only=np.where((np.abs(mid[:, 0] - PART) < 0.016) & (mid[:, 1] < -0.045) & (over < 26), over, -1), reach=(22, 34), lift=0.95, root=0.9, bulge=0)
    lay("deep", 0.0170, 60, 2, (0.50, 0.78), 0.024, 14, [0, 1, 2], 1.0, (0.0, 0.05), above)
    lay("locks", 0.0165, 84, 2, (0.80, 1.08), 0.018, 20, [0, 1, 2, 3], 1.2, (0.0, 0.08), above)
    aside = np.where((np.abs(mid[:, 0]) > 0.035) | (mid[:, 1] > -0.02), above, -1)
    lay("loose", 0.0150, 80, 1, (0.92, 1.18), 0.0105, 21, [3, 4, 5], 1.35, (0.0, 0.10), aside, bulge=0)
    lay("single", 0.0180, 34, 1, (0.92, 1.25), 0.0100, 20, [7], 1.3, (0.0, 0.10), aside, bulge=0)
    lay("side", 0.0050, 54, 1, (0.06, 0.32), 0.0110, 7, [6], 0.8, only=np.where((angle > 38) & (angle < 92) & (over < 13), over, -1), reach=(7, 13), root=1.0, lift=0.05, bulge=0)  # flat on the skin before the ears
    lay("fall", 0.0070, 16, 1, (0.55, 0.95), 0.0090, 14, [4, 5, 7], 0.9, only=np.where((angle > 58) & (angle < 84) & (over > 1) & (over < 16), over, -1), reach=(13, 21), lift=0.35, bulge=0)
    lay("ear", 0.0062, 60, 2, (0.62, 0.95), 0.0125, 16, [2, 3, 4], 0.8, only=np.where((angle > 64) & (angle < 112) & (over > 1) & (over < 15), over, -1), reach=(13, 21), lift=0.25, bulge=0, cover=True)  # the upper half of the ear lies under his hair
    crown = np.where((mid[:, 2] > MID[2] + 0.050) & (mid[:, 1] > -0.050), above, -1)
    lay("crown", 0.0100, 92, 1, (0.86, 1.00), 0.022, 13, [0, 1, 2], 0.7, only=crown, reach=(17, 30), lift=0.0, root=0.7, up=0.80)  # seen from behind him all the time: no scalp between the locks
    crest = np.where((np.abs(mid[:, 0]) < 0.040) & (np.abs(mid[:, 1] + 0.002) < 0.072) & (mid[:, 2] > MID[2] + 0.050), above, -1)
    lay("crest", 0.0070, 110, 1, (0.90, 1.02), 0.017, 10, [0, 1, 2], 0.7, only=crest, reach=(12, 20), lift=0.0, root=0.7, up=0.80)
    lay("temple", 0.0036, 70, 1, (0.05, 0.22), 0.0095, 7, [6], 0.5, only=np.where((angle > 52) & (angle < 80) & (over > 0) & (over < np.interp(angle, [52, 60], [3, 9])), over, -1), reach=(4, 9), root=1.0, lift=0.05, free=1.0, sink=0.85, bulge=0)  # from the corner of the hairline down before the ear
    return out


def picture(folder, w=256, h=2048, seed=4):
    """Eight strips of drawn hair, root at the top: every hair its own tone, soft roots, small locks that part and run together towards thin tips."""
    import cv2

    rng = np.random.default_rng(seed)
    al, li = np.zeros((h, w * KINDS), np.float32), np.zeros((h, w * KINDS), np.float32)
    y = np.arange(h)
    #      hairs, small locks, uneven roots, width at the tip, how far they run together, shortest hair, thickness
    draw = [(1000, 7, 0.36, 0.96, 0.42, 0.70, 1.6), (1000, 6, 0.36, 0.94, 0.46, 0.68, 1.6), (680, 6, 0.36, 0.94, 0.50, 0.62, 1.6), (420, 5, 0.24, 0.90, 0.54, 0.58, 1.5),
            (330, 3, 0.20, 0.70, 0.62, 0.66, 1.5), (260, 2, 0.20, 0.55, 0.70, 0.66, 1.5), (120, 9, 0.30, 1.0, 0.36, 0.45, 1.9), (7, 7, 0.10, 1.0, 0.30, 0.60, 1.5)]
    for k, (many, parts, start, apart, pull, least, broad) in enumerate(draw):
        cx, tone = 0.5 + apart * ((np.arange(parts) + 0.5 + rng.uniform(-0.25, 0.25, parts)) / parts - 0.5), rng.uniform(0.92, 1.08, parts)
        bend, long = rng.uniform(-0.12, 0.12, parts), rng.uniform(0.84, 1.0, parts)
        at, streak = np.sort(rng.uniform(-0.05, 1.05, 26)), rng.uniform(0.70, 1.28, 26)
        for g in rng.permutation(many):
            root = rng.beta(1.9, 1.9) if k < 6 else rng.beta(1.25, 1.25)  # thinner towards the sides, so that a ribbon has no edge
            q = min(parts - 1, int(np.clip(root + rng.normal(0, 0.10), 0, 0.999) * parts))
            tip = long[q] * (least + (1 - least) * rng.random() ** 0.55) * h
            t = y / tip
            near = np.clip(t, 0, 1) ** (1.2 if k < 6 else 1.6) * pull
            x = root * (1 - near) + (cx[q] + rng.normal(0, 0.05) * np.clip(1.15 - t, 0, 1)) * near + bend[q] * t**2 + 0.022 * np.sin(y / h * rng.uniform(4, 12) + rng.uniform(0, 6.3)) * (0.3 + t)
            x = w * (0.045 + 0.91 * np.clip(x, 0, 1))
            begin = start * h * rng.random() ** (0.9 if k > 2 else 0.75)  # no lock begins with an edge
            thick = broad * rng.uniform(0.75, 1.25) * np.clip(1.10 - t, 0, 1) ** 0.6
            shade = tone[q] * np.interp(root, at, streak) * rng.uniform(0.72, 1.28) * (0.82 + 0.26 * g / many)
            a, x0 = np.clip((y - begin) / (0.035 * h), 0, 1) * (t < 1), np.floor(x).astype(int)
            for dx in range(-2, 3):
                c = np.clip(thick / 2 + 0.5 - np.abs(x0 + dx + 0.5 - x), 0, 1) * a
                xx = np.clip(x0 + dx, 0, w - 1) + k * w
                li[y, xx] = li[y, xx] * (1 - c) + shade * (1 - 0.25 * np.abs(x0 + dx + 0.5 - x) / 1.5) * c
                al[y, xx] = al[y, xx] + (1 - al[y, xx]) * c
    li = li / np.maximum(al, 1e-3)
    near = al > 0.25
    r = 1
    while not near.all() and r < 64:  # the colour goes on beside the hairs, so that small copies keep no dark edges
        n = cv2.blur(near.astype(np.float32), (2 * r + 1, 2 * r + 1))
        b = cv2.blur(li * near, (2 * r + 1, 2 * r + 1)) / np.maximum(n, 1e-4)
        li, near = np.where(near, li, b), near | (n > 1e-3)
        r *= 2
    small = lambda c: cv2.resize(c, (w * KINDS // 2, h // 2), interpolation=cv2.INTER_AREA)
    al, li = small(al), small(li)
    colour = np.clip(li[..., None] * np.array([98, 92, 90]), 0, 255)  # blue, green, red
    cv2.imwrite(f"{folder}/strands.png", np.dstack([colour, np.clip(al * 255, 0, 255)]).astype(np.uint8))


if __name__ == "__main__":
    picture(sys.argv[1])
