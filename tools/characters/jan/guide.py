"""Reads a 3D shape that Pixal3D made of pictures and looks at it with rays: for bag.py.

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
