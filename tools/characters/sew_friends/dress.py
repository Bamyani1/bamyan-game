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
from borrow import tool  # noqa: E402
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
from scipy.sparse.csgraph import connected_components, dijkstra  # noqa: E402

chart = connected_components(links, directed=False)[1]
share = lambda v: (np.bincount(chart, v) / np.bincount(chart))[chart]
hand, foot, leg = share(group("Hand", "Finger")) > 0.55, share(group("Foot", "Toe")) > 0.45, share(group("Thigh", "Calf")) > 0.6
hand &= uv[:, 1] > 0.8
ring = hand & (uv[:, 1] < 0.8305) & (uv[:, 1] > 0.8)  # the end of the arm in the sleeve is painted dark: it gets the skin of the wrist
ring = ring & (share(ring * 1.0) > 0.99)
if ring.any():
    whole = hand & ~ring
    uv = uv.copy()
    uv[ring] = uv[whole][cKDTree(pos[whole]).query(pos[ring])[1]]


middle = {q: np.array(T["at"][T["joints"].index("Bip01_" + q)]) for q in ("L_Hand", "R_Hand", "L_Forearm", "R_Forearm")}
for S in "LR":  # and it is thin enough for any cuff
    on = ring & ((pos[:, 0] > 0) == (S == "L"))
    d = middle[S + "_Hand"] - middle[S + "_Forearm"]
    d /= np.linalg.norm(d)
    q = pos[on] - pos[on].mean(0)
    pos[on] -= (q - np.outer(q @ d, d)) * np.clip((0.012 - q @ d) / 0.03, 0, 1)[:, None] * 0.30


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
rest = np.linalg.inv(posed["inv"][:B])
bone = {n: (bones[J.index(n)] @ rest[J.index(n)])[:3, 3] for n in J}


def slim_legs(x, most):
    """Trousers under a long shirt lie close to the leg, so that the shirt, which the game moves round the thighs, never sinks into them."""
    x = x.copy()
    for S, side in (("L", x[:, 0] > 0), ("R", x[:, 0] <= 0)):
        a, b = bone[S + "_Thigh"], bone[S + "_Calf"]
        t = np.clip((x[:, 1] - a[1]) / (b[1] - a[1]), 0, 1.1)[:, None]
        off = (x - (a + (b - a) * t)) * [1, 0, 1]
        r = np.linalg.norm(off, axis=1)
        k = step(0.40, 0.56, x[:, 1]) * step(1.02, 0.90, x[:, 1]) * side
        to = np.where(r > most * 0.7, most * (0.7 + 0.3 * np.tanh((r / most - 0.7) / 0.6)), r)
        x -= off * ((1 - to / np.maximum(r, 1e-6)) * k)[:, None]
    return x


def surface(points, tris):
    used, t = np.unique(tris, return_inverse=True)
    t = t.reshape(-1, 3)
    x = points[used]
    return cKDTree(x), x, cloth.normals(x, t)


SHOES = surface(posed["at"], posed["tris"][foot[posed["tris"]].all(1)])


skins = next(v for k, v in read(dump).items() if k.endswith("_head"))
NECK = skins["at"][np.unique(skins["tris"][(skins["at"][skins["tris"]][:, :, 1] < 1.56).all(1)])]


def round_neck(x):
    """The collar stands round the neck of his own head, 5 mm away from it at least."""
    on = np.flatnonzero((x[:, 1] > 1.42) & (np.hypot(x[:, 0], x[:, 2]) < 0.14))
    middle = NECK[NECK[:, 1] < 1.52].mean(0) * [1, 0, 1]
    polar = lambda p: (np.arctan2(p[:, 0] - middle[0], p[:, 2] - middle[2]), np.hypot(p[:, 0] - middle[0], p[:, 2] - middle[2]))
    (a, r), (b, s) = polar(x[on]), polar(NECK)
    turn = np.abs((a[:, None] - b + np.pi) % (2 * np.pi) - np.pi)
    near = (turn < 0.22) & (np.abs(x[on, 1][:, None] - NECK[:, 1]) < 0.014)
    push = np.maximum(np.where(near, s, 0).max(1) + 0.005 - r, 0)
    push[push > np.where(x[on, 1] > 1.465, 0.028, 0.016)] = 0  # the skin under the shirt widens to the shoulders, and stays hidden
    far, by = cKDTree(x[on]).query(x[on], k=24)
    k = np.exp(-((far / 0.012) ** 2))
    push = np.maximum((push[by] * k).sum(1) / k.sum(1), 0.8 * push) * step(1.42, 1.44, x[on, 1])
    x = x.copy()
    x[on, 0] += np.sin(a) * push
    x[on, 2] += np.cos(a) * push
    print("collar pushed out by up to", (push.max() * 1000).round(1), "mm")
    return x


