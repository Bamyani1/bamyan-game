"""Clothes for Jan, cut from the close suit of the MakeHuman body (CC0).

Everything is in Blender's axes here: x to his left, -y to the front, z up, metres.
A piece carries: points, faces, uv per face corner, joint weights per point.
"""

import bmesh
import bpy
import cv2
import numpy as np


def up(p):
    return np.c_[p[:, 0], -p[:, 2], p[:, 1]]


class Suit:
    """The close suit, the body under it and the joints."""

    def __init__(self, path):
        z = np.load(path)
        groups = list(z["groups"])
        self.points, self.weights = up(z["points"]), z["weights"]
        self.names = [str(n)[6:] for n in z["names"]]
        self.quads = z["quads"][z["group"] == groups.index("helper-tights")]
        self.skin = z["quads"][z["group"] == groups.index("body")]
        self.joint = {n: up(z["bind"][i : i + 1, :3, 3])[0] for i, n in enumerate(self.names)}

    def mesh(self, name="suit"):
        used, faces = np.unique(self.quads, return_inverse=True)
        return Piece(name, self.points[used], [list(dict.fromkeys(f)) for f in faces.reshape(-1, 4).tolist()], self.weights[used], self.names)


class Piece:
    def __init__(self, name, points, faces, weights, names):
        self.name, self.points, self.faces, self.weights, self.names = name, np.asarray(points, float), faces, np.asarray(weights, float), names
        self.uv = None

    def object(self, collection=None):
        m = bpy.data.meshes.new(self.name)
        m.from_pydata(self.points.tolist(), [], self.faces)
        m.update()
        if self.uv is not None:
            m.uv_layers.new().data.foreach_set("uv", np.concatenate(self.uv).ravel())
        o = bpy.data.objects.new(self.name, m)
        (collection or bpy.context.scene.collection).objects.link(o)
        for i in np.where(self.weights.max(0) > 0)[0]:
            g = o.vertex_groups.new(name=self.names[i])
            for v in np.where(self.weights[:, i] > 1e-4)[0]:
                g.add([int(v)], float(self.weights[v, i]), "REPLACE")
        return o

    @classmethod
    def take(cls, o, names, name=None):
        """Reads an object back, with all its modifiers."""
        dep = bpy.context.evaluated_depsgraph_get()
        e = o.evaluated_get(dep)
        m = e.to_mesh()
        points = np.array([v.co[:] for v in m.vertices])
        weights = np.zeros((len(points), len(names)))
        at = [names.index(g.name) if g.name in names else -1 for g in o.vertex_groups]
        for v in m.vertices:
            for g in v.groups:
                if g.group < len(at) and at[g.group] >= 0:
                    weights[v.index, at[g.group]] = g.weight
        weights /= np.maximum(weights.sum(1, keepdims=True), 1e-9)
        faces = [list(p.vertices) for p in m.polygons]
        p = cls(name or o.name, points, faces, weights, names)
        if m.uv_layers:
            uv = np.zeros(2 * len(m.loops))
            m.uv_layers[0].data.foreach_get("uv", uv)
            p.uv = np.split(uv.reshape(-1, 2), np.cumsum([len(f) for f in faces])[:-1])
        e.to_mesh_clear()
        return p

    def cut(self, place, away):
        """Cuts along a plane and drops the side that `away` points to."""
        o = self.object()
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=place, plane_no=away, clear_outer=True, dist=1e-5)
        return self._back(b, o)

    def without(self, bones, most=0.3):
        """Leaves out what hangs on these joints."""
        on = self.weights[:, [i for i, n in enumerate(self.names) if any(b in n for b in bones)]].sum(1) < most
        faces = [f for f in self.faces if on[f].all()]
        used, inv = np.unique(np.concatenate(faces), return_inverse=True)
        at = np.cumsum([0] + [len(f) for f in faces])
        return Piece(self.name, self.points[used], [inv[a:b].tolist() for a, b in zip(at, at[1:])], self.weights[used], self.names)

    def finer(self, levels=1):
        o = self.object()
        m = o.modifiers.new("s", "SUBSURF")
        m.levels, m.boundary_smooth = levels, "PRESERVE_CORNERS"
        p = Piece.take(o, self.names, self.name)
        bpy.data.objects.remove(o)
        return p

    def split(self, levels=1):
        """Every face in four, `levels` times, without bending anything."""
        o = self.object()
        m = o.modifiers.new("s", "SUBSURF")
        m.subdivision_type, m.levels = "SIMPLE", levels
        p = Piece.take(o, self.names, self.name)
        bpy.data.objects.remove(o)
        return p

    def _back(self, b, o):
        b.to_mesh(o.data)
        b.free()
        p = Piece.take(o, self.names, self.name)
        bpy.data.objects.remove(o)
        return p

    def normals(self):
        m = bpy.data.meshes.new("n")
        m.from_pydata(self.points.tolist(), [], self.faces)
        m.update()
        n = np.array([v.normal[:] for v in m.vertices])
        bpy.data.meshes.remove(m)
        return n

    def around(self):
        """Neighbours of every point as a sparse mean, and the points on open edges."""
        from scipy.sparse import coo_matrix, diags

        a, b, count = [], [], {}
        for f in self.faces:
            for i, j in zip(f, f[1:] + f[:1]):
                k = (min(i, j), max(i, j))
                count[k] = count.get(k, 0) + 1
        for i, j in count:
            a += [i, j]
            b += [j, i]
        n = len(self.points)
        m = coo_matrix((np.ones(len(a)), (a, b)), (n, n)).tocsr()
        edge = np.zeros(n, bool)
        for (i, j), c in count.items():
            if c == 1:
                edge[[i, j]] = True
        return diags(1 / np.maximum(np.asarray(m.sum(1)).ravel(), 1)) @ m, edge

    def soften(self, rounds, amount=0.5, keep=None):
        m, edge = self.around()
        hold = edge if keep is None else keep
        for _ in range(rounds):
            q = m @ self.points
            self.points = np.where(hold[:, None], self.points, self.points * (1 - amount) + q * amount)
        return self

    def soften_weights(self, rounds, amount=0.5):
        m, _ = self.around()
        for _ in range(rounds):
            self.weights = self.weights * (1 - amount) + (m @ self.weights) * amount
        return self


