"""Jan's brown laced boots, measured from the pictures of one boot from its four sides."""

import numpy as np

from wear import Piece, Surface, curve, grid, patch, solid, tube

S, HEEL_Y, MID_X = 0.000482, 0.094, 0.1165
seen = lambda px: np.array([[(x - 60) * S, (628 - y) * S] for x, y in px])
# read off the side picture: x along the boot, height
FRONT = seen([(684, 536), (683, 508), (673, 486), (650, 471), (615, 465), (575, 463), (545, 461), (512, 452), (482, 436), (456, 405), (430, 375), (405, 348), (380, 320), (357, 290), (342, 260), (333, 225), (327, 188)])
BACK = seen([(66, 530), (65, 495), (70, 445), (79, 395), (92, 350), (99, 310), (101, 280), (99, 245), (99, 215), (103, 190)])
WELT = seen([(56, 534), (150, 540), (250, 549), (330, 560), (430, 567), (520, 566), (600, 558), (660, 547), (696, 537)])
FLOOR = np.array([[0, 0.004], [0.02, 0], [0.09, 0], [0.0905, 0.020], [0.150, 0.016], [0.158, 0.002], [0.20, 0], [0.25, 0.002], [0.285, 0.008], [0.312, 0.018]])
# half widths of the sole over its length: inner side, outer side
WIDE = np.array([[0, 0.034, 0.034], [0.03, 0.039, 0.040], [0.08, 0.036, 0.041], [0.13, 0.034, 0.046], [0.19, 0.045, 0.054], [0.225, 0.049, 0.055], [0.27, 0.046, 0.046], [0.31, 0.038, 0.030]])
K, T = 44, 72  # rings from the sole to the top, points round


def along(line, n):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    return lambda t: np.stack([np.interp(t * d[-1], d, line[:, k]) for k in range(2)], -1)


def rings():
    f, b = along(FRONT, K), along(BACK, K)
    out = []
    a = np.linspace(-np.pi, np.pi, T + 1)  # 0 at the toe, inner side negative, seam at the heel
    for k in np.linspace(0, 1, K):
        (xf, zf), (xb, zb) = f(k), b(np.interp(k, [0, 0.42, 0.75, 1], [0, 0.20, 0.62, 1]))
        half, mid = (xf - xb) / 2, (xf + xb) / 2
        n = np.interp(k, [0, 0.5, 1], [2.5, 2.3, 2.15])
        c, s = np.cos(a), np.sin(a)
        r = 1 / (np.abs(c) ** n + np.abs(s) ** n) ** (1 / n)
        x = mid + half * r * c
        side = np.where(s < 0, np.interp(x, WIDE[:, 0], WIDE[:, 1]), np.interp(x, WIDE[:, 0], WIDE[:, 2])) - 0.003
        top = np.interp(zf, [0.05, 0.075, 0.09, 0.12, 0.165, 0.215], [1.0, 0.98, 0.93, 0, 0, 0])
        shaft = np.interp((zf + zb) / 2, [0.05, 0.08, 0.11, 0.15, 0.18, 0.215], [0.044, 0.043, 0.041, 0.041, 0.0435, 0.046])
        w = side * top + shaft * (1 - top)
        # the front of a ring over the instep is narrower than its middle
        y = r * s * w
        t = np.clip((x - xb) / (xf - xb), 0, 1)
        z = zb + (zf - zb) * t**1.3
        low = np.interp(x, WELT[:, 0], WELT[:, 1]) - (np.interp(xb, WELT[:, 0], WELT[:, 1]) * (1 - t) + np.interp(xf, WELT[:, 0], WELT[:, 1]) * t)
        z = z + low * np.clip(1 - k / 0.5, 0, 1) ** 1.5
        out.append(np.c_[x, y, z])
    return np.array(out)


