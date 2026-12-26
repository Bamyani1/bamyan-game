"""Lays the pictures of him on the head: finds each camera from the marks of the face, straightens the picture until the marks meet, takes the light out and joins the views.

python skin.py <body.npz> <face3.npz> <face.task> <seg.tflite> <out dir> <views.json>
views.json: list of {file, crop?, gain?, only?: [low z, high z], side?: -1|0|1, fine?: weight of its fine detail, near?: true when only part of the face is in it}
"""

import json
import sys

import cv2
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator, RBFInterpolator
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

SIZE = 2048


def layout(uv):
    """MakeHuman's own unfolding, stretched so that the face gets most of the picture. Works on face middles to pick the island."""
    a = PchipInterpolator([0.10, 0.149, 0.343, 0.484, 0.625, 0.819, 0.87], [-0.03, 0.005, 0.15, 0.5, 0.85, 0.995, 1.03])
    b = PchipInterpolator([0.60, 0.64, 0.76, 0.86, 0.995, 1.05], [-0.02, 0.004, 0.13, 0.50, 0.90, 0.96])

    def at(corner, middle):
        x, y = corner[..., 0], corner[..., 1]
        mx, my = middle[..., 0], middle[..., 1]
        head = np.stack([a(y), 1 - b(x)], -1)
        neck = np.stack([0.002 + (x - 0.200) / 0.36 * 0.82, 0.002 + (0.972 - y) / 0.146 * 0.088], -1)
        eye = np.stack([0.835 + (x - 0.010) / 0.146 * 0.150, 0.002 + (y - 0.550) / 0.09 * 0.045], -1)
        mouth = np.stack([0.835 + (x - 0.750) / 0.180 * 0.150, 0.049 + (y - 0.010) / 0.130 * 0.041], -1)
        kind = np.where((mx > 0.64) & (my > 0.14) & (my < 0.84), 0, np.where((mx < 0.16) & (my > 0.5) & (my < 0.7), 2, np.where((mx > 0.75) & (my < 0.14), 3, 1)))
        return np.choose(kind[..., None], [head, neck, eye, mouth]), kind

    return at


@njit(cache=True)
def raster(tri, z, w, h):
    """Which triangle covers a pixel, nearest first, with its two weights."""
    who, wa, wb = np.full((h, w), -1, np.int32), np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    deep = np.full((h, w), 1e9, np.float32)
    for k in range(len(tri)):
        (x0, y0), (x1, y1), (x2, y2) = tri[k]
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9:
            continue
        for y in range(max(0, int(np.floor(min(y0, y1, y2) - 0.5))), min(h, int(np.ceil(max(y0, y1, y2) + 0.5)))):
            for x in range(max(0, int(np.floor(min(x0, x1, x2) - 0.5))), min(w, int(np.ceil(max(x0, x1, x2) + 0.5)))):
                px, py = x + 0.5, y + 0.5
                b = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / d
                c = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / d
                a = 1 - b - c
                if a < -1e-4 or b < -1e-4 or c < -1e-4:
                    continue
                q = a * z[k, 0] + b * z[k, 1] + c * z[k, 2]
                if q < deep[y, x]:
                    deep[y, x], who[y, x], wa[y, x], wb[y, x] = q, k, a, b
    return who, wa, wb, deep


def spread(tri, value, who, wa, wb):
    out = np.zeros((*who.shape, value.shape[-1]), np.float32)
    on = who >= 0
    t = tri[who[on]]
    out[on] = value[t[:, 0]] * wa[on, None] + value[t[:, 1]] * wb[on, None] + value[t[:, 2]] * (1 - wa[on] - wb[on])[:, None]
    return out


def normals(p, tri):
    n = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    out = np.stack([np.bincount(tri.ravel(), np.repeat(n[:, k], 3), len(p)) for k in range(3)], 1)
    return out / (np.linalg.norm(out, axis=1, keepdims=True) + 1e-12)


class Camera:
    """A plain pinhole camera, found from the marks: turn, place (right, down, away) and length."""

    def __init__(self, x, pixel, shape, weight, yaw=0.0, far=1.6):
        h, w = shape
        self.mid, self.c = np.array([w / 2, h / 2]), x.mean(0)
        size = np.linalg.norm(np.ptp(pixel, axis=0)) / np.linalg.norm(np.ptp(x @ Rotation.from_euler("z", yaw).as_matrix().T, axis=0)[[0, 2]])
        base = np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]]) @ Rotation.from_euler("z", yaw).as_matrix()
        start = np.r_[Rotation.from_matrix(base).as_rotvec(), (pixel.mean(0) - self.mid) / size, far, np.log(size * far)]

        def off(q):
            self.q = q
            return np.r_[((self(x)[:, :2] - pixel) * weight[:, None] / size * 1000).ravel(), (q[5] - far) * 40]

        self.q = least_squares(off, start, loss="soft_l1", f_scale=2.0).x
        self.size = size
        self.eye = self.c - Rotation.from_rotvec(self.q[:3]).as_matrix().T @ self.q[3:6]

    def __call__(self, x):
        """Pixels and distance."""
        y = (x - self.c) @ Rotation.from_rotvec(self.q[:3]).as_matrix().T + self.q[3:6]
        return np.c_[y[:, :2] / y[:, 2:] * np.exp(self.q[6]) + self.mid, y[:, 2]]


