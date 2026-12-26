"""Puts the sewn waistcoat and scarf on his old shirt, which is wider: python mix.py <dump of the base glb> <new.json of weigh.py> <out.json>. They meet half way, and the shirt goes with the waistcoat where it is covered."""
import json
import sys

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

old, new, out = sys.argv[1:]
body = json.load(open(old))["hero_body"]
parts = {p["name"]: p for p in json.load(open(new))["parts"]}
vest, cowl = parts["hero_vest"], parts["hero_cowl"]
B, V, C = np.array(body["POSITION"], float), np.array(vest["pos"], float).reshape(-1, 3), np.array(cowl["pos"], float).reshape(-1, 3)
bi, bw = np.array(body["JOINTS_0"], int), np.array(body["WEIGHTS_0"], float)
vi, vw = np.array(vest["si"], int).reshape(-1, 4), np.array(vest["sw"], float).reshape(-1, 4)
vw = vw / vw.sum(1, keepdims=True)
ARMS = set(range(35, 53)) | set(range(54, 72))
arm = (bw * np.isin(bi, list(ARMS))).sum(1)
MID = -0.018
A, YS = 72, np.arange(-0.34, 0.72, 0.012)
STEP = YS[1] - YS[0]


def rays(T, pick):
    """How far the cloth is from his middle line, for each height and direction; nan where there is none."""
    r = np.full((len(YS), A), np.nan)
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    for k in range(A):
        a = 2 * np.pi * k / A
        d = np.array([np.sin(a), 0, np.cos(a)])
        p = np.cross(d, e2)
        det = (e1 * p).sum(1)
        inv = np.where(abs(det) > 1e-12, 1 / np.where(abs(det) > 1e-12, det, 1), 0)
        for j, y in enumerate(YS):
            s = np.array([0, y, MID]) - T[:, 0]
            u = (s * p).sum(1) * inv
            q = np.cross(s, e1)
            v = q @ d * inv
            t = (e2 * q).sum(1) * inv
            t = t[(inv != 0) & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0.03) & (t < 0.32)]
            if len(t):
                r[j, k] = pick(t)
    return r


def fill(r):
    """Closes the front opening and the armholes between their edges, then up and down."""
    r = r.copy()
    for row in r:
        ok = np.flatnonzero(~np.isnan(row))
        if len(ok) > A // 3:
            row[:] = np.interp(np.arange(A), np.r_[ok - A, ok, ok + A], np.tile(row[ok], 3))
    have = np.flatnonzero(~np.isnan(r).any(1))
    for j in range(len(r)):
        r[j] = r[have[np.argmin(abs(have - j))]]
    return r


def at(field, P):
    a = np.degrees(np.arctan2(P[:, 0], P[:, 2] - MID)) / 360 * A % A
    y = np.clip((P[:, 1] - YS[0]) / STEP, 0, len(YS) - 1.001)
    i, j = a.astype(int), y.astype(int)
    f, g = a - i, y - j
    n = (i + 1) % A
    return (field[j, i % A] * (1 - f) + field[j, n] * f) * (1 - g) + (field[j + 1, i % A] * (1 - f) + field[j + 1, n] * f) * g


def push(P, by):
    d = P[:, [0, 2]] - [0, MID]
    r = np.linalg.norm(d, axis=1)
    P = P.copy()
    P[:, [0, 2]] += d / np.maximum(r, 1e-6)[:, None] * by[:, None]
    return P


soft = lambda f, s=(1.5, 1.5): gaussian_filter(f, s, mode=("nearest", "wrap"))
ease = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
tri = np.array(body["ix"]).reshape(-1, 3)
S = fill(rays(B[tri[(arm[tri] < 0.3).all(1)]], max))
seen = rays(V[np.array(vest["ix"]).reshape(-1, 3)], max)
W = fill(seen)
hem = np.array([YS[np.flatnonzero(~np.isnan(seen[:, k]))[0]] if (~np.isnan(seen[:, k])).any() else np.nan for k in range(A)])
hem = np.where(hem > V[:, 1].min() + 0.12, np.nan, hem)
ok = np.flatnonzero(~np.isnan(hem))
hem = np.interp(np.arange(A), np.r_[ok - A, ok, ok + A], np.tile(hem[ok], 3))
grow = soft(np.maximum(0, S + 0.012 - W) * 0.5 * ease((0.46 - YS) / 0.2)[:, None])
less = np.minimum(0, W + grow - 0.012 - S)
low = np.array([np.interp(hem[k], YS, less[:, k]) for k in range(A)])
down = np.clip((hem[None] - 0.01 - YS[:, None]) / 0.2, 0, 1)
less = np.where(YS[:, None] < hem[None], low * (1 - ease(down)), less)
less = soft(less)
print("waistcoat wider by up to %.3f m, shirt narrower by up to %.3f m, hem at %.3f to %.3f" % (grow.max(), -less.min(), hem.min(), hem.max()))

free = ease((0.55 - arm) / 0.4)
r = np.linalg.norm(B[:, [0, 2]] - [0, MID], axis=1)
s, l = at(S, B), at(less, B)
inner = r < s - 0.02
by = np.where(inner, np.minimum(0, s + l - 0.012 - r), l) * free * ease((0.64 - B[:, 1]) / 0.06) * (B[:, 1] > YS[0])
moved = push(B, by)

Vn = push(V, at(grow, V))
Cn = push(C, at(grow, C) * ease((np.linalg.norm(C[:, [0, 2]] - [0, MID], axis=1) - at(W, C) + 0.03) / 0.02))
# where the waistcoat covers it, the shirt has its weights
d, near = cKDTree(Vn).query(moved, k=4)
g = 1 / np.maximum(d, 1e-4)
g /= g.sum(1, keepdims=True)
under = ease((0.075 - d[:, 0]) / 0.03) * ease((moved[:, 1] - at(np.tile(hem, (len(YS), 1)), moved) + 0.05) / 0.05) * free * ease((0.62 - B[:, 1]) / 0.08)
full = np.zeros((len(B), 80))
for c in range(4):
    np.add.at(full, (np.arange(len(B)), bi[:, c]), bw[:, c] * (1 - under))
    for k in range(4):
        np.add.at(full, (np.arange(len(B)), vi[near[:, k], c]), vw[near[:, k], c] * g[:, k] * under)
si = np.argsort(-full, 1)[:, :4]
sw = np.take_along_axis(full, si, 1)
sw = np.round(sw / sw.sum(1, keepdims=True) * 255).astype(int)
sw[:, 0] += 255 - sw.sum(1)
above = moved[:, 1] - at(np.tile(hem, (len(YS), 1)), moved)
nape = ease((moved[:, 1] - 0.5) / 0.05) * ease((MID - 0.02 - moved[:, 2]) / 0.03)  # the scarf lies over the collar there
back = ease((0.13 - d[:, 0]) / 0.05) * ease((above - 0.002) / 0.016) * np.maximum(nape, np.clip(1 - (moved[:, 1] - Vn[near[:, 0], 1]) / 0.012, 0, 1))
vest["pos"], cowl["pos"] = Vn.ravel().tolist(), Cn.ravel().tolist()
json.dump({"parts": [vest, cowl, {"name": "hero_body", "worn": 1, "pos": moved.ravel().tolist(), "si": si.ravel().tolist(), "sw": sw.ravel().tolist(), "back": back.tolist()}]}, open(out, "w"))
