"""Jan's head: eyes, lashes, the skin and the hair in broad locks, parted and swept back to the neck."""

import numpy as np
from mathutils.bvhtree import BVHTree

import hair as locks
import lines
import skin
from skin import layout
from wear import Piece, curve, solid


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
        self.lid = {}
        for k, ring in skin.Head(path, spots, 16).lid.items():  # edge of the upper and the lower lid, from the low to the high x
            edge = self.p[ring[:, lines.EDGE]]
            self.lid[k] = [edge[half] for half in lines.halves(edge[:, [0, 2]])]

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
            col = np.where((ang < 0.0060)[:, None], [0.030, 0.0128, 0.0064], [0.27, 0.222, 0.190])  # rays, veins and pupil are drawn by the material
            # the upper lid and its lashes throw their shade on the ball, both corners lie deeper and redder
            q, (hi, lo) = e.points, self.lid[k]
            top, low = np.interp(q[:, 0], hi[:, 0], hi[:, 2]), np.interp(q[:, 0], lo[:, 0], lo[:, 2])
            shade = (1 - 0.70 * soft(1.05 - (top - q[:, 2]) / 0.0042)) * (1 - 0.30 * soft(1 - (q[:, 2] - low) / 0.0016))
            end = soft(1.1 - np.minimum(q[:, 0] - hi[0, 0], hi[-1, 0] - q[:, 0]) / 0.0070)
            e.colour = col * np.clip(shade * (1 - 0.42 * end), 0.08, 1)[:, None] * (1 - np.array([0, 0.24, 0.27]) * end[:, None])
            out.append(e)
        return out

    def lashes(self, rng, n=95):
        """The upper lashes, in small bundles; the lower ones are drawn into the picture of the skin."""
        out = []
        for k, (line, _) in self.lid.items():
            s = 1 if k == "L" else -1
            line = curve(line if s > 0 else line[::-1], 40)  # from the nose outwards
            t = rng.uniform(0.10, 0.99, n)
            root = np.stack([np.interp(t * 39, np.arange(40), line[:, a]) for a in range(3)], 1)
            t = np.where(rng.random(n) < 0.6, np.round(t * 24) / 24, t)
            way = np.c_[s * (1.15 * t - 0.45), np.full(n, -1.0), np.full(n, -0.30)] + rng.normal(0, 0.06, (n, 3))
            way /= np.linalg.norm(way, axis=1, keepdims=True)
            out.append(solid("lashes", hairs(root + way * 0.0002, way, rng.uniform(0.0034, 0.0056, n) * np.interp(t, [0, 0.3, 1], [0.6, 0.9, 1.1]), 0.00015, np.tile([0, 0, 0.50], (n, 1))), self.rigid, self.names))
        return out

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


# where the hair begins: angle from the front, height on the head (degrees seen from the middle of the skull)
LINE = np.array([[0, 29], [6, 31], [16, 32], [26, 27.5], [35, 23.5], [42, 20], [49, 14.5], [57, 8], [65, 1], [72, -4], [84, -9], [96, 6], [112, 4], [124, -14], [150, -30], [180, -34]])
MID = np.array([0.0, 0.004, 1.655])
PART = 0.006
SIZE, NAPE = 1.02, np.array([0.0, 0.008, 1.50])  # 15.2 cm wide, as a man of 22 has it
LESS, BACK, LONG = 0.60, 0.010, 0.86  # how much of the hair's height stays; from where and how far the back of the skull comes in, 20.8 cm long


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
    q = done["skin"][0].points  # under the hair the scalp swells, so that no sky shows between the locks
    q += (q - MID) / np.linalg.norm(q - MID, axis=1, keepdims=True) * (0.80 * LESS * locks.volume(q) * soft((scalp(q)[2] - 9) / 22) * soft((q[:, 2] - MID[2] - 0.015) / 0.03))[:, None]
    skull = locks.Skull(h.tree)
    for x in done["hair"]:
        high, out = skull.off(x.points)  # the locks lie closer to the head, but keep their waves and the tips that turn out
        x.points = x.points - out * ((1 - LESS) * np.clip(high, 0, locks.volume(x.points)))[:, None]
    for x in done["skin"][:1] + done["eye"] + done["brow"] + done["hair"]:
        p, on = x.points, 1.0 if x in done["hair"] else soft((x.points[:, 2] - 1.55) / 0.06)
        p[:, 1] -= np.maximum(p[:, 1] - BACK, 0) * (1 - LONG) * on
        x.points = NAPE + (p - NAPE) * (1 + (SIZE - 1) * soft((p[:, 2] - 1.44) / 0.07))[:, None]
    return done
