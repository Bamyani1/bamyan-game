"""Jan's hands: pulls the hand of the body onto the approved pictures of his right hand. The left one is its mirror image.

python hand.py shape <body.npz> <folder of the hand pictures> <model of facing.py> <out body.npz>
python hand.py paint <folder with the new body.npz and face3.npz> <folder of the hand pictures> <model of facing.py> <folder with face_col.jpg>
Paints hand_col.jpg, hand_nor.jpg and hand_rough.jpg, one hand for both.

His fingers and thumb stand differently in the pictures. So the hand is bent into their pose first, takes on the outline
and the ways that the skin faces there, and is bent back. Joints and weights stay, and with them every grip of the game.
"""

import sys

import bpy  # noqa: F401  wear.py needs it first
import cv2
import numpy as np
import scipy.sparse as sp
from scipy.interpolate import RBFInterpolator
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree

import facing
import head as heads
import lines
import skin
import wear
from cloth import Flat, rim, save
from skin import linear, smooth, soft, srgb
from wear import Piece

unit = facing.unit
SIZE = 5700  # pixels a metre
WRIST = np.array([703, 1205])  # in the picture of the back
WIDE = 1360  # each picture is one half of its file
# Middle of every joint and the tip in the picture of the back, and how far it lies out of the back in mm, from the picture of the thumb's side
POSE = {
    0: [None, (432, 900, -22), (378, 735, -23.5), (330, 608, -27.5)],
    1: [(568, 755, 2), (552, 500, -2), (549, 362, -6), (546, 245, -9)],
    2: [(698, 760, 9), (711, 475, 5), (724, 317, 0), (722, 188, -5)],
    3: [(812, 780, 8), (838, 530, 5), (858, 380, 0), (860, 250, -4)],
    4: [(912, 820, 3), (960, 640, 1), (997, 535, -3), (1003, 423, -6)],
}
ARM = np.array([0, 0.13, -1.0])  # the way from the wrist to the elbow
FACING, LINE, SMOOTH, STAY = 1.5, 1.0, 9.0, 0.05


def turn(a, b):
    """The shortest turn from one way to another."""
    a, b = unit(a), unit(b)
    c = np.cross(a, b)
    K = np.array([[0, -c[2], c[1]], [c[2], 0, -c[0]], [-c[1], c[0], 0]])
    return np.eye(3) + K + K @ K / (1 + a @ b)


