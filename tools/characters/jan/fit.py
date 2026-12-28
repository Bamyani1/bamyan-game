"""Pulls Jan's head onto the approved pictures: the step after face.py, which only gives a likeness.

python fit.py <mpfb data> <hero.npz> <body.npz> <face3.npz> <face.task> <face_col.jpg> <folder of the pictures> <f3.png> <out folder> [rounds=9] [<model that reads how the skin faces, see facing.py>]
Writes body.npz and face3.npz, the same files with the better head. Bones, weights and eyeballs stay as they are.

Each round draws the head through the camera of every picture and asks for what the pictures show: the marks of the
finder (read on both, so that its habits cancel out), the traced outlines and lids and lips, and the points of the nose.
One solve of least squares moves all points at once, as smoothly as it can and alike on both sides.
How the skin runs between the marks comes from the way it faces in each picture (facing.py).
face_col.jpg is any painted skin (paint.py): the finder reads a painted face better than a grey one.
"""

import contextlib
import io
import sys
import time

import cv2
import numpy as np
import scipy.sparse as sp
from scipy.interpolate import PchipInterpolator, RBFInterpolator
from scipy.sparse.linalg import splu
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

import base
import facing
import lines
import skin
from skin import soft

LEFT, RIGHT = [0, 0, 1358, 1530], [1362, 0, 2720, 1530]
SAY = dict(f3=1.0, eyes=0.8, l34=0.45, r34=0.45, t34=0.35, tied=0.35)  # how much the marks of a picture count
LINE = dict(f3=0.5, side=0.9, tied=0.7, t34=0.5, l34=0.5)  # and its outline
SMOOTH, EDGE = 11, 0.35
TOP = [10, 338, 297, 332, 284, 251, 109, 67, 103, 54, 21, 162, 127, 356, 389, 368, 139, 71, 301, 298, 333, 299, 337, 151, 108, 69, 104, 68]  # under the hair the finder guesses
FACING = 1.5  # how much the triangles heed the ways that the skin faces in the pictures
# lids, lips and the ground of the nose: the traced lines know them better
UNDER = {79, 238, 20, 60, 239, 241, 242, 125, 141, 99, 97, 75, 59, 166, 218, 219, 309, 458, 250, 290, 459, 461, 462, 354, 370, 328, 326, 305, 289, 392, 438, 439, 44, 274, 237, 457, 235, 455, 240, 460, 1, 19, 94}
UNDER |= {11, 12, 15, 16, 72, 73, 74, 38, 41, 42, 302, 303, 304, 268, 271, 272, 85, 86, 180, 179, 90, 89, 96, 77, 315, 316, 404, 403, 320, 319, 325, 307, 146, 375, *skin.LIPS, *skin.INNER, *(i for q in skin.LIDS for i in q)}


def views(folder, f3):
    v = lambda name, crop=None, yaw=0: (f"{folder}/{name}.jpg", crop, yaw)
    return dict(f3=(f3, None, 0), eyes=v("eyes_close_2"), l34=v("head_34left_34right_1", LEFT, 40), r34=v("head_34left_34right_1", RIGHT, -40), t34=v("head_tied_34left_back_1", LEFT, 40), tied=v("head_tied_front_left_1", LEFT), side=v("head_tied_front_left_1", RIGHT, 72))


def outlines():
    """The traced outlines as points every 6 pixels: place, outer normal, weight."""
    out = {}
    for view, path, weight, shift in lines.OUTLINES:
        p = np.array(path, float)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        f, u = PchipInterpolator(s, p), np.arange(0, s[-1], 6.0)
        d = f.derivative()(u)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        n = np.c_[-d[:, 1], d[:, 0]]
        x = f(u) + n * np.abs(n[:, :1]) * shift * np.clip((0.75 - n[:, 1:]) / 0.3, 0, 1)
        out.setdefault(view, []).append(np.c_[x, n, np.full(len(x), weight)])
    return {k: np.concatenate(v) for k, v in out.items()}