def marks(task, picture):
    import mediapipe as mp
    from mediapipe.tasks import python as tasks
    from mediapipe.tasks.python import vision

    o = vision.FaceLandmarkerOptions(base_options=tasks.BaseOptions(model_asset_path=task), num_faces=1, min_face_detection_confidence=0.2, min_face_presence_confidence=0.2)
    h, w = picture.shape[:2]
    pad = np.pad(picture, ((h // 2, h // 2), (w // 2, w // 2), (0, 0)), mode="edge")
    for im, dx, dy in ((picture, 0, 0), (pad, w // 2, h // 2)):
        im = np.ascontiguousarray(im)
        found = vision.FaceLandmarker.create_from_options(o).detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=im)).face_landmarks
        if found:
            return np.array([[p.x * im.shape[1] - dx, p.y * im.shape[0] - dy] for p in found[0]])[:468]
    return None


def kinds(model, picture):
    """How surely each pixel is hair, and skin."""
    import mediapipe as mp
    from mediapipe.tasks import python as tasks
    from mediapipe.tasks.python import vision

    o = vision.ImageSegmenterOptions(base_options=tasks.BaseOptions(model_asset_path=model), output_confidence_masks=True)
    got = vision.ImageSegmenter.create_from_options(o).segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(picture))).confidence_masks
    m = [np.squeeze(g.numpy_view()) for g in got]
    return m[1], m[2] + m[3]


def linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def soft(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def light(n):
    """The first nine soft lights of a surroundings, by direction."""
    x, y, z = n[..., 0], n[..., 1], n[..., 2]
    return np.stack([np.ones_like(x), x, y, z, x * y, y * z, x * z, x * x - y * y, 3 * z * z - 1], -1)


def smooth(value, on, r):
    """Mean of what is there within r pixels."""
    k = lambda a: cv2.GaussianBlur(a, (0, 0), r) if r < 12 else cv2.resize(cv2.GaussianBlur(cv2.resize(a, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA), (0, 0), r / 4), a.shape[1::-1], interpolation=cv2.INTER_LINEAR)
    w = k(on.astype(np.float32))
    v = k((value * on[..., None]).astype(np.float32))
    return v / np.maximum(w, 1e-5)[..., None], w


class Head:
    def __init__(self, body, face, size=SIZE):
        z, s = np.load(body), np.load(face)
        groups = list(z["groups"])
        p = z["points"]
        self.p = np.c_[p[:, 0], -p[:, 2], p[:, 1]]
        on = (z["group"] == groups.index("body")) & (self.p[z["quads"]][:, :, 2].min(1) > 1.40)
        q, t, uv = z["quads"][on], z["quad_uv"][on], z["uv"]
        corner = uv[t]
        self.uv, self.kind = layout(uv)(corner, np.repeat(corner.mean(1, keepdims=True), 4, 1))
        self.kind = self.kind[:, 0]
        self.tri = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
        tuv = np.concatenate([self.uv[:, [0, 1, 2]], self.uv[:, [0, 2, 3]]])
        self.tkind = np.r_[self.kind, self.kind]
        self.n = normals(self.p, self.tri)
        self.mark = (self.p[s["mark_face"]] * s["mark_weight"][..., None]).sum(1)
        self.mark_n = (self.n[s["mark_face"]] * s["mark_weight"][..., None]).sum(1)
        who, a, b, _ = raster(tuv * size, np.zeros((len(tuv), 3)), size, size)
        self.on, self.who = who >= 0, who
        self.P = spread(self.tri, self.p, who, a, b)
        N = spread(self.tri, self.n, who, a, b)
        self.N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-9)


def lay(head, view, task, seg):
    """One picture on the head: colour, how well it is seen, and how surely it is skin."""
    im = cv2.imread(view["file"])[:, :, ::-1]
    if "crop" in view:
        x0, y0, x1, y1 = view["crop"]
        im = im[y0:y1, x0:x1]
    if view.get("scale"):
        im = cv2.resize(im, None, fx=view["scale"], fy=view["scale"], interpolation=cv2.INTER_CUBIC)
    h, w = im.shape[:2]
    own = view.get("points")  # places set by hand, where the finder fails: from the side
    m = marks(task, im) if own is None else np.array([p[1] for p in own], float)
    if m is None:
        print("no face:", view["file"])
        return None
    yaw = np.radians(view.get("yaw", 0))
    toward = np.array([np.sin(yaw), -np.cos(yaw), 0])
    face = head.mark_n @ toward if own is None else np.ones(len(m))
    X = head.mark if own is None else np.array([head.mark[p[0]] if isinstance(p[0], int) else p[0] for p in own])
    inside = (m[:, 0] > 0) & (m[:, 0] < w) & (m[:, 1] > 0) & (m[:, 1] < h)
    k = np.clip((face - 0.15) / 0.4, 0, 1) * inside
    cam = Camera(X, m, (h, w), k, -yaw)
    seen = cam(X)
    use = k > 0.05
    err = np.linalg.norm(seen[use, :2] - m[use], axis=1) / cam.size * 1000
    print(view["file"].split("/")[-1], "marks", use.sum(), "off by mm", err.mean().round(2), "far", cam.q[5].round(2), "px per cm", (cam.size / 100).round(0), flush=True)
    pull = RBFInterpolator(seen[use, :2], m[use] - seen[use, :2], kernel="thin_plate_spline", smoothing=view.get("smooth", 6.0), neighbors=min(60, use.sum()))
    # the marks lose their say outside the face
    step = 8
    gx, gy = np.meshgrid(np.arange(0, w + step, step), np.arange(0, h + step, step))
    g = np.c_[gx.ravel(), gy.ravel()].astype(float)
    from scipy.spatial import cKDTree

    near = cKDTree(seen[use, :2]).query(g)[0] / cam.size
    move = pull(g) * soft(1 - (near - (0.008 if own is None else 0.03)) / 0.05)[:, None]
    move = cv2.resize(move.reshape(*gx.shape, 2).astype(np.float32), (gx.shape[1] * step, gx.shape[0] * step), interpolation=cv2.INTER_LINEAR)
    # what is hidden behind the nose, the ears or the head itself
    q = cam(head.p)
    who, a, b, deep = raster(q[head.tri][:, :, :2] / 2, q[head.tri][:, :, 2], w // 2 + 1, h // 2 + 1)
    P = head.P[head.on]
    s = cam(P)
    x, y = s[:, 0], s[:, 1]
    ok = (x > 2) & (x < w - 3) & (y > 2) & (y < h - 3)
    xi, yi = np.clip(x, 0, w - 1).astype(int), np.clip(y, 0, h - 1).astype(int)
    back = cv2.erode(deep, np.ones((3, 3)))[yi // 2, xi // 2]
    free = ok & (s[:, 2] < back + 0.004)
    d = move[np.clip(yi + step // 2, 0, move.shape[0] - 1), np.clip(xi + step // 2, 0, move.shape[1] - 1)]
    fx, fy = (x + d[:, 0]).astype(np.float32), (y + d[:, 1]).astype(np.float32)
    lin = linear(im.astype(np.float32) / 255).astype(np.float32)
    n = -(-len(fx) // 1024) * 1024
    sheet = lambda v: np.pad(v, (0, n - len(v))).reshape(-1, 1024)
    take = lambda c: cv2.remap(c, sheet(fx), sheet(fy), cv2.INTER_CUBIC if c.ndim == 3 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(n, -1)[: len(fx)]
    hair, skin = kinds(seg, im)
    r = max(1, int(cam.size * 0.002))
    skin = cv2.erode(skin.astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2))
    look = cam.eye - P
    look /= np.linalg.norm(look, axis=1, keepdims=True)
    cos = (look * head.N[head.on]).sum(1)
    full = lambda v, n: _full(head.on, v, n)
    return dict(colour=full(np.clip(take(lin), 0, 1), 3), cos=full((cos * free)[:, None], 1)[..., 0], skin=full(take(skin), 1)[..., 0], hair=full(take(hair.astype(np.float32)), 1)[..., 0], size=cam.size, cam=cam)


def _full(on, v, n):
    out = np.zeros((*on.shape, n), np.float32)
    out[on] = v
    return out


BROWS = ([107, 66, 105, 63, 70, 46, 53, 52, 65, 55], [336, 296, 334, 293, 300, 276, 283, 282, 295, 285])
LIDS = ([33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249])
LID = (([33, 246, 161, 160, 159, 158, 157, 173, 133], [33, 7, 163, 144, 145, 153, 154, 155, 133]), ([263, 466, 388, 387, 386, 385, 384, 398, 362], [263, 249, 390, 373, 374, 380, 381, 382, 362]))
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]


def near(P, line, closed=True):
    from scipy.spatial import cKDTree

    q = np.concatenate([line, line[:1]]) if closed else line
    q = np.concatenate([q[:-1] + (q[1:] - q[:-1]) * t for t in np.linspace(0, 1, 12)])
    return cKDTree(q).query(P)[0]


def unlit(head, r, keep):
    """Takes the soft light of the picture off, as far as nine soft lights can tell it."""
    on = keep & (r["cos"] > 0.35) & (r["skin"] > 0.7)
    n = head.N[on][::7]
    c = r["colour"][on][::7]
    y = np.log(np.maximum(c @ [0.35, 0.5, 0.15], 1e-3))
    A = light(n)
    w = np.ones(len(y))
    for _ in range(12):
        k = np.linalg.solve((A * w[:, None]).T @ A + np.diag([0] + [len(y) * 0.004] * 8), (A * w[:, None]).T @ y)
        w = 1 / (1 + ((y - A @ k) / 0.12) ** 2)
    shade = light(head.N) @ k
    lo, hi = np.percentile(A @ k, [2, 98])
    shade = np.clip(shade, lo - 0.1, hi + 0.1) - np.median(A @ k)
    return r["colour"] * np.exp(-0.6 * shade)[..., None]


def bands(layers, weights, steps=(2, 5, 12, 30)):
    """Joins the views: broad colours widely, fine detail narrowly."""
    total, rest = 0, [a.astype(np.float32) for a in layers]
    for s in [*steps, None]:
        num, den, nxt = 0, 1e-6, []
        for c, w in zip(rest, weights):
            if s is None:
                k = cv2.GaussianBlur(w, (0, 0), 24) * (w > 0)
                num, den = num + c * k[..., None], den + k
                continue
            low, _ = smooth(c, w > 0.02, s)
            k = cv2.GaussianBlur(w, (0, 0), s) * (w > 0.02)
            k = k**2
            num, den = num + (c - low) * k[..., None], den + k
            nxt.append(low)
        total = total + num / np.maximum(den, 1e-6)[..., None]
        rest = nxt
    return total


def fill(c, on):
    """Closes the holes with what lies around them."""
    out, known = c * on[..., None], on.astype(np.float32)
    for r in (3, 8, 20, 50, 120):
        v, w = smooth(c, on, r)
        new = (known < 0.5) & (w > 0.02)
        out[new], known[new] = v[new], 1
    if (known < 0.5).any():
        out[known < 0.5] = c[on].mean(0)
    return out


def join(head, R):
    """The finished skin: light taken off, both halves helping each other, broad colour of the picked face, hair where the tied-back pictures show it."""
    P, m, on, S = head.P, head.mark, head.on, head.on.shape[0]
    px = S / 2048
    d = lambda sets, r: soft(1.35 - np.min([_far(P, on, m[s]) for s in sets], 0) / r)
    brow, eye, lip = d(BROWS, 0.0075), d(LIDS, 0.0105), d([LIPS], 0.0055)
    x, z = np.abs(P[..., 0]), P[..., 2]
    beard = soft((m[2][2] + 0.002 - z) / 0.004) * soft((0.040 - x) / 0.012) * (P[..., 1] < -0.05) * soft((z - m[152][2] + 0.03) / 0.01)
    kind = head.tkind[np.maximum(head.who, 0)]
    face = (kind < 2) & on
    hole = soft(1.35 - np.minimum(_far(P, on, m[[98, 97, 2]]), _far(P, on, m[[327, 326, 2]])) / 0.0065) * (z < m[2][2] + 0.006)
    special = np.clip(brow + eye + lip + beard + hole, 0, 1)
    tone = np.array([0.3, 0.55, 0.15])
    layers, weights, strands = [], [], []
    say = {"eyes": 5.0, "f3": 1.0, "front": 0.4, "tied": 0.35, "tleft": 0.9, "t34": 0.25}
    goal = None
    for name in ("f3", "eyes", "front", "tied", "tleft", "t34"):
        r = R[name]
        ok = face & (r["cos"] > 0.05)
        c = unlit(head, r, ok)
        plain = ok & (r["skin"] > 0.8) & (r["cos"] > 0.5) & (special < 0.05) & (kind == 0)
        mid = np.median(c[plain], 0)
        goal = mid if goal is None else goal
        c = c * (goal / mid)
        dark = soft((0.62 - c @ tone / (goal @ tone)) / 0.25)
        w = np.clip(r["cos"], 0, 1) ** 2 * say[name]
        if name in ("tied", "tleft"):
            k = w * soft((r["skin"] + r["hair"] - 0.5) / 0.3) * (1 - special)
            if name == "tleft":
                k = k * soft((P[..., 0] - 0.030) / 0.02) * 2
            else:
                k = k * soft((r["cos"] - 0.25) / 0.2)
            strands.append((c, np.where(k < 0.01, 0, k), r["hair"]))
        w = w * soft((r["skin"] - 0.3) / 0.5) * (1 - dark * (1 - special))
        if name == "eyes":  # only its upper part is surely in place
            w = w * soft((z - m[1][2] - 0.004) / 0.012)
        if name == "t34":
            w = w * soft((P[..., 0] - 0.045) / 0.02)
        if name == "tleft":
            w = w * soft((P[..., 0] - 0.055) / 0.015)
        w = np.where(w < 0.02, 0, w).astype(np.float32)
        layers.append(c), weights.append(w)
        layers.append(c[:, ::-1]), weights.append(w[:, ::-1] * (0.8 if name == "tleft" else 0.1))  # the other half, where this one is not seen
    c = bands(layers, weights, [s * px for s in (3, 8, 20, 50)])
    c = np.maximum(fill(c, face & (np.sum(weights, 0) > 0.02)), 1e-3)
    y = np.log(c)
    dense = bearded(head, m)
    beard = beard * soft((dense - 0.15) / 0.35)  # only where it stands thick, elsewhere the skin is calm
    keep = np.clip(brow + eye + lip + beard + hole, 0, 1)[..., None]
    # the broad colour is asked of bare skin only, so that no light rim stays along the hair
    bare = face & (sum(w for w in weights[::2]) > 0.25) & (_over(P) < -4)
    a, b = (smooth(y, face, s * px)[0] for s in (7, 26))
    e, there = smooth(y, bare, 90 * px)
    e = np.where((there > 0.03)[..., None], e, fill(e, there > 0.03))
    b = np.where((_over(P) > -9)[..., None], 0.35 * b + 0.65 * e, b)
    even = e.mean(2, keepdims=True) - np.median(e[bare], 0).mean()
    broad = e - 0.60 * even
    hue = broad - broad.mean(2, keepdims=True)
    broad = broad - 0.35 * (hue - np.median(hue[bare], 0))
    low = np.maximum(soft((1.548 - z) / 0.035) * soft((P[..., 1] + 0.066) / 0.022), soft((1.515 - z) / 0.012))[..., None]  # the throat in one colour, so that the two parts of the picture meet
    calm = lambda t: t * 0.6 + t.mean(2, keepdims=True) * 0.4
    d, t, b = calm(y - a), calm(a - b), calm(b - e)
    brows = m[np.array(BROWS).ravel()][:, 2].max()
    quiet = (1 - low) * (1 - 0.85 * soft((z - brows - 0.004) / 0.012) - 0.45 * soft((x - 0.045) / 0.015) * soft((brows - z) / 0.01))[..., None]
    young = broad + bloom(P, m) + (0.70 * np.clip(b, -0.20, 0.12) + 0.40 * np.clip(t, -0.08, 0.08) + 0.12 * d) * quiet  # clear skin: patches and scars stay faint
    d = np.where(d < 0, (1 + 0.5 * np.maximum(brow, beard))[..., None] * d, 0.35 * d)  # dark hairs stay, scratches go
    y = young * (1 - keep) + (broad + np.where(b < 0, 1.15, 1) * np.minimum(b, 0.08) + np.minimum(t * 1.15, 0.06) + d) * keep
    y = y * (1 - low) + low * (np.log(goal) - 0.10)
    c = np.exp(y)
    c = grown(head, c, m, dense)
    # lips: calm, one colour with soft changes, inside the outline of the model's own lips
    inside = _lips(head, m) * on
    calm, _ = smooth(c, inside > 0.6, 14 * px)
    own = calm / np.maximum(calm @ tone, 1e-4)[..., None]
    rose = np.array([2.02, 0.64, 0.56])
    lum = np.clip(calm @ tone, 0.095, 0.145)[..., None]
    fine = np.exp(0.35 * np.clip(np.log(np.maximum(c @ tone, 1e-3)) - smooth(np.log(np.maximum(c, 1e-3)), face, 6 * px)[0] @ tone, -0.5, 0.25))[..., None]
    c = c * (1 - inside[..., None]) + (0.15 * own + 0.85 * rose) * lum * fine * inside[..., None]
    c = c * 0.66 * np.array([0.97, 1.0, 1.06])  # as dark as the picked face looks in the light of the game
    # hair
    both = lambda f: sum(f(*q) + f(*(v[:, ::-1] for v in q)) * 0.7 for q in strands)
    den = both(lambda c_, k, _: k)
    h, sure = both(lambda c_, k, _: c_ * k[..., None]) / np.maximum(den, 1e-6)[..., None], both(lambda c_, k, q: q * k) / np.maximum(den, 1e-6)
    known = (den > 0.02) & face
    over = _over(P)
    oval = np.where(_within(P, m[OVAL]) & (P[..., 1] < 0), _far(P, on, m[OVAL]), 0)
    free = np.maximum(soft((oval - 0.002 - 0.010 * soft((x - 0.060) / 0.006) * soft((z - 1.592) / 0.006)) / 0.004), (x > 0.0785) & (np.abs(P[..., 1] - 0.005) < 0.02) & (z > 1.585) & (z < 1.646))  # the face and the ear
    grey = h @ tone
    dark = np.where(known, soft((0.70 - grey / (goal @ tone)) / 0.36) * soft((sure - 0.12) / 0.3), 0) * (1 - special) * soft((z - 1.535) / 0.02) * (1 - free)
    dark = np.maximum(cv2.GaussianBlur(dark.astype(np.float32), (0, 0), 1.0), soft((over - 8) / 6) * face)
    ahead = soft((60 - np.degrees(np.abs(np.arctan2(P[..., 0], 0.004 - P[..., 1])))) / 10)
    dark = dark * (1 - ahead) + soft((over + 2 + 7 * soft((np.degrees(np.abs(np.arctan2(P[..., 0], 0.004 - P[..., 1]))) - 24) / 16)) / 6) ** 1.4 * ahead * face  # over the forehead a soft line
    dark = np.maximum(dark, 0.9 * down(head, over) * face * (1 - special))
    h = np.where((known & (sure > 0.4) & (ahead < 0.5))[..., None], np.array([1.0, 0.86, 0.80]) * np.minimum(grey, 0.05)[..., None] * 0.36, np.array([0.012, 0.0100, 0.0092]))
    c = c * (1 - dark[..., None]) + h * dark[..., None]
    # inside the lids and the mouth
    c = np.where((kind == 2)[..., None], np.array([0.20, 0.08, 0.06]), c)
    c = np.where((kind == 3)[..., None], np.array([0.05, 0.012, 0.010]), c)
    c = fill(c, on)
    return dict(colour=c, brow=brow, eye=eye, lip=inside, beard=beard, hair=dark, face=face, goal=goal)


def strokes(head, root, way, long, wide):
    """Single hairs drawn into the picture: roots as pixels, ways in space. Returns how much each pixel is covered."""
    S = head.on.shape[0]
    P = head.P
    y, x = root
    ok = (x > 2) & (x < S - 3) & (y > 2) & (y < S - 3)
    y, x, way, long, wide = y[ok], x[ok], way[ok], long[ok], wide[ok]
    du, dv = (P[y, x + 2] - P[y, x - 2]) / 4, (P[y + 2, x] - P[y - 2, x]) / 4
    a, b, c = (du * du).sum(1), (du * dv).sum(1), (dv * dv).sum(1)
    e, f = (du * way).sum(1), (dv * way).sum(1)
    det = np.maximum(a * c - b * b, 1e-16)
    u, v = (e * c - f * b) / det, (a * f - b * e) / det  # pixels for one metre that way
    out = np.zeros((S, S), np.float32)
    near = np.maximum(a, c) < (0.0006 * 2048 / S) ** 2
    for i in np.where(near)[0]:
        n = 5
        q = np.stack([x[i] + u[i] * long[i] * np.linspace(0, 1, n), y[i] + v[i] * long[i] * np.linspace(0, 1, n)], 1)
        q[:, 0] += np.sin(np.linspace(0, 2, n)) * 0.6 * (i % 3 - 1)
        for k in range(n - 1):
            cv2.line(out, *(tuple(int(w * 16) for w in q[j]) for j in (k, k + 1)), float(wide[i] * (1 - 0.18 * k)), 1, cv2.LINE_AA, 4)
    return out


def bloom(P, m):
    """The changes of colour every face has, in logarithms: warmer nose, cheeks and ears, browner round the eyes, yellower forehead."""
    out = np.zeros(P.shape)
    spot = lambda at, r, by: np.exp(-(((P - at) / r) ** 2).sum(-1))[..., None] * np.array(by)
    nose, brow = m[1], m[9]
    out += spot(nose, (0.016, 0.03, 0.013), (0.02, -0.13, -0.13))
    out += spot(brow + [0, 0, 0.030], (0.06, 0.05, 0.022), (-0.03, -0.01, -0.07))
    for s, eye, cheek, lid in ((-1, (33, 133), 50, 145), (1, (263, 362), 280, 374)):
        out += spot(m[cheek], (0.018, 0.03, 0.016), (0.02, -0.09, -0.08))
        out += spot(m[list(eye)].mean(0), (0.021, 0.03, 0.013), (-0.13, -0.17, -0.15))
        out += spot((s * 0.083, 0.005, 1.61), (0.012, 0.03, 0.035), (0.03, -0.10, -0.10))
        out += spot((s * 0.058, -0.03, m[61][2]), (0.022, 0.04, 0.022), (-0.08, -0.06, -0.05))
    return out


def bearded(head, m):
    """How thick the beard stands: moustache, corners of the mouth, tuft under the lip and the line of the chin."""
    P = head.P
    x, z = P[..., 0], P[..., 2]
    ax = np.abs(x)
    lip = np.interp(x, m[[61, 40, 37, 0, 267, 270, 291], 0], m[[61, 40, 37, 0, 267, 270, 291], 2])
    low = np.interp(x, m[[61, 91, 84, 17, 314, 321, 291], 0], m[[61, 91, 84, 17, 314, 321, 291], 2])
    corner = np.abs(m[61][0] - m[291][0]) / 2
    front = soft((-0.055 - P[..., 1]) / 0.02) * (head.tkind[np.maximum(head.who, 0)] == 0) * head.on
    top = lip + (m[2][2] - lip) * 0.90 - 0.0055 * soft((ax - 0.010) / 0.02)
    lash = soft((z - lip - 0.0004) / 0.001) * soft((top - z) / 0.004) * soft((corner + 0.009 - ax) / 0.007) * (0.62 + 0.38 * soft((ax - 0.003) / 0.010))
    lash = np.maximum(lash, 0.8 * soft(1.2 - np.hypot(ax - corner - 0.0050, (z - m[61][2] + 0.0015) * 0.60) / 0.0065) * (np.hypot(ax - corner, z - m[61][2]) > 0.0018))
    tuft = 0.9 * soft(1.15 - np.hypot(x / 0.0095, (z - (low - 0.0060)) / 0.0065)) * (z < low - 0.0012)
    edge = np.interp(x, *m[[172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]][:, [0, 2]].T)
    chin = soft((edge + 0.016 - z) / 0.011) * soft((0.046 - ax) / 0.018) * soft((z - edge + 0.022) / 0.010) * (P[..., 1] < -0.045)
    jaw = 0.10 * soft((edge + 0.022 - z) / 0.014) * soft((0.066 - ax) / 0.018) * (P[..., 1] < -0.02) * soft((z - edge + 0.02) / 0.012)
    dense = np.clip(np.maximum.reduce([lash, tuft, 0.85 * chin, jaw]), 0, 1) * np.maximum(front, chin > 0)
    return dense


def grown(head, c, m, dense, seed=8):
    """His brows, moustache and chin beard made denser with drawn hairs, over a soft shade of stubble."""
    rng, P, S = np.random.default_rng(seed), head.P, head.on.shape[0]
    x, z = P[..., 0], P[..., 2]
    front = soft((-0.055 - P[..., 1]) / 0.02) * (head.tkind[np.maximum(head.who, 0)] == 0) * head.on
    grey = np.array([0.016, 0.0115, 0.010])
    shade = cv2.GaussianBlur((0.42 * dense).astype(np.float32), (0, 0), 5 * S / 2048)[..., None]
    c = c * (1 - shade) + np.array([0.058, 0.040, 0.031]) * shade
    roots = np.argwhere((rng.random(dense.shape) < dense * 0.0150 * (2048 / S) ** 2) & (dense > 0.02))
    y, u = roots[:, 0], roots[:, 1]
    q, N = P[y, u], head.N[y, u]
    up = (q[:, 2] > m[13][2])[:, None]
    way = np.where(up, np.c_[np.sign(q[:, 0]) * (0.45 + 22 * np.abs(q[:, 0])), 0 * y, -0.75 * np.ones(len(y))], np.c_[-np.sign(q[:, 0]) * 0.15, 0 * y, -np.ones(len(y))])
    way = way / np.linalg.norm(way, axis=1, keepdims=True) + rng.normal(0, 0.24, way.shape)
    way -= N * (way * N).sum(1, keepdims=True)
    hair = strokes(head, (y, u), way, rng.uniform(0.0028, 0.0062, len(y)), rng.uniform(0.45, 0.95, len(y)))
    for k, s in zip(BROWS, (-1, 1)):
        line = m[k]
        inner, outer = line[[0, 9]].mean(0), line[4:6].mean(0)
        t = np.clip((x - inner[0]) / (outer[0] - inner[0]), -0.1, 1.15)
        up_, down = np.interp(t, np.linspace(0, 1, 5), line[:5, 2]), np.interp(t, np.linspace(0, 1, 5), line[[9, 8, 7, 6, 5], 2])
        mid, half = (up_ + down) / 2 + 0.0008 + 0.0030 * soft((t - 0.45) / 0.55), np.abs(up_ - down) / 2 * np.interp(t, [0, 0.2, 0.6, 1.0, 1.15], [1.15, 1.6, 1.5, 1.05, 0.3])
        v = (z - mid) / np.maximum(half, 0.0012)
        there = soft((1.15 - np.abs(v)) / 0.6) * soft((t + 0.06) / 0.14) * soft((1.12 - t) / 0.16) * front
        roots = np.argwhere((rng.random(there.shape) < there * 0.0085 * (2048 / S) ** 2) & (there > 0.05))
        y, u = roots[:, 0], roots[:, 1]
        tt, vv = t[y, u], v[y, u]
        way = np.c_[s * np.interp(tt, [0, 0.15, 1], [0.30, 0.95, 1.0]), 0 * tt, np.interp(tt, [0, 0.15, 0.5, 1], [1.2, 0.65, 0.22, -0.25]) - 0.40 * vv] + rng.normal(0, 0.10, (len(y), 3))
        N = head.N[y, u]
        way -= N * (way * N).sum(1, keepdims=True)
        hair = np.maximum(hair, strokes(head, (y, u), way, rng.uniform(0.0055, 0.0095, len(y)), rng.uniform(0.45, 0.95, len(y))))
        k_ = cv2.GaussianBlur((0.42 * there * soft((1.0 - np.abs(v)) / 0.8)).astype(np.float32), (0, 0), 6 * S / 2048)[..., None]
        c = c * (1 - k_) + np.array([0.040, 0.028, 0.023]) * k_
    # the eyes: a dark line of lashes along the upper lid, the fold above it, a few hairs below
    for s, (up, low) in zip((-1, 1), LID):
        line = m[up]
        far = _far(P, front > 0, line, False)
        side = z - np.interp(x, *line[np.argsort(line[:, 0])][:, [0, 2]].T)
        t = np.clip((x - line[0, 0]) / (line[-1, 0] - line[0, 0]), 0, 1)
        inside = soft((x - line[:, 0].min() + 0.003) / 0.003) * soft((line[:, 0].max() + 0.003 - x) / 0.003)
        edge = 0.86 * soft(1.5 - far / np.interp(t, [0, 0.3, 1], [0.0013, 0.0011, 0.0006])) * inside
        fold = 0.60 * soft(1.4 - np.abs(side - np.interp(t, [0, 0.4, 1], [0.0030, 0.0044, 0.0024])) / 0.0011) * inside
        under = 0.40 * soft(1.4 - _far(P, front > 0, m[low], False) / 0.0009) * inside
        k_ = cv2.GaussianBlur(np.maximum.reduce([edge, fold, under]).astype(np.float32) * (front > 0), (0, 0), 2.0 * S / 2048)[..., None]
        c = c * (1 - k_) + np.array([0.030, 0.016, 0.012]) * k_
    hair = np.clip(hair, 0, 1)[..., None] * 0.88
    return c * (1 - hair) + grey * hair


def down(head, over, seed=6):
    """Fine short hairs that grow out of the skin all along the line of the hair."""
    rng, S = np.random.default_rng(seed), head.on.shape[0]
    P = head.P
    there = soft((over + 5) / 6) * soft((9 - over) / 3) * head.on * (P[..., 1] < 0.0) * (P[..., 2] > 1.61)
    roots = np.argwhere(rng.random(over.shape) < there * 0.010 * (2048 / S) ** 2)
    y, u = roots[:, 0], roots[:, 1]
    q, N = P[y, u], head.N[y, u]
    s = np.sign(q[:, 0] - 0.003)
    way = np.c_[s * (0.25 + 8 * np.clip(np.abs(q[:, 0]), 0, 0.06)), np.full(len(y), 0.55), np.interp(np.abs(q[:, 0]), [0, 0.05, 0.07], [1.0, 0.5, -0.3])] + rng.normal(0, 0.22, (len(y), 3))
    way -= N * (way * N).sum(1, keepdims=True)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    return np.clip(strokes(head, (y, u), way, rng.uniform(0.006, 0.013, len(y)), rng.uniform(0.35, 0.8, len(y))), 0, 1)


def _over(P):
    """How many degrees a place lies above the line where his hair begins."""
    import bpy  # noqa: F401, brings mathutils
    from head import LINE, MID

    d = P - MID
    a = np.degrees(np.arctan2(d[..., 0], -d[..., 1]))
    return np.degrees(np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1]))) - np.interp(np.abs(a), LINE[:, 0], LINE[:, 1])


def _within(P, line):
    from matplotlib.path import Path

    return Path(line[:, [0, 2]]).contains_points(P[..., [0, 2]].reshape(-1, 2)).reshape(P.shape[:2])


def _lips(head, m):
    from matplotlib.path import Path

    P = head.P
    q = P[..., [0, 2]].reshape(-1, 2)
    o = m[LIPS][:, [0, 2]]
    inside = Path(o).contains_points(q).reshape(P.shape[:2]) & (P[..., 1] < -0.07)
    d = _far(P * [1, 0, 1], head.on, m[LIPS] * [1, 0, 1])
    return soft((np.where(inside, d, -d) + 0.0012 + 0.0016 * (P[..., 2] < m[13][2]) * soft((np.abs(P[..., 0]) - 0.012) / 0.006)) / 0.0022).astype(np.float32) * (P[..., 1] < -0.07)


def _far(P, on, line, closed=True):
    out = np.full(on.shape, 1.0, np.float32)
    out[on] = near(P[on], line, closed)
    return out


def pores(picture, box, shape, seed=3):
    """A field of real pores, laid together from patches of the close picture's clean cheek."""
    c = cv2.imread(picture)[box[1] : box[3], box[0] : box[2]].astype(np.float32).mean(2)
    scale = shape[0] / 2048 * 66 / 158  # to the size the finished picture has
    c = np.log(c + 1)
    c = cv2.GaussianBlur(c, (0, 0), 1.0) - cv2.GaussianBlur(c, (0, 0), 13)
    c = cv2.resize(c, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    c = np.clip(c / c.std(), -3, 2)
    rng, (h, w) = np.random.default_rng(seed), shape
    k = min(c.shape) * 2 // 3
    win = np.outer(np.hanning(k + 2)[1:-1], np.hanning(k + 2)[1:-1]).astype(np.float32)
    out, sum_ = np.zeros((h + 2 * k, w + 2 * k), np.float32), np.full((h + 2 * k, w + 2 * k), 1e-6, np.float32)
    for y in range(0, h + k, k // 2):
        for x in range(0, w + k, k // 2):
            a, b = rng.integers(0, c.shape[0] - k + 1), rng.integers(0, c.shape[1] - k + 1)
            p = c[a : a + k, b : b + k]
            p = p[:, ::-1] if rng.random() < 0.5 else p
            out[y : y + k, x : x + k] += p * win
            sum_[y : y + k, x : x + k] += win**2
    return (out / np.sqrt(sum_))[k // 2 : k // 2 + h, k // 2 : k // 2 + w]


def thin(head):
    """How much light comes through from behind, 0 to 1: the ears and the wings of the nose."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    p, m = head.p, head.mark
    tree = BVHTree.FromPolygons(p.tolist(), head.tri.tolist())
    ear = (np.abs(p[:, 0]) > 0.070) & (p[:, 2] > 1.575) & (p[:, 2] < 1.665) & (np.abs(p[:, 1]) < 0.04)
    nose = np.min([np.linalg.norm(p - m[i], axis=1) for i in (98, 327, 2)], 0) < 0.014
    out = np.zeros(len(p))
    for i in np.where(ear | nose)[0]:
        n = head.n[i] / (np.linalg.norm(head.n[i]) + 1e-9)
        deep = tree.ray_cast(Vector(p[i] - n * 0.0006), Vector(-n), 0.03)[3]
        out[i] = soft((0.0135 - (deep or 0.03)) / 0.009) * (1.0 if ear[i] else 0.45)
    S = head.on.shape[0]
    corner = np.concatenate([head.uv[:, [0, 1, 2]], head.uv[:, [0, 2, 3]]])
    who, a, b, _ = raster(corner * S, np.zeros((len(corner), 3)), S, S)
    return cv2.GaussianBlur(spread(head.tri, out[:, None], who, a, b)[..., 0].astype(np.float32) * head.on, (0, 0), 5 * S / 2048)


def relief(head, r, grain):
    """Normal picture and roughness: pores everywhere, his own fine lines round eyes and lips, hairs in brows and beard."""
    S = head.on.shape[0]
    y = np.log(np.maximum(r["colour"] @ np.array([0.3, 0.55, 0.15]), 1e-3)).astype(np.float32)
    fine = np.clip(y - cv2.GaussianBlur(y, (0, 0), 5 * S / 2048), -0.5, 0.4)
    bare = (1 - r["hair"]) * r["face"]
    nose = soft(1.3 - _far(head.P, head.on, head.mark[[4, 5, 195]]) / 0.022)
    amount = bare * (1 - 0.75 * r["lip"]) * (1 - 0.5 * r["eye"]) * (0.8 + 0.5 * nose)
    height = 0.10 * grain * amount + fine * bare * (0.55 * r["eye"] + 0.7 * r["lip"] + 0.35 * r["beard"] + 0.35 * r["brow"]) + 0.5 * fine * r["hair"]
    P = head.P
    step = 1.0
    nx, ny = cv2.Sobel(height.astype(np.float32), cv2.CV_32F, 1, 0, ksize=3) / 4 * step, cv2.Sobel(height.astype(np.float32), cv2.CV_32F, 0, 1, ksize=3) / 4 * step
    n = np.stack([-nx, -ny, np.ones_like(nx)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    oily = np.maximum(nose, soft(1.2 - _far(P, head.on, head.mark[[10, 151, 9]]) / 0.03) * 0.7)
    rough = 0.56 - 0.12 * oily - 0.15 * r["lip"] + 0.40 * r["hair"] + 0.12 * r["beard"] + 0.03 * np.clip(grain, -2, 2)
    return n * 0.5 + 0.5, np.clip(rough, 0.25, 0.95)