class Hand:
    """The left hand in a frame of its own, which mirrors it: x to the thumb, y out of the back, z along the fingers, metres from the wrist."""

    def __init__(self, body):
        self.suit = wear.Suit(body)
        J = self.suit.joint
        along = unit(sum(J[f"L_Finger{k}"] for k in "1234") / 4 - J["L_Hand"])
        out = unit(np.cross(J["L_Finger1"] - J["L_Finger4"], along))
        self.frame, self.zero = np.stack([np.cross(along, out), out, along]), J["L_Hand"]
        self.used, f = np.unique(self.suit.skin, return_inverse=True)
        p = self.suit.points[self.used]
        arm = p @ self.frame[2] - self.zero @ self.frame[2]
        on = (p[:, 0] > 0.2) & (arm > -0.085)
        quads = f.reshape(-1, 4)
        quads = quads[on[quads].all(1)]
        self.pick, f = np.unique(quads, return_inverse=True)
        self.quads = f.reshape(-1, 4)[:, ::-1]
        self.names = self.suit.names
        self.w = self.suit.weights[self.used][self.pick]
        self.p = self.into(p[self.pick])
        self.joint = {n: self.into(v) for n, v in J.items() if n[:2] == "L_"}
        self.finer()

    def into(self, p):
        return (p - self.zero) @ self.frame.T

    def finer(self):
        """The rounder hand as a sum of the points of the plain one: found by trying, as Blender does the rounding."""
        faces, n = self.quads.tolist(), len(self.p)
        rng, probe, got = np.random.default_rng(1), [], []
        for _ in range(24):
            q = rng.normal(size=(n, 3))
            r = Piece("probe", q, faces, np.zeros((n, 1)), ["-"]).finer(1)
            probe.append(q)
            got.append(r.points)
        probe, got = np.concatenate(probe, 1), np.concatenate(got, 1)
        r = Piece("hand", self.p, faces, self.w, self.names).finer(1)
        self.fine = np.array(r.faces)
        near = np.zeros((n, n), bool)
        for q in self.quads:
            near[np.ix_(q, q)] = True
        wide = (near.astype(np.float32) @ near.astype(np.float32)) > 0
        close = cKDTree(self.p).query(r.points, k=40)[1]
        row, col, val = [], [], []
        for i, c in enumerate(close):
            for j in c:  # the nearest point may belong to the finger beside it
                k = np.flatnonzero(wide[j])
                w = np.linalg.lstsq(probe[k].T, got[i], rcond=None)[0]
                if np.abs(w @ probe[k] - got[i]).max() < 1e-4:
                    break
            k, w = k[np.abs(w) > 1e-5], w[np.abs(w) > 1e-5]
            row += [i] * len(k)
            col += k.tolist()
            val += w.tolist()
        self.S = sp.coo_matrix((val, (row, col)), (len(r.points), n)).tocsr()
        print("rounding off by mm", np.abs(self.S @ self.p - r.points).max() * 1000)
        self.tri = np.concatenate([self.fine[:, [0, 1, 2]], self.fine[:, [0, 2, 3]]])

    def pose(self):
        """For every point the turn and the shift that bring it into the pose of the pictures."""
        J, G = self.joint, {}
        at = lambda q: np.array([(WRIST[0] - q[0]) / SIZE, q[2] / 1000, (WRIST[1] - q[1]) / SIZE])
        own, want = np.array([J[f"L_Finger{k}"] for k in range(1, 5)]), np.array([at(POSE[k][0]) for k in range(1, 5)])
        sx = np.polyfit(own[:, 0], want[:, 0], 1)
        sz = (want[:, 2] / own[:, 2]).mean()
        G["L_Hand"] = np.diag([sx[0], 1, sz]), np.array([sx[1], 0, 0])
        G["L_Hand"][0][1, 2] = ((want[:, 1] - own[:, 1]) / own[:, 2]).mean()
        G["L_Forearm"] = turn(J["L_Forearm"], ARM), np.zeros(3)
        for k, places in POSE.items():
            to = [at(q) if q else G["L_Hand"][0] @ J[f"L_Finger{k}"] + G["L_Hand"][1] for q in places]
            names = [f"L_Finger{k}{i}" for i in ("", "1", "2")]
            mine = [J[n] for n in names]
            chain = self.p[self.w[:, self.names.index(names[2])] > 0.9] - mine[2]
            way = unit(chain.mean(0))  # the last link may lie at an angle to the others
            mine.append(mine[2] + way * (chain @ way).max())
            for i, n in enumerate(names):
                a, b = mine[i + 1] - mine[i], to[i + 1] - to[i]
                M = turn(a, b) @ (np.eye(3) + (np.linalg.norm(b) / np.linalg.norm(a) - 1) * np.outer(unit(a), unit(a)))
                G[n] = M, to[i] - M @ mine[i]
        M, t, total = np.zeros((len(self.p), 3, 3)), np.zeros((len(self.p), 3)), np.zeros(len(self.p))
        for n, (m, s) in G.items():
            w = self.w[:, self.names.index(n)]
            M, t, total = M + w[:, None, None] * m, t + w[:, None] * s, total + w
        self.M, self.t = M / total[:, None, None], t / total[:, None]
        return np.einsum("vij,vj->vi", self.M, self.p) + self.t

    def back(self, q):
        return np.einsum("vij,vj->vi", np.linalg.inv(self.M), q - self.t)


# right, down and away of a picture in the frame of the hand
VIEWS = {"back": np.array([[-1.0, 0, 0], [0, 0, -1], [0, -1, 0]]), "palm": np.array([[1.0, 0, 0], [0, 0, -1], [0, 1, 0]]), "side": np.array([[0, -1.0, 0], [0, 0, -1], [-1, 0, 0]])}