class Surface:
    """Finds places on a piece by its flat picture (uv), for pockets, patches and straps."""

    def __init__(self, piece, wrap=0.0):
        """wrap: how wide the flat picture is when its two ends meet, so that a patch can cross the seam."""
        from scipy.spatial import cKDTree

        self.p, self.n = piece, piece.normals()
        tri, tuv = [], []
        for f, t in zip(piece.faces, piece.uv):
            for k in range(1, len(f) - 1):
                tri.append((f[0], f[k], f[k + 1]))
                tuv.append((t[0], t[k], t[k + 1]))
        self.tri, self.tuv = np.array(tri), np.array(tuv, float)
        if wrap:
            self.tri, self.tuv = np.r_[self.tri, self.tri], np.r_[self.tuv, self.tuv + [wrap, 0]]
        self.tree = cKDTree(self.tuv.mean(1))

    def at(self, uv):
        uv = np.atleast_2d(np.asarray(uv, float))
        near = self.tree.query(uv, 14)[1]
        out_p, out_n, out_w = np.zeros((len(uv), 3)), np.zeros((len(uv), 3)), np.zeros((len(uv), self.p.weights.shape[1]))
        for i, q in enumerate(uv):
            t = self.tuv[near[i]]
            a, b, c = t[:, 0], t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]
            d = b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0]
            d = np.where(np.abs(d) < 1e-12, 1e-12, d)
            r = q - a
            u, v = (r[:, 0] * c[:, 1] - r[:, 1] * c[:, 0]) / d, (b[:, 0] * r[:, 1] - b[:, 1] * r[:, 0]) / d
            miss = np.maximum.reduce([-u, -v, u + v - 1, np.zeros_like(u)])
            k = int(np.argmin(miss))
            w = np.clip([1 - u[k] - v[k], u[k], v[k]], 0, 1)
            w /= w.sum()
            f = self.tri[near[i][k]]
            out_p[i], out_n[i], out_w[i] = w @ self.p.points[f], w @ self.n[f], w @ self.p.weights[f]
        return out_p, out_n / np.maximum(np.linalg.norm(out_n, axis=1, keepdims=True), 1e-9), out_w