def clear(x, on, solid, gap):
    """Cloth that sinks into a shoe comes out of it again, and takes the cloth beside it along."""
    tree, at, n = solid
    x = x.copy()
    on = np.flatnonzero(on)
    for _ in range(4):
        d, i = tree.query(x[on], k=4)
        deep = ((x[on][:, None] - at[i]) * n[i]).sum(2).mean(1)
        m = n[i].mean(1)
        m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-6)
        push = m * (np.clip(gap - deep, 0, 0.012) * (d[:, 0] < 0.04))[:, None]
        far, by = cKDTree(x[on]).query(x[on], k=min(24, len(on)))
        k = np.exp(-((far / 0.010) ** 2))
        x[on] += (push[by] * k[:, :, None]).sum(1) / k.sum(1)[:, None]
    return x


def to_wrist(x, arm):
    """The hand of the file does not sit in the middle of the bone round which the cuff was sewn: the end of the sleeve goes over to it, and becomes wide enough."""
    x = x.copy()
    for S, side in (("L", 1), ("R", -1)):
        mine = arm & (x[:, 0] * side > 0)
        start = bone[S + "_Hand"]
        d = start - bone[S + "_Forearm"]
        d /= np.linalg.norm(d)
        h = posed["at"][hand & (posed["at"][:, 0] * side > 0)] - start
        near = h[np.abs(h @ d) < 0.015]
        near = near - near.mean(0)
        u = np.linalg.svd(near - np.outer(near @ d, d))[2][:2]
        cuts = np.arange(-0.12, 0.10, 0.005)

        def oval(p, first, last):
            """Middle and half size of what lies at every cut."""
            t = p @ d
            use = [v for v in cuts if first <= v <= last and (np.abs(t - v) < 0.007).sum() > 3]
            lo, hi = (np.array([[f(p[np.abs(t - v) < 0.007] @ k) for k in u] for v in use]) for f in (np.min, np.max))
            return lambda q, of: np.stack([np.interp(q, use, of(lo, hi)[:, k]) for k in (0, 1)], 1)

        middle, half = lambda lo, hi: (lo + hi) / 2, lambda lo, hi: (hi - lo) / 2
        t = (x - start) @ d
        slid = min(getattr(M, "CUFF_END", 1) - np.percentile(t[mine], 99.5), 0)  # a cuff that slid over the hand goes back to the wrist
        print(S, "cuff pushed up by", round(-slid * 1000), "mm")
        x += np.outer(slid * step(-0.20, -0.04, t) * mine, d)
        t = (x - start) @ d
        his, sleeve = oval(h, 0.0, 0.045), oval(x[mine] - start, -0.12, 0.10)
        x += ((his(t, middle) - sleeve(t, middle)) * (step(-0.11, -0.02, t) * mine)[:, None]) @ u
        off = (x - start) @ u.T - his(t, middle)
        r = np.linalg.norm(off / (his(t, half) + 0.005), ord=getattr(M, "WRIST", 2), axis=1)  # 2 is an oval, more is squarer
        more = np.maximum(1 / np.maximum(r, 0.2) - 1, 0) * step(-0.07, -0.015, t) * mine
        x += (off * more[:, None]) @ u
    return x


