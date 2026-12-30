"""Jan's jacket: short, open, grey-brown wool. The cloth hangs over him as he stands and is then taken back to the resting pose."""

import os

import cv2
import numpy as np

import poses
from fall import fall, skin
from shirt import calm
from wear import Piece, Sheet, button, flap, grid, lifted, patch, ribbon, solid, up

HEM, BAND, CUFF = 0.845, 0.055, 0.053
RELIEF, TALL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "jacket_relief.png"), 0.044  # heights of the folds, read off the pictures by cloth.py, and metres from black to white
# the open front, from the look: height, right edge, left edge
OPEN = np.array([[1.46, -0.085, 0.085], [1.41, -0.085, 0.085], [1.35, -0.072, 0.066], [1.276, -0.067, 0.056], [1.04, -0.080, 0.070], [0.84, -0.092, 0.082]])
ARM = ("UpperArm", "Forearm", "Hand", "Finger")
# the cut over height: half width, half depth, middle; and how thick the sleeve is along the arm
TRUNK = np.array([[0.84, 0.196, 0.128, 0.010], [0.90, 0.197, 0.130, 0.010], [1.00, 0.194, 0.128, 0.006], [1.10, 0.192, 0.128, 0.004], [1.20, 0.192, 0.130, 0.008], [1.30, 0.190, 0.130, 0.012], [1.38, 0.168, 0.11, 0.014], [1.44, 0.10, 0.08, 0.014]])
SLEEVE = [0.056, 0.055, 0.053, 0.052, 0.050, 0.047, 0.044]


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def arm_place(p, J, S):
    """How far along the arm (metres from the shoulder) and where round it; the arm is the bent line of the joints."""
    a, b, c = J[f"{S}_UpperArm"], J[f"{S}_Forearm"], J[f"{S}_Hand"]
    out = []
    for s, e, base in ((a, b, 0.0), (b, c, np.linalg.norm(b - a))):
        d = (e - s) / np.linalg.norm(e - s)
        t = (p - s) @ d
        t = np.maximum(t, -1) if base else np.minimum(t, np.linalg.norm(e - s))
        t = np.maximum(t, 0) if base else t
        q = s + np.outer(t, d)
        out.append((base + t, q, np.linalg.norm(p - q, axis=1)))
    first = (out[0][2] < out[1][2])[:, None]
    along = np.where(first[:, 0], out[0][0], out[1][0])
    return along, np.where(first, out[0][1], out[1][1])


def cut_cloth(suit):
    p = suit.mesh("jacket").without(("Thigh", "Calf", "Foot", "Toe"), 0.95).cut((0, 0, HEM), (0, 0, -1))
    p = p.cut((0, 0.045, 1.475), (0, -0.42, 0.9)).without(("Head",), 0.5)
    for s in (1, -1):
        S = "L" if s > 0 else "R"
        a, b = suit.joint[f"{S}_Forearm"], suit.joint[f"{S}_Hand"]
        d = (b - a) / np.linalg.norm(b - a)
        p = p.cut(b + d * 0.004, d)
    return p.finer(2)


def border(p):
    count = {}
    for f in p.faces:
        for i, j in zip(f, f[1:] + f[:1]):
            k = (min(i, j), max(i, j))
            count[k] = count.get(k, 0) + 1
    return [k for k, c in count.items() if c == 1]


def open_front(p):
    """Takes the open strip out of the front and straightens its two edges."""
    z = p.points[:, 2]
    r, l = np.interp(z, OPEN[::-1, 0], OPEN[::-1, 1]), np.interp(z, OPEN[::-1, 0], OPEN[::-1, 2])
    front = p.points[:, 1] < np.where(z > 1.37, 0.014, -0.02)
    inside = front & (p.points[:, 0] > r) & (p.points[:, 0] < l)
    faces = [f for f in p.faces if not inside[f].all()]
    keep = np.zeros(len(z), bool)
    keep[np.unique(np.concatenate(faces))] = True
    edge = inside & keep
    x = p.points[:, 0]
    p.points[edge, 0] = np.where(np.abs(x - r) < np.abs(x - l), r, l)[edge]
    p.faces = faces
    p = p.without((), 1)
    # round off the corner between neck and front edge
    link = {}
    for i, j in border(p):
        link.setdefault(i, []).append(j)
        link.setdefault(j, []).append(i)
    high = [i for i, q in link.items() if len(q) == 2 and p.points[i, 2] > 1.345 and abs(p.points[i, 0]) < 0.13]
    a, b = np.array([link[i] for i in high]).T
    for _ in range(60):
        p.points[high] = p.points[high] * 0.5 + (p.points[a] + p.points[b]) * 0.25
    return p


