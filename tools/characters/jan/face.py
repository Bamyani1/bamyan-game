"""Shapes MakeHuman's head (CC0) after a front picture: his own sliders first, then a soft pull for the rest.

python face.py <mpfb data> <face.task of MediaPipe> <front.png> <work dir> <out.npz> [rounds]
Both faces are read by the same landmark finder, so its habits cancel out. Only the shape is taken, no colour.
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

import base

FAR = 17.0  # camera to face in decimetres
PARTS = ("cheek", "chin", "eyes", "eyebrows", "forehead", "head", "mouth", "nose")
SKIP = ("age", "head-trans", "bag", "cleft", "neck", "laugh", "dimples", "push", "angle-in", "angle-out", "eyebrows")
CHEEK = {"cheek/{s}-cheek-volume-incr": 0.35, "cheek/{s}-cheek-inner-incr": 0.15}  # fuller than the picture, as asked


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

    def draw(self, points, eyes, path):
        for o in [o for o in bpy.data.objects if o.type == "MESH"]:
            bpy.data.objects.remove(o)
        v = np.c_[points[:, 0], -points[:, 2], points[:, 1]]
        self.middle = np.r_[0, 0, eyes.mean(0)[1] - 0.25]
        self.camera.location, self.camera.rotation_euler = (0, -FAR - eyes[0, 2], self.middle[2]), (np.pi / 2, 0, 0)
        mesh = bpy.data.meshes.new("head")
        mesh.from_pydata(v.tolist(), [], self.faces.tolist())
        for m in self.colours:
            mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index", np.where(self.lip, 3, np.where(self.brow, 4, 0)))
        mesh.shade_smooth()
        self.scene.collection.objects.link(bpy.data.objects.new("head", mesh))
        for e in eyes:
            for r, back, k in ((0.118, 0, 1), (0.0605, 0.0625, 2)):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(e[0], -e[2] - back, e[1]))
                bpy.context.object.data.materials.append(self.colours[k])
                bpy.context.object.data.shade_smooth()
        self.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        self.tree = BVHTree.FromPolygons(v.tolist(), self.faces.tolist())
        self.v = v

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


def main(data, task, picture, work, out, rounds="4"):
    points, _, faces = base.read_obj(f"{data}/3dobjs/base.obj")
    base.shape(points, data)
    quads = np.array([f if len(f) == 4 else f + [f[-1]] for g, f, _ in faces if g == "body"])
    eye = [sorted({i for g, f, _ in faces if g == f"joint-{s}-eye" for i in f}) for s in "lr"]
    top = points[quads].mean(1)[:, 1] > points[eye[0], 1].mean() - 2.6
    quads = quads[top]
    import json

    paint = lambda n: json.load(gzip.open(f"{data}/uv_layers/{n}.json.gz"))
    names, moves = sliders(data, len(points))
    print(len(names), "sliders")
    on = np.zeros(len(points), bool)
    on[np.unique(quads)] = True
    lipmove = np.abs(target(data, "mouth/mouth-lowerlip-volume-incr", len(points)) + target(data, "mouth/mouth-upperlip-volume-incr", len(points))).sum(1) > 0.004
    lip = lipmove[quads].all(1)
    studio = Studio(quads, lip, np.zeros(len(quads), bool))
    goal = marks(task, picture)
    amount, extra, first = np.zeros(len(names)), np.zeros_like(points), points.copy()
    log = lambda *a: print(*a, flush=True)
    for turn in range(int(rounds)):
        now = first + np.tensordot(amount, moves, 1) + extra
        eyes = np.array([now[e].mean(0) for e in eye])
        studio.camera_z = eyes[0, 2]
        studio.draw(now, eyes, f"{work}/face_{turn}.png")
        seen = marks(task, f"{work}/face_{turn}.png")
        if seen is None:
            raise SystemExit("no face found on the drawing")
        want = similarity(goal, seen)(goal)
        err = np.linalg.norm(want - seen, axis=1)
        log("round", turn, "mean error", (err.mean() / studio.size * 380).round(1), "mm, worst", (err.max() / studio.size * 380).round(2))
        hits = [(i, h) for i in range(468) if (h := studio.under(seen[i]))]
        idx = np.array([i for i, _ in hits])
        f, w = np.array([h[0] for _, h in hits]), np.array([h[1] for _, h in hits])
        at = lambda m: (m[f] * w[..., None]).sum(1)
        d = FAR + studio.camera_z - at(now)[:, 2]
        pix = studio.size / 2 / 1.9 * FAR / d
        need = np.c_[(want - seen)[idx, 0] / pix, -(want - seen)[idx, 1] / pix]
        if turn < int(rounds) - 2:
            A = np.array([at(m)[:, :2].ravel() for m in moves]).T
            keep = np.linalg.norm(A, axis=0) > 1e-3
            soft = 0.22
            fit = lsq_linear(np.r_[A[:, keep], soft * np.eye(keep.sum())], np.r_[(need.ravel() + A[:, keep] @ amount[keep]), np.zeros(keep.sum())], (0, 0.9))
            amount[keep] = fit.x
        else:
            here = at(now)
            pull = RBFInterpolator(here, np.c_[need, np.zeros(len(need))], smoothing=0.02, kernel="thin_plate_spline", neighbors=120)
            near = np.where(on)[0]
            from scipy.spatial import cKDTree

            gap = cKDTree(here).query(now[near])[0]
            fade = np.clip(1 - (gap - 0.12) / 0.55, 0, 1)
            move = pull(now[near]) * (fade * fade * (3 - 2 * fade))[:, None]
            move[:, 0] = np.clip(move[:, 0], -0.12, 0.12)
            extra[near] += np.clip(move, -0.12, 0.12)
            for e in eye:
                extra[e] = 0
                extra[e] += pull(eyes)[eye.index(e)] * [1, 1, 0]
    for k, v in sorted(zip(names, amount), key=lambda x: -x[1])[:22]:
        log(" ", k, v.round(2))
    move = np.tensordot(amount, moves, 1) + extra
    np.savez(f"{work}/plain_face.npz", move=move)
    for path, k in CHEEK.items():
        for s in "lr":
            move += k * target(data, path.format(s=s), len(points))
    now = first + move
    studio.draw(now, np.array([now[e].mean(0) for e in eye]), f"{work}/face_done.png")
    np.savez(out, move=move, sliders=np.array(names), amount=amount)


if __name__ == "__main__":
    main(*sys.argv[1:])
