"""Clothes over clothes: nothing below may come through, and what nobody can see is cut away."""

import cloth
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

# What lies under what, and how far inside the upper edge the lower cloth goes on.
OVER = {"shirt": ("vest",), "trousers": ("shirt",)}
STRIP = {"shirt": 0.07, "trousers": 0.60}  # the skirt of the shirt flies up when he runs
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


def ironed(x, links, where, times):
    for _ in range(times):
        x = x + (links @ x - x) * 0.6 * where[:, None]
    return x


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
    for _ in range(3):
        d, i = tree.query(x)
        on = may & (d < 0.05) & (~rim[i] | (((x - top[i]) * inwards[i]).sum(1) > 0))
        above = ((x - top[i]) * n[i]).sum(1)
        need = np.where(on & (above > -GAP), np.minimum(above + GAP, 0.015), 0)[:, None]
        push = -n[i] * need
        for _ in range(spread):
            push = links @ push
            push -= n[i] * np.maximum(0, need + (push * n[i]).sum(1, keepdims=True)) * (need > 0)
        x += push * may[:, None]
    # Under the edge and just below it the pressed cloth is crumpled: iron it.
    d, i = tree.query(x)
    covered = (((x - top[i]) * inwards[i]).sum(1) > 0) | ~rim[i]
    iron = np.where(covered, 1, np.clip((0.10 - d) / 0.07, 0, 1)) * may * (d < 0.12) * ~rim_of(len(x), tris)
    return ironed(x, links, iron, 12)


def hidden(x, may, top, top_tris, strip):
    rim = rim_of(len(top), top_tris)
    d, i = cKDTree(top).query(x)
    inside = ((x - top[i]) * cloth.normals(top, top_tris)[i]).sum(1) < 0
    far = cKDTree(top[rim]).query(top[i])[0] > strip
    return may & inside & far & (d < 0.16)


def put_right(clothes, covered):
    """clothes: name -> dict(x, tris, of, names). Returns the places after tucking and what is hidden."""
    x, gone = {k: c["x"].astype(float) for k, c in clothes.items()}, {}
    # The end of a sleeve may roll over its cuff.
    c = clothes["shirt"]
    piece = np.array(c["names"])[c["of"]]
    for side in "LR":
        d = cKDTree(x["shirt"][piece == "cuff" + side]).query(x["shirt"])[0]
        roll = np.clip((0.075 - d) / 0.03, 0, 1) * (piece == "sleeve" + side)
        x["shirt"] = ironed(x["shirt"], neighbours(len(d), c["tris"]), roll, 60)
    c = clothes["trousers"]
    at, rim = x["trousers"], rim_of(len(x["trousers"]), c["tris"])
    d = cKDTree(at[rim & (at[:, 1] < 0.3)]).query(at)[0]
    x["trousers"] = ironed(at, neighbours(len(at), c["tris"]), np.clip((0.09 - d) / 0.04, 0, 1) * ~rim, 25)
    for name, tops in OVER.items():
        c = clothes[name]
        may = np.isin(c["of"], [c["names"].index(p) for p in covered]) if name == "shirt" else np.ones(len(x[name]), bool)
        gone[name] = np.zeros(len(x[name]), bool)
        for top in tops:
            x[name] = tuck(x[name], c["tris"], may, x[top], clothes[top]["tris"])
            gone[name] |= hidden(x[name], may, x[top], clothes[top]["tris"], STRIP[name])
    return x, gone


def armpits(x, tris, weld, piece):
    """Flattens the deep crease in the armpits of the shirt, which would open like a flap when an arm is raised. piece: the name for every point of the sheet."""
    links, k = neighbours(len(x), tris), np.zeros(len(x))
    for s in "LR":
        on = piece == "sleeve" + s
        seam = x[np.intersect1d(weld[on], weld[~on & (piece != "cuff" + s)])]
        low = seam[np.argsort(seam[:, 1])[: len(seam) // 5]].mean(0)
        t = np.clip((0.17 - np.linalg.norm(x - low, axis=1)) / 0.08, 0, 1)
        k = np.maximum(k, t * t * (3 - 2 * t))
    for _ in range(150):
        x = x + ((links @ x) - x) * 0.6 * k[:, None]
    return x
