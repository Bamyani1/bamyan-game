"""Jan's head: eyes, lashes, brows, light beard, skin colours and the hair in broad locks, parted and swept back to the neck."""

import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

import hair as locks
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

    def eyes(self, fine=2):
        out, n = [], (12, 24, 48)[fine]
        for k, (c, r, w) in self.ball.items():
            a, b = np.r_[np.linspace(0, 0.5, (6, 14, 26)[fine]), np.linspace(0.5, np.pi, (5, 9, 16)[fine])[1:]], np.linspace(0, 2 * np.pi, n, endpoint=False)
            pts = np.array([[np.sin(u) * np.cos(v), -np.cos(u), np.sin(u) * np.sin(v)] for u in a for v in b])
            # the clear dome stands a little out
            dome = np.repeat(1 + 0.045 * soft((0.42 - a) / 0.30), n)[:, None]
            faces = [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(len(a) - 1) for j in range(n)]
            e = solid("eye", (c + pts * dome * (r - 0.0002), faces, np.c_[np.repeat(a, n), np.tile(b, len(a))]), w, self.names)
            ang, v = np.repeat(a, n) * r, np.tile(b, len(a))
            ray = 0.5 + 0.5 * np.sin(v * 23 + 2 * np.sin(v * 5))
            col = np.array([0.33, 0.285, 0.25]) * (1 - np.array([0.35, 0.62, 0.62]) * soft((ang - 0.0085) / 0.006)[:, None]) * (1 - 0.55 * soft((np.sin(v) * ang - 0.0005) / 0.005))[:, None]
            iris = np.array([0.034, 0.014, 0.0065]) * (0.6 + 0.8 * ray * soft((ang - 0.002) / 0.003))[:, None]
            col = np.where((ang < 0.0060)[:, None], iris, col)
            ring = soft(1 - np.abs(ang - 0.0060) / 0.0008)[:, None]
            col = col * (1 - 0.8 * ring)
            col = np.where((ang < 0.0021)[:, None], 0.001, col)
            # the upper lid throws its shade on the ball, both corners lie deeper and redder
            q, (hi, lo) = e.points, (curve(self.mark[i], 40) for i in LID[k])
            hi, lo = hi[np.argsort(hi[:, 0])], lo[np.argsort(lo[:, 0])]
            top, low = np.interp(q[:, 0], hi[:, 0], hi[:, 2]), np.interp(q[:, 0], lo[:, 0], lo[:, 2])
            lid = 1 - 0.72 * soft(1.05 - (top - q[:, 2]) / 0.0044) - 0.22 * soft(1 - (q[:, 2] - low) / 0.0018)
            end = soft(1.1 - np.minimum(q[:, 0] - hi[0, 0], hi[-1, 0] - q[:, 0]) / 0.0065)
            e.colour = col * (np.clip(lid, 0.1, 1) * (1 - 0.45 * end))[:, None] * (1 - np.array([0, 0.22, 0.26]) * end[:, None])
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
            continue  # the lower ones are drawn into the picture of the skin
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

    def skin(self, fine=2):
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
        for name, on, level in (("head", up_, fine), ("hands", far, 0)):
            pick = [i for i, q in enumerate(whole.faces) if on[q].all()]
            faces = [whole.faces[i] for i in pick]
            u, i = np.unique(np.concatenate(faces), return_inverse=True)
            cut = np.cumsum([0] + [len(q) for q in faces])
            piece = Piece(name, whole.points[u], [i[a:b].tolist() for a, b in zip(cut, cut[1:])], whole.weights[u], self.names)
            piece.uv = [whole.uv[i] for i in pick]
            piece = piece.finer(level)
            out.append(piece)
        out[1] = self.hands(whole, far, min(fine, 1), corner)
        return out

    def hands(self, whole, on, level, corner):
        """Both hands, unfolded into one square: the right one mirrored onto the left, the lower arm beside it. The fingers hang a little bent."""
        pick = [i for i, q in enumerate(whole.faces) if on[q].all()]
        faces = [whole.faces[i] for i in pick]
        u, i = np.unique(np.concatenate(faces), return_inverse=True)
        cut = np.cumsum([0] + [len(q) for q in faces])
        p = Piece("hands", whole.points[u], [i[a:b].tolist() for a, b in zip(cut, cut[1:])], whole.weights[u], self.names)
        J, p.uv = self.suit.joint, []
        turn, along = np.zeros(len(p.points)), np.zeros(len(p.points))
        for S, s in (("L", 1), ("R", -1)):
            a, b, across = J[f"{S}_Forearm"], J[f"{S}_Hand"], J[f"{S}_Finger1"] - J[f"{S}_Finger4"]
            d = (b - a) / np.linalg.norm(b - a)
            e = across - d * (across @ d)
            e /= np.linalg.norm(e)
            q = p.points - b
            k = p.points[:, 0] * s > 0
            turn[k], along[k] = (np.arctan2(q @ np.cross(d, e) * s, q @ e) / (2 * np.pi))[k], (q @ d)[k]
        for f, k in zip(p.faces, pick):
            t = corner[k][: len(f)].astype(float)
            t[:, 0] = np.where(p.points[f, 0] > 0, t[:, 0], 1.1244 - t[:, 0])
            t = (t - [0.5655, 0.008]) / 0.2
            if t.min() < -0.02 or t.max() > 1.02:
                g = turn[f]
                g = np.where(g < 0, g + 1, g) if np.ptp(g) > 0.5 else g
                t = np.c_[0.02 + (g + 0.5) * 0.21, 0.945 + along[f] * 2.8]
            p.uv.append(t)
        self.relax(p)
        return p.finer(level)

    def relax(self, p):
        J, across = self.suit.joint, {}
        for S in "LR":
            across[S] = J[f"{S}_Finger1"] - J[f"{S}_Finger4"]
            across[S] /= np.linalg.norm(across[S])
            much = {"1": 9, "2": 13, "3": 16, "4": 18}
            for n, deg in much.items():
                for last in ("2", "1", ""):  # from the tip to the knuckle, so that every joint takes the rest along
                    chain = [i for i, a in enumerate(self.names) if a in {f"{S}_Finger{n}{k}" for k in ("", "1", "2") if k >= last}]
                    w, o = p.weights[:, chain].sum(1)[:, None], J[f"{S}_Finger{n}{last}"]
                    r = np.radians(deg * (0.8 if last == "" else 1.0)) * (1 if S == "L" else -1) * -1
                    q, k = p.points - o, across[S]
                    to = q * np.cos(r) + np.cross(k, q) * np.sin(r) + np.outer(q @ k, k) * (1 - np.cos(r))
                    p.points = p.points * (1 - w) + (to + o) * w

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
LINE = np.array([[0, 28], [6, 30], [16, 32], [30, 32], [42, 29], [52, 22], [61, 10], [72, 0], [84, -8], [96, 6], [112, 4], [124, -14], [150, -30], [180, -34]])
MID = np.array([0.0, 0.004, 1.655])
PART = 0.006
SIZE, NAPE = 1.075, np.array([0.0, 0.008, 1.50])