def make(suit):
    """Both boots: dictionary of materials to pieces."""
    names = suit.names
    R = rings()
    p = R.reshape(-1, 3)
    faces = grid(T + 1, K)
    uv = np.stack(np.meshgrid(np.linspace(-1, 1, T + 1), np.linspace(0, 1, K)), -1).reshape(-1, 2)
    at = {}
    parts = {}

    def weights(q, side):
        w = np.zeros((len(q), len(names)))
        toe = np.clip((q[:, 0] - 0.185) / 0.045, 0, 1)
        toe = toe * toe * (3 - 2 * toe) * 0.9
        calf = np.clip((q[:, 2] - 0.105) / 0.085, 0, 1)
        calf = calf * calf * (3 - 2 * calf)
        for n, v in (("Toe0", toe), ("Calf", calf * (1 - toe)), ("Foot", (1 - calf) * (1 - toe))):
            w[:, names.index(f"{side}_{n}")] = v
        return w

    def add(kind, piece):
        parts.setdefault(kind, []).append(piece)

    one = np.zeros(len(names))
    upper = Piece("upper", p, faces, np.repeat(one[None], len(p), 0), names)
    # points at the heel seam lie twice; leave them, the counter covers them
    upper.uv = [uv[f] for f in faces]
    face = Surface(upper, 2.0)
    throat = 0.46
    gap = lambda v: np.interp(v, [throat, 0.62, 1.0], [0.135, 0.16, 0.20])
    edge = lambda v: np.interp(v, [0, 0.10, 0.22, 0.32, 0.40, 0.43, throat], [0.60, 0.545, 0.46, 0.36, 0.25, 0.17, 0.135]) if v < throat else gap(v)
    steps = np.r_[np.linspace(0, throat, 16), np.linspace(throat, 1, 26)[1:]]
    add("leather", upper)
    round_heel = lambda kind, name, start, low, high, *rest, **more: add(kind, patch(name, face, start, lambda v: 2 - start(v), low, high, *rest, sink=0.001, **more))
    round_heel("leather", "quarter", edge, 0.0, 0.985, 60, 0, 0.0030, steps=steps)
    round_heel("leather", "counter", lambda v: np.interp(v, [0, 0.15, 0.30, 0.42, 0.53], [0.60, 0.63, 0.70, 0.80, 0.94]), 0.0, 0.53, 28, 18, 0.0052)
    round_heel("dark", "pad", lambda v: 0.36, 0.80, 1.0, 48, 9, 0.0035, 0.0060)
    round_heel("leather", "backstay", lambda v: 0.905, 0.52, 0.86, 9, 18, 0.0056)
    # tongue: rises out of the top
    f = np.linspace(-0.23, 0.23, 13)
    rows = []
    for v in np.linspace(0.62, 1, 12):
        rows.append(face.at(np.c_[f * 1.0, np.full(13, v)])[0] + np.array([0.0012, 0, 0]))
    for h in np.linspace(0, 1, 7)[1:]:
        q = rows[11].copy()
        q[:, 1] *= 1 - 0.10 * h
        q[:, 2] += 0.026 * h * np.sqrt(np.clip(1 - (f / 0.25) ** 4 * h, 0, 1))
        q[:, 0] += -0.004 * h
        rows.append(q)
    t = np.array(rows)
    m = t.shape[0]
    tongue = Piece("tongue", np.r_[t.reshape(-1, 3), (t - np.array([0.005, 0, 0])).reshape(-1, 3)], grid(13, m) + [[i + 13 * m for i in q[::-1]] for q in grid(13, m)], np.zeros((26 * m, len(names))), names)
    top = [13 * (m - 1) + i for i in range(13)]
    tongue.faces += [[top[i], top[i + 1], top[i + 1] + 13 * m, top[i] + 13 * m] for i in range(12)]
    for c in (0, 12):
        tongue.faces += [[13 * j + c, 13 * (j + 1) + c, 13 * (j + 1) + c + 13 * m, 13 * j + c + 13 * m] for j in range(m - 1)]
    g = np.stack(np.meshgrid(f, np.linspace(0, 1, m)), -1).reshape(-1, 2)
    tongue.uv = [np.r_[g, g][q] for q in tongue.faces]
    add("leather", tongue)
    # sole: rows of points round the welt line, from its top edge to the ground
    a = np.linspace(-np.pi, np.pi, 121)[:-1]
    c, s = np.cos(a), np.sin(a)
    r = 1 / (np.abs(c) ** 2.7 + np.abs(s) ** 2.7) ** (1 / 2.7)
    x = 0.1525 + 0.1555 * r * c
    w = np.where(s < 0, np.interp(x, WIDE[:, 0], WIDE[:, 1]), np.interp(x, WIDE[:, 0], WIDE[:, 2]))
    y = r * s * w
    out = np.c_[c * 0.6, np.sign(s) * np.abs(s) ** 0.6]
    out /= np.linalg.norm(out, axis=1, keepdims=True)
    weltz, ground = np.interp(x, WELT[:, 0], WELT[:, 1]), np.interp(x, FLOOR[:, 0], FLOOR[:, 1])
    lug = (np.arange(120) // 2) % 2 == 0
    arch = (x > 0.088) & (x < 0.157)
    cut = np.where(lug | arch, 0.0, 0.0055)
    rows = []
    for off, z in ((-0.012, weltz + 0.002), (0.0035, weltz + 0.001), (0.0055, weltz - 0.001), (0.0055, weltz - 0.004), (0.0030, weltz - 0.0055), (0.0040, weltz - 0.0075), (0.0045, ground + 0.0105), (0.0045 - cut, ground + 0.0095), (0.0040 - cut, ground), (-0.010, ground), (-0.022, ground + 0.001)):
        z = np.maximum(np.broadcast_to(z, len(x)), ground)
        rows.append(np.c_[x + out[:, 0] * off, y + out[:, 1] * off, np.minimum(z, weltz + 0.002)])
    q = np.array(rows)
    n = 120
    sole = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(q) - 1) for j in range(n)]
    last = (len(q) - 1) * n
    sole += [[last + j, last + (j + 1), last + (n - 2 - j), last + (n - 1 - j)] for j in range(n // 2 - 1)]
    g = np.stack(np.meshgrid(np.arange(n) / n * 0.8, np.arange(len(q)) * 0.006), -1).reshape(-1, 2)
    sole = [k[::-1] for k in sole]
    rubber = Piece("sole", q.reshape(-1, 3), sole, np.zeros((len(g), len(names))), names)
    rubber.uv = [g[k] for k in sole]
    add("rubber", rubber)
    # one flat picture: the upper goes round its full width, over it the tongue and the sole
    for q in parts["leather"] + parts["dark"]:
        q.uv = [np.c_[(u[:, 0] + 1) / 2, u[:, 1] * 0.62] for u in q.uv] if q is not tongue else [np.c_[0.05 + (u[:, 0] + 0.23) * 1.2, 0.64 + u[:, 1] * 0.2] for u in q.uv]
    row = lambda k: 0.865 + 0.013 * (k // n)
    rubber.uv = []
    for k in sole:
        t = np.array([i % n for i in k], float)
        rubber.uv.append(np.c_[np.where((t < 2) & (t.max() > n - 2), t + n, t) / n, [row(i) for i in k]])
    flat = (np.concatenate([x.points for x in (upper, tongue, rubber)]), [], [], [])
    k = 0
    for i, x in enumerate((upper, tongue, rubber)):
        flat[1].extend([[j + k for j in g] for g in x.faces])
        flat[2].extend(x.uv)
        flat[3].extend([(0, 2, 1)[i]] * len(x.faces))
        k += len(x.points)
    # eyelets, hooks and laces
    hole = [0.485, 0.565, 0.645, 0.725]
    hook = [0.80, 0.875, 0.95]
    P = {}
    for s in (-1, 1):
        for i, v in enumerate(hole + hook):
            o, nn, _ = face.at([[s * (gap(v) + 0.045), v]])
            o, nn = o[0] + nn[0] * 0.0034, nn[0]
            e = np.cross(nn, [0, 0, 1.0])
            e /= np.linalg.norm(e)
            u = np.cross(e, nn)
            P[s, i] = (o, nn)
            ring = [o + (e * np.cos(t) + u * np.sin(t)) * 0.0036 + nn * 0.0006 for t in np.linspace(0, 2 * np.pi, 12, endpoint=False)]
            if i < 4:
                add("brass", solid("eyelet", tube(ring, 0.0012, 6, True), one, names))
            else:
                add("brass", solid("hook", tube([o - nn * 0.001, o + nn * 0.004, o + nn * 0.0065 - e * s * 0.0005, o + nn * 0.0075 + e * s * 0.0035], [0.0035, 0.0032, 0.0034, 0.0030], 8, up_=(0, 0.2, 1)), one, names))
    front = lambda v: face.at([[0.0, v]])
    for i in range(7):
        for s in (-1, 1):
            a0, n0 = P[s, i]
            a1, n1 = P[-s, min(i + 1, 6)]
            v = (hole + hook)[i] + 0.035
            o, nn, _ = front(v)
            mid = o[0] + nn[0] * (0.0072 if s > 0 else 0.0046)
            h0, h1 = (0.0015 if i < 4 else 0.0050), (0.0015 if i + 1 < 4 else 0.0050)
            q0, q1 = a0 + n0 * h0, a1 + n1 * h1
            line = curve([q0, (q0 * 0.55 + mid * 0.45) + n0 * 0.0022, mid, (q1 * 0.55 + mid * 0.45) + n1 * 0.0022, q1] if i < 6 else [q0, q0 * 0.5 + mid * 0.5 + n0 * 0.003, mid + nn[0] * 0.003], 14)
            add("lace", solid("lace", tube(line, 0.0017, 6), one, names))
    o, nn, _ = front(0.965)
    k = o[0] + nn[0] * 0.0095
    for s in (-1, 1):
        loop = curve([k, k + [0.006, s * 0.018, 0.004], k + [0.014, s * 0.040, -0.012], k + [0.020, s * 0.044, -0.034], k + [0.018, s * 0.032, -0.040], k + [0.010, s * 0.014, -0.018], k], 26)
        end = curve([k, k + [0.012, s * 0.012, -0.006], k + [0.024, s * 0.022, -0.030], k + [0.036, s * 0.030, -0.062]], 18)
        for line in (loop, end):
            add("lace", solid("bow", tube(line, 0.0017, 6), one, names))
    add("lace", solid("knot", tube(curve([k + [0, -0.006, 0], k + [0.002, 0, 0.0015], k + [0, 0.006, 0]], 6), [0.002, 0.004, 0.0048, 0.0048, 0.004, 0.002], 8), one, names))
    # both feet
    done = {}
    for side, s in (("L", 1), ("R", -1)):
        # the toes point where the joints of the foot point, about 14 degrees outwards
        x, y = suit.joint[f"{side}_Foot"][:2]
        way = suit.joint[f"{side}_Toe0"][:2] - [x, y]
        a = np.arctan2(way[0], -way[1])
        turn = np.array([[np.cos(a), np.sin(a)], [-np.sin(a), np.cos(a)]])
        for kind, L in parts.items():
            for q in L:
                w = weights(q.points, side)
                pts = np.c_[s * (MID_X + q.points[:, 1]), HEEL_Y - q.points[:, 0], q.points[:, 2]]
                pts[:, :2] = (pts[:, :2] - [x, y]) @ turn + [x, y]
                o = Piece(f"{side}_{q.name}", pts, [list(f) if s > 0 else list(f)[::-1] for f in q.faces], w, names)
                o.uv = [u if s > 0 else u[::-1] for u in q.uv]
                done.setdefault(kind, []).append(o)
    done["flat"] = flat
    return done
