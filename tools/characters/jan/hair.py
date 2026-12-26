"""Jan's hair: thin strips with drawn strands, laid in locks that rise from the parting, sweep back over the head in soft waves and turn out at the neck.

python hair.py <out dir> draws the picture of the strands (strands.png).
"""

import sys

import numpy as np
from mathutils import Vector, noise

from wear import Piece

MID = np.array([0.0, 0.004, 1.655])
PART, KINDS = 0.003, 8  # strips side by side in the picture: 0-3 full, 4-5 thinner, 6 wisps, 7 single hairs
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
        r[np.ix_(ear, np.degrees(self.e) < 12)] = np.minimum(r[np.ix_(ear, np.degrees(self.e) < 12)], 0.076)
        for _ in range(3):
            r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
            r[0] = r[-1] = (r[1] + r[-2] + 2 * r[0]) / 4
            r[:, 1:-1] = (r[:, :-2] + 2 * r[:, 1:-1] + r[:, 2:]) / 4
        self.r = r

    def radius(self, a, e):
        x, y = (np.degrees(a) + 180) / 6, np.clip((np.degrees(e) + 24) / 6, 0, len(self.e) - 1.001)
        i, j = np.clip(x.astype(int), 0, len(self.a) - 2), y.astype(int)
        u, v = x - i, y - j
        g = self.r
        return (g[i, j] * (1 - u) + g[i + 1, j] * u) * (1 - v) + (g[i, j + 1] * (1 - u) + g[i + 1, j + 1] * u) * v

    def off(self, p):
        """Height over the head and the way out; below the ears the hair hangs as round a column."""
        d = p - MID
        low = d[:, 2] < -0.030
        flat = np.hypot(d[:, 0], d[:, 1])
        a, e = np.arctan2(d[:, 0], -d[:, 1]), np.arctan2(np.maximum(d[:, 2], -0.030), flat)
        r = self.radius(a, e)
        far = np.where(low, np.hypot(flat, 0.030), np.linalg.norm(d, axis=1))
        n = unit(d * np.where(low, 0.0, 1.0)[:, None] * [0, 0, 1] + d * [1, 1, 0])
        return far - r, n


def volume(p):
    """How far the outer hair stands off the head."""
    d = p - MID
    top = soft((d[:, 2] - 0.02) / 0.06)
    front = soft((-d[:, 1] - 0.02) / 0.06)
    low = soft((-0.015 - d[:, 2]) / 0.05)
    behind = soft((d[:, 1] - 0.03) / 0.05)
    return 0.016 + 0.010 * top + 0.006 * top * front + 0.006 * low + 0.004 * behind


def comb(p, side):
    """The way the hair is combed at a place."""
    d = p - MID
    top = soft((d[:, 2] - 0.030) / 0.050)
    front = soft((-d[:, 1] + 0.01) / 0.08)
    behind = soft((d[:, 1] - 0.012) / 0.035)
    low = soft((0.012 - d[:, 2]) / 0.045)
    out = np.zeros_like(p)
    out[:, 0] = side * (0.62 * top * (0.45 + 0.55 * front) * (0.25 + 0.75 * soft(np.abs(d[:, 0]) / 0.040)) + 0.10 * (1 - top)) * (1 - 0.5 * behind)
    out[:, 1] = (0.95 * top + (1 - top) * 0.85) * (1 - 0.80 * behind) * (1 - 0.55 * low * behind)
    out[:, 2] = -(0.10 * top + (1 - top) * (0.55 + 0.10 * behind) + 0.55 * behind + 0.5 * low * behind)
    return unit(out)