def armhole(x, tris, w, arm):
    """Below the shoulder the seam of the sleeve parts arm and trunk. A wide side that hangs beside the arm is near to it, but does not lift with it."""
    e = np.r_[tris[:, :2], tris[:, 1:], tris[:, [2, 0]]]
    long = np.linalg.norm(x[e[:, 0]] - x[e[:, 1]], axis=1) + 1e-6
    seam = np.unique(e[arm[e[:, 0]] != arm[e[:, 1]]])
    far = dijkstra(coo_matrix((long, (e[:, 0], e[:, 1])), shape=(len(x), len(x))).tocsr(), directed=False, indices=seam, min_only=True)
    goal = 0.5 + 0.5 * np.tanh(np.where(arm, far, -far) / 0.03)
    low = step(bone["L_UpperArm"][1] + 0.02, bone["L_UpperArm"][1] - 0.05, x[:, 1])
    of = [i for i, n in enumerate(J) if any(k in n for k in ("UpperArm", "Forearm", "Hand"))]
    rest_ = [i for i in range(B) if i not in of]
    out = w.copy()
    a = w[:, of].sum(1)
    want = a * (1 - low) + goal * low
    out[:, of] *= (want / np.maximum(a, 1e-3))[:, None]
    out[:, rest_] *= ((1 - want) / np.maximum(1 - a, 1e-3))[:, None]
    for S, side in (("L", x[:, 0] > 0), ("R", x[:, 0] <= 0)):
        out[:, J.index(S + "_UpperArm")] += np.maximum(0, want - out[:, of].sum(1)) * side
    out[:, J.index("Spine2")] += np.maximum(0, 1 - out.sum(1))
    return out


names = [str(q) for q in P["names"]]
nearest, shifted = {}, {}
for g in names:
    x, tris, of, pieces = P[g + "_x"], P[g + "_tris"], P[g + "_of"], [str(q) for q in P[g + "_pieces"]]
    piece = np.array(pieces)[of]
    sleeves = np.array([q.startswith(("sleeve", "cuff")) for q in piece])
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
            # a wide sleeve bends across the elbow, whatever part of the arm it happens to hang beside
            e, a, h = bone[S + "_Forearm"], bone[S + "_UpperArm"], bone[S + "_Hand"]
            across = (e - a) / np.linalg.norm(e - a) + (h - e) / np.linalg.norm(h - e)
            below = step(-0.065, 0.065, (x - e) @ across / np.linalg.norm(across))
            both = w[:, J.index(S + "_UpperArm")] + w[:, J.index(S + "_Forearm")]
            for f, part in ((S + "_UpperArm", 1 - below), (S + "_Forearm", below)):
                w[:, J.index(f)] = np.where(arm, both * part, w[:, J.index(f)])
            # and the cuff goes along with the hand, which would come through it when the wrist bends
            t = (x - h) @ (h - e) / np.linalg.norm(h - e)
            move(w, S + "_Forearm", S + "_Hand", 0.9 * arm * step(-0.045, 0.005, t))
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
    if g == "shirt":
        w = armhole(x, tris, w, sleeves)
    trust = np.exp(-((d[:, 0] / 0.025) ** 2)) * 0.12 + 0.002
    if g == "shirt":
        for S in "LR":
            t = (x - bone[S + "_Hand"]) @ (bone[S + "_Hand"] - bone[S + "_Forearm"]) / np.linalg.norm(bone[S + "_Hand"] - bone[S + "_Forearm"])
            trust = np.maximum(trust, 0.3 * sleeves * (np.sign(x[:, 0]) == (1 if S == "L" else -1)) * step(-0.06, -0.03, t))
    w = smooth_weights(x, tris, w, trust, 80)
    if g == "shirt":
        moved = to_wrist(x, sleeves) if getattr(M, "FREE_NECK", False) else round_neck(to_wrist(x, sleeves))
    elif g == "trousers" and M.OWN_SHOES:
        moved = clear(x, x[:, 1] < 0.2, SHOES, 0.009)
    else:
        moved = x
    shifted[g] = moved - x
    nearest[g] = moved, tris, w
