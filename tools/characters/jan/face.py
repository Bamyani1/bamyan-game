"""Shapes MakeHuman's head (CC0) after pictures of one man: his own sliders first, then a soft pull for the rest.

python face.py <mpfb data> <face.task of MediaPipe> <work dir> <out.npz> <rounds> <front.png> [more views.png ...]
Both faces are read by the same landmark finder, so its habits cancel out. Only the shape is taken, no colour.
The front picture counts most; the other views give the depth.
This gives a likeness only; fit.py takes it from here to the approved pictures.
"""

import glob
import gzip
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import RBFInterpolator
from scipy.optimize import lsq_linear
from scipy.spatial import cKDTree

import base

FAR = 17.0  # camera to face in decimetres
PARTS = ("cheek", "chin", "eyes", "eyebrows", "forehead", "head", "mouth", "nose")
SKIP = ("age", "head-trans", "bag", "cleft", "neck", "laugh", "dimples", "push", "angle-in", "angle-out", "eyebrows")
CHEEK = {"cheek/{s}-cheek-volume-incr": 0.24, "cheek/{s}-cheek-inner-incr": 0.12}  # fuller than the picture, as asked


def target(data, path, n):
    out = np.zeros((n, 3))
    for line in gzip.open(f"{data}/targets/{path}.target.gz", "rt"):
        if line[0] != "#" and line.strip():
            i, *d = line.split()
            out[int(i)] = [float(x) for x in d]
    return out


def sliders(data, n):
    """Each slider moves both halves of the face alike."""
    names, moves = [], []
    for part in PARTS:
        for f in sorted(glob.glob(f"{data}/targets/{part}/*.target.gz")):
            name = os.path.basename(f)[:-10]
            if name.startswith("r-") or any(s in name for s in SKIP):
                continue
            m = target(data, f"{part}/{name}", n)
            if name.startswith("l-"):
                m += target(data, f"{part}/r-{name[2:]}", n)
            names.append(f"{part}/{name}")
            moves.append(m)
    return names, np.array(moves)


def marks(task, path):
    import mediapipe as mp
    from mediapipe.tasks import python as tasks
    from mediapipe.tasks.python import vision

    options = vision.FaceLandmarkerOptions(base_options=tasks.BaseOptions(model_asset_path=task), num_faces=1)
    image = mp.Image.create_from_file(path)
    found = vision.FaceLandmarker.create_from_options(options).detect(image).face_landmarks
    return np.array([[p.x * image.width, p.y * image.height] for p in found[0]]) if found else None


