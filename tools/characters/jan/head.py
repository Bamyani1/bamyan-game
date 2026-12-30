"""His head: the skin with new eyes, lashes, beard and brows, and the hair in broad locks, parted and swept back to the neck."""

import numpy as np
from mathutils.bvhtree import BVHTree

import beard
import eye
import eyeskin
import hair as locks
import lash
import lidmove
import lines
import skin
from skin import layout
from wear import Piece, solid


def soft(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def rims(x, H):
    """The edge of the nostrils as a smooth ring; the finer mesh leaves it jagged. H: skin.Head."""
    import cv2

    R, tw = np.array(lines.RIM), lines.twins(H.raw, H.quads)
    c = np.array(lines.nostril(H.quads)[0])
    c = np.setdiff1d(np.r_[c, tw[c]], np.r_[R, tw[R]])
    m = np.zeros((8192, 8192), np.uint8)
    cv2.fillPoly(m, [np.round(H.uv[i] * 8192).astype(np.int32) for i in np.where(np.isin(H.quads, c).any(1))[0]], 1)
    cave = np.array([m[tuple((np.asarray(u).mean(0) * 8192).astype(int)[::-1].clip(0, 8191))] for u in x.uv], bool)
    side = {}
    for i, f in enumerate(x.faces):
        for a, b in zip(f, [*f[1:], f[0]]):
            side.setdefault((min(a, b), max(a, b)), []).append(cave[i])
    ring, E = np.array([k for k, v in side.items() if len(v) == 2 and v[0] != v[1]]), np.array(list(side))
    on = np.unique(ring)

    def mean(E, q):
        s, n = np.zeros_like(q), np.zeros(len(q))
        for i in (0, 1):
            np.add.at(s, E[:, i], q[E[:, 1 - i]])
            np.add.at(n, E[:, i], 1)
        return s / np.maximum(n, 1)[:, None]

    q = x.points.copy()
    for _ in range(12):
        for k in (0.55, -0.50):
            q[on] += k * (mean(ring, q) - q)[on]
    beside = lambda who: np.setdiff1d(np.unique(np.concatenate([f for f, c in zip(x.faces, cave) if not c and np.isin(f, who).any()])), on)
    out = beside(on)
    both = np.union1d(out, beside(out))
    for _ in range(4):
        q[both] += 0.4 * (mean(E, q) - q)[both]
    x.points = q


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

    def face(self, H):
        """The skin of head and neck with both new eyes in it (eye.py), the eyeballs and the lashes. H: skin.Head. x.lid: how far each point goes with the upper and the lower lid (lidmove.py)."""
        x = self.skin(1)[0]
        rims(x, H)
        x, eyes = eyeskin.put(x, H, eyeskin.rounded(H), lines.Close())
        x.lid, x.own, balls, lashes = np.zeros((len(x.points), 2)), np.zeros(len(x.points)), [], []
        for k, r in eyes.items():
            e = r["eye"]
            lids = lidmove.Lids(e, r)
            x.lid[r["idx"]] = np.stack(lids.patch(), 1)
            x.own[r["idx"][: r["base"]]] = np.outer(lids.own[:-1], np.arange(r["n"]) <= r["UP"]).ravel()
            turn = lambda n: np.stack([n[:, 0] * e.s, -n[:, 1], n[:, 2]], 1)
            q, f, _ = eye.globe(1)
            f = [g if k == "L" else g[::-1] for g in f]
            b = solid("eye", (e.back(q) / 1000, f, np.zeros((len(q), 2))), self.ball[k][2], self.names)
            b.colour, b.normal = eye.shade(e, r, q), turn(eye.out(q))
            q, f, uv, root = lash.sheets(e, r)
            n = solid("lash", (e.back(q) / 1000, f, uv), self.rigid, self.names)
            n.lid, n.sheet = np.stack(lids.lash(q, root), 1), "lash"
            way = turn(q - root + [0, 1e-3, 0])
            n.colour = way / np.linalg.norm(way, axis=1, keepdims=True) * 0.5 + 0.5
            n.normal, n.shade = np.tile([0.0, -1.0, 0.0], (len(q), 1)), np.full(len(q), 0.12)
            balls.append(b)
            lashes.append(n)
        return x, balls, lashes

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


def make(suit, body, spots):
    h, H = Head(suit, body, spots), skin.Head(body, spots, 64)
    face, balls, lashes = h.face(H)
    done = dict(skin=[face, h.skin(2)[1]], eye=balls, lash=lashes, beard=beard.make(face.points, face.faces, H, h.rigid, h.names), hair=hair(h))
    q = face.points  # under the hair the scalp swells, so that no sky shows between the locks
    q += (q - MID) / np.linalg.norm(q - MID, axis=1, keepdims=True) * (0.80 * LESS * locks.volume(q) * soft((scalp(q)[2] - 9) / 22) * soft((q[:, 2] - MID[2] - 0.015) / 0.03))[:, None]
    skull = locks.Skull(h.tree)
    for x in done["hair"]:
        high, out = skull.off(x.points)  # the locks lie closer to the head, but keep their waves and the tips that turn out
        x.points = x.points - out * ((1 - LESS) * np.clip(high, 0, locks.volume(x.points)))[:, None]
    for x in [face, *balls, *lashes, *done["beard"], *done["hair"]]:
        p, on = x.points, 1.0 if x in done["hair"] else soft((x.points[:, 2] - 1.55) / 0.06)
        p[:, 1] -= np.maximum(p[:, 1] - BACK, 0) * (1 - LONG) * on
        x.points = NAPE + (p - NAPE) * (1 + (SIZE - 1) * soft((p[:, 2] - 1.44) / 0.07))[:, None]
    return done