class Balls:
    """Both eyes as simple painted balls."""

    def __init__(self, head):
        a, b = np.r_[np.linspace(0, 0.55, 20), np.linspace(0.6, np.pi / 1.6, 14)], np.linspace(0, 2 * np.pi, 48, endpoint=False)
        u = np.array([[np.sin(i) * np.cos(j), -np.cos(i), np.sin(i) * np.sin(j)] for i in a for j in b])
        i, j = (k.ravel() for k in np.meshgrid(np.arange(len(a) - 1), np.arange(48), indexing="ij"))
        q = np.c_[i * 48 + j, (i + 1) * 48 + j, (i + 1) * 48 + (j + 1) % 48, i * 48 + (j + 1) % 48]
        t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        self.p = np.concatenate([c + u * (r - 0.0002) for c, r in head.ball.values()])
        self.tri = np.concatenate([t, t + len(u)])
        g = np.concatenate([np.repeat(a, 48) * r for _, r in head.ball.values()])[:, None]
        self.colour = np.where(g < 0.0021, 0.004, np.where(g < 0.006, [0.05, 0.022, 0.012], [0.42, 0.36, 0.32]))


def draw(head, balls, cam, w, h, k, tex):
    """The painted head in soft light. k: size against the picture."""
    p, tri = np.r_[head.p, balls.p], np.r_[head.tri, balls.tri + len(head.p)]
    n = np.r_[head.n, skin.normals(balls.p, balls.tri)]
    q = cam(p)
    who, a, b, _ = skin.raster(q[tri][:, :, :2] * k, q[tri][:, :, 2], w, h)
    on = who >= 0
    N = skin.spread(tri, n, who, a, b)[on]
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    uv = np.r_[head.uv[:, [0, 1, 2]], head.uv[:, [0, 2, 3]], np.zeros((len(balls.tri), 3, 2))][who[on]]
    a_, b_ = a[on][:, None], b[on][:, None]
    uv = ((uv[:, 0] * a_ + uv[:, 1] * b_ + uv[:, 2] * (1 - a_ - b_)) * len(tex) - 0.5).astype(np.float32)
    x, y = (np.clip(uv[:, i], 0, len(tex) - 1).astype(int) for i in (0, 1))
    colour = np.r_[np.zeros_like(head.p), balls.colour]
    c = np.where((who[on] < len(head.tri))[:, None], tex[y, x], skin.spread(tri, colour, who, a, b)[on])
    out = np.full((h, w, 3), 0.45)
    out[on] = 1.5 * c * (0.42 + 0.28 * N[:, 2] + 0.55 * np.clip(0.15 + N @ (np.array([-0.25, -0.85, 0.45]) / 0.99), 0, 1.15))[:, None]
    return (skin.srgb(out) * 255).astype(np.uint8)


def camera(head, picture, yaw, m):
    """The camera of one picture. m: marks of the finder, or None for the side view, whose places are set by hand."""
    h, w = picture.shape[:2]
    iris = {k: c + [0, -r, 0] for k, (c, r) in head.ball.items()}
    if m is None:
        X = np.array([iris["L"] if i == "iris" else head.mark[i] for i, _, _ in lines.SIDE])
        return skin.Camera(X, np.array([q for _, q, _ in lines.SIDE], float), (h, w), np.array([k for *_, k in lines.SIDE], float), -np.radians(yaw), fixed=True), None
    ya = np.radians(yaw)
    inside = ((m > 0) & (m < [w, h])).all(1)
    k = np.clip((head.mark_n @ np.array([np.sin(ya), -np.cos(ya), 0]) - 0.15) / 0.4, 0, 1) * inside[:468]
    X, pixel, weight = np.r_[head.mark, [iris["R"], iris["L"]]], np.r_[m[:468], m[[468, 473]]], np.r_[k, 6.0 * inside[[468, 473]]]
    return skin.Camera(X, pixel, (h, w), weight, -ya), k


def slope(cam, x):
    """How a pixel moves when a point moves: [point, right and down, xyz]."""
    R, q = Rotation.from_rotvec(cam.q[:3]).as_matrix(), cam.q
    y = (x - cam.c) @ R.T + q[3:6]
    f, z = np.exp(q[6]), y[:, 2:]
    return np.stack([R[i][None] * f / z - y[:, i : i + 1] * f / z**2 * R[2][None] for i in (0, 1)], 1)