def pictures(folder):
    a, b = (cv2.imread(f"{folder}/{n}.jpg")[:, :, ::-1] for n in ("hand_right_back_palm_1", "hand_right_thumb_fist_1"))
    return {"back": a[:, :WIDE], "palm": a[:, WIDE:], "side": b[:, :WIDE]}


def pixel(view, p):
    """Where a point lies in a picture, and how far away."""
    q = p @ VIEWS[view].T
    return np.c_[q[..., 0] * SIZE + {"back": WRIST[0], "palm": WIDE - WRIST[0], "side": 655}[view], q[..., 1] * SIZE + WRIST[1], q[..., 2]].reshape(*p.shape[:-1], 3)


def cutout(im):
    """The hand without the grey ground."""
    lab = cv2.cvtColor(im, cv2.COLOR_RGB2LAB).astype(np.float32)
    ground = np.median(lab[:60].reshape(-1, 3), 0)
    far = cv2.GaussianBlur(np.sqrt((((lab - ground) * [0.5, 1.6, 1.6]) ** 2).sum(2)).astype(np.float32), (0, 0), 1.5)
    n, l, stat, _ = cv2.connectedComponentsWithStats((far > 13).astype(np.uint8))
    return cv2.morphologyEx((l == 1 + stat[1:, 4].argmax()).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))


def outline(mask):
    """Places every 5 pixels along the edge of a mask, with the way out."""
    line = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(float)
    inner = (line[:, 1] > 5) & (line[:, 1] < mask.shape[0] - 5)
    soft_ = np.stack([np.convolve(np.r_[line[-7:, k], line[:, k], line[:7, k]], np.hanning(17)[1:-1] / np.hanning(17).sum(), "valid") for k in (0, 1)], 1)
    d = np.roll(soft_, -4, 0) - np.roll(soft_, 4, 0)
    n = unit(np.c_[d[:, 1], -d[:, 0]])
    g = np.round(soft_ + 5 * n).astype(int)
    ins = mask[np.clip(g[:, 1], 0, mask.shape[0] - 1), np.clip(g[:, 0], 0, mask.shape[1] - 1)] > 0
    n = n * (-1 if ins.mean() > 0.5 else 1)
    return soft_[inner][::5], n[inner][::5]


