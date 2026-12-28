"""Jan's backpack from the 3D model that Pixal3D made of its own pictures: cuts away what does not belong to him and lays the real cloth of the pictures on it.

python bag.py <detailed.glb> <folder of the pictures> <work> <folder for the pictures of cloth> <pip folder: xatlas, embreex>
Writes <work>/bag.npz with the bag and its bottle, for pack.py, and bag_col.jpg, bag_nor.jpg, bag_rough.jpg, and strap_col.jpg for the shoulder straps.
The model: up is +y, the outer side looks to -z, his back is at +z. For him: side, outwards and up, in metres from the lower edge of the back.
"""

import json
import struct
import sys
import time

import bpy  # wear.py needs it first
import cv2
import numpy as np

sys.path.append(sys.argv[5])
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import binary_erosion, distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

import skin
from wear import turned

SIZE = 4096
# Where the camera of each picture stood: yaw, pitch, roll, distance, tangent of half the angle, place in the picture (found by laying the model over the pictures).
VIEWS = {
    "front": ("sheet", (0, 0), (0.004, 0.481, -0.065, 3.592, 0.154, -0.01, 0.024)),
    "right": ("sheet", (0, 1), (-90.75, 0.898, -0.182, 3.108, 0.18, 0.108, 0.028)),
    "back": ("sheet", (1, 0), (180.091, -0.307, -0.479, 3.31, 0.168, 0.012, 0.015)),
    "left": ("sheet", (1, 1), (89.819, 0.962, 0.116, 3.087, 0.18, -0.098, 0.035)),
    "angle": ("angled", None, (-28.203, 8.522, 2.991, 3.295, 0.178, -0.006, 0.066)),
    "top": ("top_bottom", (0, 0), (-5.489, 65.379, -4.687, 2.694, 0.196, 0.007, 0.06)),
}
BOTTLE = np.array([-0.3155, -0.0625])  # x and z of its middle
STEEL = [(0.0378, 0.090), (0.0378, 0.158), (0.0355, 0.172), (0.029, 0.184), (0.021, 0.192), (0.0170, 0.197), (0.0165, 0.204)]  # radius and height; the rest is in its pocket
SCALE = np.array([0.624, 0.624 * 0.92, 0.624])  # its side, depth and height for him; as deep as made it would stand out too far behind him
WIDE = SIZE / 1250 * SCALE[0]  # metres of cloth that the flat picture is wide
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


def him(p):
    return np.c_[p[:, 0], 0.094 - p[:, 2], p[:, 1] + 0.432] * SCALE


def model(q):
    q = q / SCALE
    return np.c_[q[:, 0], q[:, 2] - 0.432, 0.094 - q[:, 1]]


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


def shade(m, s, points, normals, many=48, far=0.35):
    """How much of the sky each point sees."""
    g = (np.arange(many) + 0.5) / many
    turn = np.arange(many) * 2.39996
    t = unit(np.cross(normals, np.where(np.abs(normals[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]])))
    b = np.cross(normals, t)
    o, got = (points + normals * 0.0015).astype(np.float32), np.zeros(len(points))
    for x, y, z in np.c_[np.sqrt(g) * np.cos(turn), np.sqrt(g) * np.sin(turn), np.sqrt(1 - g)]:
        h = s.run(o, (t * x + b * y + normals * z).astype(np.float32), output=1)
        got += np.where(h["primID"] >= 0, np.clip(h["tfar"] / far, 0, 1), 1)
    return got / many


def in_handle(c):
    return (c[:, 1] > 0.371) & (c[:, 0] > -0.1035) & (c[:, 0] < 0.0905)