def scalp(p):
    d = p - MID
    a = np.degrees(np.arctan2(d[:, 0], -d[:, 1]))
    e = np.degrees(np.arctan2(d[:, 2], np.hypot(d[:, 0], d[:, 1])))
    return a, e, e - np.interp(np.abs(a), LINE[:, 0], LINE[:, 1])


def hair(head):
    """The strips of the hair, on the scalp above the hairline."""
    mid = head.p[head.faces].mean(1)
    return locks.make(head.tree, head.p, head.faces, np.where(mid[:, 2] > 1.58, scalp(mid)[2] + 5.0 + 4.0 * soft((np.abs(scalp(mid)[0]) - 45) / 10) * soft((84 - np.abs(scalp(mid)[0])) / 8), -1), head.rigid, head.names)


def make(suit, body, spots, fine=2):
    """fine: 2 for close views, 1 in the game, 0 far away; the picture of the skin fits all three."""
    h, rng = Head(suit, body, spots), np.random.default_rng(22)
    done = dict(skin=h.skin(fine), eye=h.eyes(fine), brow=h.lashes(rng), hair=hair(h))
    for x in done["skin"][:1] + done["eye"] + done["brow"] + done["hair"]:  # the look has a larger head than the bare body
        x.points = NAPE + (x.points - NAPE) * (1 + (SIZE - 1) * soft((x.points[:, 2] - 1.44) / 0.07))[:, None]
    return done