def make(suit, pose, bodies):
    """pose: one matrix a joint, how he stands. bodies: points and faces under the jacket, in that pose."""
    J = suit.joint
    p = cut_cloth(suit)
    sleeve = p.weights[:, [i for i, n in enumerate(p.names) if any(a in n for a in ARM)]].sum(1)
    q, n = p.points.copy(), p.normals()
    # trunk: a straight, boxy cut
    z = q[:, 2]
    wide, deep, mid = (np.interp(z, TRUNK[:, 0], TRUNK[:, k]) for k in (1, 2, 3))
    dx, dy = q[:, 0], q[:, 1] - mid
    r = np.hypot(dx, dy) + 1e-9
    ux, uy = dx / r, dy / r
    want = 1 / (np.abs(ux / wide) ** 2.4 + np.abs(uy / deep) ** 2.4) ** (1 / 2.4)
    rr = np.maximum(r + 0.012, want * smooth((1.42 - z) / 0.10))
    trunk = q + n * np.interp(z, [1.20, 1.36], [0.012, 0.008])[:, None]
    k = smooth((1.40 - z) / 0.12) * (1 - smooth(sleeve / 0.5))
    trunk[:, :2] = trunk[:, :2] * (1 - k)[:, None] + np.c_[ux * rr, mid + uy * rr] * k[:, None]
    # sleeves
    out = trunk
    for S, s in (("L", 1), ("R", -1)):
        t, c = arm_place(q, J, S)
        far = np.linalg.norm(J[f"{S}_Forearm"] - J[f"{S}_UpperArm"]) + np.linalg.norm(J[f"{S}_Hand"] - J[f"{S}_Forearm"])
        d = q - c
        rad = np.linalg.norm(d, axis=1)
        goal = np.interp(t / far, [0, 0.15, 0.35, 0.55, 0.80, 0.93, 1.0], SLEEVE)
        a = c + d / np.maximum(rad, 1e-9)[:, None] * np.maximum(rad + 0.005, goal)[:, None]
        k = (smooth((sleeve - 0.45) / 0.5) * (q[:, 0] * s > 0))[:, None]
        out = out * (1 - k) + a * k
    p.points = out
    p.soften(8, 0.5)
    p = open_front(p)
    p.soften(6, 0.4)
    calm(p.soften_weights(10))
    rest = p.points.copy()
    p.rest = rest
    # how he stands
    gl = lambda a: np.c_[a[:, 0], a[:, 2], -a[:, 1]]
    stand = up(poses.bend(gl(rest), p.weights, pose))
    along = np.zeros((len(rest), 2))
    for k, S in enumerate("LR"):
        t, _ = arm_place(rest, J, S)
        on = (rest[:, 0] > 0) == (S == "L")
        along[on, 0] = t[on]
    sleeve = p.weights[:, [i for i, n in enumerate(p.names) if any(a in n for a in ARM)]].sum(1)
    far = along[:, 0].max()
    cuff, band, collar = (sleeve > 0.5) & (along[:, 0] > far - CUFF), (rest[:, 2] < HEM + BAND * 0.6) & (sleeve < 0.5), (rest[:, 2] > 1.40) & (np.abs(rest[:, 0]) < 0.125) & (sleeve < 0.3)
    pins = cuff | band | collar
    stand = clear(stand, p.faces, bodies, (rest[:, 2] > 1.37) & (np.abs(rest[:, 0]) < 0.15) & (sleeve < 0.4))
    # threads: more cloth along the sleeves, most above the cuff and in the elbow
    from scipy.spatial import cKDTree

    tree = cKDTree(stand)
    axis = {}
    for S in "LR":
        m = lambda n: up(poses.bend(gl(J[f"{S}_{n}"][None]), np.eye(len(p.names))[[p.names.index(f"{S}_{n}")]], pose))[0]
        axis[S] = [m(n) for n in ("UpperArm", "Forearm", "Hand")]

    def longer(m, d):
        i = tree.query(m)[1]
        t, on = along[i, 0] / far, sleeve[i]
        S = np.where(m[:, 0] > 0, 0, 1)
        A = np.array([[axis[s][1] - axis[s][0], axis[s][2] - axis[s][1]] for s in "LR"])
        A /= np.linalg.norm(A, axis=-1, keepdims=True)
        way = np.abs((d * A[S, (t > 0.5).astype(int)]).sum(1))
        arm = np.interp(t, [0, 0.15, 0.35, 0.5, 0.6, 0.75, 0.86, 0.90, 1], [1.0, 1.02, 1.05, 1.10, 1.09, 1.10, 1.14, 1.0, 1.0])
        body = np.interp(m[:, 2], [HEM, HEM + BAND, HEM + 0.10, 1.1, 1.3, 1.45], [1.0, 1.0, 1.045, 1.025, 1.0, 1.0])
        return 1 + (arm - 1) * way * on + (body - 1) * np.abs(d[:, 2]) * (1 - on)

    b, bn = skin(*bodies)
    hung = fall(stand, p.faces, pins, b, bn, longer, weight=0.55, bend=6e-5, stay=3, worn=0.07, seconds=1.2, thick=0.006, seed=4)
    p.stand = hung
    # back to the resting pose
    M = np.einsum("vb,bij->vij", p.weights, pose)
    p.points = up(np.einsum("vij,vj->vi", np.linalg.inv(M[:, :3, :3]), gl(hung) - M[:, :3, 3]))
    p.sleeve, p.along = sleeve, along[:, 0] / far
    crown(p, suit)
    unrolled(p, suit)
    return crease(p, pose)


