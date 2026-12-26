"""python finish.py <scans folder> <out folder> <pose name>:<folder of sew.py>:<pose.npz>:<body.npz> ...

Turns the finely draped clothes into what a game can draw: tucks the layers, cuts away what is hidden, thins the
rest to TRIANGLES for all clothes together, gives edges thickness, and bakes folds, seams, shade and dust into two
sheets laid out as the flat patterns. The first pose decides the sheets; the triangles are the same in all poses.
SPACING must be that of sew.py."""

import json
import os
import subprocess
import sys

import bpy  # noqa: F401  brings mathutils
import cloth
import layers
import numba as nb
import numpy as np
import paint
import patterns
from mathutils.bvhtree import BVHTree
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.signal import fftconvolve

SIZE = int(os.environ.get("SIZE", 2048))
TRIANGLES = int(os.environ.get("TRIANGLES", 22500))
SHEETS = {"a": ("shirt",), "b": ("trousers", "vest", "scarf")}
ORDER = ("trousers", "shirt", "vest", "scarf")
# How much finer than the average a garment is, in triangles for each m2.
FINE = {"trousers": 0.8, "shirt": 1.0, "vest": 0.9, "scarf": 1.7}
THICK = {"trousers": 0.0025, "shirt": 0.0022, "vest": 0.0055, "scarf": 0.002}
HERE = os.path.dirname(os.path.abspath(__file__))


@nb.njit(cache=True)
def raster(uv, tris, size, most):
    """The triangle under every texel and its place in it."""
    which, bary = np.full((size, size), -1, np.int32), np.zeros((size, size, 2), np.float32)
    for k in range(len(tris)):
        ax, ay = uv[tris[k, 0]]
        bx, by = uv[tris[k, 1]]
        cx, cy = uv[tris[k, 2]]
        den = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(den) < 1e-12:
            continue
        for y in range(max(0, int(min(ay, by, cy) - 1)), min(size, int(max(ay, by, cy) + 2))):
            for x in range(max(0, int(min(ax, bx, cx) - 1)), min(size, int(max(ax, bx, cx) + 2))):
                px, py = x + 0.5 - ax, y + 0.5 - ay
                b, c = (px * (cy - ay) - (cx - ax) * py) / den, ((bx - ax) * py - px * (by - ay)) / den
                if b >= -most and c >= -most and b + c <= 1 + most:
                    which[y, x] = k
                    bary[y, x, 0], bary[y, x, 1] = b, c
    return which, bary


def mix(v, tris, which, bary):
    t, b, c = tris[which], bary[:, 0:1], bary[:, 1:2]
    return v[t[:, 0]] * (1 - b - c) + v[t[:, 1]] * b + v[t[:, 2]] * c


def pack(flats, tris):
    """Lays the pieces on a square, every one turned as it fits best. Returns for each its turn and place, and the width in metres."""
    cell, shapes = 0.008, []
    for flat, t in zip(flats, tris):
        turns = []
        for k in range(4):
            a, b = [(1, 0), (0, 1), (-1, 0), (0, -1)][k]
            R = np.array([[a, -b], [b, a]], float)
            q = flat @ R.T
            lo = q[np.unique(t)].min(0) - cell
            n = int(np.ceil((q[np.unique(t)].max(0) - lo).max() / cell)) + 2
            hit = raster((q - lo) / cell, t, n, 0.5)[0] >= 0
            hit = hit[: np.flatnonzero(hit.any(1)).max() + 2, : np.flatnonzero(hit.any(0)).max() + 2]
            turns.append((R, lo, hit))
        shapes.append(turns)
    order = np.argsort([-s[0][2].sum() for s in shapes])

    def fits(n):
        full, put = np.zeros((n, n)), [None] * len(shapes)
        for i in order:
            best = None
            for R, lo, hit in shapes[i]:
                if max(hit.shape) >= n:
                    continue
                clash = fftconvolve(full, hit[::-1, ::-1].astype(float), mode="valid") > 0.5
                free = np.argwhere(~clash)
                if len(free):
                    y, x = free[np.argmin((free + hit.shape).max(1) * 1000 + free.sum(1))]
                    score = max(y + hit.shape[0], x + hit.shape[1]) * 1000 + y + x
                    if best is None or score < best[0]:
                        best = score, R, lo, hit, y, x
            if best is None:
                return None
            _, R, lo, hit, y, x = best
            full[y : y + hit.shape[0], x : x + hit.shape[1]] += hit
            put[i] = R, np.array([x, y]) * cell - lo
        return put

    low, high = 40, 600
    while high - low > 2:
        n = (low + high) // 2
        low, high = (low, n) if fits(n) else (n, high)
    return fits(high), high * cell