def lifted(p, picture, tall):
    """Height of every point in a grey picture on its flat places, in metres; tall: from black to white."""
    h = (cv2.imread(picture, cv2.IMREAD_UNCHANGED).astype(np.float32) - 32768) / 65535 * tall
    i, t = np.concatenate(p.faces), np.concatenate(p.uv)
    x, y = (np.clip(t[:, k] * h.shape[1 - k] - 0.5, 0, h.shape[1 - k] - 1).astype(np.float32) for k in (0, 1))
    n = -len(x) % 1024
    v = cv2.remap(h, *(np.pad(a, (0, n)).reshape(-1, 1024) for a in (x, y)), cv2.INTER_LINEAR).ravel()[: len(x)]
    return np.bincount(i, v, len(p.points)) / np.maximum(np.bincount(i, minlength=len(p.points)), 1)


def grid(nu, nv):
    return [[j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i] for j in range(nv - 1) for i in range(nu - 1)]


class Sheet(Surface):
    """Part of a piece laid flat with two numbers a point, such as (x, z) for the front of a jacket."""

    def __init__(self, piece, flat, keep):
        from scipy.spatial import cKDTree

        self.p, self.n = piece, piece.normals()
        tri = [(f[0], f[k], f[k + 1]) for f in piece.faces if keep[f].all() for k in range(1, len(f) - 1)]
        self.tri = np.array(tri)
        self.tuv = np.asarray(flat, float)[self.tri]
        self.tree = cKDTree(self.tuv.mean(1))