def turning(head, cam, k, deep, side):
    """Where the skin turns away from the camera and is seen: pixels, normals, triangles, shares. Under the jaw it is where the skin turns down, as the neck goes on behind it."""
    R, p = Rotation.from_rotvec(cam.q[:3]).as_matrix(), head.p
    look = cam.eye - p
    s = (look / np.linalg.norm(look, axis=1, keepdims=True) * head.n).sum(1)
    if not side:
        s = s - EDGE * soft((1.572 - p[:, 2]) / 0.008) * soft((-head.n[:, 2] - 0.15) / 0.3) * soft((0.02 - p[:, 1]) / 0.02)
    t = head.tri[head.tkind < 2]
    g = s[t]
    mix = (g.min(1) < 0) & (g.max(1) > 0)
    t, g = t[mix], g[mix]
    odd, i, share = np.where((g > 0).sum(1) == 1, g.argmax(1), g.argmin(1)), np.arange(len(t)), []
    for a in (0.125, 0.375, 0.625, 0.875):
        w = np.zeros((len(t), 3))
        for o, f in ((1, a), (2, 1 - a)):
            j = (odd + o) % 3
            u = g[i, odd] / (g[i, odd] - g[i, j])
            w[i, odd] += (1 - u) * f
            w[i, j] += u * f
        share.append(w)
    w, t = np.concatenate(share), np.tile(t, (4, 1))
    q, n = cam((p[t] * w[..., None]).sum(1)), ((head.n[t] * w[..., None]).sum(1) @ R.T)[:, :2]
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    x, y = np.round(q[:, :2] * k - 1.5 * n).astype(int).T
    ok = (x >= 0) & (y >= 0) & (x < deep.shape[1]) & (y < deep.shape[0])
    ok[ok] = q[ok, 2] - deep[y[ok], x[ok]] < 0.006
    return q[ok, :2], n[ok], t[ok], w[ok]


class Wishes:
    """All that is asked of the points in one round: a point or a place in a triangle shall move so far along a way."""

    def __init__(self):
        self.i, self.b, self.v, self.y, self.w = [], [], [], [], []

    def ask(self, tri, share, way, far, weight):
        for a, x in ((self.i, tri), (self.b, share), (self.v, way), (self.y, far), (self.w, weight)):
            a.append(x)

    def point(self, i, way, far, weight):
        self.ask([i] * 3, [1, 0, 0], way, far, weight)

    def turn(self, tri, p, way, weight):
        """Triangles shall face these ways: their edges lie across them."""
        for k in (1, 2):
            for t, e, n, w in zip(tri, p[tri[:, k]] - p[tri[:, 0]], way, weight):
                self.ask([t[k], t[0], t[0]], [1, -1, 0], n, -(e @ n), w)

    def move(self, i, by, weight):
        for a in range(3):
            self.point(i, np.eye(3)[a], by[a], weight)


def from_marks(W, head, cam, k, m, seen, small, hit, name):
    """The marks of a picture against those of the drawing, which has `small` of its size. Returns the mean distance in mm."""
    who, a, b = hit
    # both are laid over each other at the pupils first, so that only the shape is left
    want = m[:468] + (0 if name == "eyes" else (seen[[468, 473]] - m[[468, 473]]).mean(0))
    all_ = []
    for i in np.where(k > 0.05)[0]:
        x, y = (seen[i] * small).astype(int)
        far = (want[i] - seen[i]) / cam.size
        all_.append(np.linalg.norm(far) * 1000)
        if i in UNDER or not (0 <= x < who.shape[1] and 0 <= y < who.shape[0]) or who[y, x] < 0:
            continue
        t, s = head.tri[who[y, x]], np.array([a[y, x], b[y, x], 1 - a[y, x] - b[y, x]])
        J = slope(cam, s[None] @ head.p[t])[0] / cam.size
        w = SAY[name] * k[i] * (0.35 if i in TOP else 1) / (1 + (all_[-1] / 5) ** 2)
        for o in (0, 1):
            W.ask(t, s, J[o], far[o], w)
    return np.mean(all_)


def from_outline(W, head, cam, k, deep, line, name):
    q, n, tri, share = turning(head, cam, k, deep, name == "side")
    all_ = []
    for x, y, nx, ny, weight in line:
        d = np.linalg.norm(q - [x, y], axis=1) + (1 - n @ [nx, ny]) * 0.03 * cam.size
        j = d.argmin()
        if d[j] > 0.022 * cam.size:
            continue
        J = slope(cam, share[j][None] @ head.p[tri[j]])[0] / cam.size
        far = (np.array([x, y]) - q[j]) @ n[j] / cam.size
        all_.append(abs(far) * 1000)
        W.ask(tri[j], share[j], n[j] @ J, far, LINE[name] * weight / (1 + (far * 1000 / 8) ** 2))
    return np.mean(all_)