def crease(p, pose):
    """Lifts the cloth by the picture of its folds. The cut without them stays as `cut`, for the pictures."""
    more = lambda a: setattr(p, "points", a) or p.split().points
    points, cut = p.points, Piece(p.name, p.points, p.faces, p.weights, p.names)
    cut.uv, cut.part, cut.rest, cut.sleeve = p.uv, p.part, p.rest, p.sleeve
    rest, own = more(p.rest), more(np.c_[p.sleeve, p.along, p.along])
    p.points = points
    q = p.split()
    q.rest, q.sleeve, q.along, q.cut, q.part = rest, own[:, 0], own[:, 1], cut, np.repeat(p.part, [len(f) for f in p.faces])
    if os.path.exists(RELIEF):
        q.points = q.points + q.normals() * lifted(q, RELIEF, TALL)[:, None]
    return q


def crown(p, suit):
    """A sleeve that is set in stands out round over the end of the shoulder, and the cloth is drawn in where it is sewn."""
    n = p.normals()
    for S, s in (("L", 1), ("R", -1)):
        a, arm, flat = armhole(suit, S, s)
        d = p.rest - a
        off = (d - arm * 0.012) @ flat  # from the seam outwards along the sleeve
        on = (p.rest[:, 0] * s > 0.09) & (p.rest[:, 2] > 1.24)
        low = smooth((d[:, 2] + 0.09) / 0.07)  # none of it in the armpit
        puff = 0.010 * smooth(off / 0.045) * smooth((0.160 - off) / 0.10) * (1 - 0.7 * np.clip(n[:, 2], 0, 1))
        seam = -0.0035 * np.exp(-((off / 0.008) ** 2))
        p.points += n * ((puff + seam) * low * on)[:, None]


def armhole(suit, S, s):
    """The plane in which the sleeve is sewn on: a place, the way of the arm, and the way out."""
    a, b = suit.joint[f"{S}_UpperArm"], suit.joint[f"{S}_Forearm"]
    arm = (b - a) / np.linalg.norm(b - a)
    flat = arm * 0.75 + np.array([s, 0.0, 0.25])
    return a, arm, flat / np.linalg.norm(flat)