def facing(p, normal):
    """Turns all faces the way of the cloth below."""
    f = p.faces[len(p.faces) // 3]
    a, b, c = p.points[f[0]], p.points[f[1]], p.points[f[2]]
    if np.cross(b - a, c - a) @ normal[f[0]] < 0:
        p.faces, p.uv = [f[::-1] for f in p.faces], [u[::-1] for u in p.uv]
    return p


def patch(name, sheet, left, right, low, high, nu=14, nv=16, thick=0.003, puff=0.0, sink=0.004, steps=None, shape=None):
    """A sewn-on piece of cloth: between two edges (functions of height), raised by `thick`, its rim sunk into the cloth below."""
    v = np.linspace(0, 1, nv) if steps is None else np.asarray(steps, float)
    nv = len(v)
    u = np.linspace(0, 1, nu)
    V = low + (high - low) * v
    L, R = np.array([left(x) for x in V]), np.array([right(x) for x in V])
    uv = np.stack([L[:, None] + (R - L)[:, None] * u, np.repeat(V[:, None], nu, 1)], -1).reshape(-1, 2)
    p, n, w = sheet.at(uv)
    lift = thick + puff * (np.sin(np.pi * v)[:, None] * np.sin(np.pi * u)).ravel() ** 0.5
    if shape:
        lift = lift + shape(*np.meshgrid(u, v)).ravel()
    top = p + n * lift[:, None]
    i = np.arange(nu * nv).reshape(nv, nu)
    rim = np.r_[i[0], i[1:, -1], i[-1, :-1][::-1], i[1:-1, 0][::-1]]
    under = p[rim] - n[rim] * sink
    faces = grid(nu, nv)
    k, m = nu * nv, len(rim)
    faces += [[rim[a], k + a, k + (a + 1) % m, rim[(a + 1) % m]] for a in range(m)]
    out = Piece(name, np.r_[top, under], [[int(a) for a in f] for f in faces], np.r_[w, w[rim]], sheet.p.names)
    flat = np.r_[uv, uv[rim]]
    out.uv = [flat[f] for f in out.faces]
    return facing(out, n)


def flap(name, sheet, left, right, top, high, point=0.0, thick=0.005, corner=0.0):
    """A pocket flap hanging from `top`, with a point in the middle or its two corners cut."""
    nu, nv = 15, 7
    u, v = np.linspace(0, 1, nu), np.linspace(0, 1, nv)
    side = np.abs(2 * u - 1)
    low = high - point * side**1.2 - corner * np.clip((side - 0.8) / 0.2, 0, 1)
    uv = np.stack([np.tile(left + (right - left) * u, nv), (top - v[:, None] * low[None]).ravel()], 1)
    p, n, w = sheet.at(uv)
    i = np.arange(nu * nv).reshape(nv, nu)
    rim = np.r_[i[0], i[1:, -1], i[-1, :-1][::-1], i[1:-1, 0][::-1]]
    drop = np.r_[np.full(nu, thick + 0.003), np.full(len(rim) - nu, 0.0022)]
    m = len(rim)
    faces = grid(nu, nv) + [[int(rim[a]), nu * nv + a, nu * nv + (a + 1) % m, int(rim[(a + 1) % m])] for a in range(m)]
    out = Piece(name, np.r_[p + n * thick, p[rim] + n[rim] * (thick - drop[:, None])], [[int(a) for a in f] for f in faces], np.r_[w, w[rim]], sheet.p.names)
    f = np.r_[uv, uv[rim]]
    out.uv = [f[g] for g in out.faces]
    return facing(out, n)


def button(name, at, normal, up_, size, names, weights, high=0.0035):
    """A round button with a raised rim and a sunk middle."""
    n = normal / np.linalg.norm(normal)
    a = np.cross(up_, n)
    a /= np.linalg.norm(a)
    b = np.cross(n, a)
    ring = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    profile = [(1.0, 0.0), (1.0, 0.7), (0.9, 1.0), (0.74, 1.0), (0.62, 0.62), (0.0, 0.55)]
    pts = [at + n * (h * high) + (a * np.cos(t) + b * np.sin(t)) * size * r for r, h in profile[:-1] for t in ring] + [at + n * high * profile[-1][1]]
    k = len(ring)
    faces = [[j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i] for j in range(len(profile) - 2) for i in range(k)]
    faces += [[(len(profile) - 2) * k + i, (len(profile) - 2) * k + (i + 1) % k, len(pts) - 1] for i in range(k)]
    out = Piece(name, np.array(pts), faces, np.repeat(weights[None], len(pts), 0), names)
    out.uv = [np.zeros((len(f), 2)) for f in faces]
    return out


def join(name, pieces):
    pts, faces, uv, w, k = [], [], [], [], 0
    for p in pieces:
        pts.append(p.points)
        w.append(p.weights)
        faces += [[int(i) + k for i in f] for f in p.faces]
        uv += list(p.uv) if p.uv is not None else [np.zeros((len(f), 2)) for f in p.faces]
        k += len(p.points)
    out = Piece(name, np.concatenate(pts), faces, np.concatenate(w), pieces[0].names)
    out.uv = uv
    return out


def bend(points, weights, pose):
    """Points in Blender's axes, moved by the joints."""
    import poses

    return up(poses.bend(np.c_[points[:, 0], points[:, 2], -points[:, 1]], weights, pose))


def tube(line, radius, sides=8, closed=False, flat=1.0, up_=(0, 0, 1)):
    """A cord or strap along a line. `flat` below 1 presses it. Returns points, faces, and (round, along) per point."""
    line = np.asarray(line, float)
    way = np.roll(line, -1, 0) - np.roll(line, 1, 0) if closed else np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12
    a = np.cross(way[0], up_)
    a = np.cross(way[0], (1, 0.3, 0)) if np.linalg.norm(a) < 1e-3 else a
    side = []
    for w in way:
        a = a - w * (a @ w)
        a /= np.linalg.norm(a) + 1e-12
        side.append(a)
    side = np.array(side)
    if closed:
        # shares the leftover twist out over the ring
        w = way[0]
        e = side[-1] - w * (side[-1] @ w)
        twist = np.arctan2(np.cross(e, side[0]) @ w, e @ side[0])
        t = np.linspace(0, twist, len(line))[:, None]
        side = side * np.cos(t) + np.cross(way, side) * np.sin(t)
    top = np.cross(side, way)
    c = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    r = np.broadcast_to(radius, len(line))[:, None, None]
    p = line[:, None] + r * (side[:, None] * np.cos(c)[None, :, None] + top[:, None] * np.sin(c)[None, :, None] * flat)
    n = len(line)
    faces = [[i * sides + j, i * sides + (j + 1) % sides, (i + 1) % n * sides + (j + 1) % sides, (i + 1) % n * sides + j] for i in range(n if closed else n - 1) for j in range(sides)]
    if not closed:
        faces += [list(range(sides))[::-1], [(n - 1) * sides + j for j in range(sides)]]
    way_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    uv = np.c_[np.tile(c, n) * np.mean(radius), np.repeat(way_, sides)]
    return p.reshape(-1, 3), [f[::-1] for f in faces], uv


def curve(points, n=40, closed=False):
    """A smooth line through these points, evenly spaced."""
    from scipy.interpolate import CubicSpline

    p = np.asarray(points, float)
    if closed:
        p = np.r_[p, p[:1]]
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) ** 0.5)]
    s = CubicSpline(d, p, bc_type="periodic" if closed else "natural")
    q = s(np.linspace(0, d[-1], n * 8 + 1))
    w = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    t = np.linspace(0, w[-1], n + 1 if closed else n)
    q = np.stack([np.interp(t, w, q[:, k]) for k in range(3)], 1)
    return q[:-1] if closed else q