def from_lines(W, head, first, cams):
    """Lids on the ball, lips on their traced lines, meeting in depth, and the points of the nose."""
    p = head.p
    for v, to, w in lines.lid_targets(first, head.lid["L"], *head.ball["L"]):
        W.move(v, to - p[v], w)
    cam, cols, flat = cams["f3"], head.mouth, p[:, [0, 2]] * 1000
    pairs = [(v, to, 3.0) for v, to in lines.lip_targets(p, cols)]
    for name, w in (("tied", 1.2), ("t34", 0.8)):
        add(W, cams[name], p, [(v, np.array(to, float), w) for v, to in lines.NOSE[name].items()])
    add(W, cam, p, pairs)
    up, low = lines.halves(flat[cols[:, lines.SEAM]])
    for ring, back in ((1, 0.0012), (0, 0.0026)):  # the inner edge runs straight back
        for h in (up, low):
            for v, at in zip(cols[h, ring], cols[h, lines.SEAM]):
                W.move(v, p[at] + [0, back, 0] - p[v], 6.0)
    for h, other in ((up, low), (low, up)):
        v, o = cols[h, lines.SEAM], cols[other, lines.SEAM]
        meet = np.interp(lines.share(flat[v]), lines.share(flat[o]), p[o, 1])
        for i, y in zip(v, meet):
            W.point(i, np.array([0, 1.0, 0]), (y - p[i, 1]) / 2, 4.0)


def add(W, cam, p, pairs):
    """Points of the body and the pixels where they belong."""
    v = np.array([q[0] for q in pairs])
    for i, x, J, (_, to, w) in zip(v, cam(p[v])[:, :2], slope(cam, p[v]) / cam.size, pairs):
        for o in (0, 1):
            W.point(i, J[o], (to - x)[o] / cam.size, w)


def from_facing(W, head, cam, N, k, hit, marks, keep):
    """The ways that the skin faces in a picture (facing.py). marks: where they lie now and where they shall."""
    who = hit[0]
    y, x = np.nonzero(who >= 0)
    t, at = who[y, x], np.c_[x + 0.5, y + 0.5] / k
    if marks is not None:
        seen, goal = marks
        c = np.stack(np.meshgrid(*(np.arange(0, s + 40, 40) for s in N.shape[1::-1])), -1).astype(float)
        by = RBFInterpolator(seen, goal - seen, smoothing=50, neighbors=40)(c.reshape(-1, 2)).reshape(c.shape).astype(np.float32)
        at = at + cv2.resize(by, None, fx=40, fy=40)[tuple(np.minimum(at[:, ::-1].astype(int) + 20, np.array(c.shape[:2]) * 40 - 1).T)]
    i = np.clip(at.astype(int), 0, np.array(N.shape[1::-1]) - 1)
    n, count = N[i[:, 1], i[:, 0]] @ Rotation.from_rotvec(cam.q[:3]).as_matrix(), np.bincount(t, minlength=len(head.tri))
    way = facing.unit(np.stack([np.bincount(t, n[:, a], len(head.tri)) for a in range(3)], 1))
    p = head.p[head.tri]
    own, mid = facing.unit(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0])), p.mean(1)
    look = (facing.unit(cam.eye - mid) * own).sum(1)
    same = (own * way).sum(1)
    chin = head.mark[152, 2]
    ok = (count > 1) & (head.tkind == 0) & ~np.isin(head.tri, keep).any(1) & (look > 0.35) & (same > 0.5) & (skin._over(mid) < -3) & ~skin.ears(mid) & (mid[:, 2] > chin + 0.004)
    W.turn(head.tri[ok], head.p, way[ok], FACING * soft((look[ok] - 0.35) / 0.4))
    return np.degrees(np.arccos(np.clip(same[ok], -1, 1))).mean()


def around(head):
    """Points that follow the traced lines alone: lids, lips, nostrils and ears."""
    p = head.p
    rims = np.concatenate([head.lid[k][:, lines.EDGE] for k in "LR"] + [head.mouth[:, lines.SEAM]])
    v = lines.nostril(head.quads)[0]
    v = np.r_[v, lines.twins(head.raw, head.quads)[v]]
    return np.flatnonzero(skin.ears(p) | (cKDTree(p[rims]).query(p)[0] < 0.004) | (cKDTree(p[v]).query(p)[0] < 0.002))


