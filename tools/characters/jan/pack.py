"""Hangs Jan's backpack from bag.py on him as he stands, with a round bottle and shoulder straps that lie on his jacket."""

import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from wear import Piece, Sheet, Surface, bend, block, curve, facing, patch, ribbon, solid, tube, turned, unbend

LOW = 0.925  # height of its lower edge


def make(suit, pose, jacket, bag):
    names = suit.names
    zero = np.zeros(len(names))
    b = np.load(bag)
    whole = Piece("bag", b["P"], b["F"].tolist(), np.zeros((len(b["P"]), len(names))), names)
    whole.uv = b["uv"]
    bottle = solid("bottle", (b["bottle"], b["sides"].tolist(), b["bottle"][:, :2]), zero, names)
    bottle.colour = b["steel"]
    foot = b["bottle"][:, :2].mean(0)
    top = b["bottle"][:, 2].max()
    cap = turned([(0.0190, -0.004), (0.0196, -0.001), (0.0196, 0.015), (0.0180, 0.020), (0.010, 0.022)], [*foot, top], 20)
    ring = [[foot[0], foot[1] + np.cos(t) * 0.014, top + 0.031 + np.sin(t) * 0.014] for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
    parts = [("canvas", whole), ("steel", bottle), ("plastic", solid("cap", cap, zero, names)), ("plastic", solid("cap", tube(ring, 0.0045, 8, True), zero, names))]
    # hang it on his back
    trunk = [x for x in jacket["wool"] if x.name in ("jacket", "band")]
    arm = [i for i, a in enumerate(names) if any(k in a for k in ("Forearm", "Hand", "Finger"))]
    k, V, G, near = 0, [], [], []
    for x in trunk:
        on = x.weights[:, arm].sum(1) < 0.02
        V.append(bend(x.points, x.weights, pose))
        near.append(x.weights)
        G += [[i + k for i in f] for f in x.faces if on[f].all() and V[-1][f, 0].max() < 0.235 and V[-1][f, 0].min() > -0.235]
        k += len(x.points)
    V, near = np.concatenate(V), np.concatenate(near)
    cloth = BVHTree.FromPolygons(V.tolist(), G)
    away = lambda x, z: cloth.ray_cast(Vector((x, 0.6, z)), Vector((0, -1, 0)))[0][1]
    hi, lo = max(away(x, z) for x in (-0.07, 0, 0.07) for z in (1.25, 1.30)), max(away(x, z) for x in (-0.09, 0, 0.09) for z in (0.93, 1.0))
    lean = np.arctan2(lo - hi, 0.32)
    c, s_ = np.cos(lean), np.sin(lean)
    foot = np.array([0, lo + 0.05 * np.tan(lean) - 0.004, LOW])
    place = lambda p: np.c_[p[:, 0], foot[1] + p[:, 1] * c - p[:, 2] * s_ * 1.0, foot[2] + p[:, 2] * c + p[:, 1] * s_]
    spine = np.zeros(len(names))
    spine[names.index("Spine2")] = 0.36  # it turns with the middle of the back, or its lower end stands off when he bends
    spine[names.index("Spine1")] = 0.34
    spine[names.index("Spine")] = 0.30
    done = {}
    for kind, x in parts:
        x.weights = np.repeat(spine[None], len(x.points), 0)
        x.points = unbend(place(x.points), x.weights, pose)
        done.setdefault(kind, []).append(x)
    # shoulder straps, over the jacket
    from scipy.spatial import cKDTree

    look = cKDTree(V)
    calm = near.copy()
    calm[:, [i for i, a in enumerate(names) if any(k in a for k in ("UpperArm", "Forearm", "Hand", "Finger"))]] = 0  # straps do not follow the arms
    calm = np.where(calm.sum(1, keepdims=True) > 0.05, calm / np.maximum(calm.sum(1, keepdims=True), 1e-9), spine)

    def worn(kind, name, made, rings=0, tied=False, free=False):
        d, i = look.query(made[0], 40)
        w = calm[i].mean(1)
        if tied:  # from the buckle on the chest to where it is sewn to the bag, whatever the jacket under it does
            t = (np.arange(len(w)) / len(w))[:, None]
            w = w[: len(w) // rings].mean(0) * (1 - t) + spine * t
        if free:  # hangs from the buckle, the jacket under it only pushes a little
            t = (np.arange(len(w)) / len(w))[:, None] * 0.35
            w = w[: len(w) // rings].mean(0) * (1 - t) + w * t
        if rings:  # a strap bends along its way but does not twist: every ring follows the joints as one
            w = w.reshape(rings, -1, w.shape[1]).mean(1)
            for _ in range(12):
                w[1:-1] = w[1:-1] * 0.4 + (w[2:] + w[:-2]) * 0.3
            w = np.repeat(w, len(made[0]) // rings, 0)
        else:
            w = np.repeat(w.mean(0)[None], len(w), 0)
        x = solid(name, made, w, names)
        x.points = unbend(x.points, w, pose)
        done.setdefault(kind, []).append(x)

    def cast(o, d, off):
        hit, nn, *_ = cloth.ray_cast(Vector(o + d * 0.5), Vector(-d))
        if hit is None:
            return None
        nn = np.array(nn[:])
        nn = nn if nn @ d > 0 else -nn
        return np.array(hit[:]) + nn * off, nn

    def smooth_line(got, rounds, n):
        P_, N_ = np.array([g[0] for g in got if g]), np.array([g[1] for g in got if g])
        for _ in range(rounds):
            P_[1:-1] = P_[1:-1] * 0.4 + (P_[2:] + P_[:-2]) * 0.3
            N_[1:-1] = N_[1:-1] * 0.4 + (N_[2:] + N_[:-2]) * 0.3
        t = np.linspace(0, 1, len(P_))
        g = np.linspace(0, 1, n)
        at = lambda a: np.stack([np.interp(g, t, a[:, k]) for k in range(3)], 1)
        N2 = at(N_)
        return at(P_), N2 / np.linalg.norm(N2, axis=1, keepdims=True)

    for s in (-1, 1):
        got = []
        for a in np.linspace(-12, 186, 60):
            r = np.radians(a)
            x = s * np.interp(a, [0, 60, 100, 140, 180], [0.066, 0.102, 0.130, 0.150, 0.160])  # well inside the seam of the sleeve, or his shoulder is lost behind it
            got.append(cast(np.array([x, 0.0, 1.27]), np.array([0, np.cos(r), np.sin(r)]), 0.0025))
        line, nn = smooth_line(got, 6, 56)
        worn("strap", "shoulder", ribbon(line, nn, np.interp(np.linspace(0, 1, 56), [0, 0.1, 0.9, 1], [0.056, 0.058, 0.056, 0.040]), 0.010, 16), 56)
        worn("webbing", "shoulder", ribbon(line + nn * 0.0056, nn, 0.026, 0.0024), 56)
        pressed(jacket, line, look, pose, near)
        end, en = line[-1] + nn[-1] * 0.004, nn[-1]
        t = line[-1] - line[-3]
        t /= np.linalg.norm(t)
        frame = np.array([np.cross(t, en), t, en])
        worn("plastic", "buckle", block(end + t * 0.008, (0.036, 0.030, 0.010), frame, 0.3))
        got = [(end, en)]
        for a, z in zip(np.linspace(0, 1, 40), np.linspace(1.225, 0.925, 40)):
            r = np.radians(-62 + 122 * a)  # from the chest round under the arm to the back
            got.append(cast(np.array([s * 0.05, 0.01, z]), np.array([s * np.cos(r), np.sin(r), 0]), 0.0022))
        got = [g for g in got if g]
        for _ in range(120):  # pulled tight like a string that may lie on the jacket but not go into it
            q = np.array([g[0] for g in got])
            q[1:-1] = q[1:-1] * 0.2 + (q[2:] + q[:-2]) * 0.4
            for k in range(1, len(q) - 1):
                d = np.array([q[k, 0] - s * 0.05, q[k, 1] - 0.01, 0])
                far = np.linalg.norm(d)
                hit = cast(np.array([s * 0.05, 0.01, q[k, 2]]), d / far, 0.0022)
                free = hit is None or far > np.linalg.norm(hit[0][:2] - [s * 0.05, 0.01])
                got[k] = (q[k], got[k][1] if hit is None else hit[1]) if free else hit
        got.append((got[-1][0] + [0, 0.026, 0], got[-1][1]))  # sewn into the back of the bag
        line, nn = smooth_line(got, 5, 44)
        worn("webbing", "strap", ribbon(line, nn, 0.025, 0.0024), 44, True)
        mid = np.array([s * 0.05, 0.01, 0])
        out = (end - mid) * [1, 1, 0]
        out /= np.linalg.norm(out)
        got = [(end, en)] + [cast(mid + [0, 0, end[2] - 0.02 - 0.085 * a], out, 0.0030 + 0.0095 * min(1, max(0, 4 * a - 0.4))) for a in np.linspace(0, 1, 16)]  # over the pocket
        line, nn = smooth_line(got, 3, 24)
        worn("webbing", "end", ribbon(line, nn, 0.025, 0.0024), 24, free=True)
    over_straps(jacket, [x for k in ("strap", "webbing") for x in done[k] if x.name == "shoulder"], look, cloth, pose)
    return done


def pressed(jacket, line, look, pose, near):
    """The strap sinks a little into the wool."""
    from scipy.spatial import cKDTree

    tree = cKDTree(line)
    for x in jacket["wool"]:
        if x.name not in ("jacket", "yoke", "armhole"):
            continue
        p = bend(x.points, x.weights, pose)
        d = tree.query(p)[0]
        k = np.clip((0.040 - d) / 0.014, 0, 1)
        on = k > 0
        way = p[on] - [0, 0.01, 1.25]
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        p[on] -= way * (0.006 * k * k * (3 - 2 * k))[on, None]
        x.points = np.where(on[:, None], unbend(p, x.weights, pose), x.points)


def over_straps(jacket, straps, look, cloth, pose):
    """The collar lies on top of the shoulder straps."""
    k, V, G = 0, [], []
    for x in straps:
        V.append(bend(x.points, x.weights, pose))
        G += [[i + k for i in f] for f in x.faces]
        k += len(x.points)
    tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), G)
    from scipy.spatial import cKDTree

    for c in jacket["wool"]:
        if c.name != "collar":
            continue
        p = bend(c.points, c.weights, pose)
        need, way = np.zeros(len(p)), np.zeros_like(p)
        row = np.arange(len(p)) % (61 * 13) // 61  # the first six rows stand at the neck
        for i, q in enumerate(p):
            n = np.array(cloth.find_nearest(Vector(q))[1])
            n = n if n @ (q - [0, 0.01, 1.25]) > 0 else -n
            way[i] = n
            hit = tree.ray_cast(Vector(q + n * 0.05), Vector(-n), 0.09)[0]
            if hit is not None and row[i] > 3:
                need[i] = max(0.0, (np.array(hit) - q) @ n + 0.0035)
        near = cKDTree(p).query_ball_point(p, 0.016)
        most = np.array([need[j].max() for j in near])
        d = np.array([most[j].mean() for j in near])
        c.points = unbend(p + way * (np.minimum(d, 0.024) * np.clip((row - 3.5) / 2.5, 0, 1))[:, None], c.weights, pose)