def grow(skull, roots, layer, end, phase, wave, curl, turn, long, steps=40):
    """Lines of the locks: each step follows the comb, keeps its height and swings in waves."""
    n = len(roots)
    side = np.where(roots[:, 0] > PART, 1.0, -1.0)
    side = side * (1 - soft((roots[:, 1] - 0.02) / 0.04) * (1 - np.clip(np.abs(roots[:, 0]) / 0.05, 0, 1)))
    q = roots.copy()
    _, out = skull.off(q)
    d = unit(out * 0.45 + comb(q, side) * 0.9 + np.array([0, 0, 0.35]))
    line, gone, left = [q.copy()], np.zeros(n, bool), np.full(n, 6)
    length = np.full(n, steps)
    for k in range(1, steps):
        s = k * STEP
        h, out = skull.off(q)
        way = comb(q, side)
        way = unit(way - out * (way * out).sum(1, keepdims=True))
        ends = soft((end + 0.050 - q[:, 2]) / 0.045)
        swing = wave * (0.25 + 0.75 * soft(s / 0.12)) * np.sin(2 * np.pi * s / long + phase)
        across = np.cross(out, way)
        way = way * np.cos(swing)[:, None] + across * np.sin(swing)[:, None]
        way = unit(way * (1 - 0.55 * ends[:, None]) + ends[:, None] * curl[:, None] * (out * 0.62 + across * turn[:, None] + np.array([0, 0, 0.42]) * ends[:, None]))
        want = layer * volume(q) * (1 - np.exp(-s / 0.016)) * (1 + 0.45 * wave * np.sin(2 * np.pi * s / long * 0.8 + phase * 1.7)) + 0.0015
        d = unit(d * 0.45 + way * 0.55)
        d = unit(d + out * np.clip((want - h) * 26, -0.7, 0.8)[:, None] * (1 - 0.75 * ends[:, None]))
        q = np.where(gone[:, None], q, q + d * STEP)
        line.append(q.copy())
        left = np.where(q[:, 2] < end, left - 2, left - (ends > 0.8) * 1)
        now = (left <= 0) & ~gone
        length[now] = k + 1
        gone |= now
    return np.stack(line, 1), length


def even(line, length, m):
    """The same line in m even parts."""
    out = np.zeros((len(line), m, 3))
    for i, (c, k) in enumerate(zip(line, length)):
        t = np.linspace(0, k - 1, m)
        a = np.minimum(t.astype(int), k - 2)
        out[i] = c[a] + (c[a + 1] - c[a]) * (t - a)[:, None]
    for _ in range(2):
        out[:, 1:-1] = out[:, 1:-1] * 0.5 + (out[:, 2:] + out[:, :-2]) * 0.25
    return out