class Solver:
    """Moves all points of the head at once: what is asked, against bending."""

    def __init__(self, head):
        self.used = np.unique(head.tri)
        self.at = np.full(len(head.p), -1)
        self.at[self.used] = np.arange(len(self.used))
        t, n = self.at[head.tri], len(self.used)
        e = np.unique(np.sort(np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]], 1), axis=0)
        A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr()
        A = A + A.T
        self.L = (sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A - sp.eye(n)).tocsr()
        self.twin = self.at[lines.twins(head.raw, head.quads)[self.used]]
        self.kind = np.zeros(n, int)
        for k in (2, 3):  # inside of the lids and of the mouth
            self.kind[np.setdiff1d(np.unique(t[head.tkind == k]), np.unique(t[head.tkind == 0]))] = k
        rim = head.p[head.mouth[:, 0]].mean(0)
        self.bag = self.used[self.kind == 3]
        self.hollow = head.p[self.bag] - rim

    def step(self, head, W, share):
        n, q = len(self.used), head.p[self.used]
        I, B, V, Y, k = self.at[np.array(W.i)], np.array(W.b, float), np.array(W.v, float), np.array(W.y), np.array(W.w)
        I, B, V, Y, k = np.r_[I, self.twin[I]], np.r_[B, B], np.r_[V, V * [-1, 1, 1]], np.r_[Y, Y], np.r_[k, k * 0.9]  # the same for the other side
        row, col = np.repeat(np.arange(len(Y)), 9), (I[:, :, None] * 3 + np.arange(3)).ravel()
        D = sp.coo_matrix(((B[:, :, None] * V[:, None] * k[:, None, None]).ravel(), (row, col)), (len(Y), 3 * n)).tocsr()
        near = lambda ids, r: soft(1.4 - cKDTree(head.mark[ids]).query(q)[0] / r)
        ear = (np.abs(q[:, 0]) > 0.066) & (np.abs(q[:, 2] - 1.62) < 0.05) & (q[:, 1] > -0.03) & (q[:, 1] < 0.045)
        stiff = 1 + 3.5 * near([1, 2, 4, 5, 64, 294, 98, 327, 48, 278, 19, 94], 0.007) + 2 * near([0, 17, 13, 14, 37, 267, 84, 314, 39, 269, 181, 405], 0.004) + 25 * ear
        stay = 0.03 + 3 * soft((1.515 - q[:, 2]) / 0.03) + 2 * soft((q[:, 1] - 0.03) / 0.03)  # neck and back of the head
        S = sp.kron(sp.diags(stiff) @ self.L, sp.eye(3))
        M = D.T @ D + SMOOTH**2 * (S.T @ S) + sp.diags(np.repeat(stay**2, 3) * 0.15)
        d = splu(M.tocsc()).solve(D.T @ (Y * k)).reshape(-1, 3)
        inside, L = self.kind > 0, self.L
        d[inside] = splu(L[inside][:, inside].tocsc()).solve(-(L[inside][:, ~inside] @ d[~inside]))
        d *= np.minimum(1, 0.006 / np.maximum(np.linalg.norm(d, axis=1), 1e-9))[:, None]
        head.p[self.used] += d * share
        deep = soft((self.hollow[:, 1] + 0.008) / 0.022)[:, None]  # the hollow of the mouth goes along with the lips
        head.p[self.bag] = head.p[head.mouth[:, 0]].mean(0) + self.hollow * (1 - deep * [0.30, 0, 0.30]) + deep * [0, 0.003, 0]
        return np.linalg.norm(d, axis=1).max() * 1000


def nostrils(p, quads, raw):
    """A clean hollow in both nostrils: every point by its steps from the middle of the ground."""
    v, step = lines.nostril(quads)
    twin, out = lines.twins(raw, quads), p.copy()
    for rim, v in ((np.array(lines.RIM), v), (twin[list(lines.RIM)], twin[v])):
        r = p[rim]
        plane, mid = np.linalg.lstsq(np.c_[r[:, :2], np.ones(len(r))], r[:, 2], rcond=None)[0], r.mean(0)[:2]
        xy = mid + (p[v, :2] - mid) * np.interp(step, [0, 5], [0.75, 0.95])[:, None]
        out[v] = np.c_[xy, xy @ plane[:2] + plane[2] + np.interp(step, range(7), [9, 8.6, 7.5, 5.5, 3.2, 1.4, 0.6]) / 1000]
    return out


