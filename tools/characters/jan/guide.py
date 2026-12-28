"""Reads a 3D shape that Pixal3D made of pictures and looks at it with rays: for bag.py, and for fit.py and skin.py, where it guides his head.

The folder with embreex has to be in sys.path first. The shape as it comes: up is +y, the front looks to -z.
"""

import json
import struct
import time

import cv2
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

START = time.time()
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
linear = lambda c: np.where(c < 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c < 0.0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - 0.055)
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)


def said(*t):
    print(f"{time.time() - START:5.0f} s", *t, flush=True)


def scene(triangles):
    s = rtcore_scene.EmbreeScene()
    TriangleMesh(s, triangles.astype(np.float32))
    return s


def sample(picture, uv):
    h, w = picture.shape[:2]
    n = -(-len(uv) // 1024)
    a = np.zeros((n * 1024, 2), np.float32)
    a[: len(uv)] = np.c_[uv[:, 0] * w - 0.5, uv[:, 1] * h - 0.5]
    a = a.reshape(n, 1024, 2)
    return cv2.remap(picture, a[..., 0], a[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape((n * 1024,) + picture.shape[2:])[: len(uv)]


class Camera:
    def __init__(self, v):
        yaw, pitch, roll = np.radians(v[:3])
        self.dist, self.tan, self.at = v[3], v[4], np.array(v[5:])
        self.f = np.array([-np.sin(yaw) * np.cos(pitch), -np.sin(pitch), np.cos(yaw) * np.cos(pitch)])
        side = unit(np.cross(self.f, [0, 1, 0]))
        up = np.cross(side, self.f)
        self.r, self.u = np.cos(roll) * side + np.sin(roll) * up, np.cos(roll) * up - np.sin(roll) * side
        self.o = np.array([0, 0.02, 0]) - self.f * self.dist

    def rays(self, n, w):
        x, y = np.meshgrid((np.arange(w) + 0.5) / n * 2 - w / n - self.at[0], 1 - (np.arange(n) + 0.5) / n * 2 - self.at[1])
        return unit(self.f + (x[..., None] * self.r + y[..., None] * self.u) * self.tan).reshape(-1, 3).astype(np.float32)

    def look(self, p, n, w):
        """Column and row in a picture of n rows and w columns."""
        q = p - self.o
        z = (q @ self.f) * self.tan
        return np.c_[((q @ self.r) / z + self.at[0] + w / n) / 2 * n - 0.5, (1 - (q @ self.u) / z - self.at[1]) / 2 * n - 0.5]


class Model:
    def __init__(self, path):
        d = open(path, "rb").read()
        n = struct.unpack("<I", d[12:16])[0]
        j, b = json.loads(d[20 : 20 + n]), d[28 + n :]

        def part(i, kind, width):
            a = j["accessors"][i]
            return np.frombuffer(b, kind, a["count"] * width, j["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, width)

        def picture(i):
            v = j["bufferViews"][j["images"][i]["bufferView"]]
            return cv2.cvtColor(cv2.imdecode(np.frombuffer(b, np.uint8, v["byteLength"], v.get("byteOffset", 0)), cv2.IMREAD_COLOR), cv2.COLOR_BGR2RGB)

        p = j["meshes"][0]["primitives"][0]
        a = p["attributes"]
        self.P, self.N, self.uv = part(a["POSITION"], "<f4", 3).astype(float), unit(part(a["NORMAL"], "<f4", 3).astype(float)), part(a["TEXCOORD_0"], "<f4", 2).astype(float)
        self.F, self.colour, self.metal = part(p["indices"], "<u4", 1).astype(np.int64).reshape(-1, 3), picture(0), picture(1)
        self.same = np.unique(np.round(self.P * 20000).astype(np.int64), axis=0, return_inverse=True)[1].ravel()


def similar(a, b, w):
    """Turn, size and place that bring points a onto b."""
    w = w / w.sum()
    ma, mb = w @ a, w @ b
    U, S, V = np.linalg.svd(((b - mb) * w[:, None]).T @ (a - ma))
    flip = np.array([1, 1, np.sign(np.linalg.det(U @ V))])
    R = U @ (flip[:, None] * V)
    k = (S * flip).sum() / (w @ ((a - ma) ** 2).sum(1))
    return lambda p: (p - ma) @ R.T * k + mb


class Face(Model):
    """A made head, laid over his own."""

    def __init__(self, path, find):
        """find: gives the marks of a face in a picture."""
        super().__init__(path)
        s, n = scene(self.P[self.F]), 1024
        at, sure = np.zeros((468, 3)), np.zeros(468)
        for yaw in (0, -38, 38):
            cam = Camera((yaw, 0, 0, 4.0, 0.15, 0, 0))
            d = cam.rays(n, n)
            h = s.run(np.tile(cam.o.astype(np.float32), (len(d), 1)), d, output=1)
            on = h["primID"] >= 0
            b, f = np.stack([1 - h["u"] - h["v"], h["u"], h["v"]], 1), self.F[h["primID"]]
            im = np.full((n * n, 3), 200, np.uint8)
            im[on] = sample(self.colour, np.einsum("ij,ijk->ik", b[on], self.uv[f[on]]))
            m = find(im.reshape(n, n, 3))
            if m is None:
                said("no face found from", yaw)
                continue
            i = (np.clip(m[:468].round().astype(int), 0, n - 1) @ [1, n]).ravel()
            N = unit(np.einsum("ij,ijk->ik", b[i], self.N[f[i]]))
            k = np.clip(-(N @ cam.f) - 0.35, 0, 1) ** 2 * on[i]
            at += k[:, None] * np.einsum("ij,ijk->ik", b[i], self.P[f[i]])
            sure += k
        self.at, self.sure = at / np.maximum(sure, 1e-9)[:, None], np.minimum(sure, 0.4)

    def lay(self, marks, sure):
        """Over the marks of his head."""
        for _ in range(4):  # marks that lie elsewhere on the two count less
            to = similar(self.at, marks, self.sure * sure + 1e-9)
            off = np.linalg.norm(to(self.at) - marks, axis=1)
            sure = sure / (1 + (off / 0.004) ** 2)
        self.set(to)
        return np.median(off[self.sure > 0.05]) * 1000

    def set(self, to):
        self.at, self.P = to(self.at), to(self.P)
        g = np.cross(self.P[self.F[:, 1]] - self.P[self.F[:, 0]], self.P[self.F[:, 2]] - self.P[self.F[:, 0]])
        N = np.zeros_like(self.P)
        [np.add.at(N, self.same[self.F[:, j]], g) for j in range(3)]
        self.N, self.s = unit(N[self.same]), scene(self.P[self.F])

    def above(self, p, n, reach):
        """How far the made skin lies over points with these normals, its own normal there and its colour; nothing (nan) where it is not near."""
        h = self.s.run((p + n * reach).astype(np.float32), (-n).astype(np.float32), output=1)
        b, f = np.stack([1 - h["u"] - h["v"], h["u"], h["v"]], 1), self.F[h["primID"]]
        far = np.where((h["primID"] >= 0) & (h["tfar"] < 2 * reach), reach - h["tfar"], np.nan)
        return far, unit(np.einsum("ij,ijk->ik", b, self.N[f])), sample(self.colour, np.einsum("ij,ijk->ik", b, self.uv[f]))

    def close(self, head, rounds=12):
        """Nearer still, once his head has its shape: skin on skin."""
        v = np.unique(head.tri[head.tkind == 0])
        v = v[(head.n[v, 1] < -0.2) & (head.p[v, 2] > 1.54)]
        for _ in range(rounds):
            far = self.above(head.p[v], head.n[v], 0.010)[0]
            ok = np.abs(far) < 0.006
            on = head.p[v[ok]] + head.n[v[ok]] * far[ok, None]
            self.set(similar(on, head.p[v[ok]], 1 / (1 + (far[ok] / 0.002) ** 2)))
        return np.abs(far[ok]).mean() * 1000