class Fit:
    def __init__(self, hand, views, faces):
        self.h, self.q = hand, hand.pose()
        self.faces, self.mask = faces, {k: cutout(im) for k, im in views.items()}
        self.line = {k: outline(m) for k, m in self.mask.items()}
        self.sure = {k: cv2.erode(m, np.ones((9, 9))) > 0 for k, m in self.mask.items()}
        n = len(hand.p)
        e = np.unique(np.sort(np.concatenate([hand.quads[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
        A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr()
        A = A + A.T
        stiff = 1 + 3 * self.tips()
        self.L = sp.kron(sp.diags(stiff) @ (sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A - sp.eye(n)), sp.eye(3)).tocsr()
        self.first = self.q.copy()

    def tips(self):
        """The ends of the fingers, which carry the nails: 0 to 1."""
        out = np.zeros(len(self.q))
        for k in range(5):
            on, w = self.h.joint[f"L_Finger{k}2"], self.h.w[:, self.h.names.index(f"L_Finger{k}2")]
            d = (self.h.p - on) @ unit(on - self.h.joint[f"L_Finger{k}1"])
            out = np.maximum(out, w * soft((d - 0.004) / 0.005))
        return out

    def rows(self, tri, share, way, far, weight):
        """A place in a triangle shall move so far along a way."""
        k = len(far)
        B = sp.coo_matrix((share.ravel(), (np.repeat(np.arange(k), 3), tri.ravel())), (k, self.h.S.shape[0])).tocsr() @ self.h.S
        D = sum(sp.diags(way[:, a] * weight) @ sp.kron(B, np.eye(3)[a : a + 1]) for a in range(3))
        return D.tocsr(), far * weight

    def turned(self, view, P, N):
        """The triangles that a picture shows shall face as they do there."""
        T, V, R = self.h.tri, VIEWS[view], self.faces[view]
        x = pixel(view, P)
        who, a, b, _ = skin.raster(x[T][:, :, :2], x[T][:, :, 2], *R.shape[1::-1])
        on = (who >= 0) & self.sure[view]
        t = who[on]
        count = np.bincount(t, minlength=len(T))
        way = unit(np.stack([np.bincount(t, R[on][:, k], len(T)) for k in range(3)], 1)) @ V
        own = unit(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]))
        look = -(own @ V[2])
        same = (own * way).sum(1)
        ok = (count > 3) & (look > 0.3) & (same > 0.3)
        ok &= P[T].mean(1)[:, 2] > -0.045
        w = FACING * soft((look[ok] - 0.3) / 0.4) * (0.35 if view == "side" else 1)
        out = []
        for k in (1, 2):
            e = P[T[ok, k]] - P[T[ok, 0]]
            out.append(self.rows(np.c_[T[ok, k], T[ok, 0], T[ok, 0]], np.tile([1.0, -1, 0], (ok.sum(), 1)), way[ok], -(e * way[ok]).sum(1), w))
        return out, np.degrees(np.arccos(np.clip(same[ok], -1, 1))).mean()

    def edged(self, view, P, N):
        """Where the hand turns away from the picture it shall end where the picture ends."""
        T, V = self.h.tri, VIEWS[view]
        g = (N @ V[2])[T]
        mix = (g.min(1) < 0) & (g.max(1) > 0)
        t, g = T[mix], g[mix]
        odd, i = np.where((g > 0).sum(1) == 1, g.argmax(1), g.argmin(1)), np.arange(len(t))
        s = np.zeros((len(t), 3))
        for o in (1, 2):
            j = (odd + o) % 3
            u = g[i, odd] / (g[i, odd] - g[i, j])
            s[i, odd] += (1 - u) / 2
            s[i, j] += u / 2
        x, n = pixel(view, (P[t] * s[..., None]).sum(1))[:, :2], unit(((N[t] * s[..., None]).sum(1) @ V.T)[:, :2])
        full = np.zeros(self.mask[view].shape, np.uint8)
        for f in np.round(pixel(view, P)[self.h.fine][:, :, :2] * 8).astype(np.int32):
            cv2.fillConvexPoly(full, f, 1, shift=3)
        full = cv2.morphologyEx(full, cv2.MORPH_CLOSE, np.ones((3, 3)))
        inner = cv2.distanceTransform(full, cv2.DIST_L2, 5)
        k = np.clip(np.round(x).astype(int), 0, np.array(full.shape[::-1]) - 1)
        rim = inner[k[:, 1], k[:, 0]] < 4
        t, s, x, n = t[rim], s[rim], x[rim], n[rim]
        line, out = self.line[view]
        near, j = cKDTree(np.c_[line, out * 60]).query(np.c_[x, n * 60])
        far = ((line[j] - x) * n).sum(1) / SIZE
        ok = (near < 110) & ((n * out[j]).sum(1) > 0.6) & (x[:, 1] < WRIST[1] + 250)
        w = LINE * (0.7 if view == "side" else 1) / (1 + (far / 0.010) ** 2)
        way = np.c_[n, np.zeros(len(n))] @ V
        return [self.rows(t[ok], s[ok], way[ok], far[ok], w[ok])], np.abs(far[ok]).mean() * 1000

    def step(self, share):
        P = self.h.S @ self.q
        N = skin.normals(P, self.h.tri)
        rows, said = [], []
        for view in self.faces:
            for f in (self.turned, self.edged):
                r, off = f(view, P, N)
                rows += r
                said.append(f"{off:.2f}")
        D, y = sp.vstack([r[0] for r in rows]), np.concatenate([r[1] for r in rows])
        stay = np.repeat(STAY + 4 * soft((-0.045 - self.q[:, 2]) / 0.03), 3)
        A = D.T @ D + SMOOTH**2 * (self.L.T @ self.L) + sp.diags(stay**2)
        moved = (self.q - self.first).ravel()
        d = splu(A.tocsc()).solve(D.T @ y - SMOOTH**2 * 0.15 * (self.L.T @ (self.L @ moved)) - stay**2 * moved).reshape(-1, 3)
        d *= np.minimum(1, 0.008 / np.maximum(np.linalg.norm(d, axis=1), 1e-9))[:, None]
        self.q += d * share
        return said, np.linalg.norm(d, axis=1).max() * 1000


def shape(hand, folder, model, rounds=10):
    views = pictures(folder)
    see = facing.Reader(model)
    fit = Fit(hand, views, {k: see(im, tile=720) for k, im in views.items()})
    for i in range(rounds):
        said, far = fit.step(0.6 if i < 2 else 0.9)
        print("round", i, "back, palm, side: degrees and mm off", *said, f"moved {far:.1f}", flush=True)
    return fit


def write(hand, body, out, posed):
    """Both hands into the file of the body, and the one in the pose of the pictures for the painting."""
    z = dict(np.load(body))
    p, new = wear.up(z["points"]), hand.p @ hand.frame + hand.zero
    left = hand.used[hand.pick]
    p[left], p[lines.twins(z["raw"], hand.suit.skin)[left]] = new, new * [-1, 1, 1]
    z["points"] = np.c_[p[:, 0], p[:, 2], -p[:, 1]].astype(z["points"].dtype)
    np.savez(out, **{**z, "hand": posed})


# nails: middle and half of their size in pixels
NAILS = {"back": [(548, 281, 34, 33), (724, 230, 34, 31), (860, 293, 32, 34), (1006, 459, 26, 31)], "palm": [], "side": [(810, 631, 41, 41)]}
# the picture of the side shows the thumb a little longer: where it lies on the hand, and where in the picture
THUMB = [((810, 596), (812, 575)), ((799, 613), (782, 591)), ((850, 622), (842, 592)), ((780, 637), (770, 627)), ((855, 651), (851, 635)), ((812, 667), (810, 671)), ((750, 690), (750, 692)), ((860, 690), (862, 690))]
THUMB += [((x, y), (x, y)) for x in (520, 600, 690, 760, 850, 900) for y in (180, 360, 540, 740, 850, 1000, 1200)]
BLANK = (316, 657, 42, 58)  # the thumb nail in the picture of the back, seen at a slant: the side shows it better
ASIDE = 0.12  # what the picture of the side counts for the rest of the hand
NAIL = np.array([0.14, 0.24, 0.26])  # lighter and less brown than the skin
TONE = np.array([0.72, 0.755, 0.785])  # beside the face, so that both look the same in the sun of the game
WIDE_FOLD = 0.010  # metres; broader forms are in the shape already


def ways(flat, uv):
    """The two directions of the painting on the hand, for every pixel."""
    P, U = flat.p[flat.tri], uv
    e1, e2, a, b = P[:, 1] - P[:, 0], P[:, 2] - P[:, 0], U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]
    det = a[:, 0] * b[:, 1] - b[:, 0] * a[:, 1]
    det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
    out = []
    for t in ((e1 * b[:, 1:] - e2 * a[:, 1:]) / det, (e2 * a[:, :1] - e1 * b[:, :1]) / det):
        t = t[np.maximum(flat.who, 0)]
        out.append(unit(t - flat.N * (t * flat.N).sum(2, keepdims=True)).astype(np.float32))
    return out


def look(flat, view, im, facings, thumb):
    """What one picture shows on the hand: colour, way of the skin, nails, and how well it is seen. thumb: how much a pixel belongs to it."""
    V, on = VIEWS[view], flat.on
    x = pixel(view, flat.P[on])
    at = x[:, :2]
    if view == "side":
        a, b = (np.array([q[k] for q in THUMB], float) for k in (0, 1))
        at = at + RBFInterpolator(a, b - a, kernel="thin_plate_spline", smoothing=5)(at)
    sheet = lambda v: np.pad(v, (0, -len(v) % 1024)).reshape(-1, 1024).astype(np.float32)
    take = lambda a, how=cv2.INTER_CUBIC: cv2.remap(a, sheet(at[:, 0] - 0.5), sheet(at[:, 1] - 0.5), how, borderMode=cv2.BORDER_REPLICATE).reshape(-1, *a.shape[2:])[: len(at)]
    mask = cutout(im)
    edge = np.clip(cv2.distanceTransform(mask, cv2.DIST_L2, 5) / 9 - 0.4, 0, 1).astype(np.float32)
    y, xx = np.mgrid[: im.shape[0], : im.shape[1]].astype(np.float32)
    nail = np.zeros_like(edge)
    for cx, cy, rx, ry in NAILS[view]:
        nail = np.maximum(nail, soft((1 - (np.abs((xx - cx) / rx) ** 3.5 + np.abs((y - cy) / ry) ** 3.5)) / 0.4))
    if view == "back":
        edge *= soft((((xx - BLANK[0]) / BLANK[2]) ** 2 + ((y - BLANK[1]) / BLANK[3]) ** 2 - 1) / 0.5)
    counts = ASIDE + (1 - ASIDE) * thumb[on] if view == "side" else 1
    corner = pixel(view, flat.p)[flat.tri]
    deep = skin.raster(corner[:, :, :2], corner[:, :, 2], im.shape[1], im.shape[0])[3]
    k = np.clip(x[:, :2].astype(int), 0, np.array(im.shape[1::-1]) - 1)
    free = x[:, 2] < cv2.erode(deep, np.ones((3, 3)))[k[:, 1], k[:, 0]] + 0.003
    cos = np.clip(-(flat.N[on] @ V[2]), 0, 1)
    out = {}
    for name, v in dict(colour=take(linear(im.astype(np.float32) / 255).astype(np.float32)), way=take(facings) @ V.astype(np.float32), nail=take(nail), sure=soft((cos - 0.15) / 0.35) * cos**3 * take(edge) * free * counts).items():
        out[name] = np.zeros((*on.shape, *v.shape[1:]), np.float32)
        out[name][on] = v
    return out


def unlit(flat, a):
    """The logarithm of the colour without the light, which is guessed from the ways that the skin faces."""
    y, on = np.log(np.maximum(a["colour"], 2e-3)), a["sure"] > 0.25
    L = skin.light(unit(smooth(a["way"], a["sure"] > 0.02, 0.0025 * flat.metre)[0]))
    k = np.linalg.lstsq(L[on], y[on] @ np.array([0.3, 0.55, 0.15]), rcond=None)[0]
    lit = L[..., 1:] @ k[1:]
    return y - np.clip(lit - np.median(lit[on]), -0.7, 0.5)[..., None]


def paint(work, folder, model, out, size=2048):
    hand = Hand(f"{work}/body.npz")
    posed = hand.S @ np.load(f"{work}/body.npz")["hand"]
    h = heads.Head(hand.suit, f"{work}/body.npz", f"{work}/face3.npz")
    h.relax = lambda p: None
    h = h.skin(fine=1)[1]
    left = [i for i, f in enumerate(h.faces) if h.points[f, 0].mean() > 0]
    off, i = cKDTree(hand.S @ hand.p).query(hand.into(h.points))
    q = posed[i]
    faces, uv = [h.faces[i][::-1] for i in left], [h.uv[i][::-1] for i in left]
    print("points found again within mm", off[h.points[:, 0] > 0].max() * 1000)
    f = Flat(q, faces, uv, size)
    corner = np.concatenate([[[t[0], t[1], t[2]], [t[0], t[2], t[3]]] for t in uv])
    tri = np.concatenate([[[t[0], t[1], t[2]], [t[0], t[2], t[3]]] for t in faces])
    assert (tri == f.tri).all()
    views, see = pictures(folder), facing.Reader(model)
    part = hand.S @ hand.w[:, [hand.names.index(f"L_Finger0{k}") for k in ("", "1", "2")]].sum(1)
    thumb = skin.spread(f.tri, part[i][:, None], f.who, f.a, f.b)[..., 0]
    A = {k: look(f, k, im, see(im, tile=720), thumb) for k, im in views.items()}
    sure = [np.where(a["sure"] < 0.02, 0, a["sure"]).astype(np.float32) for a in A.values()]
    seen = np.sum(sure, 0) > 0.02
    y = skin.bands([unlit(f, a) for a in A.values()], sure, [s * size / 2048 for s in (2, 6, 14, 40)])
    y = skin.fill(y, seen & f.on)
    back = (A["back"]["sure"] > 0.4) & (f.P[..., 2] > 0.01)
    face = linear(cv2.imread(f"{out}/face_col.jpg")[900:1300, 500:1500, ::-1] / 255.0).reshape(-1, 3)
    goal = np.log(np.median(face[face.mean(1) > 0.05], 0) * TONE)
    mid = np.median(y[back], 0)
    broad, fold = (smooth(y, f.on, r * f.metre)[0] for r in (0.03, 0.006))
    even = (y - fold) * 0.9 + (fold - broad) * 0.5 + (broad - mid) * 0.6  # what is broad is mostly light left over from the pictures
    grey = even.mean(2, keepdims=True)
    nail = np.max([a["nail"] * (a["sure"] > 0.05) for a in A.values()], 0)
    c = np.exp(grey + (even - grey) * 0.6 + goal + nail[..., None] * NAIL)
    # folds and nails as they face in the pictures, against the shape
    slope, total = np.zeros((*f.on.shape, 3), np.float32), np.full(f.on.shape, 1e-6, np.float32)
    T = ways(f, corner)
    for a in A.values():
        up = (a["way"] * f.N).sum(2)
        on = f.on & (a["sure"] > 0.03) & (up > 0.35)
        s = np.dstack([-(a["way"] * t).sum(2) / np.maximum(up, 0.35) for t in T] + [np.zeros_like(up)]) * on[..., None]
        s = np.clip(s - smooth(s, on, WIDE_FOLD * f.metre)[0], -1, 1)
        w = np.minimum(cv2.distanceTransform(on.astype(np.uint8), cv2.DIST_L2, 5) / 12, 1) * a["sure"] ** 2
        slope, total = slope + s * w[..., None], total + w
    known = total > 1e-4
    slope = skin.fill(slope / total[..., None], known)  # it fades out where no picture shows the skin
    slope *= np.exp(-cv2.distanceTransform((~known).astype(np.uint8), cv2.DIST_L2, 5) / 8)[..., None]
    lum = (y @ np.array([0.3, 0.55, 0.15])).astype(np.float32)
    fine = np.clip(lum - cv2.GaussianBlur(lum, (0, 0), 3), -0.35, 0.35) * 0.03  # the grain of the skin, in mm
    per = 1000 / f.metre
    grain = [cv2.Sobel(fine.astype(np.float32), cv2.CV_32F, 1 - k, k, ksize=3) / 8 / per for k in (0, 1)]
    n = unit(np.dstack([-slope[..., 0] - grain[0], -slope[..., 1] - grain[1], np.ones_like(lum)]))
    rough = 0.60 - 0.15 * nail + 0.10 * np.clip(-(lum - cv2.GaussianBlur(lum, (0, 0), 8)), -0.2, 0.4)
    save(f"{out}/hand_col.jpg", srgb(rim(f, c)))
    save(f"{out}/hand_nor.jpg", np.where(f.on[..., None], n * 0.5 + 0.5, [0.5, 0.5, 1.0]))
    save(f"{out}/hand_rough.jpg", np.repeat(np.where(f.on, rough, 0.6)[..., None], 3, 2))
    return f, c, n, seen


def main(do, *a):
    if do == "paint":
        return paint(*a)
    body, folder, model, out = a
    hand = Hand(body)
    fit = shape(hand, folder, model)
    hand.p = hand.back(fit.q)
    write(hand, body, out, fit.q)


if __name__ == "__main__":
    main(*sys.argv[1:])