class Studio:
    """Draws the head and tells which point of the head lies under a pixel."""

    def __init__(self, faces, lip, brow, size=900):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.size, self.scene = size, bpy.context.scene
        s = self.scene
        s.render.engine, s.cycles.samples, s.cycles.use_denoising = "CYCLES", 12, True
        s.render.resolution_x = s.render.resolution_y = size
        s.world = bpy.data.worlds.new("w")
        s.world.use_nodes = True
        s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.8, 0.8, 1)
        s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.8
        lamp = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA"))
        lamp.data.energy, lamp.data.size, lamp.location = 9000, 8, (-3, -14, 22)
        lamp.rotation_euler = (Vector((0, 0, 16)) - lamp.location).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(lamp)
        self.camera = bpy.data.objects.new("c", bpy.data.cameras.new("c"))
        self.camera.data.angle = 2 * np.arctan(1.9 / FAR)
        s.collection.objects.link(self.camera)
        s.camera = self.camera
        self.faces, self.lip, self.brow = faces, lip, brow
        self.colours = [self.colour(n, c) for n, c in (("skin", (0.5, 0.29, 0.19)), ("white", (0.75, 0.73, 0.7)), ("iris", (0.03, 0.015, 0.01)), ("lip", (0.33, 0.12, 0.1)), ("brow", (0.03, 0.02, 0.015)))]

    def colour(self, name, c):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value, p.inputs["Roughness"].default_value = (*c, 1), 0.6
        return m

    def draw(self, points, eyes, path, turn=np.eye(3)):
        for o in [o for o in bpy.data.objects if o.type == "MESH"]:
            bpy.data.objects.remove(o)
        pole = eyes.mean(0) - [0, 0.25, 0.75]
        spin = lambda q: (q - pole) @ turn.T + pole
        points, look = spin(points), turn @ [0, 0, 1.0]
        self.camera_z = eyes.mean(0)[2]
        v = np.c_[points[:, 0], -points[:, 2], points[:, 1]]
        self.middle = np.r_[0, 0, eyes.mean(0)[1] - 0.25]
        self.camera.location, self.camera.rotation_euler = (0, -FAR - self.camera_z, self.middle[2]), (np.pi / 2, 0, 0)
        mesh = bpy.data.meshes.new("head")
        mesh.from_pydata(v.tolist(), [], self.faces.tolist())
        for m in self.colours:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", np.where(self.lip, 3, np.where(self.brow, 4, 0)))
        mesh.shade_smooth()
        self.scene.collection.objects.link(bpy.data.objects.new("head", mesh))
        for e in spin(eyes):
            for r, out, k in ((0.118, 0, 1), (0.0605, 0.0625, 2)):
                q = e + look * out
                bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(q[0], -q[2], q[1]))
                bpy.context.object.data.materials.append(self.colours[k])
                bpy.context.object.data.shade_smooth()
        self.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        self.tree = BVHTree.FromPolygons(v.tolist(), self.faces.tolist())
        self.v = v

    def normals(self):
        """Per point, in the camera's axes: x right, y up, z to the camera."""
        q = self.v[self.faces]
        n = np.cross(q[:, 2] - q[:, 0], q[:, 3] - q[:, 1])
        out = np.stack([np.bincount(self.faces.ravel(), np.repeat(n[:, k], 4), len(self.v)) for k in range(3)], 1)
        out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-12
        return np.c_[out[:, 0], out[:, 2], -out[:, 1]]

    def project(self, p):
        """Points (x right, y up, z to the camera) to pixels."""
        k = self.size / 2 / 1.9 * FAR
        d = FAR + self.camera_z - p[..., 2]
        return np.stack([self.size / 2 + p[..., 0] / d * k, self.size / 2 - (p[..., 1] - self.middle[2]) / d * k], -1)

    def under(self, pixel):
        start = Vector(self.camera.location)
        q = (np.array(pixel) - self.size / 2) / (self.size / 2) * 1.9 / FAR
        hit, _, face, _ = self.tree.ray_cast(start, Vector((q[0], 1, -q[1])).normalized())
        if hit is None:
            return None
        f = self.faces[face]
        a = np.maximum(1e-6, np.linalg.norm(self.v[f] - np.array(hit), axis=1))
        w = 1 / a**2
        return f, w / w.sum()


def similarity(a, b):
    """Scale, turn and shift that bring points a onto b."""
    ma, mb = a.mean(0), b.mean(0)
    u, s, vt = np.linalg.svd((a - ma).T @ (b - mb))
    r = (u @ vt).T
    k = s.sum() / ((a - ma) ** 2).sum()
    return lambda p: (p - ma) @ r.T * k + mb


def stance(x, p):
    """How a head with points x (3D) is turned when its marks lie at p (pixels, y down)."""
    q = np.c_[p[:, 0], -p[:, 1]]
    m = np.linalg.lstsq(np.c_[x, np.ones(len(x))], q, rcond=None)[0][:3].T
    a, b = m
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    c = np.cross(a, b)
    u, _, vt = np.linalg.svd(np.array([a, b, c / np.linalg.norm(c)]))
    return u @ vt


MM = 0.0095  # one millimetre in MakeHuman's measure
# measured against the picture afterwards: lids too open, lips too thin, jaw a little narrow. marks, millimetres to the side, up, forward, reach
TRIM = [
    ([161, 160, 159, 158, 157], (0, -2.5, 0), 3.6),
    ([163, 144, 145, 153, 154], (0, 0.45, 0), 2.6),
    ([40, 39, 37, 0], (0, 1.3, 0.2), 6.0),
    ([91, 181, 84, 17], (0, -2.4, 0.7), 7.0),
    ([132, 58, 172], (-3.0, 0, 0), 22),
    ([147, 213, 192], (-1.6, 0, 0.8), 15),
]
OTHER = {161: 388, 160: 387, 159: 386, 158: 385, 157: 384, 163: 390, 144: 373, 145: 374, 153: 380, 154: 381, 40: 270, 39: 269, 37: 267, 0: 0, 91: 321, 181: 405, 84: 314, 17: 17, 132: 361, 58: 288, 172: 397, 147: 376, 213: 433, 192: 416}


