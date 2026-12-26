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


def calm(x, flat, weld, piece, legs, leg_tris, top=0.42, fade=0.14, slit=0.30):
    """The skirt of the shirt in a few soft folds with an even hem: the many small pleats of the drape look torn as soon as he moves. It goes round the body without doubling back and stays outside the trousers (legs). flat: the place of every point of the sheet on its pattern, 0 at the hem."""
    ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    out, new, edge, tree, n_leg = x.copy(), {}, {}, cKDTree(legs), cloth.normals(legs, leg_tris)
    for name, way in (("front", 1), ("back", -1)):
        on = np.flatnonzero((piece == name) & (flat[:, 1] < top + 0.04))
        f, p = flat[on], weld[on]
        rows = np.linspace(0, top, 15)
        wide = np.polyfit(rows, [np.abs(f[np.abs(f[:, 1] - r) < 0.006, 0]).max() for r in rows], 1)
        u, v = np.clip(f[:, 0] / np.polyval(wide, f[:, 1]), -1, 1), f[:, 1] / (top + 0.04) * 2 - 1
        round_ = np.c_[np.arctan2(x[p, 0], way * x[p, 2]), x[p, 1], np.hypot(x[p, 0], x[p, 2])]
        def soft(n, m, goal):
            A = (np.polynomial.legendre.legvander(u, n)[:, :, None] * np.polynomial.legendre.legvander(v, m)[:, None, :]).reshape(len(on), -1)
            return A @ np.linalg.lstsq(np.r_[A, np.eye(A.shape[1]) * 0.5], np.r_[goal, np.zeros(A.shape[1])], rcond=None)[0]

        a, y, goal = soft(3, 2, round_[:, 0]), soft(2, 2, round_[:, 1]), round_[:, 2]
        for _ in range(12):
            r = soft(6, 2, goal)
            z = np.c_[np.sin(a) * r, y, way * np.cos(a) * r]
            d, i = tree.query(z)
            goal = goal + np.where(d < 0.06, np.clip(0.012 - ((z - legs[i]) * n_leg[i]).sum(1), 0, 0.03), 0)
        new[name] = on, u, z
        for side in (-1, 1):
            e = np.flatnonzero(u * side > 0.985)
            fit = np.polyfit(f[e, 1], new[name][2][e], 4)
            edge[name, side] = lambda h, fit=fit: np.stack([np.polyval(fit[:, c], h) for c in range(3)], 1)
    for name, (on, u, z) in new.items():
        h = flat[on, 1]
        for side in (-1, 1):
            # Above the slit both pieces share one seam.
            other = edge["back" if name == "front" else "front", side](np.maximum(h, slit))
            z = z + (other - edge[name, side](np.maximum(h, slit))) / 2 * (ease((u * side - 0.4) / 0.6) * ease((h - slit + 0.15) / 0.15))[:, None]
        # The corners at the slits are cut round, or they hang down as points.
        z[:, 1] += 0.085 * np.clip((np.abs(u) - 0.55) / 0.45, 0, 1) ** 2.2 * np.clip(1 - h / 0.24, 0, 1)
        k = ease((top - h) / fade)[:, None]
        out[weld[on]] = x[weld[on]] * (1 - k) + z * k
    return out
