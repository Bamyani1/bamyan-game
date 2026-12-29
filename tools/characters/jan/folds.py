"""How the cloth lies in the pictures, given to the shape of a piece: heights for its points, and what is finer than these for its relief picture.

facing.py reads which way the cloth faces at every pixel. Against the smooth cut that says how steep each fold is, and one solve of
least squares over the whole piece turns the steepness into heights. Places that no picture shows stay smooth.
"""

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import splu

from skin import raster, smooth, spread

STEEP = 1.7  # as steep as a fold may stand
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def unlit(c, n, w, much=0.85):
    """Takes the light of the picture out of its colours: what changes with the way the cloth faces. n: right, down and away."""
    f = lambda a: np.stack([a[..., 0], a[..., 1], a[..., 2], a[..., 0] * a[..., 1], a[..., 1] * a[..., 2], a[..., 0] * a[..., 2], a[..., 0] ** 2 - a[..., 1] ** 2, 3 * a[..., 2] ** 2 - 1, np.ones_like(a[..., 0])], -1)
    on = w > 0.25
    y, X, k = np.log(np.maximum(c[on].mean(1), 2e-3)), f(n[on]), w[on]
    for _ in range(4):  # a dark patch or a pale one is not light
        b = np.linalg.lstsq(X * k[:, None], y * k, rcond=None)[0]
        k = w[on] / (1 + (np.abs(y - X @ b) / 0.35) ** 2)
    lit = f(n) @ b
    return c * np.exp(-much * np.clip(lit - np.median(lit[on]), -1.2, 1.2))[..., None]


def steep(flat, ways, weights, broad=0.055):
    """How steep the cloth stands against the smooth cut, as one arrow a pixel, and how sure that is. broad: metres; what is wider belongs to the cut."""
    total, sure = np.zeros((*flat.on.shape, 3), np.float32), np.zeros(flat.on.shape, np.float32)
    for n, w in zip(ways, weights):
        up = (n * flat.N).sum(-1, keepdims=True)
        s = -(n - up * flat.N) / np.maximum(up, 0.35)
        s *= np.minimum(1, STEEP / np.maximum(np.linalg.norm(s, axis=-1, keepdims=True), 1e-6))
        w = np.where(up[..., 0] > 0.1, w, 0)
        s = s - 0.9 * smooth(s, w > 0.03, broad * flat.metre)[0]
        s -= (s * flat.N).sum(-1, keepdims=True) * flat.N
        total += s * (w**2)[..., None]
        sure += w**2
    return total / np.maximum(sure, 1e-6)[..., None], np.clip(np.sqrt(sure) / 0.35, 0, 1) * flat.on


def risen(flat, points, faces, uv, arrows, sure, levels=1, wide=0.05):
    """Heights in metres for every pixel of the flat picture, and the arrows that these heights do not hold. levels: how often every face is cut in four for it. wide: folds much wider than this fade."""
    from wear import Piece

    p = Piece("fine", points, [list(map(int, f)) for f in faces], np.ones((len(points), 1)), ["none"])
    p.uv = list(uv)
    p = p.split(levels)
    P, F, U = p.points, np.array(p.faces), np.array(p.uv)
    n, S = len(P), flat.size
    at = np.clip((U.reshape(-1, 2) * S).astype(int), 0, S - 1)
    k = sure[at[:, 1], at[:, 0]]
    v = F.ravel()
    many = np.bincount(v, k, n)
    A = np.stack([np.bincount(v, arrows[at[:, 1], at[:, 0], i] * k, n) for i in range(3)], 1) / np.maximum(many, 1e-6)[:, None]
    known = many / np.maximum(np.bincount(v, minlength=n), 1)
    e = np.unique(np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
    i, j = e[:, 0], e[:, 1]
    E = P[j] - P[i]
    w = np.maximum(0.04, (known[i] + known[j]) / 2)
    want = ((A[i] * known[i, None] + A[j] * known[j, None]) / 2 * E).sum(1) / w
    D = sp.coo_matrix((np.r_[-np.ones(len(e)), np.ones(len(e))], (np.tile(np.arange(len(e)), 2), np.r_[i, j])), (len(e), n)).tocsr()
    a, b = P[F[:, 1]] - P[F[:, 0]], P[F[:, 3]] - P[F[:, 0]]
    room = np.bincount(v, np.repeat(np.linalg.norm(np.cross(a, b), axis=1) / 4, 4), n)
    h = splu((D.T @ sp.diags(w) @ D + sp.diags(room / wide**2)).tocsc()).solve(D.T @ (w * want))
    tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    tuv = np.concatenate([U[:, [0, 1, 2]], U[:, [0, 2, 3]]])
    q = P[tri]
    a, b = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
    N = np.cross(a, b)
    da, db, area = h[tri[:, 1]] - h[tri[:, 0]], h[tri[:, 2]] - h[tri[:, 0]], (N**2).sum(1, keepdims=True)
    slope = (np.cross(b, N) * da[:, None] + np.cross(N, a) * db[:, None]) / np.maximum(area, 1e-20)
    held = np.stack([np.bincount(tri.ravel(), np.repeat(slope[:, c], 3), n) for c in range(3)], 1) / np.maximum(np.bincount(tri.ravel(), minlength=n), 1)[:, None]
    # laid out again
    who, wa, wb, _ = raster(tuv * S, np.zeros((len(tuv), 3)), S, S)
    out = spread(tri, np.c_[h, held], who, wa, wb)
    print("folds: points", n, "heights in mm", np.percentile(h * 1000, [0.5, 5, 50, 95, 99.5]).round(1), "most", (np.abs(h).max() * 1000).round(1), flush=True)
    return out[..., 0], (arrows - out[..., 1:]) * sure[..., None]


def ways(flat):
    """The two directions of the flat picture on the shape, for every pixel."""
    q, t = flat.p[flat.tri], flat.tuv
    e1, e2, d1, d2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
    T, Q = unit((e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det), unit((e2 * d1[:, :1] - e1 * d2[:, :1]) / det)
    i = np.maximum(flat.who, 0)
    return T[i], Q[i]


def relief(flat, arrows, fine):
    """The picture of the relief from arrows and from heights of threads (fine, metres)."""
    T, Q = ways(flat)
    h = (fine * flat.metre).astype(np.float32)
    import cv2

    n = np.stack([-(arrows * T).sum(-1) - cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, -(arrows * Q).sum(-1) - cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8, np.ones_like(h)], -1)
    return unit(n) * 0.5 + 0.5