def openness(x, n, solid, solid_tris, rays=40, far=0.30):
    """How much of the half room before every point is open."""
    tree = BVHTree.FromPolygons(solid.tolist(), solid_tris.tolist())
    k = np.arange(rays) + 0.5
    z, turn = np.sqrt(1 - k / rays), np.pi * (1 + 5**0.5) * k
    side = np.sqrt(1 - z**2)
    a = np.where(np.abs(n[:, :1]) < 0.7, [[1.0, 0, 0]], [[0, 1.0, 0]])
    u = np.cross(n, a)
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    w, out = np.cross(n, u), np.zeros(len(x))
    start = x + n * 0.004
    for r in range(rays):
        d = u * (np.cos(turn[r]) * side[r]) + w * (np.sin(turn[r]) * side[r]) + n * z[r]
        for i, (p, q) in enumerate(zip(start.tolist(), d.tolist())):
            hit = tree.ray_cast(p, q, far)[3]
            out[i] += 1 if hit is None else 0.75 * hit / far
    return out / rays


def thin(folder, name, places, tris, count):
    """Fewer triangles between the same points; folds of all poses count."""
    base = f"{folder}/{name}"
    size = np.ptp(places[0], 0).max()
    normal = [cloth.normals(p, t) for p, t in places_and(places, tris)]
    att = np.concatenate([np.concatenate(normal, 1)] + [(p - places[0]) / size for p in places[1:]], 1)
    places[0].astype(np.float32).tofile(base + ".pos")
    att.astype(np.float32).tofile(base + ".att")
    tris.astype(np.uint32).tofile(base + ".ix")
    json.dump(dict(triangles=int(count), weights=[0.035] * 3 * len(places) + [0.8] * 3 * (len(places) - 1)), open(base + ".json", "w"))
    print(name, subprocess.run(["node", HERE + "/thin.mjs", base], capture_output=True, text=True, check=True).stdout, end="")
    return np.fromfile(base + ".thin", np.uint32).reshape(-1, 3).astype(int)


def places_and(places, tris):
    return [(p, tris) for p in places]


def smooth_normals(x, weld, tris):
    """Points sewn together share their normal."""
    q = np.cross(x[tris[:, 1]] - x[tris[:, 0]], x[tris[:, 2]] - x[tris[:, 0]])
    n = np.stack([np.bincount(weld[tris].ravel(), np.repeat(q[:, k], 3), weld.max() + 1) for k in range(3)], 1)
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))[weld]


def edges_of(tris, weld):
    """The open edges as they run round their triangles."""
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    key = np.sort(weld[e], 1)
    _, i, times = np.unique(key, axis=0, return_index=True, return_counts=True)
    return e[i[times == 1]]


class Cloth:
    def __init__(self, name, h, poses):
        self.name = name
        files = [np.load(f"{p['folder']}/{name}.npz") for p in poses]
        z = files[0]
        self.film = [f["film"][-1].astype(float) for f in files]
        self.flat, self.weld, self.piece, self.corners, self.tris = (z[k] for k in ("flat", "weld", "piece", "corners", "tris"))
        self.names, self.rim = list(z["names"]), z["rim"]
        self.of = np.zeros(self.weld.max() + 1, int)
        self.of[self.weld] = self.piece
        self.lines = {p["name"]: {k: p["flat"][v] for k, v in p["edges"].items()} for p in getattr(patterns, name)(h, poses[0]["joints"]).pieces}


