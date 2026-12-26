"""python dress.py <who> <folder of finish.py> <today.json of take.mjs> <dump of bench.mjs> <picture folder> <out.json> [second dump]

Gives the sewn clothes their bones, adds hands and shoes of today's body, and writes what ../friends/give.mjs makes a file of.
The cloth was draped on the standing man; here it is taken back to the rest place of his bones, so that he stands in the game exactly as he was draped.
With a second dump (him in the file of the first round) the hanging cloth, which the game puts on bones of its own, is taken back through those."""

import importlib
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "..", "sew")]
import cloth  # noqa: E402
from pose import read  # noqa: E402

who, folder, today, dump, pictures, out, *second = sys.argv[1:]
M = importlib.import_module(who)
SIZE = {"a": 2048, "b": 1024}
STRIP = 256  # of sheet a: hands and shoes

T = json.load(open(today))
J = [n.replace("Bip01_", "") for n in T["joints"]]
B = len(J)
body = next(p for p in T["parts"] if p["name"].endswith("_body"))
posed = next(v for k, v in read(dump).items() if k.endswith("_body"))
bones = posed["bones"][:B]


def numbers(p):
    a = lambda k, n: np.array(p[k]).reshape(-1, n)
    w = np.zeros((len(p["pos"]) // 3, B))
    np.add.at(w, (np.arange(len(w))[:, None], a("si", 4)), a("sw", 4))
    return a("pos", 3), a("nor", 3), a("uv", 2), a("ix", 3), w / w.sum(1, keepdims=True)


pos, nor, uv, ix, W = numbers(body)
group = lambda *names: W[:, [i for i, n in enumerate(J) if any(k in n for k in names)]].sum(1)
n = len(pos)
links = coo_matrix((np.ones(2 * len(ix)), (np.r_[ix[:, 0], ix[:, 1]], np.r_[ix[:, 1], ix[:, 2]])), shape=(n, n))
from scipy.sparse.csgraph import connected_components  # noqa: E402

chart = connected_components(links, directed=False)[1]
share = lambda v: (np.bincount(chart, v) / np.bincount(chart))[chart]
hand, foot, leg = share(group("Hand", "Finger")) > 0.55, share(group("Foot", "Toe")) > 0.45, share(group("Thigh", "Calf")) > 0.6
hand &= uv[:, 1] > 0.8


def smooth_weights(x, tris, w0, trust, times):
    """The weights spread over the cloth, and stay where the body is near."""
    i, j = tris.ravel(), np.roll(tris, 1, 1).ravel()
    m = coo_matrix((np.ones(2 * len(i)), (np.r_[i, j], np.r_[j, i])), shape=(len(x), len(x))).tocsr()
    m.data[:] = 1
    m = diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m
    w = w0.copy()
    for _ in range(times):
        w = trust[:, None] * w0 + (1 - trust[:, None]) * (m @ w)
    return w / w.sum(1, keepdims=True)


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def move(w, a, b, k=1.0):
    """The share k of bone a goes over to bone b."""
    v = w[:, J.index(a)] * k
    w[:, J.index(a)] -= v
    w[:, J.index(b)] += v


P = np.load(folder + "/places.npz", allow_pickle=False)
names = [str(q) for q in P["names"]]
nearest = {}
for g in names:
    x, tris, of, pieces = P[g + "_x"], P[g + "_tris"], P[g + "_of"], [str(q) for q in P[g + "_pieces"]]
    piece = np.array(pieces)[of]
    from_ = np.flatnonzero(leg if g == "trousers" else ~(leg | hand | foot))
    d, i = cKDTree(posed["at"][from_]).query(x, k=6)
    k = np.exp(-((d / (d[:, :1] + 0.01)) ** 2))
    w = np.einsum("vk,vkb->vb", k / k.sum(1, keepdims=True), W[from_[i]])
    for S in "LR":
        move(w, S + "_Hand", S + "_Forearm", 0.75)
        if g == "trousers":
            for f in ("Foot", "Toe0"):
                move(w, f"{S}_{f}", S + "_Calf")
        elif not g.startswith("trousers"):
            for f in ("Thigh", "Calf"):
                move(w, f"{S}_{f}", "Pelvis", np.where(x[:, 1] > 0.8, 1, 0.5) if f == "Thigh" else 1.0)
        arm = np.array([q.startswith(("sleeve", "cuff")) and q[-1] == S for q in piece])
        if g != "trousers":  # the trunk does not belong to a forearm that hangs beside it, nor a sleeve to the hip
            for f in ("Forearm", "Hand"):
                move(w, f"{S}_{f}", "Spine2", ~arm * 1.0)
            other = "R" if S == "L" else "L"
            for f in ("UpperArm", "Forearm", "Hand", "Clavicle"):
                move(w, f"{other}_{f}", f"{S}_{f}", arm * 1.0)
            for f in ("Pelvis", "Spine", "Spine1"):
                move(w, f, f"{S}_Forearm", arm * 1.0)
    if g == "trousers":
        # the legs part softly at the crotch, and what lies left of the middle belongs to the left leg
        for f in ("Thigh", "Calf"):
            both = w[:, J.index("L_" + f)] + w[:, J.index("R_" + f)]
            left = np.where(piece.astype("U2")[:, None] == "", 0, 0)[:, 0] + np.array([q[-1] == "L" for q in piece])
            soft = 0.5 + 0.5 * np.tanh(x[:, 0] / 0.02)
            t = step(0.86, 0.70, x[:, 1])
            l = left * t + soft * (1 - t)
            w[:, J.index("L_" + f)], w[:, J.index("R_" + f)] = both * l, both * (1 - l)
    if g == "vest":
        for S in "LR":
            up = step(1.36, 1.46, x[:, 1])  # only the top of the shoulder goes with the arm
            move(w, S + "_UpperArm", S + "_Clavicle", 1 - 0.25 * up)
            move(w, S + "_Clavicle", "Spine2", 0.65 * (1 - up))
    trust = np.exp(-((d[:, 0] / 0.025) ** 2)) * 0.12 + 0.002
    w = smooth_weights(x, tris, w, trust, 80)
    nearest[g] = x, tris, w
if "vest" in names and "shirt" in names:
    # What lies under the waistcoat goes with it, or the shirt is dragged out through the armhole.
    (x, tris, w), (vx, vt, vw) = nearest["shirt"], nearest["vest"]
    d, i = cKDTree(vx).query(x)
    rim = cKDTree(vx[M.rim(vx, vt)]).query(x)[0]
    arm = np.array([str(P["shirt_pieces"][q]).startswith(("sleeve", "cuff")) for q in P["shirt_of"]])
    under = ((x - vx[i]) * cloth.normals(vx, vt)[i]).sum(1) < 0.002
    k = np.where(arm, 0, np.where(under, step(0.05, 0.025, d), step(0.03, 0.006, d)))
    k = smooth_weights(x, tris, np.c_[k, 1 - k], np.full(len(x), 0.05), 40)[:, 0] * step(0.0, 0.03, np.where(arm, 0, 1) * 1.0 + 0)
    nearest["shirt"] = x, tris, w * (1 - k[:, None]) + vw[i] * k[:, None]


def four(w):
    top = np.argsort(-w, 1)[:, :5]
    v = np.take_along_axis(w, top, 1)
    v = v[:, :4] - v[:, 4:]  # less the fifth, so that nothing jumps where the strongest four change
    v = np.where(v.sum(1, keepdims=True) > 1e-6, v, np.eye(4)[0])
    return top[:, :4], v / v.sum(1, keepdims=True)


def at_rest(x, nrm, si, sw, mats):
    m = np.einsum("vk,vkij->vij", sw, mats[si])
    i = np.linalg.inv(m)
    p = np.einsum("vij,vj->vi", i[:, :3, :3], x) + i[:, :3, 3]
    q = np.einsum("vji,vj->vi", m[:, :3, :3], nrm)
    p = p * np.array(T["M"])[[0, 5, 10]] + np.array(T["M"])[12:15]  # the file keeps its points smaller than metres
    return p, q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9)


later = read(second[0]) if second else {}
parts, stem = [], "c_plain_" + who
for sheet, name in (("a", stem + "_body"), ("b", stem + "_vest_sewn")):
    base = f"{folder}/stand_{sheet}"
    if not os.path.exists(base + ".pos"):
        continue
    f = lambda end, n, t=np.float32: np.fromfile(base + end, t).reshape(-1, n)
    x, nrm, tuv, tri = f(".pos", 3).astype(float), f(".nor", 3), f(".uv", 2), f(".ix", 3, np.uint32).astype(int)
    G, at = P[sheet + "_garment"], P[sheet + "_at"]
    assert len(G) == len(x), (len(G), len(x))
    w = np.zeros((len(x), B))
    for k, g in enumerate(names):
        on = G == k
        w[on] = nearest[g][2][P[g + "_weld"][at[on]]]
    si, sw = four(w)
    mats, use = bones, (si, sw)
    seen = next((v for k, v in later.items() if k == name), None)
    if seen is not None:
        mats, use = seen["bones"], (seen["si"][: len(x)], seen["sw"][: len(x)])
    p, q = at_rest(x, nrm, *use, mats)
    size = SIZE[sheet]
    colour = Image.open(base + "_colour.jpg").convert("RGB")
    normal = Image.open(base + "_normal.jpg").convert("RGB")
    if sheet == "a":
        inner = size - STRIP
        tuv = tuv * inner / size
        c, r = Image.new("RGB", (size, size), (128, 120, 110)), Image.new("RGB", (size, size), (128, 128, 255))
        c.paste(colour.resize((inner, inner), Image.LANCZOS)), r.paste(normal.resize((inner, inner), Image.LANCZOS))
        x_, q_, u_, t_, i_, w_, n0 = [p], [q], [tuv], [tri], [si], [sw], len(p)
        skin = M.limbs(sys.modules[__name__])
        px = 4
        for on, scale, pic, rel, tone, src in skin:
            spos, snor, suv, six, sW, wide = src
            used = np.unique(six[on[six].all(1)])
            lo, hi = suv[used].min(0) * wide - 3, suv[used].max(0) * wide + 3
            box = tuple(int(v) for v in (*np.floor(lo), *np.ceil(hi)))
            to = (int((box[2] - box[0]) * scale), int((box[3] - box[1]) * scale))
            assert to[1] <= STRIP and px + to[0] <= size, (px, to)
            cut = np.asarray(pic.crop(box).resize(to, Image.LANCZOS), float)
            c.paste(Image.fromarray(np.clip(cut * tone, 0, 255).astype(np.uint8)), (px, inner)), r.paste(rel.crop(box).resize(to, Image.LANCZOS), (px, inner))
            new = np.full(len(spos), -1)
            new[used] = np.arange(len(used)) + n0
            a, b = four(sW[used])
            x_.append(spos[used]), q_.append(snor[used]), i_.append(a), w_.append(b)
            u_.append(((suv[used] * wide - box[:2]) * scale + [px, inner]) / size)
            t_.append(new[six[on[six].all(1)]])
            n0 += len(used)
            px += to[0] + 4
        p, q, tuv, tri, si, sw = (np.concatenate(v) for v in (x_, q_, u_, t_, i_, w_))
        colour, normal = c, r
    else:
        colour, normal = (v.resize((size, size), Image.LANCZOS) if v.size[0] != size else v for v in (colour, normal))
    key = f"{pictures}/{name}"
    colour.save(key + "_c.webp", quality=88, method=6)
    normal.save(key + "_n.webp", quality=88, method=6)
    colour.resize((256, 256), Image.BOX).save(key + "_cl.webp", quality=80, method=6)
    flat = lambda v, d=5: np.round(v, d).ravel().tolist()
    parts.append(dict(name=name, like="c_plain_body", c=key + "_c.webp", n=key + "_n.webp", pos=flat(p), nor=flat(q, 4), uv=flat(np.clip(tuv, 0, 1)), si=si.ravel().tolist(), sw=flat(sw), ix=tri.ravel().tolist()))
    print(name, len(p), "points", len(tri), "triangles", p.min(0).round(2), p.max(0).round(2))
json.dump(dict(parts=parts), open(out, "w"))