def clear(points, faces, bodies, where, gap=0.005):
    """The neck of the jacket is held in place while the rest falls, so it must lie outside the shirt from the start."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromPolygons(np.asarray(bodies[0]).tolist(), [[int(i) for i in f] for f in bodies[1]])
    need, way = np.zeros(len(points)), np.zeros_like(points)
    for i in np.flatnonzero(where):
        d = points[i, :2] - [0, 0.005]
        r = np.linalg.norm(d)
        way[i, :2] = d / r
        hit = tree.ray_cast(Vector((*(way[i, :2] * 0.3 + [0, 0.005]), points[i, 2])), Vector(-way[i]), 0.3)[3]
        if hit is not None and points[i, 1] > -0.05:
            need[i] = np.clip(0.3 - hit + gap - r, 0, 0.03)
    e = np.unique(np.sort(np.concatenate([np.c_[f, np.roll(f, -1)] for f in map(np.array, faces)]), 1), axis=0)
    for _ in range(12):  # carried on softly into the cloth around it
        s, n = np.zeros(len(points)), np.zeros(len(points))
        for a, b in (e.T, e.T[::-1]):
            np.add.at(s, a, need[b])
            np.add.at(n, a, 1)
        need = np.maximum(need, s / np.maximum(n, 1) * 0.97)
    return points + way * need[:, None]


def neckline(p):
    """The open upper edge in order, from his right front round the back to his left front."""
    link = {}
    for i, j in border(p):
        link.setdefault(i, []).append(j)
        link.setdefault(j, []).append(i)
    start = max(link, key=lambda i: p.points[i, 1] + 3 * p.points[i, 2] - (0 if abs(p.points[i, 0]) < 0.02 else 1))
    loops = []
    for turn in (0, 1):
        line, last, now = [start], None, start
        while True:
            step = [q for q in link[now] if q != last]
            step = step[turn] if now == start and len(step) > 1 else step[0]
            last, now = now, step
            x, y, z = p.points[now]
            if z < 1.30 or (y < -0.03 and z < 1.415) or now == start:
                break
            line.append(now)
        loops.append(line)
    a, b = loops
    if p.points[a[-1], 0] > p.points[b[-1], 0]:
        a, b = b, a
    return np.array(a[::-1] + b[1:])


def collar(p):
    """A turn-down collar: stands 3 cm, folds over, its points lie on the chest."""
    line = p.points[neckline(p)]
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    N = 61
    s = np.linspace(0, 1, N)
    B = np.stack([np.interp(s * way[-1], way, line[:, k]) for k in range(3)], 1)
    for _ in range(20):
        B[1:-1] = B[1:-1] * 0.5 + (B[2:] + B[:-2]) * 0.25
    mid = np.array([0, 0.012])
    O = B[:, :2] - mid
    O /= np.linalg.norm(O, axis=1, keepdims=True)
    tip = np.abs(2 * s - 1) ** 2.4  # 1 at the two points of the collar
    side = np.sign(2 * s - 1)
    fall_ = 0.040 + 0.021 * tip
    rows = [(-0.003, 0.0), (-0.004, 0.010), (-0.003, 0.020), (0.000, 0.028), (0.005, 0.032), (0.011, 0.031)]
    pts = []
    for o, h in rows:
        h = h * (1 - 0.8 * tip**2)
        pts.append(np.c_[B[:, :2] + O * (o + 0.004), B[:, 2] + h - 0.004])
    crest = pts[-1]
    # the fall goes outwards and down; at the points it runs sideways over the chest
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector

    tree = BVHTree.FromPolygons(p.points.tolist(), p.faces)
    down = np.c_[O * 0.75, np.full(N, -1.0)]
    down += np.c_[side * tip * 0.72, -0.25 * tip, 0.20 * tip]
    down /= np.linalg.norm(down, axis=1, keepdims=True)
    for k in np.linspace(0, 1, 8)[1:]:
        q = crest + down * (fall_ * k)[:, None]
        for i in range(N):
            hit, n, _, d = tree.find_nearest(Vector(q[i]))
            n = np.array(n)
            n = n if n @ np.r_[O[i], 0.4] > 0 else -n
            off = (q[i] - np.array(hit)) @ n
            gap = 0.013 - 0.005 * k
            if off < gap:
                q[i] += n * (gap - off)
            elif k > 0.5:
                q[i] -= n * (off - gap) * 0.7 * (k - 0.5) * 2
        pts.append(q)
    grid_ = np.array(pts)
    for _ in range(3):
        grid_[5:-1, 1:-1] = grid_[5:-1, 1:-1] * 0.5 + 0.125 * (grid_[4:-2, 1:-1] + grid_[6:, 1:-1] + grid_[5:-1, :-2] + grid_[5:-1, 2:])
    M = len(grid_)
    from scipy.spatial import cKDTree

    near = cKDTree(p.points)
    base = p.weights[near.query(B)[1]]
    W = np.array([base * (1 - f) + p.weights[near.query(g)[1]] * f for g, f in zip(grid_, np.r_[np.zeros(6), np.linspace(0.15, 1, M - 6)])])
    out = Piece("collar", grid_.reshape(-1, 3), grid(N, M), W.reshape(-1, W.shape[-1]), p.names)
    uv = np.stack([np.tile(s * way[-1], M), np.repeat(np.linspace(0, 0.1, M), N)], 1)
    out.uv = [uv[f] for f in out.faces]
    return out


def thicker(p, by, name=None, both=True):
    """Gives a sheet a back side and an edge."""
    import bpy

    o = p.object()
    m = o.modifiers.new("t", "SOLIDIFY")
    m.thickness, m.offset, m.use_even_offset = by, -1, False
    q = Piece.take(o, p.names, name or p.name)
    bpy.data.objects.remove(o)
    n = len(p.faces)
    q.uv = list(p.uv) + [u[::-1] for u in p.uv] + [np.zeros((len(f), 2)) for f in q.faces[2 * n :]]
    if len(q.faces) != len(q.uv):
        q.uv = [np.zeros((len(f), 2)) for f in q.faces]
    return q


def seams(p, suit):
    """Raised seams where the sleeves are set in and along the yoke on the back."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    tri = np.array([(f[0], f[k], f[k + 1]) for f in p.faces for k in range(1, len(f) - 1)])
    tree, normal, out = BVHTree.FromPolygons(p.points.tolist(), tri.tolist()), p.normals(), []

    def welt(starts, ways, closed, name):
        line, up_, w = [], [], []
        for o, d in zip(starts, ways):
            hit, _, k, _ = tree.ray_cast(Vector(o), Vector(d))
            if hit is not None:
                line.append(np.array(hit)), up_.append(normal[tri[k]].mean(0)), w.append(p.weights[tri[k]].mean(0))
        line, up_, w = np.array(line), np.array(up_), np.array(w)
        if closed:
            line, up_, w = np.r_[line, line[:1]], np.r_[up_, up_[:1]], np.r_[w, w[:1]]
        for _ in range(4):
            line[1:-1] = line[1:-1] * 0.5 + (line[2:] + line[:-2]) * 0.25
        up_ /= np.linalg.norm(up_, axis=1, keepdims=True)
        return solid(name, ribbon(line + up_ * 0.0012, up_, 0.0078, 0.0046, 6), np.repeat(w, 6, 0), p.names)

    for S, s in (("L", 1), ("R", -1)):
        a, arm, flat = armhole(suit, S, s)
        e = np.cross(flat, [0, 1.0, 0])
        e /= np.linalg.norm(e)
        g = np.cross(flat, e)
        t = np.linspace(0, 2 * np.pi, 56, endpoint=False)[:, None]
        way = e * np.cos(t) + g * np.sin(t)
        out.append(welt(np.repeat((a + arm * 0.012)[None], 56, 0), way, True, "armhole"))
    x = np.linspace(-0.168, 0.168, 44)
    z = 1.342 - 0.018 * (np.abs(x) / 0.168) ** 2
    out.append(welt(np.c_[x, np.full(44, 0.4), z], np.tile([0, -1.0, 0], (44, 1)), False, "yoke"))
    return out