def finish(scans, out, *specs):
    h = float(os.environ.get("SPACING", 6)) / 1000
    poses = []
    for s in specs:
        name, folder, pose, body = s.split(":")
        p, b = np.load(pose), np.load(body)
        poses.append(dict(name=name, folder=folder, joints={k: dict(zip(p["names"], p[k][:, :3, 3])) for k in ("bind", "pose")}, body=(b["frames"][-1], b["tris"])))
    os.makedirs(out, exist_ok=True)
    clothes = {n: Cloth(n, h, poses) for n in ORDER}

    gone = {n: np.ones(c.weld.max() + 1, bool) for n, c in clothes.items()}
    for k in range(len(poses)):
        x, hid = layers.put_right({n: dict(x=c.film[k], tris=c.tris, of=c.of, names=c.names) for n, c in clothes.items()}, patterns.COVERED)
        for n, c in clothes.items():
            c.film[k] = x[n]
            gone[n] &= hid.get(n, False)
    area = {}
    for n, c in clothes.items():
        keep = ~gone[n][c.tris].all(1)
        c.seen = c.corners[keep]
        f = c.flat[c.seen]
        d, q = f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]
        area[n] = np.abs(d[:, 0] * q[:, 1] - d[:, 1] * q[:, 0]).sum() / 2 * FINE[n]
        print(n, len(c.corners), "triangles, seen", keep.sum())
    for n, c in clothes.items():
        c.low = thin(out, n, [f[c.weld] for f in c.film], c.seen, TRIANGLES * area[n] / sum(area.values()))

    for k, pose in enumerate(poses):
        solid, st, n0 = [pose["body"][0]], [pose["body"][1]], len(pose["body"][0])
        for c in clothes.values():
            solid.append(c.film[k])
            st.append(c.weld[c.seen] + n0)
            n0 += len(c.film[k])
        solid, st = np.concatenate(solid), np.concatenate(st)
        for c in clothes.values():
            x = c.film[k]
            n, links = cloth.normals(x, c.tris), layers.neighbours(len(x), c.tris)
            v = openness(x, n, solid, st)
            if c.name == "scarf":  # in its pleats either side of the cloth can look out
                v = np.maximum(v, openness(x, -n, solid, st))
            for _ in range(2):
                v = (v + links @ v) / 2
            pose.setdefault("open", {})[c.name] = np.clip(v / 0.92, 0, 1)
        print(pose["name"], "shade done", flush=True)

    total = 0
    for sheet, members in SHEETS.items():
        parts = [(clothes[n], k) for n in members for k in range(len(clothes[n].names))]
        own = [c.low[c.piece[c.low[:, 0]] == k] for c, k in parts]
        put, wide = pack([c.flat for c, _ in parts], own)
        texel = wide / SIZE
        print("sheet", sheet, f"{wide:.2f} m, {texel * 1000:.2f} mm for a texel", flush=True)
        photos = {s: paint.Scan(scans, s, texel) for s in paint.SCANS}
        at = lambda c, i, p: (c.flat[i] @ p[0].T + p[1]) / texel
        for k, pose in enumerate(poses):
            colour, relief = np.zeros((SIZE, SIZE, 3), np.float32), np.zeros((SIZE, SIZE, 3), np.float32)
            relief[..., 2], done = 1, np.zeros((SIZE, SIZE), bool)
            V, N, U, T, n0 = [], [], [], [], 0
            for (c, piece), low, place in zip(parts, own, put):
                if not len(low):
                    continue
                every = np.arange(len(c.flat))
                uv, x = at(c, every, place), c.film[k][c.weld]
                w_low, b_low = raster(uv, low, SIZE, 0.0)
                near = distance_transform_edt(w_low < 0, return_distances=True, return_indices=True)
                on = (near[0] < 7) & ~done
                iy, ix = np.nonzero(on)
                src = near[1][0][iy, ix], near[1][1][iy, ix]
                t_low = w_low[src]
                # Outside the outline a texel takes over what the nearest texel inside has.
                b_l = b_low[src]
                fine = c.corners[c.piece[c.corners[:, 0]] == piece]
                w_hi, b_hi = raster(uv, fine, SIZE, 0.02)
                if (w_hi[src] < 0).any():
                    j = distance_transform_edt(w_hi < 0, return_distances=False, return_indices=True)
                    src = j[0][src], j[1][src]
                t_hi, b_h = w_hi[src], b_hi[src]
                hi_n, low_n = cloth.normals(c.film[k], c.tris)[c.weld], smooth_normals(x, c.weld, c.low)
                Nh, Nl = mix(hi_n, fine, t_hi, b_h), mix(low_n, low, t_low, b_l)
                unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
                Nh, Nl = unit(Nh), unit(Nl)
                p = mix(c.flat, fine, t_hi, b_h)
                s = paint.Sheet(c.names[piece], p, mix(x, fine, t_hi, b_h), Nh, c.lines[c.names[piece]], texel)
                shade = mix(pose["open"][c.name][c.weld][:, None], fine, t_hi, b_h)[:, 0]
                colour[iy, ix] = paint.paint(c.name, s, photos, shade)
                height = np.zeros((SIZE, SIZE))
                height[iy, ix] = s.high
                dy, dx = np.gradient(height, texel)
                slope = np.c_[dx[iy, ix], dy[iy, ix]]
                rim = near[0][iy, ix] > 4
                slope[rim] = 0
                slope += s.slope @ place[0].T
                # The tangents as the game finds them from place and texture place of the drawn triangle.
                a, b, d = (x[low[t_low, q]] for q in range(3))
                ua, ub, ud = (uv[low[t_low, q]] for q in range(3))
                e1, e2, s1, s2 = b - a, d - a, ub - ua, ud - ua
                det = s1[:, 0] * s2[:, 1] - s2[:, 0] * s1[:, 1]
                det = np.where(np.abs(det) < 1e-9, 1e-9, det)[:, None]
                Pu, Pv = (e1 * s2[:, 1:] - e2 * s1[:, 1:]) / det, (e2 * s1[:, :1] - e1 * s2[:, :1]) / det
                Hu, Hv = unit(Pu - Nh * (Pu * Nh).sum(1, keepdims=True)), unit(Pv - Nh * (Pv * Nh).sum(1, keepdims=True))
                goal = unit(Nh - Hu * slope[:, :1] - Hv * slope[:, 1:])
                fn = np.cross(e1, e2) * np.sign(det)
                flip = np.sign((fn * Nl).sum(1, keepdims=True))
                Tu, Tv = np.cross(Pv, Nl) * flip, np.cross(Nl, Pu) * flip
                size = np.sqrt(np.maximum((Tu**2).sum(1), (Tv**2).sum(1)))[:, None]
                Tu, Tv = Tu / size, Tv / size
                M = np.stack([Tu, Tv, Nl], 2)
                bad = np.abs(np.linalg.det(M)) < 0.05
                M[bad] = np.eye(3)
                q = np.einsum("vij,vj->vi", np.linalg.inv(M), goal)
                q[bad] = [0, 0, 1]
                q[:, 2] = np.maximum(q[:, 2], 0.15)
                relief[iy, ix] = unit(q)
                done[iy, ix] = True
                used, t = np.unique(low, return_inverse=True)
                t = t.reshape(-1, 3)
                V.append(x[used])
                N.append(low_n[used])
                U.append(uv[used] / SIZE)
                T.append(t + n0)
                n0 += len(used)
                # The edge of the cloth has a thickness: a round lip and a strip that goes on inside.
                lip = edges_of(c.low, c.weld)
                lip = lip[c.rim[c.weld[lip]].all(1)]  # not where hidden cloth was cut away
                lip = lip[c.piece[lip[:, 0]] == piece]
                if len(lip):
                    e, thick = np.unique(lip), THICK[c.name]
                    num = {v: i for i, v in enumerate(e)}
                    along = np.zeros((len(e), 3))
                    inward = np.zeros((len(e), 2))
                    for i, j in lip:
                        q = uv[j] - uv[i]
                        q = np.array([-q[1], q[0]]) / max(np.linalg.norm(q), 1e-9)
                        for v in (i, j):
                            along[num[v]] += x[j] - x[i]
                            inward[num[v]] += q
                    inward /= np.maximum(np.linalg.norm(inward, axis=1, keepdims=True), 1e-9)
                    turned = np.median(det) < 0
                    out_ = unit(np.cross(along, low_n[e]))
                    rings = [(0, 0, low_n[e], 0.0), (0.2, 0.8, unit(out_ - 0.2 * low_n[e]), 1.0), (-2.5, 1.2, -low_n[e], 12.0)]
                    n1 = n0
                    for o, down, nn, deep in rings:
                        V.append(x[e] + out_ * o * thick - low_n[e] * down * thick)
                        N.append(nn)
                        U.append((uv[e] + inward * (-1 if turned else 1) * deep) / SIZE)
                        n0 += len(e)
                    i, j = np.array([[num[a], num[b]] for a, b in lip]).T
                    for r in range(2):
                        a, b = n1 + r * len(e), n1 + (r + 1) * len(e)
                        T += [np.c_[a + j, a + i, b + i], np.c_[a + j, b + i, b + j]]
            base = f"{out}/{pose['name']}_{sheet}"
            for end, v, kind in ((".pos", V, np.float32), (".nor", N, np.float32), (".uv", U, np.float32), (".ix", T, np.uint32)):
                np.concatenate(v).astype(kind).tofile(base + end)
            count = sum(len(t) for t in T)
            total += count if k == 0 else 0
            print(base, count, "triangles")
            mean = colour[done].mean(0)
            colour[~done] = mean
            srgb = np.where(colour < 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - 0.055)
            Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(base + "_colour.jpg", quality=92)
            Image.fromarray(((relief * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)).save(base + "_normal.jpg", quality=94, subsampling=0)
    print("all clothes:", total, "triangles")


finish(*sys.argv[1:])