def cut(m, gone):
    """The triangles that stay. Gone are its shoulder straps, the two flaps beside the handle, the bottle (pack.py turns a round one) and all that nobody sees, such as the inner side of the cloth."""
    A = m.P[m.F]
    c, g = A.mean(1), unit(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]))
    x, y, z = c.T
    high = np.linspace(-0.42, 0.36, 40)
    hit = scene(A).run(np.c_[np.zeros(40), high, np.full(40, 0.9)].astype(np.float32), np.tile(np.float32([0, 0, -1]), (40, 1)), output=1)
    panel = np.interp(y, high, 0.9 - hit["tfar"])  # his side of the bag, by height
    handle = in_handle(c)
    gone = gone | (z > panel + 0.010) & ~handle
    gone |= ~handle & (z > 0.012) & ((np.abs(x) > 0.088) & (y > 0.366) | (np.abs(x) > 0.165) & (y > 0.352))
    gone |= (x < -0.0935) & (y > 0.372) & (z > 0.012)
    gone |= (np.abs(x) < 0.225) & (y > 0.296) & (y < 0.372) & (z > np.where(y > 0.325, 0.008, 0.026)) & ~handle  # where the straps were sewn on: fill() closes it
    gone |= (np.abs(x) > 0.205) & (y > -0.375) & (y < -0.195) & (z > 0.055)
    r = np.hypot(x - BOTTLE[0], z - BOTTLE[1])
    gone |= (r < 0.0645) & (y > -0.116) & (y < 0.005) & (x < -0.262) | (r < 0.056) & (y > -0.01) & (y < 0.11) & (x < -0.286)
    return seen(m, ~gone)


def seen(m, keep, closed=()):
    """Drops what nobody sees from outside, such as the inner side of the cloth, and crumbs."""
    A = m.P[m.F]
    c, g = A.mean(1), unit(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]))
    i = np.flatnonzero(keep)
    s, free = scene(np.concatenate([A[keep]] + [p[f] for p, f, _ in closed])), np.zeros(len(i))
    bare = np.zeros(len(i))  # how much of the sky the wrong side sees: a curled rag
    for d in unit(np.random.default_rng(2).normal(size=(90, 3))):
        front = np.where((g[i] @ d)[:, None] > 0, d, -d).astype(np.float32)
        free += s.run((c[i] + g[i] * 0.0008).astype(np.float32), front, query="OCCLUDED") < 0
        if closed:
            bare += s.run((c[i] - g[i] * 0.0008).astype(np.float32), -front, query="OCCLUDED") < 0
    keep = keep.copy()
    keep[i[(free < (4 if closed else 3)) | (bare > 14)]] = False
    e = m.same[m.F[keep]]
    e2 = np.concatenate([e[:, :2], e[:, 1:]])
    part = connected_components(coo_matrix((np.ones(len(e2)), e2.T), (m.same.max() + 1,) * 2))[1][e[:, 0]]
    keep[np.flatnonzero(keep)[np.bincount(part)[part] < 90]] = False
    return keep


HOLES = [  # where the straps and the bottle were: right and up in a view along `way`, what belongs to the outer side there, and how far the new cloth may go
    ((-0.226, 0.226, 0.10, 0.36), (0, 0.6, 0.8), lambda p: (p[:, 2] > 0.022 - 0.6 * np.maximum(p[:, 1] - 0.33, 0)) & ~((p[:, 1] > 0.345) & (np.abs(p[:, 0]) < 0.112) & (p[:, 2] > 0.028)), lambda p: (p[:, 1] > 0.27) & (p[:, 1] < 0.386 - 4 * np.maximum(np.abs(p[:, 0]) - 0.1, 0) ** 2))
] + [
    ((min(s * 0.105, s * 0.225), max(s * 0.105, s * 0.225), -0.40, -0.17), (s * 0.6, 0, 0.8), lambda p: (p[:, 2] > 0.02) & (np.abs(p[:, 0]) > 0.15), lambda p: (p[:, 2] > 0) & (np.abs(p[:, 0]) > 0.15)) for s in (-1, 1)
] + [((-0.13, 0.01, -0.13, 0.125), (-1, 0, 0), lambda p: (p[:, 0] < -0.225) & (p[:, 0] > -0.30), lambda p: p[:, 0] > -0.31)]