def strips(skull, line, width, roll, kind, shade, name, weights, names):
    """Flat strips along the lines, facing out; lit as part of the round head."""
    n, m = line.shape[:2]
    way = unit(np.gradient(line, axis=1))
    _, out = skull.off(line.reshape(-1, 3))
    out = out.reshape(n, m, 3)
    side = unit(np.cross(way, out))
    up = unit(np.cross(side, way))
    side = unit(side * np.cos(roll)[..., None] + up * np.sin(roll)[..., None])
    p = np.stack([line - side * width[..., None] / 2, line + side * width[..., None] / 2], 2).reshape(-1, 3)
    normal = np.stack([unit(up + out * 0.8 - side * 0.35), unit(up + out * 0.8 + side * 0.35)], 2).reshape(-1, 3)
    base = np.arange(n)[:, None] * m * 2 + np.arange(m - 1)[None] * 2
    f = np.stack([base, base + 1, base + 3, base + 2], -1).reshape(-1, 4)
    u = (kind[:, None, None] + np.array([0.02, 0.98])[None, None]) / KINDS
    v = np.linspace(0.004, 0.996, m)[None, :, None]
    uv = np.stack(np.broadcast_arrays(u, v), -1).reshape(-1, 2)
    piece = Piece(name, p, f.tolist(), np.broadcast_to(weights, (len(p), len(weights))).copy(), names)
    piece.uv = [uv[q] for q in f]
    piece.normal = normal
    piece.colour = np.repeat(way.reshape(-1, 3), 2, 0) * 0.5 + 0.5  # the way of the hairs, for the shine
    piece.shade = np.repeat(shade.reshape(-1), 2)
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
    rng, skull = np.random.default_rng(seed), Skull(tree)
    field = lambda p, k, s: np.array([noise.noise(Vector(q * k) + Vector((s, 0, 0))) for q in p])
    out = []

    def lay(name, gap, most, cards, layer, wide, m, kinds, loose=1.0, short=0.0, only=None):
        roots = spread(points, faces, over if only is None else only, gap, rng, most)
        n = len(roots)
        side_ = np.abs(roots[:, 0]) > 0.045
        end = np.where(roots[:, 1] > 0.03, 1.522, 1.545) + 0.012 * rng.normal(size=n) + short
        phase = field(roots, 14, 3.1) * 7 + rng.normal(0, 1.0, n)
        wave = (0.80 + 0.50 * field(roots, 20, 9.0)) * loose
        lines, length = grow(skull, roots, layer[0] + (layer[1] - layer[0]) * rng.random(n), end, phase, wave, rng.uniform(0.6, 1.5, n), rng.uniform(-1.2, 1.2, n), rng.uniform(0.080, 0.125, n))
        base = even(lines, length, m)
        t = np.linspace(0, 1, m)
        way = unit(np.gradient(base, axis=1))
        o = skull.off(base.reshape(-1, 3))[1].reshape(n, m, 3)
        across = unit(np.cross(way, o))
        L, W, R, K, S = [], [], [], [], []
        for c in range(cards):
            a = (rng.uniform(-1, 1, n) if cards > 1 else np.zeros(n)) * gap * 0.62
            drift = rng.normal(0, 0.0035, n) * loose
            gather = np.interp(t, [0, 0.3, 0.75, 1], [1.0, 1.05, 0.70, 0.40])
            lift = rng.uniform(-0.0035, 0.0030, n)
            line = base + across * (a[:, None] * gather + drift[:, None] * t**2 * 3)[..., None] + o * (lift[:, None] * np.sin(np.pi * np.clip(t * 1.1, 0, 1)) + 0.010 * loose * rng.normal(0, 0.5, n)[:, None] * t**3)[..., None]
            cut = rng.uniform(0.80, 1.0, n) if c else np.ones(n)
            line = even(line, np.maximum(4, (cut * m)).astype(int), m)
            L.append(line)
            W.append(wide * rng.uniform(0.75, 1.2, n)[:, None] * np.interp(t, [0, 0.10, 0.6, 1], [0.45, 1.0, 1.0, 0.62]))
            R.append(rng.normal(0, 0.28, n)[:, None] + np.outer(rng.normal(0, 0.35, n), t))
            K.append(rng.choice(kinds, n))
            deep = np.clip((lift + 0.0035) / 0.0065, 0, 1)
            S.append((0.72 + 0.38 * deep)[:, None] * np.interp(t, [0, 0.15, 0.4], [0.62, 0.85, 1.0]) * rng.uniform(0.85, 1.15, n)[:, None])
        L, W, R, K, S = (np.concatenate(x) for x in (L, W, R, K, S))
        face = ((np.abs(L[..., 0]) < 0.068) & (L[..., 1] < -0.045) & (L[..., 2] < 1.662)).any(1)
        L, W, R, K, S = L[~face], W[~face], R[~face], K[~face], S[~face]
        out.append(strips(skull, L, W, R, K, S, name, weights, names))
        print(name, n, "locks", len(L), "strips", len(L) * (m - 1) * 2, "triangles")

    lay("under", 0.0125, 150, 1, (0.20, 0.45), 0.026, 12, [0, 1, 2, 3])
    lay("front", 0.0075, 90, 1, (0.10, 0.40), 0.015, 12, [4, 5, 5, 6], only=np.where(over < 11, over, -1))
    lay("locks", 0.0150, 120, 4, (0.65, 1.0), 0.019, 15, [0, 1, 2, 3, 4, 4, 5])
    lay("loose", 0.0200, 60, 1, (1.0, 1.25), 0.014, 15, [5, 6, 6], 1.5)
    lay("single", 0.0200, 60, 1, (1.1, 1.6), 0.016, 13, [7], 2.0, 0.01)
    return out


