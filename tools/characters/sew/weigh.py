"""How the clothes follow his bones, learned from move.py.

learn() gives every point of the fine drape up to four bones and its place in the resting body, so that the simple way in
which the game bends a skin comes as near as possible to where the cloth really went in each pose."""

import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor

import cloth
import move
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

BONES = ["Pelvis", "Spine", "Spine1", "Spine2", "Neck"] + [f"{s}_{b}" for s in "LR" for b in ("Clavicle", "UpperArm", "Forearm", "Hand", "Thigh", "Calf", "Foot")]
MAY = {
    "trousers": ("Pelvis", "Spine", "Thigh", "Calf", "Foot"),
    "shirt": ("Pelvis", "Spine", "Spine1", "Spine2", "Neck", "Clavicle", "UpperArm", "Forearm", "Hand", "Thigh"),
    "vest": ("Pelvis", "Spine", "Spine1", "Spine2", "Clavicle", "UpperArm", "Thigh"),
}
SMOOTH, ROUNDS, STEPS = 0.25, 4, 150
HEAVY = {"free": 4.0, "pickup": 0.3}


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
        size = np.linalg.eigvalsh(Q)[:, -1] + 2 * SMOOTH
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


def learn(names, poses, frames, heavy, film, only):
    """names: of all bones; poses: name -> (places, skin matrices); frames: name -> what move.py wrote.
    Returns garment -> dict(flat, piece, w (points of the sheet x BONES), miss)."""
    pick = [names.index("Bip01_" + b) for b in BONES]
    order = list(frames)
    M = np.array([poses[p][1][pick] for p in order])
    h = np.array([heavy.get(p, 1.0) for p in order])
    out = {}
    for name in only:
        may, f = MAY[name], film[name]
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


def finished(folder, base):
    """What finish.py wrote for one sheet."""
    read = lambda end, kind, k: np.fromfile(f"{folder}/{base}.{end}", kind).reshape(-1, k)
    return dict(pos=read("pos", np.float32, 3).astype(float), nor=read("nor", np.float32, 3).astype(float), uv=read("uv", np.float32, 2), ix=read("ix", np.uint32, 3), of=read("of", np.int32, 2))


def study(poses_file, coarse, moved, out):
    """python weigh.py learn <poses.json> <coarse drape> <folder of move.py> <learned.npz>"""
    names, poses = move.game_bones(poses_file)
    film = {g: np.load(f"{coarse}/{g}.npz") for g in MAY}
    frames = {"free": {g: z["film"][-1] for g, z in film.items()}}
    for f in sorted(os.listdir(moved)):
        frames[f[:-4]] = np.load(f"{moved}/{f}")
    with ProcessPoolExecutor() as pool:
        r = {}
        for q in pool.map(learn, *([v] * len(MAY) for v in (names, poses, {p: dict(f) for p, f in frames.items()}, HEAVY, {g: dict(z) for g, z in film.items()})), [[g] for g in MAY]):
            r |= q
    np.savez(out, **{f"{g}_{k}": v for g, q in r.items() for k, v in q.items()})


def sheet_of(fine, done, g):
    """A drape, with the slits of the shirt sewn shut as finish.py left them."""
    z = dict(np.load(f"{fine}/{g}.npz"))
    if g == "shirt":
        z["weld"] = np.load(f"{done}/shirt_weld.npy")
        z["tris"] = z["weld"][z["corners"]]
    return z