def solid(name, made, weights, names):
    """A finished part from (points, faces, uv per point); weights: one row for all, or one a point."""
    p, f, uv = made
    w = np.asarray(weights, float)
    out = Piece(name, p, [[int(i) for i in q] for q in f], np.repeat(w[None], len(p), 0) if w.ndim == 1 else w, names)
    out.uv = [np.asarray(uv)[q] for q in out.faces]
    return out


def ribbon(line, normal, width, thick, sides=12):
    """Webbing or a padded strap: lies along a line, `normal` points away from the body at every step."""
    line, normal = np.asarray(line, float), np.asarray(normal, float)
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-12
    side = np.cross(way, normal)
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-12
    n = np.cross(side, way)
    c = np.linspace(0, 2 * np.pi, sides, endpoint=False) + np.pi / sides
    a, b = np.sign(np.cos(c)) * np.abs(np.cos(c)) ** 0.45, np.sign(np.sin(c)) * np.abs(np.sin(c)) ** 0.7
    w, t = np.broadcast_to(width, len(line))[:, None, None] / 2, np.broadcast_to(thick, len(line))[:, None, None] / 2
    p = line[:, None] + side[:, None] * a[None, :, None] * w + n[:, None] * b[None, :, None] * t
    m = len(line)
    faces = [[i * sides + j, (i + 1) * sides + j, (i + 1) * sides + (j + 1) % sides, i * sides + (j + 1) % sides] for i in range(m - 1) for j in range(sides)]
    faces += [list(range(sides)), [(m - 1) * sides + j for j in range(sides)][::-1]]
    far = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    uv = np.c_[np.tile(a / 2 * np.mean(width), m), np.repeat(far, sides)]
    p = p.reshape(-1, 3)
    f = faces[0]
    if np.cross(p[f[1]] - p[f[0]], p[f[2]] - p[f[0]]) @ (p[f[0]] - line[0]) < 0:
        faces = [f[::-1] for f in faces]
    return p, faces, uv


def block(centre, size, turn=np.eye(3), bevel=0.25):
    """A small box with round edges. `turn` holds its three directions as rows."""
    b = bmesh.new()
    bmesh.ops.create_cube(b, size=1.0)
    for v in b.verts:
        v.co = [v.co[k] * size[k] for k in range(3)]
    bmesh.ops.bevel(b, geom=b.edges[:], offset=min(size) * bevel, segments=2, affect="EDGES", profile=0.6)
    b.verts.index_update()
    p, f = np.array([v.co[:] for v in b.verts]), [[v.index for v in q.verts] for q in b.faces]
    b.free()
    return np.asarray(centre) + p @ np.asarray(turn, float), f, p[:, :2]


def turned(profile, centre, sides=28):
    """A round body from (radius, height) steps, such as a bottle."""
    c = np.linspace(0, 2 * np.pi, sides, endpoint=False)
    p = np.array([[r * np.cos(t), r * np.sin(t), h] for r, h in profile for t in c]) + np.asarray(centre)
    n = len(profile)
    faces = [[i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j] for i in range(n - 1) for j in range(sides)]
    faces += [list(range(sides))[::-1], [(n - 1) * sides + j for j in range(sides)]]
    return p, faces, np.c_[np.tile(c / 6.28, n), np.repeat([h for _, h in profile], sides)]


def unbend(points, weights, pose):
    """The way back: from a pose to the resting pose, in Blender's axes."""
    m = np.einsum("vb,bij->vij", weights, pose)
    q = np.c_[points[:, 0], points[:, 2], -points[:, 1]] - m[:, :3, 3]
    return up(np.einsum("vij,vj->vi", np.linalg.inv(m[:, :3, :3]), q))
