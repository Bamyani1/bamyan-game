"""How the clothes follow his bones, learned from move.py.

learn() gives every point of the fine drape up to four bones and its place in the resting body, so that the simple way in
which the game bends a skin comes as near as possible to where the cloth really went in each pose."""

import cloth
import numpy as np
import patterns
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

BONES = ["Pelvis", "Spine", "Spine1", "Spine2", "Neck"] + [f"{s}_{b}" for s in "LR" for b in ("Clavicle", "UpperArm", "Forearm", "Hand", "Thigh", "Calf", "Foot")]
MAY = {
    "trousers": ("Pelvis", "Spine", "Thigh", "Calf", "Foot"),
    "shirt": ("Pelvis", "Spine", "Spine1", "Spine2", "Neck", "Clavicle", "UpperArm", "Forearm", "Hand", "Thigh"),
    "vest": ("Pelvis", "Spine", "Spine1", "Spine2", "Clavicle", "UpperArm", "Thigh"),
}
SMOOTH, ROUNDS, STEPS = 0.02, 4, 250


def simplex(w):
    """The nearest weights that are not negative and add up to one."""
    u = -np.sort(-w, 1)
    c = np.cumsum(u, 1) - 1
    k = np.arange(1, w.shape[1] + 1)
    n = (u - c / k > 0).sum(1)
    return np.maximum(w - (c[np.arange(len(w)), n - 1] / n)[:, None], 0)


def links_of(n, tris):
    i, j = tris.ravel(), np.roll(tris, 1, 1).ravel()
    m = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), shape=(n, n)).tocsr()
    m.data[:] = 1
    return diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m


def bent(M, w, x):
    """M: poses x bones x 4 x 4, w: points x bones, x: points in the resting body."""
    S = np.einsum("vb,pbij->pvij", w, M, optimize=True)
    return np.einsum("pvij,vj->pvi", S[..., :3, :3], x) + S[..., :3, 3]


def rest_of(M, w, goal, heavy):
    """The resting place that fits all poses best."""
    S = np.einsum("vb,pbij->pvij", w, M, optimize=True)
    A, d = S[..., :3, :3], goal - S[..., :3, 3]
    N = np.einsum("p,pvki,pvkj->vij", heavy, A, A)
    return np.linalg.solve(N, np.einsum("p,pvki,pvk->vi", heavy, A, d)[..., None])[..., 0]


def fit(M, goal, w, links, may, heavy, keep=None):
    """goal: poses x points x 3."""
    keep = np.ones_like(w, bool) if keep is None else keep
    for _ in range(ROUNDS):
        x = rest_of(M, w, goal, heavy)
        C = np.einsum("pbij,vj->pvbi", M[..., :3, :3], x) + M[:, None, :, :3, 3]
        R = (C - goal[:, :, None]) * np.sqrt(heavy)[:, None, None, None]
        Q = np.einsum("pvai,pvbi->vab", R, R)
        size = np.trace(Q, axis1=1, axis2=2).max() * 0 + np.linalg.eigvalsh(Q)[:, -1] + 2 * SMOOTH
        y, t, old = w, 1.0, w
        for _ in range(STEPS):
            grad = np.einsum("vab,vb->va", Q, y) + SMOOTH * (y - links @ y)
            w = np.where(may & keep, y - grad / size[:, None], -1e3)
            w = simplex(w)
            t1 = (1 + np.sqrt(1 + 4 * t * t)) / 2
            y, old, t = w + (t - 1) / t1 * (w - old), w, t1
    return w


def four(w):
    k = np.argsort(-w, 1)[:, :4]
    keep = np.zeros_like(w, bool)
    np.put_along_axis(keep, k, True, 1)
    return keep


def first_guess(n_bones, goal, bones_at, may):
    """By nearness to the bones where he stands."""
    d = np.linalg.norm(goal[:, None] - bones_at[None], axis=2)
    w = np.where(may, np.exp(-((d / 0.12) ** 2)) + 1e-6, 0)
    return w / w.sum(1, keepdims=True)


def learn(names, poses, frames, heavy, film):
    """names: of all bones; poses: name -> (places, skin matrices); frames: name -> what move.py wrote.
    Returns garment -> dict(flat, piece, w (points of the sheet x BONES), miss)."""
    pick = [names.index("Bip01_" + b) for b in BONES]
    order = list(frames)
    M = np.array([poses[p][1][pick] for p in order])
    h = np.array([heavy.get(p, 1.0) for p in order])
    out = {}
    for name, may in MAY.items():
        f = film[name]
        goal = np.array([frames[p][name] for p in order]).astype(float)
        n = goal.shape[1]
        ok = np.tile([b.split("_")[-1] in may for b in BONES], (n, 1))
        if name in ("shirt", "vest", "trousers"):
            side = goal[0][:, 0]
            for k, b in enumerate(BONES):
                if b[:2] in ("L_", "R_"):
                    ok[:, k] &= (side > -0.05) if b[0] == "L" else (side < 0.05)
        links = links_of(n, f["tris"])
        w = first_guess(len(BONES), goal[0], np.array([poses[order[0]][0][k][:3, 3] for k in pick]), ok)
        w = fit(M, goal, w, links, ok, h)
        keep = four(w)
        w = fit(M, goal, simplex(np.where(keep, w, -1e3)), links, ok, h, keep)
        x = rest_of(M, w, goal, h)
        miss = np.linalg.norm(bent(M, w, x) - goal, axis=2)
        print(name, "misses the real cloth by mm (mean, 95 %):", ", ".join(f"{p} {m.mean() * 1000:.0f} {np.percentile(m, 95) * 1000:.0f}" for p, m in zip(order, miss)), flush=True)
        weld = f["weld"]
        out[name] = dict(flat=f["flat"], piece=f["piece"], w=w[weld], miss=miss)
    return out


def carry(sheet, flat, piece):
    """The weights of the coarse sheet on points of the fine one, by their place in the pattern."""
    w = np.zeros((len(flat), sheet["w"].shape[1]))
    for k in np.unique(piece):
        a, b = sheet["piece"] == k, piece == k
        d, i = cKDTree(sheet["flat"][a]).query(flat[b], k=6)
        q = 1 / (d + 1e-4) ** 2
        w[b] = (sheet["w"][a][i] * (q / q.sum(1, keepdims=True))[..., None]).sum(1)
    return w
