"""Jan's blue canvas backpack with bottle and rope, measured from its pictures and hung on him as he stands."""

import numpy as np
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

from wear import Piece, Sheet, Surface, bend, block, curve, facing, patch, ribbon, solid, tube, turned, unbend

# half of the outline seen from behind: side, height
HALF = np.array([[0.0, 0.0], [0.10, 0.001], [0.143, 0.011], [0.162, 0.045], [0.168, 0.14], [0.167, 0.25], [0.161, 0.34], [0.150, 0.405], [0.133, 0.448], [0.100, 0.484], [0.052, 0.508], [0.0, 0.514]])
TALL, LOW = 0.514, 0.848
N = 96


def soft(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def crumple(p, much, size=14.0, seed=0.0):
    return np.array([noise.noise(Vector((x * size, y * size, z * size * 1.7 + seed))) + 0.5 * noise.noise(Vector((x * size * 2.3, y * size * 2.3, z * size * 3 + seed))) for x, y, z in p]) * much


def depth(z):
    return np.interp(z, [0, 0.05, 0.30, 0.40, 0.46, 0.514], [0.165, 0.172, 0.172, 0.160, 0.135, 0.095])


def bag(names):
    whole = np.r_[HALF, (HALF * [-1, 1])[1:-1][::-1]]
    o = curve(np.c_[whole[:, 0], np.zeros(len(whole)), whole[:, 1]], N, True)[:, [0, 2]]
    mid = np.array([0, 0.24])
    rows = [(r, 0.0, 0) for r in (0.12, 0.35, 0.6, 0.82, 0.93)] + [(0.975, 0.004, 0), (0.995, 0.012, 0)] + [(1.0, 0.0, t) for t in np.linspace(0.12, 0.86, 9)] + [(0.99, -0.012, 1), (0.965, -0.004, 1), (0.91, 0.003, 1), (0.8, 0.009, 1), (0.6, 0.014, 1), (0.35, 0.016, 1), (0.12, 0.017, 1)]
    p, uv = [], []
    for r, add, t in rows:
        q = mid + (o - mid) * r
        d = depth(o[:, 1] * 0.5 + q[:, 1] * 0.5)
        y = d * t + add
        p.append(np.c_[q[:, 0], y, q[:, 1]])
        uv.append(np.c_[np.arange(N) / N, np.full(N, t)])
    p = np.concatenate(p)
    m = len(rows)
    faces = [[i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j] for i in range(m - 1) for j in range(N)]
    for i, turn in ((0, -1), (m - 1, 1)):
        faces += [[i * N + j, i * N + j + 1, i * N + N - 2 - j, i * N + N - 1 - j][::turn] for j in range(N // 2 - 1)]
    b = Piece("bag", p, faces, np.zeros((len(p), len(names))), names)
    n = b.normals()
    if n[N * 10 + 20] @ (p[N * 10 + 20] - [0, 0.08, 0.24]) < 0:
        b.faces = [f[::-1] for f in faces]
        n = -n
    b.points = p + n * (crumple(p, 0.0035) * soft(p[:, 1] / 0.05))[:, None]
    uv = np.concatenate(uv)
    b.uv = [np.c_[b.points[f][:, 0] + b.points[f][:, 1], b.points[f][:, 2]] for f in b.faces]
    b.round, b.deep = uv[:, 0], uv[:, 1]
    return b


def puffed(high, n=2.6, open_top=False):
    """The shape of a stuffed pocket: steep sides, a full middle."""

    def f(u, v):
        a = (1 - np.abs(2 * u - 1) ** (2 * n)) ** (1 / n)
        w = np.where(v < 0.5, 1 - np.abs(2 * v - 1) ** (2 * n), 1 - np.abs(2 * v - 1) ** (6 * n) * (0 if open_top else 1)) ** (1 / n)
        return high * np.nan_to_num(a * w)

    return f


def rope(add, x, y, top, low):
    rng = np.random.default_rng(3)
    waist = top - (top - low) * 0.42
    for i in range(5):
        a = (i - 2) * 0.34 + rng.normal(0, 0.05)
        dx, dy = np.sin(a) * 0.5 + 0.35, np.cos(a)
        w1, w2, h = rng.uniform(0.024, 0.030), rng.uniform(0.030, 0.042), rng.uniform(-0.012, 0.022)
        at = lambda s, z, x_=x: [x_ + dx * s * 0.75, y + dy * s, z]
        loop = curve([at(0, top - abs(i - 2) * 0.004), at(w1, top - 0.030), at(0.011, waist), at(w2, low + 0.055 + h), at(0, low + h), at(-w2, low + 0.055 + h), at(-0.011, waist), at(-w1, top - 0.030)], 44, True)
        add("rope", "rope", tube(loop, 0.0052, 7, True))
    t = np.linspace(0, 2 * np.pi * 5, 90)
    wrap = np.c_[x + 0.012 + np.cos(t) * 0.022, y + np.sin(t) * 0.024, waist - 0.024 + t / t[-1] * 0.050]
    add("rope", "rope", tube(np.r_[wrap, [[x + 0.02, y + 0.02, waist - 0.02], [x + 0.022, y + 0.026, low + 0.05], [x + 0.02, y + 0.028, low - 0.045]]][:93], 0.0052, 7))


def make(suit, pose, jacket):
    names = suit.names
    zero = np.zeros(len(names))
    parts = []
    add = lambda kind, name, made: parts.append((kind, solid(name, made, zero, names)))
    own = lambda kind, piece: parts.append((kind, piece))
    b = bag(names)
    own("canvas", b)
    q, n = b.points, b.normals()
    # the brown bottom
    base = b.cut((0, 0, 0.056), (0, 0, 1))
    base.points += base.normals() * 0.0022
    base.uv = [np.c_[base.points[f][:, 0] + base.points[f][:, 1], base.points[f][:, 2]] for f in base.faces]
    own("base", base)
    F = Sheet(b, q[:, [0, 2]], n[:, 1] > 0.15)
    wide = lambda z: np.interp(z, HALF[3:, 1], HALF[3:, 0])
    lid = patch("lid", F, lambda z: -min(0.146, wide(z) - 0.020), lambda z: min(0.146, wide(z) - 0.020), 0.312, 0.478, 36, 22, 0.003, shape=lambda u, v: 0.030 * (1 - np.abs(2 * u - 1) ** 6) ** 0.4 * (1 - v**2.5) ** 0.7 + 0.004, sink=0.010)
    front = patch("pocket", F, lambda z: -0.128 - 0.004 * np.sin(z * 20), lambda z: 0.128 + 0.004 * np.sin(z * 20), 0.030, 0.262, 40, 30, 0.003, shape=puffed(0.052), sink=0.010)
    for k, (c, m, d) in enumerate(((lid, 0.0045, 0.0), (front, 0.0075, 5.0))):
        near_zip = 1 - 0.8 * soft(1.5 - np.abs(c.points[:, 2] - 0.226) / 0.02) * (c is front)
        c.points += np.array([0, 1.0, 0]) * (crumple(c.points, m, 11, d) * near_zip * soft((c.points[:, 1] - 0.165) / 0.03))[:, None]
        own("canvas", c)
    L, P = Surface(lid), Surface(front)
    own("cream", patch("name", L, lambda z: -0.0505, lambda z: 0.0545, 0.3535, 0.4105, 12, 8, 0.0016, sink=0.002))
    own("base", patch("mend", P, lambda z: -0.057, lambda z: 0.022, 0.081, 0.125, 12, 8, 0.0014, sink=0.002))
    own("zip", patch("zip", P, lambda z: -0.101, lambda z: 0.101, 0.214, 0.226, 40, 5, 0.0024, sink=0.002))
    own("canvas", patch("lip", P, lambda z: -0.106, lambda z: 0.106, 0.227, 0.241, 40, 5, 0.0052, sink=0.004))
    # the big zip over the top, on the side wall
    turn = np.where(b.round < 0.02, b.round + 1, b.round)
    W = Sheet(b, np.c_[turn * 9, b.deep], (b.deep > 0.05) & (b.deep < 0.95))
    inside = np.abs(turn - 0.5)
    ends = turn[(b.deep > 0.4) & (b.deep < 0.5) & (q[:, 2] > 0.30)]
    lo, hi = ends.min() * 9, ends.max() * 9
    own("zip", patch("zip", W, lambda t: lo, lambda t: hi, 0.70, 0.765, 90, 5, 0.0026, sink=0.002))
    own("canvas", patch("piping", W, lambda t: lo, lambda t: hi, 0.775, 0.80, 90, 4, 0.0040, sink=0.003))
    # side pockets; his right one holds the bottle
    for s, high in ((-1, 0.066), (1, 0.010)):
        side = Sheet(b, q[:, [1, 2]], (n[:, 0] * s > 0.4) & (q[:, 2] > 0.02) & (q[:, 2] < 0.36))
        c = patch("side", side, lambda z: 0.014, lambda z: 0.158, 0.050, 0.212, 22, 18, 0.003, shape=puffed(high, open_top=True), sink=0.006)
        c.points[:, 0] += s * crumple(c.points, 0.004, 13, 9.0) * soft((np.abs(c.points[:, 0]) - 0.165) / 0.01)
        own("canvas", c)
        own("webbing", patch("rim", Surface(c), lambda z: 0.0145, lambda z: 0.1575, 0.200, 0.2115, 24, 5, 0.0018, sink=0.002))
    foot = np.array([-0.196, 0.086, 0.092])
    steps = [(0.028, 0.0), (0.035, 0.003), (0.0375, 0.010), (0.0378, 0.050), (0.0378, 0.085), (0.0368, 0.092), (0.0378, 0.100), (0.0378, 0.130), (0.0378, 0.158), (0.0355, 0.172), (0.029, 0.184), (0.021, 0.192), (0.0170, 0.197), (0.0165, 0.204)]
    add("steel", "bottle", turned(steps, foot, 32))
    q, a = parts[-1][1], np.tile(np.linspace(0, 2 * np.pi, 32, endpoint=False), len(steps))
    dent = crumple(q.points, 1.0, 40, 2.0)
    q.points[:, :2] -= np.c_[np.cos(a), np.sin(a)] * (np.maximum(dent - 0.15, 0) * 0.005)[:, None]
    mirror = 0.50 + 0.26 * np.cos(3 * a + 0.6) + 0.16 * np.cos(5 * a + 1.9) + 0.30 * dent  # the land around him, as brushed metal shows it
    q.colour = np.clip(np.repeat(mirror[:, None], 3, 1), 0.14, 1.0)
    add("plastic", "cap", turned([(0.0190, 0.200), (0.0196, 0.203), (0.0196, 0.219), (0.0180, 0.224), (0.010, 0.226)], foot, 20))
    ring = [foot + [0, np.cos(t) * 0.014, 0.235 + np.sin(t) * 0.014] for t in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
    add("plastic", "cap", tube(ring, 0.0045, 8, True))
    # everything in front, for straps that lie on top
    outer = [x for k, x in parts if k in ("canvas", "base", "cream")]
    k, V, G = 0, [], []
    for x in outer:
        V.append(x.points)
        G += [[i + k for i in f] for f in x.faces]
        k += len(x.points)
    tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), G)

    def lie(x, z):
        hit = tree.ray_cast(Vector((x, 0.6, z)), Vector((0, -1, 0)))[0]
        return np.array(hit[:]) if hit else np.array([x, 0.12, z])

    for s in (-1, 1):
        zs = np.linspace(0.352, 0.058, 34)
        line = np.array([lie(s * 0.104, z) for z in zs])
        for _ in range(5):  # tight webbing bridges the hollows
            y = line[:, 1].copy()
            y[1:-1] = np.maximum(y[1:-1], (y[2:] + y[:-2]) / 2)
            line[:, 1] = y
        line[1:-1, 1] = line[1:-1, 1] * 0.5 + (line[2:, 1] + line[:-2, 1]) * 0.25
        line[:, 1] += 0.0022
        nn = np.gradient(line, axis=0)
        nn = np.c_[np.zeros(34), -nn[:, 2], nn[:, 1]]
        add("webbing", "strap", ribbon(line, nn, 0.026, 0.0028))
        i = 6
        t = (line[i + 1] - line[i - 1]) / np.linalg.norm(line[i + 1] - line[i - 1])
        out = np.cross([1.0, 0, 0], t)
        frame = np.array([[1.0, 0, 0], t, out if out[1] > 0 else -out])
        c = line[i] + frame[2] * 0.005
        add("plastic", "buckle", block(c, (0.036, 0.046, 0.010), frame, 0.3))
        for e in (-0.012, 0.012):
            add("plastic", "buckle", block(c + frame[1] * 0.004 + frame[0] * e + frame[2] * 0.003, (0.007, 0.034, 0.010), frame, 0.3))
        add("plastic", "buckle", block(c + frame[1] * 0.030, (0.036, 0.009, 0.008), frame, 0.3))
        # loops under the bag
        loop = curve([[s * 0.092, 0.150, 0.006], [s * 0.094, 0.166, -0.010], [s * 0.108, 0.178, -0.040], [s * 0.122, 0.172, -0.012], [s * 0.128, 0.152, 0.006]], 20)
        add("webbing", "loop", ribbon(loop, np.cross(np.gradient(loop, axis=0), [0, 1.0, 0.25]), 0.022, 0.0024))
    handle = curve([[-0.044, 0.012, 0.497], [-0.046, 0.012, 0.520], [-0.034, 0.014, 0.558], [0, 0.016, 0.574], [0.034, 0.014, 0.558], [0.046, 0.012, 0.520], [0.044, 0.012, 0.497]], 28)
    add("webbing", "handle", ribbon(handle, np.cross([0, 1.0, 0], np.gradient(handle, axis=0)), 0.026, 0.0036))
    # his left: strap with buckle, and the rope
    zs = np.linspace(0.010, 0.150, 14)
    line = np.array([[np.array(tree.ray_cast(Vector((0.6, y, 0.300 - y * 0.12)), Vector((-1, 0, 0)))[0][:])[0] + 0.002, y, 0.300 - y * 0.12] for y in zs])
    add("webbing", "strap", ribbon(line, np.tile([1.0, 0, 0], (14, 1)), 0.022, 0.0026))
    add("plastic", "buckle", block(line[9] + [0.005, 0, 0], (0.010, 0.040, 0.028), np.eye(3), 0.3))
    rope(add, 0.190, 0.080, 0.282, 0.055)
    sewn = [(k, x) for k, x in parts if k in ("canvas", "base", "cream")]
    flat = drawn(sewn)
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
    done["flat"] = flat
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


def drawn(sewn):
    """All sewn parts of the bag take their place in one flat picture, before the bag is hung on him."""
    from cloth import unfold

    P, F, k = [], [], 0
    for _, x in sewn:
        P.append(x.points.copy())
        F += [[i + k for i in f] for f in x.faces]
        k += len(x.points)
    P, uv = np.concatenate(P), []
    uv = unfold(P, F, angle=58)
    kind, at = [], 0
    for name, x in sewn:
        x.uv = uv[at : at + len(x.faces)]
        at += len(x.faces)
        kind += [{"canvas": 0, "base": 1, "cream": 2}[name] if x.name != "mend" else 3] * len(x.faces)
    return P, F, uv, np.array(kind)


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