def finish(p, suit):
    """Collar, waistband, front edges, pockets, cuffs, elbow patches and buttons."""
    q, n = p.points, p.normals()
    trunk = p.sleeve < 0.45
    front = trunk & (n[:, 1] < 0.25) & (q[:, 1] < 0.03)
    F = Sheet(p, q[:, [0, 2]], front)
    z = lambda t, k: np.interp(t, OPEN[::-1, 0], OPEN[::-1, k])
    cloth, leather, horn = [], [], []
    for s, k in ((-1, 1), (1, 2)):
        edge = lambda t, k=k: z(t, k)
        # front edge, a double strip of 3 cm
        cloth.append(patch(f"strip{k}", F, (lambda t: edge(t) - 0.031) if s < 0 else (lambda t: edge(t) + 0.0012), (lambda t: edge(t) - 0.0012) if s < 0 else (lambda t: edge(t) + 0.031), HEM + BAND + 0.002, 1.418, 5, 40, 0.0022, sink=0.002))
        # chest pocket with a pointed flap
        x0, x1 = (-0.186, -0.104) if s < 0 else (0.096, 0.178)
        lo, hi, c = 1.143, 1.268, 0.014
        cut = lambda t: np.interp(t, [lo, lo + c, hi], [c, 0, 0])
        cloth.append(patch(f"pocket{k}", F, lambda t: x0 + cut(t), lambda t: x1 - cut(t), lo, hi, 12, 16, 0.0026, 0.0035))
        cloth.append(flap(f"flap{k}", F, x0 - 0.003, x1 + 0.003, 1.290, 0.040, 0.015, 0.0062))
        at, nn, w = F.at([[(x0 + x1) / 2, 1.290 - 0.037]])
        horn.append(button(f"b{k}", at[0] + nn[0] * 0.0066, nn[0], np.array([0, 0, 1.0]), 0.0068, p.names, w[0]))
    for t in (1.275, 1.185, 1.085, 0.985, HEM + BAND / 2):
        at, nn, w = F.at([[z(t, 1) - 0.016, t]])
        horn.append(button("b", at[0] + nn[0] * (0.0026 if t > 0.9 else 0.0036), nn[0], np.array([0, 0, 1.0]), 0.0092, p.names, w[0]))
    # waistband all round
    a = np.arctan2(q[:, 0], -(q[:, 1] - 0.01))
    low = trunk & (q[:, 2] < HEM + 0.12)
    A = Sheet(p, np.c_[a, q[:, 2]], low & (np.abs(a) < 3.0))
    lim = lambda k: (lambda t: 0)
    ang = lambda x, y: np.arctan2(x, -(y - 0.01))
    edgeL = a[low & (a > 0)].min() + 0.012
    edgeR = a[low & (a < 0)].max() - 0.012
    back = Sheet(p, np.c_[np.where(a < 0, a + 2 * np.pi, a), q[:, 2]], low)
    cloth.append(patch("band", back, lambda t: edgeL, lambda t: edgeR + 2 * np.pi, HEM + 0.001, HEM + BAND, 110, 8, 0.0032, sink=0.002))
    for s in (1, -1):
        c = np.pi - s * 1.26
        cloth.append(patch("tab", back, lambda t: c - 0.20, lambda t: c + 0.20, HEM + 0.013, HEM + BAND - 0.013, 12, 6, 0.0058))
        at, nn, w = back.at([[c + s * 0.13, HEM + BAND / 2]])
        horn.append(button("b", at[0] + nn[0] * 0.0060, nn[0], np.array([0, 0, 1.0]), 0.0075, p.names, w[0]))
    cloth += seams(p, suit)
    # cuffs and elbows
    far = suit_length(suit)
    for S, s in (("L", 1), ("R", -1)):
        on = (p.sleeve > 0.6) & (q[:, 0] * s > 0)
        g, t = round_arm(p.rest, suit, S, s)
        E = Sheet(p, np.c_[g, t], on & (np.abs(g) < 2.6))
        seam = Sheet(p, np.c_[np.where(g < 0, g + 2 * np.pi, g), t], on & (np.abs(g) > 0.05))
        end = t[on].max()
        leather.append(patch(f"cuff{S}", _both(E, seam), lambda v: -np.pi, lambda v: np.pi, end - CUFF, end - 0.0012, 48, 8, 0.0017, sink=0.002))
        mid, h = far[0] + 0.012, 0.068
        round_ = lambda v: 0.78 * np.sqrt(np.maximum(0, 1 - (np.abs(v - mid) / h) ** 2.6))
        leather.append(patch(f"elbow{S}", E, lambda v: 0.28 - round_(v), lambda v: 0.28 + round_(v), mid - h, mid + h, 16, 0, 0.0022, steps=(1 - np.cos(np.linspace(0.12, np.pi - 0.12, 22))) / 2))
        p.points = p.points - n * (0.0035 * on * smooth((t - end + CUFF - 0.002) / 0.006))[:, None]  # the folds of the sleeve stay under its cuff
    out = drawn(p, collar(p), cloth, leather, horn, suit)
    for x in {id(x): x for k in out.values() for x in k}.values():  # open in front, its two corners hang lower than its sides
        a, y, z = x.points[:, 0], x.points[:, 1], x.points[:, 2]
        x.points[:, 2] = z - np.where(a > 0, 0.017, 0.012) * smooth((1.06 - z) / 0.20) * smooth((-y - 0.02) / 0.08) * smooth((0.185 - np.abs(a)) / 0.11)
    return out