def main(poses_file, old_file, learned_file, fine, done, out):
    """python weigh.py <poses.json> <old.json> <learned.npz> <fine drape> <folder of finish.py> <new.json>"""
    names, poses = move.game_bones(poses_file)
    z = np.load(learned_file)
    learned = {g: {k: z[f"{g}_{k}"] for k in ("flat", "piece", "w")} for g in MAY}
    pick = [names.index("Bip01_" + b) for b in BONES]
    M = poses["free"][1][pick]
    old = json.load(open(old_file))
    body = next(p for p in old["parts"] if p["name"] == "hero_body")
    body = {k: np.array(body[k]).reshape(-1, n) for k, n in (("pos", 3), ("nor", 3), ("si", 4), ("sw", 4))}
    body["pos"] = (body["pos"] - old["M"][12:15]) / old["M"][0]  # in the numbers of the file, as the matrices of poses.mjs want them
    assert old["joints"] == names
    weights, back, at = {}, {}, {}
    for g in MAY:
        z = sheet_of(fine, done, g)
        weights[g], at[g] = carry(learned[g], z["flat"], z["piece"]), z["film"][-1][z["weld"]].astype(float)
    weights["trousers"] = round_leg(weights["trousers"], at["trousers"])
    z = sheet_of(fine, done, "shirt")
    weights["shirt"], back["shirt"] = follow(weights["shirt"], z, weights["vest"], at["vest"], np.load(f"{fine}/vest.npz"))
    back["trousers"] = 1.8 * ease((at["trousers"][:, 1] - 0.38) / 0.12)
    stand = dict(zip(names, poses["free"][0][:, :3, 3]))
    weights["shirt"] = round_arm(weights["shirt"], at["shirt"], z, stand)
    inward = {"trousers": drawn_in(np.load(f"{fine}/trousers.npz")) * 0.018 * ease((at["trousers"][:, 1] - 0.48) / 0.14)[:, None], "shirt": drawn_in(z) * 0.006 * back["shirt"][:, None]}
    z = np.load(f"{fine}/scarf.npz")
    for g, rounds in (("trousers", 20), ("vest", 20), ("shirt", 60)):
        weights[g] = evened(weights[g], sheet_of(fine, done, g), rounds)
    weights["scarf"] = collar(z["film"][-1][z["weld"]])
    parts = []
    for sheet in ("body", "vest", "cowl"):
        q = finished(done, "stand_" + sheet)
        si, sw = np.zeros((len(q["pos"]), 4), int), np.zeros((len(q["pos"]), 4))
        kept = q["of"][:, 0] < 0
        v = q["of"][kept, 1]
        w, low = np.zeros((len(kept), len(BONES))), np.zeros(len(kept))
        for k, g in enumerate(("trousers", "shirt", "vest", "scarf")):
            on = q["of"][:, 0] == k
            w[on] = weights[g][q["of"][on, 1]]
            q["pos"][on] = slimmer(q["pos"][on], w[on], stand, g == "trousers")
            if g in inward:
                q["pos"][on] += inward[g][q["of"][on, 1]]
            if g in back:
                low[on] = back[g][q["of"][on, 1]]
            if on.any():  # what is sewn together stays together
                weld = sheet_of(fine, done, g)["weld"][q["of"][on, 1]]
                n = np.maximum(np.bincount(weld), 1)
                for a in (q["pos"], w):
                    a[on] = np.stack([np.bincount(weld, c) / n for c in a[on].T], 1)[weld]
                low[on] = (np.bincount(weld, low[on]) / n)[weld]
        if sheet == "body":
            low[kept] = 0.6 * ease((body["pos"][v][:, 1] * old["M"][0] + old["M"][13] - 0.045) / 0.02) * np.isin(body["si"][v][:, 0], [names.index(f"Bip01_{s}_{b}") for s in "LR" for b in ("Foot", "Toe0")])
            low[kept] += gloves(body, v, names, poses["free"], old["M"][0])
        top = np.argsort(-w, 1)[:, :4]
        sw = np.take_along_axis(w, top, 1)
        sw = np.round(sw / np.maximum(sw.sum(1, keepdims=True), 1e-9) * 255)
        sw[:, 0] += 255 - sw.sum(1)
        si = np.array(pick)[top]
        S = np.einsum("vk,vkij->vij", sw / 255, M[top])
        pos = np.linalg.solve(S[:, :3, :3] + np.eye(3) * kept[:, None, None], (q["pos"] - S[:, :3, 3])[..., None])[..., 0]
        nor = np.linalg.solve(S[:, :3, :3] + np.eye(3) * kept[:, None, None], q["nor"][..., None])[..., 0]
        pos[kept], nor[kept], si[kept], sw[kept] = body["pos"][v], body["nor"][v], body["si"][v], body["sw"][v] * 255
        nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-9)
        if sheet == "body":
            for S in "LR":
                n = len(pos)
                a, b, c, d, f = ankle(S, names, poses["free"], body, q["uv"], v, np.flatnonzero(kept), old["M"][0])
                pos, nor, si, sw = np.r_[pos, a], np.r_[nor, b], np.r_[si, c], np.r_[sw, d]
                q["uv"], q["ix"], low = np.r_[q["uv"], np.repeat(q["uv"][f[1]][None], len(a), 0)], np.r_[q["ix"], f[0] + n], np.r_[low, np.full(len(a), 1.0)]
        picture = lambda k: os.path.abspath(f"{done}/stand_{sheet}_{k}.webp")
        parts.append(dict(name="hero_" + sheet, pos=pos.ravel().round(6).tolist(), nor=nor.ravel().round(4).tolist(), uv=q["uv"].ravel().round(6).tolist(), si=si.ravel().tolist(), sw=sw.ravel().tolist(), back=low.round(3).tolist(), ix=q["ix"].ravel().tolist(), c=picture("colour"), n=picture("normal")))
    json.dump(dict(parts=parts), open(out, "w"))