def write(head, marks, data, hero, face, out, rounds=4):
    """Brings the new head back into MakeHuman's own measure, until the body built from it has these points."""
    want, s = np.c_[head.p[:, 0], head.p[:, 2], -head.p[:, 1]], dict(np.load(face))
    s["mark_face"], s["mark_weight"] = marks
    for k in range(rounds):
        np.savez(f"{out}/face3.npz", **s)
        with contextlib.redirect_stdout(io.StringIO()):
            base.main(data, hero, f"{out}/body.npz", f"{out}/face3.npz")
        z = np.load(f"{out}/body.npz")
        p = z["points"]
        u = np.unique(z["quads"][z["group"] == list(z["groups"]).index("body")])
        u = u[p[u, 1] > 1.40]
        off = want[u] - p[u]
        if k < rounds - 1:
            s["move"][u] += off / base.SIZE
    return np.abs(off[p[u, 1] > 1.45]).max() * 1000


def main(data, hero, body, face, task, painted, folder, f3, out, rounds=9, reader=None):
    t, head = time.time(), skin.Head(body, face, 64)
    keep = around(head)
    tex = skin.linear(cv2.imread(painted)[:, :, ::-1].astype(np.float32) / 255)
    first, balls, solver, lined = head.p.copy(), Balls(head), Solver(head), outlines()
    z = np.load(face)
    MF, MW = z["mark_face"].copy(), z["mark_weight"].copy()
    pictures, yaw, goal, faces, reader = {}, {}, {}, {}, reader and facing.Reader(reader)
    for name, (file, crop, yaw[name]) in views(folder, f3).items():
        im = cv2.imread(file)[:, :, ::-1]
        pictures[name] = im[crop[1] : crop[3], crop[0] : crop[2]] if crop else im
        goal[name] = None if name == "side" else skin.marks(task, pictures[name])
        if reader and name != "eyes":
            faces[name] = reader(pictures[name])
    for turn in range(int(rounds)):
        W, cams, said, new = Wishes(), {}, [], (MF.copy(), MW.copy())
        for name, im in pictures.items():
            cam, k = camera(head, im, yaw[name], goal[name])
            cams[name], small = cam, min(1.0, 1000 / max(im.shape[:2]))
            h, w = int(im.shape[0] * small), int(im.shape[1] * small)
            q = cam(head.p)
            who, a, b, deep = skin.raster(q[head.tri][:, :, :2] * small, q[head.tri][:, :, 2], w, h)
            pair = None
            if goal[name] is not None:
                seen = skin.marks(task, draw(head, balls, cam, w, h, small, tex))
                if seen is None:
                    continue
                said.append(f"{name} {from_marks(W, head, cam, k, goal[name], seen / small, small, (who, a, b), name):.2f}")
                on = k > 0.3
                pair = seen[:468][on] / small, goal[name][:468][on]
                if name in ("f3", "l34", "r34"):  # where the marks lie on the head now
                    for i, (x, y) in enumerate(seen[:468].astype(int)):
                        front = -head.mark_n[i, 1] > 0.35
                        mine = front if name == "f3" else not front and (name == "l34") == (head.mark[i, 0] > 0)
                        if mine and 0 <= x < w and 0 <= y < h and who[y, x] >= 0 and head.tkind[who[y, x]] < 2:
                            f = head.tri[who[y, x]]
                            new[0][i], new[1][i] = np.r_[f, f[0]], [a[y, x], b[y, x], 1 - a[y, x] - b[y, x], 0]
            if name in lined:
                said.append(f"line {from_outline(W, head, cam, small, deep, lined[name], name):.2f}")
            if name in faces:
                said.append(f"faces {from_facing(W, head, cam, faces[name], small, (who, a, b), pair, keep):.1f}")
        MF, MW = new
        from_lines(W, head, first, cams)
        far = solver.step(head, W, 0.9 if turn else 0.7)
        renew(head, MF, MW)
        print("round", turn, "off by mm:", *said, f"moved {far:.1f}", f"{time.time() - t:.0f} s", flush=True)
    head.p = nostrils(head.p, head.quads, head.raw)
    print(f"written, off by {write(head, (MF, MW), data, hero, face, out):.3f} mm", f"{time.time() - t:.0f} s")


def renew(head, face, weight):
    head.n = skin.normals(head.p, head.tri)
    head.mark, head.mark_n = ((a[face] * weight[..., None]).sum(1) for a in (head.p, head.n))


if __name__ == "__main__":
    main(*sys.argv[1:])