def fill(m, keep, box, way, outer, inside, step=0.004):
    """A smooth piece of cloth over a hole: it lies a little deeper than what is around it, and rags that stick out of it are cut off."""
    way = np.array(way, float)
    right = unit(np.cross([0, 1.0, 0], way))
    up = np.cross(way, right)
    X, T = np.meshgrid(np.arange(box[0], box[1], step), np.arange(box[2], box[3], step))
    o = (right * X.reshape(-1, 1) + up * T.reshape(-1, 1) + way).astype(np.float32)
    h = scene(m.P[m.F[keep]]).run(o, np.tile((-way).astype(np.float32), (len(o), 1)), output=1)
    p = o - way * np.minimum(h["tfar"], 9)[:, None]
    good = (h["primID"] >= 0) & ((unit(h["Ng"]) @ way) > 0.2) & outer(p)
    d, good = np.where(good, 1 - h["tfar"], 0).reshape(X.shape), good.reshape(X.shape)
    near = distance_transform_edt(~good, return_distances=False, return_indices=True)
    z = d[near[0], near[1]]
    for _ in range(4000):
        q = np.pad(z, 1, "edge")
        z = np.where(good, d, (q[2:, 1:-1] + q[:-2, 1:-1] + q[1:-1, 2:] + q[1:-1, :-2]) / 4)
    P = (o - way + way * (z - 0.001 - 0.0022 * distance_transform_edt(good)).reshape(-1, 1)).astype(float)  # its rim dives under the old cloth
    on = (distance_transform_edt(good) < 5) & inside(P).reshape(X.shape)
    i = np.arange(X.size).reshape(X.shape)
    q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1)[on[:-1, :-1] & on[1:, 1:] & on[1:, :-1] & on[:-1, 1:]]
    part = connected_components(coo_matrix((np.ones(3 * len(q)), (np.tile(q[:, 0], 3), q[:, 1:].T.ravel())), (X.size,) * 2))[1][q[:, 0]]
    q = q[part == np.argmax(np.bincount(part))]
    F = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    c = m.P[m.F].mean(1)
    j, k = ((c @ right - box[0]) / step).round().astype(int), ((c @ up - box[2]) / step).round().astype(int)
    near = (j >= 0) & (k >= 0) & (j < X.shape[1]) & (k < X.shape[0])
    j, k = np.clip(j, 0, X.shape[1] - 1), np.clip(k, 0, X.shape[0] - 1)
    above = c @ way - z[k, j]
    keep &= ~(near & (on & ~good)[k, j] & (above > 0.0005) & (above < 0.08) & ~in_handle(c))
    # its rim is sewn to the nearest old cloth, and what is beside the rim follows
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
    e, times = np.unique(e, axis=0, return_counts=True)
    rim = np.unique(e[times == 1])
    old = np.unique(m.F[keep])
    far, i = cKDTree(m.P[old]).query(P[rim])
    rim, i = rim[far < 0.035], old[i[far < 0.035]]
    move, fixed = np.zeros_like(P), np.zeros(len(P), bool)
    move[rim], fixed[rim] = m.P[i] - m.N[i] * 0.0012 - P[rim], True
    to = coo_matrix((np.ones(2 * len(e)), np.concatenate([e, e[:, ::-1]]).T), (len(P),) * 2).tocsr()
    even = np.maximum(np.asarray(to.sum(1)), 1)
    for _ in range(40):
        move = np.where(fixed[:, None], move, to @ move / even)
    at = np.c_[X.ravel() - box[0], T.ravel() - box[2]]
    lining = P - unit(way) * 0.012  # shows cloth, not sky, where the seam leaves a gap
    return np.r_[P + move, lining], np.r_[F, F + len(P)], np.r_[at, at]


def light_patch(m, step=0.004):
    """The light patch came with dents and holes where the picture has a faint stain. A smooth sheet takes the place of all but its frayed edge: its points, triangles, place in it in units, and which old triangles go."""
    lab = cv2.cvtColor((sample(m.colour, m.uv) / 255.0).astype(np.float32)[None], cv2.COLOR_RGB2LAB)[0]
    x, y, z = m.P.T
    f = lambda x, y: np.c_[np.ones(len(x)), x, y, x * x, x * y, y * y, x**3, x * x * y, x * y * y, y**3]
    use = np.flatnonzero((lab[:, 0] > 49) & (lab[:, 2] > 2) & (np.abs(x) < 0.17) & (y > 0.12) & (y < 0.36) & (z < -0.18))
    for _ in range(4):
        a = np.linalg.lstsq(f(x[use], y[use]), z[use], rcond=None)[0]
        use = use[np.abs(z[use] - f(x[use], y[use]) @ a) < 0.004]
    lo, hi = np.percentile(m.P[use, :2], [2, 98], axis=0) + [[0.007], [-0.007]]
    c = m.P[m.F].mean(1)
    gone = (c[:, :2] > lo).all(1) & (c[:, :2] < hi).all(1) & (np.abs(c[:, 2] - f(c[:, 0], c[:, 1]) @ a) < 0.022)
    X, Y = np.meshgrid(np.linspace(lo[0] - 0.0065, hi[0] + 0.0065, 42), np.linspace(lo[1] - 0.0065, hi[1] + 0.0065, 28))
    p = np.c_[X.ravel(), Y.ravel(), f(X.ravel(), Y.ravel()) @ a + 0.0003]
    i = np.arange(X.size).reshape(X.shape)
    q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
    said("light patch", lo.round(3), hi.round(3), gone.sum(), "old triangles go")
    return p, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), p[:, :2] - p[0, :2], gone