def picture(folder, w=256, h=2048, seed=4):
    """Eight strips of drawn hair, root at the top: every hair its own tone, thin ends, small locks that part towards the tips."""
    import cv2

    rng = np.random.default_rng(seed)
    al, li = np.zeros((h, w * KINDS), np.float32), np.zeros((h, w * KINDS), np.float32)
    y = np.arange(h)
    for k in range(KINDS):
        many, parts, start = [(620, 7, 0.0), (620, 9, 0.0), (560, 6, 0.0), (560, 8, 0.0), (270, 7, 0.0), (190, 6, 0.0), (60, 5, 0.03), (9, 9, 0.06)][k]
        cx, tone = (np.arange(parts) + 0.5 + rng.uniform(-0.25, 0.25, parts)) / parts, rng.uniform(0.75, 1.2, parts)
        bend, long = rng.uniform(-0.10, 0.10, parts), rng.uniform(0.80, 1.0, parts)
        for g in rng.permutation(many):
            q = rng.integers(parts)
            root = rng.random() if k < 6 else cx[q] + rng.normal(0, 0.04)
            tip = min(1.0, long[q] * (1 - 0.38 * rng.random() ** 2.2)) * h
            t = y / tip
            pull = soft(t * 1.05) * (0.86 if k < 6 else 0.5)
            x = root * (1 - pull) + (cx[q] + rng.normal(0, 0.020)) * pull + bend[q] * t**2 + 0.010 * np.sin(y / h * rng.uniform(5, 13) + rng.uniform(0, 6.3)) * (0.3 + t)
            x = w * (0.045 + 0.91 * np.clip(x, 0, 1))
            on = (t < 1) & (y > start * h * rng.random())
            thick = (1.7 if k < 6 else 1.5) * rng.uniform(0.75, 1.2) * np.clip(1.15 - t, 0, 1) ** 0.45
            early = rng.random() * 1.6
            shade = tone[q] * rng.uniform(0.5, 1.45) * (0.75 + 0.35 * g / many)
            a, x0 = np.clip(t * 22 - early, 0, 1) * np.clip((1 - t) * 14, 0, 1), np.floor(x).astype(int)
            for dx in range(-2, 3):
                c = np.clip(thick / 2 + 0.5 - np.abs(x0 + dx + 0.5 - x), 0, 1) * a * on
                xx = np.clip(x0 + dx, 0, w - 1) + k * w
                li[y, xx] = li[y, xx] * (1 - c) + shade * (1 - 0.25 * np.abs(x0 + dx + 0.5 - x) / 1.5) * c
                al[y, xx] = al[y, xx] + (1 - al[y, xx]) * c
    li = li / np.maximum(al, 1e-3)
    near = al > 0.25
    r = 1
    while not near.all() and r < 64:  # the colour goes on beside the hairs, so that small copies keep no dark edges
        b = cv2.blur(li * near, (2 * r + 1, 2 * r + 1)) / np.maximum(cv2.blur(near.astype(np.float32), (2 * r + 1, 2 * r + 1)), 1e-4)
        ok = cv2.blur(near.astype(np.float32), (2 * r + 1, 2 * r + 1)) > 1e-3
        li, near = np.where(near, li, b), near | ok
        r *= 2
    small = lambda c: cv2.resize(c, (w * KINDS // 2, h // 2), interpolation=cv2.INTER_AREA)
    al, li = small(al), small(li)
    colour = np.clip(li[..., None] * np.array([92, 98, 106]), 0, 255)  # blue, green, red
    cv2.imwrite(f"{folder}/strands.png", np.dstack([colour, np.clip(al * 255, 0, 255)]).astype(np.uint8))


if __name__ == "__main__":
    picture(sys.argv[1])