def ease(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def gloves(body, v, names, stand, size):
    """How far each point of his hands is inside a fingerless glove: 0.5 is its edge, and 2 cm on either side it is 0 and 1. The game reads it from the depth, which the hands do not need."""
    M = np.linalg.solve(stand[1], stand[0])[:, :3, 3]
    out = np.zeros(len(v))
    for S in "LR":
        j = lambda n: names.index(f"Bip01_{S}_{n}")
        own = [j(n) for n in ("Hand", *(f"Finger{k}{i}" for k in range(5) for i in ("", 1, 2)))]
        most = body["si"][v, body["sw"][v].argmax(1)]
        for k in range(5):
            a, b, c = (M[j(f"Finger{k}{i}")] for i in ("", 1, 2))
            edge = b + (c - b) * (0.35 if k else 0.25)
            far = ((body["pos"][v] - edge) @ ((c - b) / np.linalg.norm(c - b))) * size
            on = np.isin(most, [j(f"Finger{k}{i}") for i in ("", 1, 2)])
            out[on] = np.clip(0.5 - far[on] / 0.04, 0, 1)
        out[most == j("Hand")] = 1
    return out


def ankle(S, names, stand, body, uv, v, kept, size):
    """A sock from the shoe up into the trouser leg: with a lifted heel one looks into the shoe."""
    foot, calf = names.index(f"Bip01_{S}_Foot"), names.index(f"Bip01_{S}_Calf")
    a, b = (np.linalg.solve(stand[1][k], stand[0][k])[:3, 3] for k in (foot, calf))
    up = (b - a) / np.linalg.norm(b - a)
    x = np.cross(up, [0, 0, 1])
    x /= np.linalg.norm(x)
    z = np.cross(x, up)
    t = np.arange(12) / 12 * 2 * np.pi
    out = np.cos(t)[:, None] * x + np.sin(t)[:, None] * z
    pos, sw = [], []
    for h, r in ((-0.05, 0.030), (-0.025, 0.034), (0.0, 0.034), (0.03, 0.033), (0.07, 0.034), (0.14, 0.040)):
        w = np.interp(0.10 + h, *HEEL)
        pos.append(a + up * h / size + (np.cos(t)[:, None] * x + 1.2 * np.sin(t)[:, None] * z) * r / size)
        sw.append(np.tile([round(w * 255), 255 - round(w * 255), 0, 0], (12, 1)))
    ix = [t for k in range(len(pos) - 1) for i in range(12) for p, q, r, s in [(k * 12 + i, k * 12 + (i + 1) % 12, k * 12 + 12 + i, k * 12 + 12 + (i + 1) % 12)] for t in ((p, r, q), (q, r, s))]
    pos, ix = np.concatenate(pos), np.array(ix)
    if ((np.cross(pos[ix[:, 1]] - pos[ix[:, 0]], pos[ix[:, 2]] - pos[ix[:, 0]])) * np.tile(out, (len(ix) // 12 // 2, 1)).repeat(2, 0)).sum() < 0:
        ix = ix[:, ::-1]
    shoe = kept[np.argmin(np.linalg.norm(body["pos"][v] - (a - up * 0.02 / size - z * 0.05 / size), axis=1))]
    return pos, np.tile(out, (len(pos) // 12, 1)), np.tile([foot, calf, 0, 0], (len(pos), 1)), np.concatenate(sw), (ix, shoe)


def evened(w, z, rounds):
    """Neighbours follow nearly the same bones: what jumps from point to point crumples the cloth."""
    links, weld = links_of(len(z["film"][-1]), z["tris"]), z["weld"]
    n = np.maximum(np.bincount(weld), 1)
    w = np.stack([np.bincount(weld, c) / n for c in w.T], 1)
    for _ in range(rounds):
        w = (w + links @ w) / 2
    return w[weld]


HEEL = ([0.075, 0.10, 0.13, 0.17, 0.24], [1, 0.9, 0.5, 0.12, 0])  # how much of the foot, by height


def round_leg(w, x):
    """The hem goes with the ankle in it, or it tears at the heel."""
    out, k = w.copy(), ease((0.30 - x[:, 1]) / 0.12)[:, None]
    for S, side in (("L", 1), ("R", -1)):
        on = np.flatnonzero((x[:, 0] * side > 0) & (x[:, 1] < 0.40))
        mine = np.zeros((len(on), w.shape[1]))
        mine[:, BONES.index(S + "_Foot")] = np.interp(x[on, 1], *HEEL)
        mine[:, BONES.index(S + "_Calf")] = 1 - mine[:, BONES.index(S + "_Foot")]
        out[on] = w[on] * (1 - k[on]) + mine * k[on]
    return out


def round_arm(w, x, shirt, joints):
    """Along the sleeve the cloth all round the arm moves nearly alike: bones that change from point to point fray the elbow."""
    out, piece = w.copy(), np.array(shirt["names"])[shirt["piece"]]
    for S in "LR":
        on = np.flatnonzero(np.isin(piece, ("sleeve" + S, "cuff" + S)))
        a, e, h = (joints[f"Bip01_{S}_{b}"] for b in ("UpperArm", "Forearm", "Hand"))
        u, f = np.linalg.norm(e - a), np.linalg.norm(h - e)
        way = lambda p, q, y: np.clip(((y - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1.3)
        t1, t2 = way(a, e, x[on]), way(e, h, x[on])
        d1 = np.linalg.norm(x[on] - (a + np.minimum(t1, 1)[:, None] * (e - a)), axis=1)
        d2 = np.linalg.norm(x[on] - (e + t2[:, None] * (h - e)), axis=1)
        t = np.where(d1 < d2, np.minimum(t1, 1) * u, u + t2 * f)
        bands = np.arange(0, u + 1.3 * f, 0.02)
        near = np.exp(-(((t[:, None] - bands) / 0.02) ** 2))
        mean = near.T @ w[on] / np.maximum(near.sum(0), 1e-9)[:, None]
        mine = np.stack([np.interp(t, bands, mean[:, b]) for b in range(w.shape[1])], 1)
        body = ~np.isin(piece, ("sleeve" + S, "cuff" + S))
        seam = shirt["film"][-1][np.intersect1d(shirt["weld"][on], shirt["weld"][body])]
        k = 0.85 * ease((cKDTree(seam).query(x[on])[0] - 0.02) / 0.08)[:, None]
        out[on] = w[on] * (1 - k) + mine * k
    return out


# How wide and how deep the clothes stay, by height: all layers alike, so that none comes through another.
TRUNK = ([0.40, 0.75, 0.88, 1.00, 1.10, 1.20, 1.30, 1.40, 1.46], [0.90, 0.88, 0.89, 0.86, 0.88, 0.91, 0.95, 0.96, 1], [0.86, 0.84, 0.83, 0.83, 0.86, 0.89, 0.94, 0.98, 1])
LEG = ([0.08, 0.13, 0.19, 0.32, 0.42, 0.50, 0.60, 0.72, 0.86], [0.92, 1.00, 1.10, 1.02, 0.98, 0.95, 0.94, 0.88, 0.80], [0.98, 1.04, 1.18, 1.18, 1.10, 1.02, 0.96, 0.88, 0.80])
SLEEVE = ([0, 0.06, 0.14, 0.24, 0.30, 0.40, 0.46, 0.52], [1.02, 1.06, 1.08, 1.06, 1.08, 1.16, 1.12, 0.98])


def slimmer(x, w, joints, legs):
    """Takes the clothes in round his trunk and lets the sleeves and trouser legs fall wide, where he stands. w: how each point follows the bones."""
    j = lambda n: joints["Bip01_" + n]
    share = lambda *n: w[:, [BONES.index(b) for b in n]].sum(1)
    line = lambda y, *n: np.stack([np.interp(y, *zip(*sorted((j(b)[1], j(b)[c]) for b in n))) for c in (0, 2)], 1)

    def drawn(mid, table):
        f = np.stack([np.interp(x[:, 1], table[0], t) for t in table[1:]], 1)
        y = x.copy()
        y[:, [0, 2]] = mid + (x[:, [0, 2]] - mid) * f
        return y

    out, left = np.zeros_like(x), np.ones(len(x))
    for S in "LR":
        if legs:
            k = ease(share(S + "_Thigh", S + "_Calf", S + "_Foot") / 0.8)
            out += k[:, None] * drawn(line(x[:, 1], S + "_Thigh", S + "_Calf", S + "_Foot"), LEG)
            left -= k
        a, e, h = j(S + "_UpperArm"), j(S + "_Forearm"), j(S + "_Hand")
        u = np.linalg.norm(e - a)
        t1, t2 = (np.clip(((x - p) @ (q - p)) / ((q - p) @ (q - p)), 0, 1) for p, q in ((a, e), (e, h)))
        p1, p2 = a + t1[:, None] * (e - a), e + t2[:, None] * (h - e)
        fore = np.linalg.norm(x - p2, axis=1) < np.linalg.norm(x - p1, axis=1)
        near, t = np.where(fore[:, None], p2, p1), np.where(fore, u + t2 * np.linalg.norm(h - e), t1 * u)
        k = ease(share(S + "_UpperArm", S + "_Forearm", S + "_Hand") / 0.9)
        out += k[:, None] * (near + (x - near) * np.interp(t, *SLEEVE)[:, None])
        left -= k
    return out + left[:, None] * drawn(line(x[:, 1], "Pelvis", "Spine2", "Neck"), TRUNK)


def drawn_in(z):
    """For every point the way into the cloth, without the small folds."""
    x, tris = z["film"][-1].astype(float), z["tris"]
    links = links_of(len(x), tris)
    for _ in range(40):
        x = (x + links @ x) / 2
    return -cloth.normals(x, tris)[z["weld"]]


def follow(w, shirt, top_w, top_x, vest):
    """What lies under the waistcoat goes with the waistcoat, and stands behind it in the picture. Returns the weights and how far behind, 0 to 1."""
    x, tris = shirt["film"][-1].astype(float), shirt["tris"]
    n = cloth.normals(vest["film"][-1].astype(float), vest["tris"])[vest["weld"]]
    d, i = cKDTree(top_x).query(x, k=8)
    inside = ((x - top_x[i[:, 0]]) * n[i[:, 0]]).sum(1) < 0.004
    links = links_of(len(x), tris)
    under, behind = ease((0.055 - d[:, 0]) / 0.03) * inside, ease((0.07 - d[:, 0]) / 0.03) * inside
    for _ in range(12):
        under, behind = (under + links @ under) / 2, (behind + links @ behind) / 2
    # near the hem of the waistcoat all layers of a fold stand equally far behind, or the inner one is drawn over the outer one
    turn = lambda p: np.arctan2(p[:, 0], p[:, 2])
    sides = np.linspace(-np.pi, np.pi, 25)
    low = np.array([top_x[(turn(top_x) >= a) & (turn(top_x) < b), 1].min() for a, b in zip(sides, sides[1:])])
    over = x[:, 1] - np.interp(turn(x), (sides[1:] + sides[:-1]) / 2, low, period=2 * np.pi)
    arm = np.bincount(shirt["weld"], w[:, [BONES.index(f"{S}_{b}") for S in "LR" for b in ("UpperArm", "Forearm", "Hand")]].sum(1), len(x)) / np.maximum(np.bincount(shirt["weld"], minlength=len(x)), 1)
    near = ease((0.16 - over) / 0.06) * (arm < 0.3)
    behind = behind * (1 - near) + ease((over + 0.005) / 0.03) * near
    q = 1 / (d + 1e-3) ** 2
    theirs = (top_w[i] * (q / q.sum(1, keepdims=True))[..., None]).sum(1)
    weld = shirt["weld"]
    k = under[weld][:, None]
    return w * (1 - k) + theirs[weld] * k, np.clip(behind[weld] * 1.2, 0, 1)


def collar(x):
    """The scarf lies on the chest; only what touches the neck turns with it."""
    w = np.zeros((len(x), len(BONES)))
    neck = np.clip((x[:, 1] - 1.42) / 0.10, 0, 1) * 0.5
    w[:, BONES.index("Neck")], w[:, BONES.index("Spine2")] = neck, 1 - neck
    return w


if __name__ == "__main__":
    study(*sys.argv[2:]) if sys.argv[1] == "learn" else main(*sys.argv[1:])