class _both:
    """A sheet that goes all the way round, made of two that overlap."""

    def __init__(self, a, b):
        self.a, self.b, self.p = a, b, a.p

    def at(self, uv):
        uv = np.asarray(uv, float)
        one = np.abs(uv[:, 0]) < 1.6
        P, N, W = np.zeros((len(uv), 3)), np.zeros((len(uv), 3)), np.zeros((len(uv), self.p.weights.shape[1]))
        for s, on in ((self.a, one), (self.b, ~one)):
            q = uv[on].copy()
            if s is self.b:
                q[:, 0] = np.where(q[:, 0] < 0, q[:, 0] + 2 * np.pi, q[:, 0])
            P[on], N[on], W[on] = s.at(q)
        return P, N, W


def suit_length(suit):
    J = suit.joint
    a = np.linalg.norm(J["L_Forearm"] - J["L_UpperArm"])
    return a, a + np.linalg.norm(J["L_Hand"] - J["L_Forearm"])


WIDE = 1.19  # metres across the flat picture of the jacket


def unrolled(p, suit):
    """Trunk and sleeves take their places in the flat picture of the jacket: the trunk below, over it the two sleeves lying."""
    kind = pieces(p, suit)
    q = p.rest
    r = np.hypot(q[:, 0], q[:, 1] - 0.01)
    turn = np.arctan2(q[:, 0], -(q[:, 1] - 0.01))
    reach = 0.155 + 0.048 * np.abs(np.sin(turn)) ** 5  # the tops of the shoulders lie nearly level and need their own room
    trunk = np.c_[0.02 + 0.55 + turn * 0.165, q[:, 2] - HEM + 0.012 + 0.9 * np.maximum(0, reach - r) * smooth((q[:, 2] - 1.28) / 0.08)]
    arms = {k: round_arm(q, suit, S, s) for S, s, k in (("L", 1, 1), ("R", -1, 2))}
    p.uv = []
    for f, k in zip(p.faces, kind):
        if k == 0:
            u = trunk[f]
            if np.ptp(turn[f]) > np.pi:  # the cut runs down the middle of the back
                u[:, 0] += np.where(turn[f] < 0, 2 * np.pi * 0.165, 0)
            p.uv.append(u / WIDE)
            continue
        g, t = arms[k][0][f], arms[k][1][f]
        g = (g + np.pi / 2) % (2 * np.pi)
        g = np.where((g < 1) & (g.max() > 5), g + 2 * np.pi, g) if np.ptp(g) > 3 else g
        p.uv.append(np.c_[0.035 + (0 if k == 1 else 0.585) + t, 0.745 + g * 0.052] / WIDE)
    p.part = kind


