"""python tuck.py <far part file> <the same with more triangles> <out.json>: takes the waistcoat from the second file, lays the shirt under it deeper
and lets the shirt move with it.

Bent over a back, the few large triangles of the far shape cut through each other, and the shirt showed in white stripes on the waistcoat."""

import json
import sys

import numpy as np
from scipy.spatial import cKDTree

DEEP = 0.04
EDGE = 0.02  # so near to the edge of the waistcoat the shirt comes out from under it and stays where it is
data, finer = (json.load(open(f)) for f in sys.argv[1:3])
of = lambda p, k, w: np.reshape(p[k], (-1, w)).astype(float)
data["parts"] = [next(q for q in finer["parts"] if q["name"] == p["name"]) if "_vest" in p["name"] else p for p in data["parts"]]
vest = next((p for p in data["parts"] if "_vest" in p["name"]), None)
shirt = next(p for p in data["parts"] if "_body" in p["name"])
if vest:
    X, N, ix = of(vest, "pos", 3), of(vest, "nor", 3), np.reshape(vest["ix"], (-1, 3))
    _, weld = np.unique(np.round(X, 4), axis=0, return_inverse=True)
    weld = weld.ravel()
    e = np.sort(weld[np.r_[ix[:, :2], ix[:, 1:], ix[:, ::2]]], 1)
    e, many = np.unique(e[e[:, 0] != e[:, 1]], axis=0, return_counts=True)
    first = np.unique(weld, return_index=True)[1]
    a, b = X[first[e[many == 1]]].transpose(1, 0, 2)
    rim = np.concatenate([a + (b - a) * t for t in np.linspace(0, 1, 9)])
    # points all over the outside of the waistcoat, with the bones of the nearest corner
    r = np.random.default_rng(1)
    size = np.linalg.norm(np.cross(X[ix[:, 1]] - X[ix[:, 0]], X[ix[:, 2]] - X[ix[:, 0]]), axis=1)
    t = ix[r.choice(len(ix), 60000, p=size / size.sum())]
    w = r.dirichlet([1, 1, 1], len(t))
    P, M = np.einsum("ij,ijk->ik", w, X[t]), np.einsum("ij,ijk->ik", w, N[t])
    M /= np.maximum(np.linalg.norm(M, axis=1, keepdims=True), 1e-9)
    out = (M * (P - np.c_[np.zeros(len(P)), P[:, 1], np.zeros(len(P))])).sum(1) > 0  # not the inside of its hem
    P, M, near = P[out], M[out], t[out, w[out].argmax(1)]
    x, si, sw = of(shirt, "pos", 3), np.reshape(shirt["si"], (-1, 4)), of(shirt, "sw", 4)
    d, k = cKDTree(P).query(x)
    height = ((x - P[k]) * M[k]).sum(1)
    under = (d < 0.07) & (height < 0.004) & (cKDTree(rim).query(x)[0] > EDGE) & (np.abs(x[:, 0]) < 0.24)
    move = under & (height > -DEEP)
    x[move] -= M[k[move]] * (DEEP + height[move])[:, None]
    si[under] = np.reshape(vest["si"], (-1, 4))[near[k[under]]]
    sw[under] = np.reshape(vest["sw"], (-1, 4))[near[k[under]]]
    shirt["pos"], shirt["si"], shirt["sw"] = x.ravel().tolist(), si.ravel().tolist(), [int(v) if float(v).is_integer() else float(v) for v in sw.ravel()]
    print(f"shirt under the waistcoat: {under.sum()} points of {len(x)}, {move.sum()} laid deeper")
json.dump(data, open(sys.argv[3], "w"))
