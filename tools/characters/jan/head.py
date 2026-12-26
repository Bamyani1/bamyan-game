"""Jan's head: eyes, lashes, brows, light beard, skin colours and the hair in broad locks, parted and swept back to the neck."""

import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

from skin import layout
from wear import Piece, curve, solid

# marks of MediaPipe's face map
BROW = {"R": ([107, 66, 105, 63, 70], [55, 65, 52, 53, 46]), "L": ([336, 296, 334, 293, 300], [285, 295, 282, 283, 276])}
LID = {"R": ([33, 246, 161, 160, 159, 158, 157, 173, 133], [33, 7, 163, 144, 145, 153, 154, 155, 133]), "L": ([263, 466, 388, 387, 386, 385, 384, 398, 362], [263, 249, 390, 373, 374, 380, 381, 382, 362])}
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
JAW = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]


def _beyond(c, t):
    """Goes on along the first and last step of a line, for t below 0 and above 1."""
    return np.minimum(t, 0)[:, None] * (c[3] - c[0]) * 9.7 + np.maximum(t - 1, 0)[:, None] * (c[-1] - c[-4]) * 9.7


def soft(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def hairs(roots, ways, long, thick, droop, steps=5, sides=3):
    """Many thin hairs as one mesh. ways: direction at the root; droop: what is added to the direction along the hair."""
    n = len(roots)
    t = np.linspace(0, 1, steps)
    line = np.asarray(roots)[:, None] + np.asarray(ways)[:, None] * (t[None, :, None] * np.asarray(long)[:, None, None]) + np.asarray(droop)[:, None] * (t[None, :, None] ** 2 * np.asarray(long)[:, None, None])
    way = np.gradient(line, axis=1)
    way /= np.linalg.norm(way, axis=2, keepdims=True) + 1e-12
    a = np.cross(way, np.array([0.3, 0.5, 0.8]))
    a /= np.linalg.norm(a, axis=2, keepdims=True) + 1e-12
    b = np.cross(way, a)
    c = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = np.broadcast_to(np.asarray(thick, float), n)[:, None, None, None] * (1 - 0.85 * t**1.5)[None, :, None, None]
    p = line[:, :, None] + r * (a[:, :, None] * np.cos(c)[None, None, :, None] + b[:, :, None] * np.sin(c)[None, None, :, None])
    base = np.arange(n)[:, None, None] * steps * sides
    i, j = np.meshgrid(np.arange(steps - 1), np.arange(sides), indexing="ij")
    f = np.stack([i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j], -1).reshape(1, -1, 4) + base
    f = f.reshape(-1, 4).tolist()
    uv = np.tile(np.c_[np.tile(np.arange(sides) / sides, steps), np.repeat(t, sides)], (n, 1))
    return p.reshape(-1, 3), f, uv


class Head:
    def __init__(self, suit, path, spots):
        z, s = np.load(path), np.load(spots)
        self.suit, self.names = suit, suit.names
        self.p, self.w, self.uv, self.quv = suit.points, suit.weights, z['uv'], z['quad_uv'][z['group'] == list(z['groups']).index('body')]
        self.mark = (self.p[s["mark_face"]] * s["mark_weight"][..., None]).sum(1)
        self.skull = self.names.index("Head")
        on = self.w[suit.skin][:, :, self.skull].mean(1) > 0.2
        self.faces = suit.skin[on]
        self.tree = BVHTree.FromPolygons(self.p.tolist(), self.faces.tolist())
        groups = list(z["groups"])
        self.ball = {}
        for k in "LR":
            f = z["quads"][z["group"] == groups.index(f"helper-{k.lower()}-eye")]
            u = np.unique(f)
            q = self.p[u]
            c = (q.min(0) + q.max(0)) / 2
            self.ball[k] = (c, np.linalg.norm(q - c, axis=1).mean(), self.w[u].mean(0))
        self.rigid = np.eye(len(self.names))[self.skull]

    def on_face(self, x, z):
        """The place on the face in front at x, z, with its normal."""
        hit, n, *_ = self.tree.ray_cast(Vector((x, -0.4, z)), Vector((0, 1, 0)))
        if hit is None:
            return None
        n = np.array(n)
        return np.array(hit), n if n[1] < 0 else -n

    def eyes(self):
        out = []
        for k, (c, r, w) in self.ball.items():
            a, b = np.linspace(0, np.pi, 40), np.linspace(0, 2 * np.pi, 48, endpoint=False)
            a = np.r_[np.linspace(0, 0.5, 26), np.linspace(0.5, np.pi, 16)[1:]]
            pts = np.array([[np.sin(u) * np.cos(v), -np.cos(u), np.sin(u) * np.sin(v)] for u in a for v in b])
            # the clear dome stands a little out
            dome = np.repeat(1 + 0.045 * soft((0.42 - a) / 0.30), 48)[:, None]
            faces = [[i * 48 + j, (i + 1) * 48 + j, (i + 1) * 48 + (j + 1) % 48, i * 48 + (j + 1) % 48] for i in range(len(a) - 1) for j in range(48)]
            e = solid("eye", (c + pts * dome * (r - 0.0002), faces, np.c_[np.repeat(a, 48), np.tile(b, len(a))]), w, self.names)
            ang, v = np.repeat(a, 48) * r, np.tile(b, len(a))
            ray = 0.5 + 0.5 * np.sin(v * 23 + 2 * np.sin(v * 5))
            col = np.array([0.42, 0.38, 0.345]) * (1 - 0.35 * soft((ang - 0.009) / 0.006))[:, None]
            iris = np.array([0.040, 0.018, 0.009]) * (0.6 + 0.8 * ray * soft((ang - 0.002) / 0.003))[:, None]
            col = np.where((ang < 0.0060)[:, None], iris, col)
            ring = soft(1 - np.abs(ang - 0.0060) / 0.0008)[:, None]
            col = col * (1 - 0.8 * ring)
            col = np.where((ang < 0.0021)[:, None], 0.001, col)
            e.colour = col
            out.append(e)
        return out

    def lashes(self, rng):
        out = []
        for k, (up_, low) in LID.items():
            s = 1 if k == "L" else -1
            line = curve(self.mark[up_], 40)
            c = self.ball[k][0]
            i = rng.uniform(5, 38, 70)
            root = np.stack([np.interp(i, np.arange(40), line[:, a]) for a in range(3)], 1)
            t = i / 39
            way = np.c_[s * (0.55 - 0.9 * t), np.full(70, -1.0), np.full(70, -0.25)] + rng.normal(0, 0.08, (70, 3))
            way /= np.linalg.norm(way, axis=1, keepdims=True)
            out.append(solid("lashes", hairs(root + way * 0.0002, way, rng.uniform(0.0035, 0.0058, 70), 0.00017, np.tile([0, 0, 0.55], (70, 1))), self.rigid, self.names))
            line = curve(self.mark[low], 40)
            i = rng.uniform(4, 34, 34)
            root = np.stack([np.interp(i, np.arange(40), line[:, a]) for a in range(3)], 1)
            way = np.c_[s * (0.6 - i / 39), np.full(34, -1.0), np.full(34, -0.5)]
            way /= np.linalg.norm(way, axis=1, keepdims=True)
            out.append(solid("lashes", hairs(root, way, rng.uniform(0.002, 0.0035, 34), 0.00014, np.tile([0, 0, -0.2], (34, 1))), self.rigid, self.names))
        return out

    def brow_place(self, k, t, v):
        """t from the nose outwards, v from the lower to the upper edge."""
        a, b = curve(self.mark[BROW[k][0]], 30), curve(self.mark[BROW[k][1]], 30)
        g = np.linspace(0, 1, 30)
        at = lambda c: np.stack([np.interp(t, g, c[:, i]) for i in range(3)], 1)
        grow = 1.10  # his brows reach past the marks
        t = (t - 0.08) * grow
        hi, lo = at(a) + _beyond(a, t), at(b) + _beyond(b, t)
        mid, half = (hi + lo) / 2 + np.array([0, 0, 1.0]) * (0.0005 + 0.0042 * soft((t - 0.45) / 0.55))[:, None], np.abs(hi - lo)[:, 2:] / 2
        size = np.interp(t, [0, 0.12, 0.45, 0.8, 1], [1.05, 1.38, 1.32, 1.0, 0.42])
        return mid + np.array([0, 0, 1.0]) * half * (size * v)[:, None]

    def brows(self, rng, n=560):
        out = []
        for k in BROW:
            s = 1 if k == "L" else -1
            t, v = rng.beta(1.1, 1.15, n), np.clip(rng.normal(0, 0.55, n), -1, 1)
            q = self.brow_place(k, t, v)
            got = [self.on_face(x, z) for x, _, z in q]
            root, nn = np.array([g[0] for g in got]), np.array([g[1] for g in got])
            rise = np.interp(t, [0, 0.15, 0.5, 1], [1.3, 0.75, 0.30, -0.12]) - 0.45 * v
            way = np.c_[s * np.interp(t, [0, 0.15, 1], [0.25, 0.9, 1.0]), np.zeros(n), rise] + rng.normal(0, 0.13, (n, 3))
            way -= nn * (way * nn).sum(1, keepdims=True)
            way = way / np.linalg.norm(way, axis=1, keepdims=True) + nn * 0.22
            out.append(solid("brow", hairs(root - nn * 0.0003, way, rng.uniform(0.0055, 0.0095, n) * np.interp(t, [0, 0.2, 1], [0.8, 1, 0.75]), 0.00021, -nn * 0.24), self.rigid, self.names))
        return out

    def beard_at(self, x, z):
        """How dense the beard is, from 0 to 1."""
        m = self.mark
        lip = np.interp(x, m[LIPS[10:] + [61]][::-1, 0], m[LIPS[10:] + [61]][::-1, 2])
        low = np.interp(x, m[LIPS[:11], 0], m[LIPS[:11], 2])
        nose, chin, corner = m[2][2], m[152][2], abs(m[61][0] - m[291][0]) / 2
        ax = np.abs(x)
        top = lip + (nose - lip) * 0.80 - 0.010 * soft((ax - 0.012) / 0.02)
        moustache = soft((z - lip) / 0.0015) * soft((top - z) / 0.004) * (0.45 + 0.55 * soft((ax - 0.004) / 0.012)) * soft((corner + 0.007 - ax) / 0.006)
        moustache = np.maximum(moustache, 0.7 * soft(1 - np.hypot(ax - corner - 0.0045, (z - m[61][2] + 0.001) * 0.55) / 0.0065))
        patch = 0.75 * soft(1 - np.hypot(x / 0.0085, (z - (low - 0.0055)) / 0.0075))
        jaw = m[JAW]
        edge = np.interp(x, jaw[:, 0], jaw[:, 2])
        line = soft((edge + 0.013 - z) / 0.010) * soft((0.060 - ax) / 0.02) * (0.03 + 0.97 * soft((0.040 - ax) / 0.02)) * (z < low - 0.006)
        return np.clip(np.maximum.reduce([moustache, patch, line]), 0, 1)

    def beard(self, rng, n=9000):
        chin, nose = self.mark[152][2], self.mark[2][2]
        # places under the chin are reached from below
        x, z = rng.uniform(-0.062, 0.062, n), rng.uniform(chin - 0.004, nose + 0.002, n)
        keep = rng.random(n) < self.beard_at(x, z) * 0.42
        root, nn, way = [], [], []
        for a, b in zip(x[keep], z[keep]):
            g = self.on_face(a, b)
            if g is None or abs(g[1][1]) < 0.25 or g[0][1] > -0.045:
                continue
            root.append(g[0]), nn.append(g[1])
            upper = b > self.mark[61][2]
            way.append([np.sign(a) * (0.75 if upper else 0.25), 0, -0.8])
        for _ in range(520):
            a, y = rng.normal(0, 0.020), rng.uniform(-0.105, -0.070)
            hit, m, *_ = self.tree.ray_cast(Vector((a, y, chin - 0.05)), Vector((0, 0, 1)))
            if hit is not None:
                root.append(np.array(hit)), nn.append(np.array(m) if m[2] < 0 else -np.array(m)), way.append([np.sign(a) * 0.2, -0.5, -0.5])
        root, nn, way = np.array(root), np.array(nn), np.array(way) + rng.normal(0, 0.22, (len(way), 3))
        way -= nn * (way * nn).sum(1, keepdims=True)
        way = way / np.linalg.norm(way, axis=1, keepdims=True) + nn * 0.45
        k = len(root)
        return [solid("beard", hairs(root - nn * 0.0003, way, rng.uniform(0.0022, 0.0052, k), 0.00017, -nn * 0.25), self.rigid, self.names)]

    def skin(self):
        """Head and neck, fine enough to be painted, and both hands."""
        used, f = np.unique(self.suit.skin, return_inverse=True)
        corner = self.uv[self.quv]
        uv = layout(self.uv)(corner, np.repeat(corner.mean(1, keepdims=True), 4, 1))[0]
        same = [list(dict.fromkeys(q)) for q in f.reshape(-1, 4).tolist()]
        whole = Piece("skin", self.p[used], same, self.w[used], self.names)
        whole.uv = [t[: len(q)] for t, q in zip(uv, same)]
        arm = [i for i, n in enumerate(self.names) if any(a in n for a in ("UpperArm", "Forearm", "Hand", "Finger"))]
        up_ = (whole.points[:, 2] > 1.40) & (whole.weights[:, arm].sum(1) < 0.3)
        far = np.zeros(len(whole.points), bool)
        for s in "LR":
            a, b = self.suit.joint[f"{s}_Forearm"], self.suit.joint[f"{s}_Hand"]
            d = (b - a) / np.linalg.norm(b - a)
            far |= ((whole.points - b) @ d > -0.075) & (whole.points[:, 0] * (1 if s == "L" else -1) > 0.2)
        out = []
        for name, on, fine in (("head", up_, 2), ("hands", far, 1)):
            pick = [i for i, q in enumerate(whole.faces) if on[q].all()]
            faces = [whole.faces[i] for i in pick]
            u, i = np.unique(np.concatenate(faces), return_inverse=True)
            cut = np.cumsum([0] + [len(q) for q in faces])
            piece = Piece(name, whole.points[u], [i[a:b].tolist() for a, b in zip(cut, cut[1:])], whole.weights[u], self.names)
            piece.uv = [whole.uv[i] for i in pick]
            piece = piece.finer(fine)
            out.append(piece)
        tone = np.array([0.205, 0.102, 0.063])
        n = np.array([noise.noise(Vector(q * 60)) for q in out[1].points])
        out[1].colour = tone * (1 + 0.10 * n)[:, None]
        return out

    def paint(self, p):
        m = self.mark
        tone, red, dark = np.array([0.215, 0.108, 0.067]), np.array([0.225, 0.080, 0.052]), np.array([0.035, 0.022, 0.018])
        front = soft((-0.030 - p[:, 1]) / 0.03)
        big = np.array([noise.noise(Vector(q * 45)) for q in p])
        fine = np.array([noise.noise(Vector(q * 420)) for q in p])
        c = tone * (1 + 0.07 * big + 0.05 * fine)[:, None]
        mix = lambda c, to, k: c * (1 - k[:, None]) + np.asarray(to) * k[:, None]
        ball = lambda i, r: soft(1 - np.linalg.norm(p - m[i], axis=1) / r)
        c = mix(c, red, 0.35 * ball(4, 0.026) + 0.22 * np.maximum(ball(205, 0.034), ball(425, 0.034)) + 0.25 * soft((np.abs(p[:, 0]) - 0.080) / 0.008) * (p[:, 2] < 1.67))
        for k in "LR":  # a little darker round the eyes
            e = self.ball[k][0]
            d = np.hypot((p[:, 0] - e[0]) / 1.35, p[:, 2] - e[2] - 0.002)
            c = mix(c, [0.24, 0.10, 0.06], 0.38 * soft(1 - d / 0.021) * front)
            lid = curve(m[LID[k][0]], 60)
            near = np.min(np.linalg.norm(p[:, None] - lid[None], axis=2), 1) if len(p) < 3000 else np.array([np.min(np.linalg.norm(lid - q, axis=1)) if abs(q[0] - e[0]) < 0.03 and abs(q[2] - e[2]) < 0.02 else 1.0 for q in p])
            c = mix(c, [0.05, 0.022, 0.016], 0.88 * soft(1 - near / 0.0020))
        # lips: distance to their outline seen from the front
        from matplotlib.path import Path

        o = curve(m[LIPS], 160, True)[:, [0, 2]]
        q = p[:, [0, 2]]
        close = np.full(len(p), 1.0)
        some = (np.abs(q[:, 0]) < 0.04) & (np.abs(q[:, 1] - m[13][2]) < 0.025) & (p[:, 1] < -0.06)
        close[some] = np.min(np.linalg.norm(q[some][:, None] - o[None], axis=2), 1)
        side = np.where(Path(o).contains_points(q) & some, close, -close)
        lips = soft((side + 0.0012) / 0.0024)
        c = mix(c, np.array([0.180, 0.066, 0.060]), 0.85 * lips)
        seam = np.interp(p[:, 0], *m[[61, 91, 13, 321, 291]][:, [0, 2]].T)
        c = mix(c, [0.07, 0.022, 0.02], 0.7 * soft(1 - np.abs(p[:, 2] - m[13][2] * 0.5 - seam * 0.5) / 0.0012) * lips)
        b = self.beard_at(p[:, 0], p[:, 2]) * soft((-0.055 - p[:, 1]) / 0.02) * (1 - lips)
        under = soft((m[152][2] + 0.004 - p[:, 2]) / 0.006) * soft((p[:, 2] - m[152][2] + 0.016) / 0.008) * soft((0.045 - np.abs(p[:, 0])) / 0.02) * soft((-0.050 - p[:, 1]) / 0.02) * 0.8
        c = mix(c, [0.055, 0.026, 0.017], np.clip(0.42 * np.maximum(b, under) * (0.85 + 0.5 * fine), 0, 1))
        for k in BROW:
            t = np.linspace(0, 1, 40)
            line, half = self.brow_place(k, t, np.zeros(40)), 0.0052 * np.interp(t, [0, 0.12, 0.45, 0.8, 1], [0.8, 1.0, 1.0, 0.75, 0.4])
            box = (np.abs(p[:, 0] - line[:, 0].mean()) < 0.045) & (np.abs(p[:, 2] - line[:, 2].mean()) < 0.03) & (p[:, 1] < -0.04)
            d = np.linalg.norm(p[box][:, None, ::2] - line[None, :, ::2], axis=2) / half[None]
            f = np.zeros(len(p))
            f[box] = soft(1.25 - d.min(1))
            c = mix(c, dark, 0.62 * f)
        return np.clip(c, 0.002, 1)


# where the hair begins: angle from the front, height on the head (degrees seen from the middle of the skull)
LINE = np.array([[0, 37], [6, 39], [16, 40], [30, 39], [42, 34], [52, 24], [61, 10], [72, 0], [84, -8], [96, 6], [112, 4], [124, -14], [150, -30], [180, -34]])
MID = np.array([0.0, 0.004, 1.655])
PART = 0.006
SIZE, NAPE = 1.075, np.array([0.0, 0.008, 1.50])


def scalp(p):
    d = p - MID
    a = np.degrees(np.arctan2(d[:, 0], -d[:, 1]))
    e = np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
    return a, e, e - np.interp(np.abs(a), LINE[:, 0], LINE[:, 1])


def full(p):
    """How far the hair stands off the head for its volume, in metres."""
    return 0.014 * soft((p[2] - 1.665) / 0.05) + 0.005 * soft((p[1] - 0.05) / 0.05)


def lock(line, normal, width, thick, sides=10):
    """One lock: broad and flat, grooved like combed hair, thin at both ends."""
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12
    side = np.cross(way, normal)
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-12
    out = np.cross(side, way)
    c = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    groove = np.where(np.arange(sides) % 2, 0.72, 1.0)
    p = line[:, None] + side[:, None] * (np.cos(c)[None] * width[:, None])[..., None] / 2 + out[:, None] * (np.sin(c)[None] * groove[None] * thick[:, None])[..., None] / 2
    m = len(line)
    faces = [[i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides] for i in range(m - 1) for j in range(sides)]
    far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    return p.reshape(-1, 3), faces, np.c_[np.tile(np.cos(c) / 2 + 0.5, m), np.repeat(far, sides)]


def hair(head, rng, many=560, wisps=260):
    """Locks that start at the parting, sweep back and out, and hang to the neck with loose, turned-up ends."""
    p, f = head.p, head.faces
    mid = p[f].mean(1)
    a, e, over = scalp(mid)
    on = f[(over > 0) & (mid[:, 2] > 1.56)]
    area = np.linalg.norm(np.cross(p[on[:, 2]] - p[on[:, 0]], p[on[:, 3]] - p[on[:, 1]]), axis=1)
    out = []
    # the cap below the locks
    wide = f[(over > -14) & (mid[:, 2] > 1.54)]
    q = Piece("cap", *_part(p, wide), head.w[np.unique(wide)], head.names).finer(3)
    n = q.normals()
    edge = scalp(q.points)[2] + 2.2 * np.array([noise.noise(Vector(g * 260)) for g in q.points])
    q.points = q.points + n * (0.0035 * soft(edge / 5) - 0.0012 * (edge < 0))[:, None]
    q.faces = [g for g in q.faces if edge[g].min() > -0.6 and q.points[g, 2].mean() > 1.56]
    q.uv = [np.zeros((len(g), 2)) for g in q.faces]
    out.append(q)
    roots, tries = [], 0
    while len(roots) < many + wisps and tries < 30000:
        tries += 1
        g = on[rng.choice(len(on), p=area / area.sum())]
        w = rng.dirichlet(np.ones(4))
        r = w @ p[g]
        gap = 0.0062 if len(roots) < many else 0.0
        if roots and gap and np.min(np.linalg.norm(np.array(roots) - r, axis=1)) < gap:
            continue
        roots.append(r)
    roots = np.array(roots)
    many = min(many, len(roots) - wisps)
    a, e, over = scalp(roots)
    for i, r in enumerate(roots):
        thin = i >= many
        rim = over[i] < 5 and abs(a[i]) < 75
        s = 1.0 if r[0] > PART else -1.0
        s *= 1 - soft((r[1] + 0.005) / 0.03) * (1 - np.clip(abs(r[0] - PART) / 0.05, 0, 1))  # no parting at the back
        front = soft((70 - abs(a[i])) / 60)
        top = soft((e[i] - 25) / 45)
        d = np.array([s * (0.55 + 0.25 * top), 0.55 + 0.75 * front, 0.08 + 0.42 * front * soft((14 - over[i]) / 14)]) * top + np.array([s * 0.05, 0.55, -0.75]) * (1 - top)
        d /= np.linalg.norm(d)
        lift = 0.004 + 0.007 * rng.random()
        end = rng.normal(1.552, 0.014) if abs(a[i]) < 100 else rng.normal(1.530, 0.016)
        turn, curl, wave, where = rng.uniform(-1, 1), rng.uniform(0.3, 1.2), rng.uniform(0, 6.3), rng.uniform(16, 24)
        line, nn, q, k, tail = [r - d * 0.001], [], r.copy(), 0, 0
        while k < 60:
            hit, n, _, far = head.tree.find_nearest(Vector(q))
            n = np.array(n)
            n = n if n @ (q - MID) > 0 else -n
            nn.append(n)
            go = k * 0.0075
            low = soft((1.645 - q[2]) / 0.05)
            behind = soft((q[1] + 0.004) / 0.030)  # hair falls behind the ear, not over the cheek
            pull_ = np.array([0, 0, -1.0]) * (0.10 + 0.22 * soft(go / 0.09)) * (0.25 + 0.75 * behind) + np.array([0, 0.30, 0]) * (1 - behind) * soft((1.72 - q[2]) / 0.05)
            sway = np.array([np.sin(go * 38 + wave), np.cos(go * 31 + wave * 1.7), 0]) * 0.07 * (1 + low)
            flick = soft((end + 0.040 - q[2]) / 0.035)
            away = np.array([q[0], q[1] - 0.02, 0])
            away /= np.linalg.norm(away) + 1e-9
            d = d + pull_ * (1 - 0.9 * flick) + sway + flick * curl * 0.26 * (away + np.array([turn * away[1], -turn * away[0], 0.10]) * 0.8)
            d /= np.linalg.norm(d)
            want = (lift + full(q)) * soft((go + 0.004) / 0.016) + 0.004
            gap = (q - np.array(hit)) @ n
            into = d @ n
            if gap < want and into < 0.25:
                d = d - n * into + n * np.clip((want - gap) * 30, 0, 0.32)
            elif gap > want + 0.004 and low < 0.6 and into > -0.3:
                d = d - n * np.clip((gap - want) * 14, 0, 0.45)
            d /= np.linalg.norm(d)
            q = q + d * 0.0075
            line.append(q.copy())
            k += 1
            tail += flick > 0.3
            if (q[2] < end and k > 5) or tail > 7 + 5 * curl:
                break
        # the face stays free
        line = np.array(line)
        bad = (np.abs(line[:, 0]) < 0.074) & (line[:, 1] < -0.045) & (line[:, 2] < 1.69)
        if bad.any() or len(line) < 7:
            continue
        nn = np.array(nn + [nn[-1]])
        for j in range(2, len(line)):  # combed: no strand stands off the head
            if line[j, 2] > 1.645:
                hit, n, *_ = head.tree.find_nearest(Vector(line[j]))
                n = np.array(n) if np.array(n) @ (line[j] - MID) > 0 else -np.array(n)
                gap, want = (line[j] - np.array(hit)) @ n, (lift + full(line[j])) * soft((j * 0.0075 + 0.004) / 0.016) + 0.004
                line[j] += n * (want - gap) * soft((line[j, 2] - 1.645) / 0.03)
        for _ in range(3):
            line[1:-1] = line[1:-1] * 0.5 + (line[2:] + line[:-2]) * 0.25
            nn[1:-1] = nn[1:-1] * 0.5 + (nn[2:] + nn[:-2]) * 0.25
        m = 22 if not thin else 16
        t0, t = np.linspace(0, 1, len(line)), np.linspace(0, 1, m)
        at = lambda c: np.stack([np.interp(t, t0, c[:, k]) for k in range(3)], 1)
        body = np.interp(t, [0, 0.10, 0.45, 0.75, 1], [0.55, 0.95, 1.0, 0.72, 0.04])
        if rim and not thin:
            body = body * np.interp(t, [0, 0.2, 0.5], [0.35, 0.6, 1])
        if thin:
            w, h = rng.uniform(0.0016, 0.0034) * body, 0.0012 * body
        else:
            w, h = rng.uniform(0.007, 0.0145) * body, rng.uniform(0.0032, 0.0052) * body
        out.append(solid("lock", lock(at(line), at(nn), w, h, 5 if thin else 8), head.rigid, head.names))
    print("locks:", len(out) - 1)
    return out


def _part(p, f):
    u, i = np.unique(f, return_inverse=True)
    return p[u], [list(dict.fromkeys(q)) for q in i.reshape(-1, 4).tolist()]


def make(suit, body, spots):
    h, rng = Head(suit, body, spots), np.random.default_rng(22)
    done = dict(skin=h.skin(), eye=h.eyes(), brow=h.lashes(rng), hair=hair(h, rng))
    for x in done["skin"][:1] + done["eye"] + done["brow"] + done["hair"]:  # the look has a larger head than the bare body
        x.points = NAPE + (x.points - NAPE) * (1 + (SIZE - 1) * soft((x.points[:, 2] - 1.44) / 0.07))[:, None]
    return done