def at_slits(x, tris, w):
    """The game parts the hanging strips at the sides 5 mm before the middle of the body: there the slits have to be, or a piece of
    the front goes with the back. How far each point moves to the front, along the side."""
    names_ = [str(q) for q in P["shirt_pieces"]]
    front = np.array([names_[q].startswith("front") for q in P["shirt_of"]])
    back = np.array([names_[q].startswith("back") for q in P["shirt_of"]])
    m = np.einsum("vk,vkij->vij", w, np.broadcast_to(bones, (len(w), B, 4, 4)))
    i = np.linalg.inv(m)
    z = (np.einsum("vij,vj->vi", i[:, :3, :3], x) + i[:, :3, 3])[:, 2] * 0.864 / T["at"][T["joints"].index("Bip01_Pelvis")][1]
    out, y = np.zeros(len(x)), x[:, 1]
    for S in (1, -1):
        for on, sign, goal in ((front, 1, 0.014), (back, -1, -0.004)):
            on = on & (x[:, 0] * S > 0.06) & (y < 0.95)
            rows = np.arange(y[on].min(), 0.96, 0.02)
            edge = [(z[on & (np.abs(y - r) < 0.015)] * sign).min() * sign for r in rows]  # the side seam, and below it the edge of the slit
            far = np.interp(y[on], rows, edge)
            need = (goal - far) if sign > 0 else np.minimum(goal, np.interp(y[on], rows, edge) + 0.05) - far
            print("slit", S, sign, np.round(edge[:: len(edge) // 5], 3))
            out[on] = need * step(0.12, 0.0, np.abs(z[on] - far)) * step(0.93, 0.79, y[on])
    share = smooth_weights(x, tris, np.c_[out, 1 - out], np.full(len(x), 0.3), 4)[:, 0] if (out >= 0).all() else out
    return np.c_[np.zeros(len(x)), np.zeros(len(x)), share]


if getattr(M, "SLITS", False):
    x, tris, w = nearest["shirt"]
    along = at_slits(x, tris, w)
    shifted["shirt"] = shifted["shirt"] + along
    nearest["shirt"] = x + along, tris, w
if "vest" in names and "shirt" in names:
    # What lies under the waistcoat goes with it, or the shirt is dragged out through the armhole.
    (x, tris, w), (vx, vt, vw) = nearest["shirt"], nearest["vest"]
    d, i = cKDTree(vx).query(x)
    rim = cKDTree(vx[M.rim(vx, vt)]).query(x)[0]
    arm = np.array([str(P["shirt_pieces"][q]).startswith(("sleeve", "cuff")) for q in P["shirt_of"]])
    vn = cloth.normals(vx, vt)[i]
    out_ = ((x - vx[i]) * vn).sum(1)
    beside = np.linalg.norm(x - vx[i] - out_[:, None] * vn, axis=1)
    back = np.clip(out_ + 0.007, 0, 0.02) * step(0.012, 0.004, beside) * ~arm * (np.abs(out_) < 0.025) * step(1.40, 1.36, x[:, 1])
    back = smooth_weights(x, tris, np.c_[back, 1 - back], np.full(len(x), 0.3), 6)[:, 0]
    x = x - vn * back[:, None]
    shifted["shirt"] = shifted["shirt"] - vn * back[:, None]
    under = out_ < 0.002
    k = np.where(arm, 0, np.where(under, step(0.05, 0.025, d), step(0.03, 0.006, d)))
    k = smooth_weights(x, tris, np.c_[k, 1 - k], np.full(len(x), 0.05), 40)[:, 0] * step(0.0, 0.03, np.where(arm, 0, 1) * 1.0 + 0)
    nearest["shirt"] = x, tris, w * (1 - k[:, None]) + vw[i] * k[:, None]


# An arm that hangs crushes the cloth of the armpit, and a crushed shape opens when he lifts it. There the shape comes from the
# start of the sewing, with the arms at 44 degrees; the bones fold it when the arm hangs.
opened, spread = (), None
film = np.load(f"{who}_sew/shirt_open.npz")["film"]
if "shirt" in nearest:
    x, tris, w = nearest["shirt"]
    arm = np.array([str(P["shirt_pieces"][q]).startswith(("sleeve", "cuff")) for q in P["shirt_of"]])
    e = np.r_[tris[:, :2], tris[:, 1:], tris[:, [2, 0]]]
    seam = np.unique(e[arm[e[:, 0]] != arm[e[:, 1]]])
    seam = seam[film[0][seam, 1] < bone["L_UpperArm"][1] - 0.03]
    long = np.linalg.norm(film[0][e[:, 0]] - film[0][e[:, 1]], axis=1) + 1e-6
    far = dijkstra(coo_matrix((long, (e[:, 0], e[:, 1])), shape=(len(x), len(x))).tocsr(), directed=False, indices=seam, min_only=True)
    share_ = step(0.17, 0.06, far)
    if "vest" in names:
        share_ = share_ * (1 - k)
    wide_x = film[0].astype(float)
    m = coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(x), len(x))).tocsr()
    m.data[:] = 1
    m = diags(1 / np.asarray(m.sum(1)).ravel()) @ m
    for _ in range(M.ARMPIT):  # small creases there would turn inside out when the arm moves
        wide_x += (m @ wide_x - wide_x) * 0.6 * step(0.13, 0.05, far)[:, None]
    opened = wide_x, share_
    z = np.load(f"{who}_pose.npz")
    first = next(tool("body")[0].places(list(z["names"]), z["parent"], z["bind"], z["pose"])) @ z["bind"]
    assert [str(v).replace("Bip01_", "") for v in z["names"]][:B] == J
    spread = np.array([first[i] @ np.linalg.inv(z["pose"][i]) @ bones[i] for i in range(B)])


U = T["at"][T["joints"].index("Bip01_Pelvis")][1] / 0.864
middle_z = T["at"][T["joints"].index("Bip01_Pelvis")][2]
p_height = lambda p: (p[:, 1] - np.array(T["M"])[13]) / np.array(T["M"])[5]


def own_strip(si, sw, slit, low):
    """Below the slit the front hangs on the strips of the front and the back on those of the back (hang.ts)."""
    si = si.copy()
    for k in (0, 1):  # the game puts them behind the bones of the file, two to a strip
        for a, b in ((3, 4), (0, 7)):
            f, r = B + a * 2 + k, B + b * 2 + k
            si[(slit > 0)[:, None] & low[:, None] & (si == r)] = f
            si[(slit < 0)[:, None] & low[:, None] & (si == f)] = r
    return si, sw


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
        x[on] += shifted[g][P[g + "_weld"][at[on]]]
    if hasattr(M, "INSIDE") and "trousers" in names:
        x = np.where((G == names.index("trousers"))[:, None], slim_legs(x, M.INSIDE), x)
    si, sw = four(w)
    mats, use = bones, (si, sw)
    seen = next((v for k, v in later.items() if k == name), None)
    if seen is not None:
        mats, use = seen["bones"], (seen["si"][: len(x)], seen["sw"][: len(x)])
    slit = np.zeros(len(x), int)
    if getattr(M, "SLITS", False) and "shirt" in names:
        of = np.array([{"front": 1, "back": -1}.get(str(v), 0) for v in P["shirt_pieces"]])[P["shirt_of"]]
        on = G == names.index("shirt")
        slit[on] = of[P["shirt_weld"][at[on]]]
        slit[(np.abs(x[:, 0]) < 0.06) | (np.abs(x[:, 2] - middle_z) > 0.13)] = 0
        if seen is not None:
            use = own_strip(*use, slit, x[:, 1] < 0.77)
    p, q = at_rest(x, nrm, *use, mats)
    size, move_ = np.array(T["M"])[10], np.array(T["M"])[14]
    side_, low_ = 0.005 * U, step(0.82, 0.78, p_height(p) / U)
    z = (p[:, 2] - move_) / size
    z = np.where(slit > 0, np.maximum(z, side_ + 0.004), np.where(slit < 0, np.minimum(z, side_ - 0.004), z)) * low_ + z * (1 - low_)
    p[:, 2] = z * size + move_
    if "shirt" in names and "shirt" in nearest and (G == names.index("shirt")).any() and len(opened):
        on = G == names.index("shirt")
        v = P["shirt_weld"][at[on]]
        (space, tris, _), (wide_x, share_) = nearest["shirt"], opened
        na, nb = cloth.normals(space, tris)[v], cloth.normals(wide_x, tris)[v]
        off = ((x[on] - space[v]) * na).sum(1, keepdims=True)
        p2, q2 = at_rest(wide_x[v] + nb * off, nb * np.sign((nrm[on] * na).sum(1, keepdims=True) + 1e-9), si[on], sw[on], spread)
        k = share_[v][:, None]
        p[on] = p[on] * (1 - k) + p2 * k
        q[on] = q[on] * (1 - k) + q2 * k
        q[on] /= np.linalg.norm(q[on], axis=1, keepdims=True)
    added = []
    for of, g, piece, edge, high in getattr(M, "sewn_on", lambda d: [])(sys.modules[__name__]):
        if of != sheet:
            continue
        k = [str(v) for v in P[g + "_pieces"]].index(piece)
        flat, mine = P[g + "_flat"], P[g + "_piece"]
        own = (G == names.index(g)) & (mine[at] == k)
        plan = np.linalg.lstsq(np.c_[flat[at[own]], np.ones(own.sum())], tuv[: len(G)][own], rcond=None)[0]
        tris = P[g + "_corners"]
        tris = tris[mine[tris[:, 0]] == k]
        space, bones_of = nearest[g][0], nearest[g][2]
        edge = np.array(edge)
        spots = np.r_[edge, edge, edge.mean(0)[None] + (edge - edge.mean(0)) * 0.999]
        a, b, c0 = (flat[tris[:, v]] for v in range(3))
        det = (b[:, 0] - a[:, 0]) * (c0[:, 1] - a[:, 1]) - (c0[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
        where, mix = [], []
        for u, v in spots:
            s1 = ((u - a[:, 0]) * (c0[:, 1] - a[:, 1]) - (c0[:, 0] - a[:, 0]) * (v - a[:, 1])) / det
            s2 = ((b[:, 0] - a[:, 0]) * (v - a[:, 1]) - (u - a[:, 0]) * (b[:, 1] - a[:, 1])) / det
            best = np.argmax(np.minimum(np.minimum(s1, s2), 1 - s1 - s2))
            where.append(P[g + "_weld"][tris[best]]), mix.append([1 - s1[best] - s2[best], s1[best], s2[best]])
        where, mix = np.array(where), np.array(mix)
        nn = cloth.normals(space, nearest[g][1])
        up = np.einsum("vk,vkc->vc", mix, nn[where])
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        n1 = len(edge)
        lift = np.repeat([-0.004, high * 0.75, high], n1)
        place = np.einsum("vk,vkc->vc", mix, space[where]) + up * lift[:, None]
        centre = place[2 * n1 :].mean(0)
        away = place[n1 : 2 * n1] - centre
        away -= up[:n1] * (away * up[:n1]).sum(1, keepdims=True)
        away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-9)
        inner_ = place[2 * n1 :] - away * min(0.0012, high * 0.4)
        place = np.r_[place[: 2 * n1], inner_]
        lean = np.r_[away, away * 0.75 + up[:n1] * 0.66, up[:n1]]
        j = np.arange(n1)
        nx = (j + 1) % n1
        t = np.concatenate([np.c_[r * n1 + j, r * n1 + nx, r * n1 + n1 + nx] for r in range(2)] + [np.c_[r * n1 + j, r * n1 + n1 + nx, r * n1 + n1 + j] for r in range(2)])
        cap = np.array([[i, i + 1, n1 - 2 - i] for i in range(n1 // 2 - 1)] + [[i, n1 - 2 - i, n1 - 1 - i] for i in range(n1 // 2 - 1)]) + 2 * n1
        t = np.r_[t, cap]
        face = np.cross(place[t[:, 1]] - place[t[:, 0]], place[t[:, 2]] - place[t[:, 0]])
        turned = (face * lean[t].sum(1)).sum(1) < 0
        t[turned] = t[turned][:, ::-1]
        w_new = np.einsum("vk,vkb->vb", mix, bones_of[where])
        si2, sw2 = four(w_new)
        added.append((place, lean, np.c_[spots, np.ones(len(spots))] @ plan, t, si2, sw2))
    if added:  # they come after the cloth, on the bones of the place they are sewn on
        n0 = len(p)
        for place, lean, u2, t, si2, sw2 in added:
            use2, mats2 = (si2, sw2), bones
            if seen is not None and len(seen["si"]) >= n0 + len(place):
                use2, mats2 = (seen["si"][n0 : n0 + len(place)], seen["sw"][n0 : n0 + len(place)]), mats
            p2, q2 = at_rest(place, lean, *use2, mats2)
            p, q, tuv, tri, si, sw = np.r_[p, p2], np.r_[q, q2], np.r_[tuv, u2], np.r_[tri, t + n0], np.r_[si, si2], np.r_[sw, sw2]
            n0 += len(place)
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
    if sheet == "a":  # for link.py
        parts[-1] |= dict(sleeves=np.flatnonzero((G == names.index("shirt")) & np.isin(P["shirt_piece"][np.minimum(at, len(P["shirt_piece"]) - 1)], [k for k, n in enumerate(P["shirt_pieces"]) if str(n).startswith(("sleeve", "cuff"))])).tolist(), legs=np.flatnonzero(G == names.index("trousers")).tolist(), leg_bones=[i for i, v in enumerate(J) if any(k in v for k in ("Thigh", "Calf", "Foot", "Toe"))])
    print(name, len(p), "points", len(tri), "triangles", p.min(0).round(2), p.max(0).round(2))
json.dump(dict(parts=parts), open(out, "w"))
