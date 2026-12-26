"""Clothes over clothes: nothing below may come through, and what nobody can see is cut away."""

import cloth
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

# What lies under what, and how far inside the upper edge the lower cloth goes on.
OVER = {"shirt": ("vest",), "trousers": ("shirt",)}
STRIP = {"shirt": 0.04, "trousers": 0.10}
GAP = 0.006


def neighbours(n, tris):
    i, j = tris.ravel(), np.roll(tris, 1, 1).ravel()
    m = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr()
    m.data[:] = 1
    return diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m


def rim_of(n, tris):
    e = np.sort(np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), 1)
    e, times = np.unique(e, axis=0, return_counts=True)
    rim = np.zeros(n, bool)
    rim[e[times == 1]] = True
    return rim


def tuck(x, tris, may, top, top_tris, soft=8, spread=40):
    """Pushes the points `may` of a lower garment in, to lie GAP below the one on top. The push fades out softly."""
    links, rim = neighbours(len(x), tris), rim_of(len(top), top_tris)
    lid = top.copy()
    for _ in range(soft):
        lid[~rim] = ((lid + neighbours(len(top), top_tris) @ lid) / 2)[~rim]
    # From a point of the edge: the way into the cloth.
    inwards = neighbours(len(top), top_tris) @ top - top
    n, tree = cloth.normals(lid, top_tris), cKDTree(top)
    x = x.copy()
    for _ in range(8):
        d, i = tree.query(x)
        on = may & (d < 0.10) & (~rim[i] | (((x - top[i]) * inwards[i]).sum(1) > 0))
        above = ((x - top[i]) * n[i]).sum(1)
        need = np.where(on & (above > -GAP), above + GAP, 0)
        way, push = -n[i] * on[:, None], need.copy()
        for _ in range(spread):
            push = np.maximum(need, links @ push)
            way = np.where((need > 0)[:, None], way, links @ way)
        x += way / np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9) * (push * may)[:, None]
    return x


def hidden(x, may, top, top_tris, strip):
    rim = rim_of(len(top), top_tris)
    d, i = cKDTree(top).query(x)
    inside = ((x - top[i]) * cloth.normals(top, top_tris)[i]).sum(1) < 0
    far = cKDTree(top[rim]).query(top[i])[0] > strip
    return may & inside & far & (d < 0.16)


def put_right(clothes, covered):
    """clothes: name -> dict(x, tris, of, names). Returns the places after tucking and what is hidden."""
    x, gone = {k: c["x"].astype(float) for k, c in clothes.items()}, {}
    for name, tops in OVER.items():
        c = clothes[name]
        may = np.isin(c["of"], [c["names"].index(p) for p in covered]) if name == "shirt" else np.ones(len(x[name]), bool)
        gone[name] = np.zeros(len(x[name]), bool)
        for top in tops:
            x[name] = tuck(x[name], c["tris"], may, x[top], clothes[top]["tris"])
            gone[name] |= hidden(x[name], may, x[top], clothes[top]["tris"], STRIP[name])
    return x, gone