def drawn(p, c, cloth, leather, horn, suit):
    """The collar and all that is sewn on follow into the flat picture."""
    from cloth import follow

    c.uv = [np.c_[0.03 + u[:, 0], 1.095 + u[:, 1] * 0.8] / WIDE for u in c.uv]
    tri = np.array([p.part[i] for i, f in enumerate(p.faces) for _ in range(len(f) - 2)])
    for x in cloth + leather:
        x.uv = follow(x, p, p.uv, tri)
    return dict(wool=[thicker(p, 0.004), thicker(c, 0.0035)] + cloth, leather=leather, horn=horn, flat=[p, c])


def pieces(p, suit):
    """Which part a face belongs to: 0 trunk, 1 left and 2 right sleeve."""
    mid = np.array([p.rest[f].mean(0) for f in p.faces])
    sleeve = np.array([p.sleeve[f].mean() for f in p.faces])
    kind = np.zeros(len(mid), int)
    for S, s, k in (("L", 1, 1), ("R", -1, 2)):
        a, arm, flat = armhole(suit, S, s)
        kind[((mid - a - arm * 0.012) @ flat > 0) & (sleeve > 0.12) & (mid[:, 0] * s > 0)] = k
    return kind


def round_arm(q, suit, S, s):
    """Angle round the arm, 0 at the back of the elbow and growing to the outside, and the way along it."""
    t, c = arm_place(q, suit.joint, S)
    way = suit.joint[f"{S}_Hand"] - suit.joint[f"{S}_Forearm"]
    way /= np.linalg.norm(way)
    e1 = np.array([0, 1.0, 0]) - way * way[1]
    e1 /= np.linalg.norm(e1)
    d = q - c
    return np.arctan2(d @ (np.cross(way, e1) * s), d @ e1), t