def trim(points, near, mark, eyes, radius=0.150):
    """Small last corrections, alike on both sides; the lids stay outside the eyeballs."""
    out = np.zeros_like(points)
    for ids, way, reach in TRIM:
        both = [([*ids], np.array(way, float)), ([OTHER[i] for i in ids], np.array(way, float) * [-1, 1, 1])]
        k = [np.exp(-((cKDTree(np.concatenate([mark[i][:-1] + (mark[i][1:] - mark[i][:-1]) * t for t in np.linspace(0, 1, 5)])).query(points[near])[0] / (reach * MM)) ** 2)) for i, _ in both]
        s = np.maximum(k[0] + k[1], 1e-12)
        top = np.maximum(k[0], k[1])
        out[near] += (top * k[0] / s)[:, None] * both[0][1] * MM + (top * k[1] / s)[:, None] * both[1][1] * MM
    q = points[near] + out[near]
    for e in eyes:
        d = q - e
        r = np.linalg.norm(d, axis=1)
        was = np.linalg.norm(points[near] - e, axis=1)
        low = (r < np.minimum(was, radius + 0.012)) & (was < 0.25)
        q[low] = e + d[low] / r[low, None] * np.minimum(was, radius + 0.012)[low, None]
    out[near] = q - points[near]
    return out