def free_place(on, size):
    """An empty corner of the flat picture for something so many points wide and high, made smaller until it fits."""
    s = cv2.integral(on.astype(np.uint8))
    for k in 0.9 ** np.arange(16):
        w, h = np.ceil(size * k).astype(int) + 8
        q = s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w]
        y, x = np.unravel_index(np.argmin(q), q.shape)
        if q[y, x] == 0:
            return y, x, h, w, k
    raise ValueError("no empty place")


def views(folder):
    """Each picture with what is the backpack in it."""
    for name, (file, place, at) in VIEWS.items():
        p = cv2.cvtColor(cv2.imread(f"{folder}/backpack_{file}_1.jpg"), cv2.COLOR_BGR2RGB)
        if place:
            h, w = p.shape[0] // (2 if file == "sheet" else 1), p.shape[1] // 2
            p = p[h * place[0] : h * (place[0] + 1), w * place[1] : w * (place[1] + 1)]
        p = p[6:-6, 6:-6].copy()
        f = p / 255.0
        sure = (blur((f.max(2) - f.min(2)) / np.maximum(f.max(2), 0.01), 1.2) > 0.10) | (f.max(2) < 0.55)
        g = np.where(sure, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
        g[binary_erosion(sure, iterations=3)] = cv2.GC_FGD
        g[cv2.dilate(sure.astype(np.uint8), np.ones((29, 29))) == 0] = cv2.GC_BGD
        cv2.grabCut(cv2.cvtColor(p, cv2.COLOR_RGB2BGR), g, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
        yield name, p, ((g == 1) | (g == 3)).astype(np.uint8), Camera(at)


def marks(picture, on, s):
    """What a picture and the model have in common: edges and folds, not colours."""
    g, w = cv2.cvtColor(picture, cv2.COLOR_RGB2LAB)[..., 0].astype(np.float32) * on, on.astype(np.float32)
    even = np.maximum(blur(w, s), 0.05)
    d = (g - blur(g, s) / even) * w
    return np.clip(np.where(on > 0, 128 + 45 * d / np.maximum(np.sqrt(blur(d * d, s) / even), 3), 20), 0, 255).astype(np.uint8)


def drawn_to(m, whole, dark, picture, on, cam, n=1012):
    """How far each point of the model has to go to find its own place in the picture: the model as the studio would show it is matched with the picture, stiffly."""
    w = round(picture.shape[1] / picture.shape[0] * n)
    d = cam.rays(n, w)
    h = whole.run(np.tile(cam.o.astype(np.float32), (len(d), 1)), d, output=1)
    hit = h["primID"] >= 0
    b, F = np.stack([1 - h["u"] - h["v"], h["u"], h["v"]], 1)[hit], m.F[h["primID"][hit]]
    N = unit(np.einsum("ij,ijk->ik", b, m.N[F]))
    light = (0.45 + 0.35 * np.clip(N[:, 1], 0, 1) + 0.35 * np.clip(-(N @ cam.f), 0, 1)) * (0.25 + 0.75 * (b * dark[F]).sum(1))
    me = np.full((n * w, 3), 240, np.uint8)
    me[hit] = np.clip(255 * ((sample(m.colour, np.einsum("ij,ijk->ik", b, m.uv[F])) / 255.0) ** 2.2 * 1.9 * light[:, None]) ** (1 / 2.2), 0, 255)
    me, hit = me.reshape(n, w, 3), hit.reshape(n, w).astype(np.uint8)
    small, inside = cv2.resize(picture, (w, n), interpolation=cv2.INTER_AREA), cv2.resize(on, (w, n), interpolation=cv2.INTER_AREA)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flow.setFinestScale(1)
    flow.setPatchSize(16)
    flow.setPatchStride(4)
    Y, X = np.mgrid[0:n, 0:w].astype(np.float32)
    at = lambda im, D, how: cv2.remap(im, X + D[..., 0], Y + D[..., 1], how)
    g = blur(cv2.cvtColor(me, cv2.COLOR_RGB2GRAY), 1.5).astype(np.float32)
    edge = np.clip(np.hypot(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)) / 40, 0.03, 1)
    D = np.zeros((n, w, 2), np.float32)
    for s, stiff in ((26, 44), (26, 34), (26, 26), (20, 20), (20, 20), (20, 16), (20, 16), (20, 16)):
        a, i = marks(me, hit, s), at(inside, D, cv2.INTER_NEAREST)
        b = marks(at(small, D, cv2.INTER_LINEAR), i, s)
        go, back = flow.calc(a, b, None), flow.calc(b, a, None)
        q = (hit * (np.hypot(*(go + at(back, go, cv2.INTER_LINEAR)).transpose(2, 0, 1)) < 1.5) * (at(i, go, cv2.INTER_NEAREST) > 0) * edge).astype(np.float32)
        z = blur(q, stiff)
        D += np.stack([blur(go[..., k] * q, stiff) for k in (0, 1)], 2) / np.maximum(z, 0.002)[..., None] * np.clip(z / 0.02, 0, 1)[..., None]
    return D


def light(normals, dark):
    """What the soft lamps of the studio can do to a cloth: numbers that make the smooth shades by direction, and the dark of the folds."""
    x, y, z = normals.T
    return np.c_[np.ones(len(x)), x, y, z, x * y, y * z, x * z, x * x - y * y, 3 * z * z - 1, np.log(np.maximum(dark, 0.08))]


LUM = np.array([0.2126, 0.7152, 0.0722])
CLOTH = 0.068  # how light the blue cloth is on average: beside the jacket it looks as in the picture


def paint(m, P, N, dark, at, steel, new, folder):
    """The colour of every point from all the pictures that see it. What none of them sees keeps the colour that the model came with, turned into that of the pictures."""
    whole = scene(m.P[m.F])
    all_dark = shade(m, whole, m.P, m.N)
    clean = cv2.cvtColor((sample(blur(m.colour, 2), at) / 255.0).astype(np.float32)[None], cv2.COLOR_RGB2LAB)[0]
    rng = np.random.default_rng(1)
    _, sort, middle = cv2.kmeans(clean[rng.integers(0, len(clean), 60000)], 14, None, (3, 60, 0.05), 4, cv2.KMEANS_PP_CENTERS)
    sort = cKDTree(middle).query(clean)[1]  # cloth, straps, zip, rope and so on
    clean[steel], sort[steel], middle = [65, 0, 0], len(middle), np.r_[middle, np.float32([[65, 0, 0]])]
    blue = (clean[:, 2] < -3) & ~steel
    seen = []
    for name, picture, on, cam in views(folder):
        D = drawn_to(m, whole, all_dark, picture, on, cam)
        n, w = D.shape[:2]
        way = cam.o - P
        far = np.linalg.norm(way, axis=1)
        way /= far[:, None]
        cos = (N * way).sum(1)
        i = np.flatnonzero(cos > 0.12)
        i = i[whole.run((P[i] + N[i] * np.where(new[i], 0.008, 0.0025)[:, None]).astype(np.float32), way[i].astype(np.float32), far[i].astype(np.float32), query="OCCLUDED") < 0]
        q = cam.look(P[i], n, w)
        uv = (q + np.stack([sample(D[..., k], (q + 0.5) / [w, n]) for k in (0, 1)], 1) + 0.5) / [w, n]
        inside = np.where(steel[i], 1, sample(blur(binary_erosion(on, iterations=3).astype(np.float32), 1.5), uv))
        c = linear(sample(picture, uv) / 255.0)
        k = np.clip((cos[i] - 0.12) / 0.5, 0, 1) ** 1.5 * np.clip(inside * 2 - 1, 0, 1) * (0.35 if name == "top" else 1)
        good = blue[i] & (k > 0.3)
        A, L = light(N[i], dark[i]), np.log(np.maximum(c @ LUM, 0.004))
        low = A @ np.linalg.lstsq(A[good].T @ A[good] + 0.01 * good.sum() * np.eye(10), A[good].T @ L[good], rcond=None)[0]
        c *= np.where(steel[i], 1, np.exp(-0.8 * (low - np.median(low[good]))))[:, None]
        c *= CLOTH / np.median((c @ LUM)[good])
        said(name, "sees", len(i))
        seen.append((i, k.astype(np.float32), c.astype(np.float32)))
    usual = np.array([np.median(np.concatenate([c[(sort[i] == s) & (k > 0.4)] for i, k, c in seen] + [np.full((1, 3), 0.03)]), 0) for s in range(len(middle))])
    rest = usual[sort] * (linear(clean_rgb(clean)) @ LUM / np.maximum((linear(clean_rgb(middle)) @ LUM)[sort], 1e-3))[:, None] ** 0.7
    sums = [np.zeros((len(P), 3), np.float32), np.zeros(len(P), np.float32)]
    for i, k, c in seen:
        apart = np.log(np.maximum(c @ LUM, 0.004) / np.maximum(rest[i] @ LUM, 0.004))
        k = k * np.where(steel[i], 1, np.exp(-((np.maximum(apart - 0.75, 0) / 0.25) ** 2)))  # a bit of a strap or of the white wall beside its place
        k = k**5 + 1e-3 * k  # the picture that looks straight at it counts most
        sums[0][i] += c * k[:, None]
        sums[1][i] += k
    a = 1e-4
    return (sums[0] + rest * a) / (sums[1] + a)[:, None]


def clean_rgb(lab):
    return np.clip(cv2.cvtColor(lab.astype(np.float32)[None], cv2.COLOR_LAB2RGB)[0], 0, 1)


def main(glb, folder, work, out, libs):
    m = Model(glb)
    *patch, gone = light_patch(m)
    keep = cut(m, gone)
    closed = [tuple(patch)] + [fill(m, keep, *hole) for hole in HOLES]
    keep = seen(m, keep, closed)
    F = m.F[keep]
    said("kept", len(F), "of", len(m.F), "triangles")
    on = skin.places(m.uv[F], SIZE)[0] >= 0
    # the new sheets get their own corners of the flat picture
    points, normals, uv, faces, corner, k = [m.P], [m.N], [m.uv], [F], [], len(m.P)
    for p, f, at in closed:
        used = np.unique(f)
        at = at - at[used].min(0)
        r, q, h, w, small = free_place(on, at[used].max(0) * 1250)
        on[r : r + h, q : q + w] = True
        corner.append((slice(r, r + h), slice(q, q + w)))
        g = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
        n = np.zeros_like(p)
        [np.add.at(n, f[:, j], g) for j in range(3)]
        points.append(p), normals.append(unit(n)), faces.append(f + k)
        uv.append((at * 1250 * small + [q + 4, r + 4]) / SIZE)
        k += len(p)
    m.colour[corner[0]] = [196, 180, 150]  # what no picture sees of the patch
    P, N, uv, F = (np.concatenate(q) for q in (points, normals, uv, faces))
    tri, b = skin.places(uv[F], SIZE)
    y, x = np.nonzero(tri >= 0)
    t, b = tri[y, x], np.clip(np.c_[1 - b[y, x].sum(1), b[y, x]], 0, 1)
    use, dark = np.unique(F), np.zeros(len(P))
    dark[use] = shade(m, scene(P[F]), P[use], N[use])
    at = lambda v: np.einsum("ij,ijk->ik", b, v[F[t]])
    # the bottle, a round one in the place of the one that the model had
    high = np.r_[np.linspace(0.090, 0.158, 9), np.linspace(0.162, 0.204, 12)]
    middle = him(np.array([[BOTTLE[0], 0.0, BOTTLE[1]]]))[0]
    bottle, sides, _ = turned([(np.interp(h, [q[1] for q in STEEL], [q[0] for q in STEEL]), h) for h in high], [middle[0], middle[1], 0.075], 64)
    n = unit((bottle - [middle[0], middle[1], 0]) * [1, 1, 0]) + np.repeat(np.where(high > 0.158, 0.7, 0), 64)[:, None] * [0, 0, 1.0]
    more = len(bottle)
    place = (np.r_[np.c_[x, y], np.zeros((more, 2), int)] + 0.5) / SIZE
    steel = np.arange(len(t) + more) >= len(t)
    new = np.r_[t >= len(faces[0]), np.ones(more, bool)]  # these lie a little beside the surface that the model had there
    c = paint(m, np.r_[at(P), model(bottle)], np.r_[unit(at(N)), unit(n[:, [0, 2, 1]] * [1, 1, -1])], np.r_[at(dark[:, None])[:, 0], np.ones(more)], place, steel, new, folder)
    im, on = np.zeros((SIZE, SIZE, 3), np.float32), np.zeros((SIZE, SIZE), bool)
    im[y, x], on[y, x] = c[: len(t)], True
    # what the pictures do not show under the straps: clean cloth of the upper side
    cloth = next(p for name, p, *_ in views(folder) if name == "top")[492:590, 690:940]
    cloth = np.tile(np.concatenate([np.concatenate([cloth, cloth[:, ::-1]], 1), np.concatenate([cloth[::-1], cloth[::-1, ::-1]], 1)], 0), (3, 2, 1))
    cloth = linear(cloth / 255.0)
    cloth *= CLOTH / np.median(cloth @ LUM)
    for spot in corner[1:]:
        im[spot], on[spot] = cloth[: spot[0].stop - spot[0].start, : spot[1].stop - spot[1].start], True
    i = distance_transform_edt(~on, return_distances=False, return_indices=True)
    im = np.clip(im[i[0], i[1]], 0, 1).astype(np.float32)
    lum = im @ LUM.astype(np.float32)
    raised = np.log(np.maximum(lum, 0.004))
    raised = blur(raised, 0.8) - blur(raised, 7)
    slope = np.dstack([-cv2.Sobel(raised, cv2.CV_32F, 1, 0) / 8, -cv2.Sobel(raised, cv2.CV_32F, 0, 1) / 8, np.full_like(raised, 0.55)])
    rough = np.interp(blur(lum, 2), [0.012, 0.035], [0.55, 0.92])
    write = lambda name, a: cv2.imwrite(f"{out}/{name}.jpg", (np.clip(a, 0, 1) * 255).round().astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
    write("bag_col", srgb(im)[..., ::-1])
    # the shoulder straps wear the same canvas, mirrored so that it repeats
    tile = cv2.imread(f"{folder}/backpack_angled_1.jpg")[520:780, 975:1230].astype(np.float32)
    tile = np.log(np.maximum(linear(tile / 255), 2e-3)).astype(np.float32)
    tile -= blur(tile, 32)
    tile = np.concatenate([tile, tile[:, ::-1]], 1)
    write("strap_col", srgb(0.42 * np.exp(0.22 * np.concatenate([tile, tile[::-1]]))))
    write("bag_nor", unit(slope)[..., ::-1] * 0.5 + 0.5)
    write("bag_rough", cv2.resize(np.dstack([rough] * 3), (1024, 1024), interpolation=cv2.INTER_AREA))
    _, first, one = np.unique(np.round(P * 20000).astype(np.int64), axis=0, return_index=True, return_inverse=True)  # sewn together where the flat picture is cut, or it falls apart when it is made lighter
    whole = one.ravel()[F]
    good = (whole != np.roll(whole, 1, 1)).all(1)  # Blender never ends with a triangle that is only a line
    good[good] = np.bincount(np.unique(np.sort(whole[good], 1), axis=0, return_index=True)[1], minlength=good.sum()) > 0
    F, whole = F[good], whole[good]
    use, whole = np.unique(whole, return_inverse=True)
    np.savez(f"{work}/bag.npz", P=him(P[first[use]]), F=whole.reshape(-1, 3), uv=uv[F] * WIDE, bottle=bottle, sides=np.array(sides[:-2]), steel=np.clip(c[-len(bottle) :], 0, 1))
    said("written", len(F), "triangles")


if __name__ == "__main__":
    main(*sys.argv[1:])