def main(data, task, work, out, rounds, *pictures):
    points, _, faces = base.read_obj(f"{data}/3dobjs/base.obj")
    base.shape(points, data)
    quads = np.array([f if len(f) == 4 else f + [f[-1]] for g, f, _ in faces if g == "body"])
    eye = [sorted({i for g, f, _ in faces if g == f"joint-{s}-eye" for i in f}) for s in "lr"]
    quads = quads[points[quads].mean(1)[:, 1] > points[eye[0], 1].mean() - 2.6]
    names, moves = sliders(data, len(points))
    log = lambda *a: print(*a, flush=True)
    log(len(names), "sliders,", len(pictures), "pictures")
    near = np.unique(quads)
    lip = (np.abs(target(data, "mouth/mouth-lowerlip-volume-incr", len(points)) + target(data, "mouth/mouth-upperlip-volume-incr", len(points))).sum(1) > 0.004)[quads].all(1)
    studio = Studio(quads, lip, np.zeros(len(quads), bool), 760)
    goals = [marks(task, p) for p in pictures]
    log("faces found:", [g is not None for g in goals])
    twin = cKDTree(points[near]).query(points[near] * [-1, 1, 1])[1]
    amount, extra, first = np.zeros(len(names)), np.zeros_like(points), points.copy()
    turns = [np.eye(3)] * len(goals)
    spot = None  # where each mark lies on the head
    rounds = int(rounds)
    for turn in range(rounds):
        now = first + np.tensordot(amount, moves, 1) + extra
        eyes = np.array([now[e].mean(0) for e in eye])
        rows, wish, pulls = [], [], []
        for k, goal in enumerate(goals):
            if goal is None:
                continue
            if k and spot is not None and turn < 3:
                turns[k] = stance(spot, goal[:468]) if turn < 2 else turns[k] @ stance(spot, seen_before[k][:468]).T @ stance(spot, goal[:468])
            studio.draw(now, eyes, f"{work}/face_{turn}_{k}.png", turns[k])
            seen = marks(task, f"{work}/face_{turn}_{k}.png")
            if seen is None:
                log("round", turn, "view", k, "no face found on the drawing")
                continue
            if turn == 0 and k == 0:
                seen_before = {}
            seen_before[k] = seen
            hits = [(i, h) for i in range(468) if (h := studio.under(seen[i]))]
            idx = np.array([i for i, _ in hits])
            f, w = np.array([h[0] for _, h in hits]), np.array([h[1] for _, h in hits])
            at = lambda m: (m[f] * w[..., None]).sum(1)
            here, face = at(now), at(studio.normals())
            if k == 0:
                spot = np.zeros((468, 3))
                spot[idx] = here
            open_ = face[:, 2] > (0.0 if k == 0 else 0.3)
            idx, f, w = idx[open_], f[open_], w[open_]
            want = similarity(goal[idx], seen[idx])(goal)
            err = np.linalg.norm(want - seen, axis=1)[idx] / studio.size * 380
            log("round", turn, "view", k, "turned", np.degrees(np.arctan2(turns[k][0, 2], turns[k][2, 2])).round(), "mean error", err.mean().round(1), "mm, worst", err.max().round(1))
            here = at(now)
            pix = studio.size / 2 / 1.9 * FAR / (FAR + 0.0)
            need = np.c_[(want - seen)[idx, 0] / pix, -(want - seen)[idx, 1] / pix]
            share = 1.0 if k == 0 else 0.55
            for a in (0, 1):
                axis = turns[k][a]
                rows.append(share * np.array([at(m) @ axis for m in moves]).T)
                wish.append(share * need[:, a])
                pulls.append((idx, here, np.repeat(axis[None], len(idx), 0), need[:, a], np.full(len(idx), share)))
        A, y = np.concatenate(rows), np.concatenate(wish)
        if turn < rounds - 2:
            keep = np.linalg.norm(A, axis=0) > 1e-3
            soft = 0.30
            fit = lsq_linear(np.r_[A[:, keep], soft * np.eye(keep.sum())], np.r_[y + A[:, keep] @ amount[keep], np.zeros(keep.sum())], (0, 0.9))
            amount[keep] = fit.x
            continue
        # what the sliders cannot do: every mark pulls its own place, as far as the views agree
        I, H, X, N, Sh = (np.concatenate(c) for c in zip(*pulls))
        place, pull_ = [], []
        for i in np.unique(I):
            on = I == i
            M = X[on] * Sh[on, None]
            place.append(H[on].mean(0))
            pull_.append(np.linalg.solve(M.T @ M + 0.12 * np.eye(3), M.T @ (N[on] * Sh[on])))
        place, pull_ = np.array(place), np.array(pull_)
        pull = RBFInterpolator(place, pull_, smoothing=0.04, kernel="thin_plate_spline", neighbors=120)
        gap = cKDTree(place).query(now[near])[0]
        fade = np.clip(1 - (gap - 0.12) / 0.55, 0, 1)
        move = np.clip(pull(now[near]), -0.12, 0.12) * (fade * fade * (3 - 2 * fade))[:, None]
        move = move * 0.6 + move[twin] * [-1, 1, 1] * 0.4
        extra[near] += move
        for e in eye:
            extra[e] = extra[e] * 0 + pull(eyes)[eye.index(e)] * [1, 1, 0.5]
    for k, v in sorted(zip(names, amount), key=lambda x: -x[1])[:22]:
        log(" ", k, v.round(2))
    move = np.tensordot(amount, moves, 1) + extra
    np.savez(f"{work}/plain_face.npz", move=move)
    for path, k in CHEEK.items():
        for s in "lr":
            move += k * target(data, path.format(s=s), len(points))
    now = first + move
    eyes = np.array([now[e].mean(0) for e in eye])
    studio.draw(now, eyes, f"{work}/face_marks.png")
    seen = marks(task, f"{work}/face_marks.png")
    under = [studio.under(p) for p in seen[:468]]
    f, w = np.array([h[0] for h in under]), np.array([h[1] for h in under])
    move += trim(now, near, (now[f] * w[..., None]).sum(1), eyes)
    now = first + move
    for k in range(len(goals)):
        studio.draw(now, np.array([now[e].mean(0) for e in eye]), f"{work}/face_done_{k}.png", turns[k])
    np.savez(out, move=move, sliders=np.array(names), amount=amount, turns=np.array(turns), mark_face=f, mark_weight=w)


if __name__ == "__main__":
    main(*sys.argv[1:])
