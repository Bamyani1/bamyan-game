"""Jan's skin, used by paint.py: finds the camera of each picture from the marks of the face, straightens the picture until the marks meet, takes the light out and joins the views; then hair, folds, pores and shine. Also where his lids shut (blink)."""

import cv2
import numpy as np
from numba import njit
from scipy.interpolate import PchipInterpolator, RBFInterpolator
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation

import lines

SIZE = 2048


@njit(cache=True)
def places(T, n):
    """Triangle and place in it for every point of a picture; half a point over the edge counts."""
    tri, best, B = np.full((n, n), -1, np.int32), np.full((n, n), -1e9, np.float32), np.zeros((n, n, 2), np.float32)
    for t in range(len(T)):
        x0, y0, x1, y1, x2, y2 = T[t, 0, 0] * n - .5, T[t, 0, 1] * n - .5, T[t, 1, 0] * n - .5, T[t, 1, 1] * n - .5, T[t, 2, 0] * n - .5, T[t, 2, 1] * n - .5; D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(D) < 1e-9: continue
        long = max(np.hypot(x1 - x0, y1 - y0), np.hypot(x2 - x0, y2 - y0), np.hypot(x2 - x1, y2 - y1)) / abs(D)
        for y in range(max(0, int(min(y0, y1, y2)) - 1), min(n, int(max(y0, y1, y2)) + 3)):
            for x in range(max(0, int(min(x0, x1, x2)) - 1), min(n, int(max(x0, x1, x2)) + 3)):
                u = ((x - x0) * (y2 - y0) - (x2 - x0) * (y - y0)) / D; v = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) / D; e = min(u, v, 1 - u - v) / long
                if e > -.75 and e > best[y, x]: best[y, x] = e; tri[y, x] = t; B[y, x, 0] = u; B[y, x, 1] = v
    return tri, B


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

    def __init__(self, x, pixel, shape, weight, yaw=0.0, far=1.25, fixed=False):
        h, w = shape
        self.mid, self.c = np.array([w / 2, h / 2]), x.mean(0)
        size = np.linalg.norm(np.ptp(pixel, axis=0)) / np.linalg.norm(np.ptp(x @ Rotation.from_euler("z", yaw).as_matrix().T, axis=0)[[0, 2]])
        base = np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]]) @ Rotation.from_euler("z", yaw).as_matrix()
        start = np.r_[Rotation.from_matrix(base).as_rotvec(), (pixel.mean(0) - self.mid) / size, far, np.log(size * far)]
        hold = 400 if fixed else 0  # a turn that is known already

        def off(q):
            self.q = q
            return np.r_[((self(x)[:, :2] - pixel) * weight[:, None] / size * 1000).ravel(), (q[5] - far) * 40, (q[:3] - start[:3]) * hold]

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
            return np.array([[p.x * im.shape[1] - dx, p.y * im.shape[0] - dy] for p in found[0]])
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
        self.ball, self.lid = {}, {}
        for k, x in (("L", 1), ("R", -1)):
            c = self.p[np.unique(z["quads"][z["group"] == groups.index(f"helper-{k.lower()}-eye")])]
            mid = (c.min(0) + c.max(0)) / 2
            self.ball[k] = (mid, np.linalg.norm(c - mid, axis=1).mean())
            half = self.p[q][:, :, 0].mean(1) * x > 0
            self.lid[k] = lines.columns(q, q[(self.kind == 2) & half], q[(self.kind == 0) & half], 9)
        self.mouth = lines.columns(q, q[self.kind == 3], q[self.kind == 0], 10)
        self.quads, self.raw = q, z["raw"]
        who, a, b, _ = raster(tuv * size, np.zeros((len(tuv), 3)), size, size)
        self.on, self.who = who >= 0, who
        self.P = spread(self.tri, self.p, who, a, b)
        N = spread(self.tri, self.n, who, a, b)
        self.N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-9)


def lay(head, view, task, seg, reader=None):
    """One picture on the head: colour, how well it is seen, and how surely it is skin."""
    im = cv2.imread(view["file"])[:, :, ::-1]
    if "crop" in view:
        x0, y0, x1, y1 = view["crop"]
        im = im[y0:y1, x0:x1]
    if view.get("scale"):
        im = cv2.resize(im, None, fx=view["scale"], fy=view["scale"], interpolation=cv2.INTER_CUBIC)
    h, w = im.shape[:2]
    own = view.get("points")  # places set by hand, where the finder fails: from the side
    m = marks(task, im) if own is None else np.array([q[1] for q in own], float)
    if m is None:
        print("no face:", view["file"])
        return None
    yaw = np.radians(view.get("yaw", 0))
    iris = {k: c + [0, -r, 0] for k, (c, r) in head.ball.items()}
    if own is None:  # the pupils count most, the lids come from the traced lines
        X, eyes = head.mark, [i for q in LIDS for i in q]
        k = np.clip((head.mark_n @ np.array([np.sin(yaw), -np.cos(yaw), 0]) - 0.15) / 0.4, 0, 1)
        k[eyes] *= 0 if view.get("lines") == "eyes" else 0.3
        k[LIPS + INNER] *= 0 if view.get("lines") == "f3" else 0.5
        X, m, k = np.r_[X, [iris["R"], iris["L"]]], np.r_[m[:468], m[[468, 473]]], np.r_[k, 6, 6]
    else:
        X, k = np.array([iris["L"] if q[0] == "iris" else head.mark[q[0]] if isinstance(q[0], int) else q[0] for q in own]), np.array([q[2] for q in own], float)
    k = k * ((m[:, 0] > 0) & (m[:, 0] < w) & (m[:, 1] > 0) & (m[:, 1] < h))
    cam = Camera(X, m, (h, w), k, -yaw, fixed=own is not None)
    use = k > 0.05
    err = np.linalg.norm(cam(X)[use, :2] - m[use], axis=1) / cam.size * 1000
    print(view["file"].split("/")[-1], "marks", use.sum(), "off by mm", err.mean().round(2), "far", cam.q[5].round(2), "px per cm", (cam.size / 100).round(0), flush=True)
    X, m, stiff = X[use], m[use], np.full(use.sum(), float(view.get("smooth", 6.0)))
    scale = np.linalg.norm(m[-1] - m[-2]) / np.linalg.norm(iris["L"] - iris["R"]) / 1000
    if view.get("lines") == "eyes":
        for n, at in (("R", m[-2]), ("L", m[-1])):
            x, px = lines.eye_pairs(head.p, head.lid[n], head.ball[n][0], n, lines.SEEN["eyes"][n], at, scale)
            X, m, stiff = np.r_[X, x], np.r_[m, px], np.r_[stiff, np.full(len(x), 0.05)]
    if view.get("lines") == "f3":
        v, px = zip(*lines.lip_targets(head.p, head.mouth))
        X, m, stiff = np.r_[X, head.p[list(v)]], np.r_[m, np.array(px)], np.r_[stiff, np.full(len(v), 0.05)]
    seen = cam(X)
    keep = np.unique(np.round(seen[:, :2], 1), axis=0, return_index=True)[1]  # no place twice
    seen, m, stiff = seen[keep], m[keep], stiff[keep]
    pull = RBFInterpolator(seen[:, :2], m - seen[:, :2], kernel="thin_plate_spline", smoothing=stiff * scale if own is None else stiff, neighbors=min(60, len(m)))
    # the marks lose their say outside the face
    step = 8
    gx, gy = np.meshgrid(np.arange(0, w + step, step), np.arange(0, h + step, step))
    g = np.c_[gx.ravel(), gy.ravel()].astype(float)
    from scipy.spatial import cKDTree

    near = cKDTree(seen[:, :2]).query(g)[0] / cam.size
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
    way = {}
    if reader:
        to = take(reader(im, view.get("tile", 0))) @ Rotation.from_rotvec(cam.q[:3]).as_matrix().astype(np.float32)
        way["facing"] = full(to / (np.linalg.norm(to, axis=1, keepdims=True) + 1e-9), 3)
    return dict(**way, colour=full(np.clip(take(lin), 0, 1), 3), cos=full((cos * free)[:, None], 1)[..., 0], skin=full(take(skin), 1)[..., 0], hair=full(take(hair.astype(np.float32)), 1)[..., 0], size=cam.size, cam=cam, move=move)


def _full(on, v, n):
    out = np.zeros((*on.shape, n), np.float32)
    out[on] = v
    return out


BROWS = ([107, 66, 105, 63, 70, 46, 53, 52, 65, 55], [336, 296, 334, 293, 300, 276, 283, 282, 295, 285])
LIDS = ([33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249])
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
INNER = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 76, 62, 306, 292, 185, 184, 183, 409, 408, 407]


def near(P, line, closed=True):
    """How far each point is from the line in metres, 0.04 at most."""
    from scipy.spatial import cKDTree

    q = np.concatenate([line, line[:1]]) if closed else line
    q = np.concatenate([q[:-1] + (q[1:] - q[:-1]) * t for t in np.linspace(0, 1, 12)])
    return np.minimum(cKDTree(q).query(P, distance_upper_bound=0.04, workers=-1)[0], 0.04)


def unlit(head, r, keep):
    """Takes the soft light of the picture off, as far as nine soft lights can tell it."""
    on = keep & (r["cos"] > 0.35) & (r["skin"] > 0.7)
    N = r.get("facing", head.N)
    n = N[on][::7]
    c = r["colour"][on][::7]
    y = np.log(np.maximum(c @ [0.35, 0.5, 0.15], 1e-3))
    A = light(n)
    w = np.ones(len(y))
    for _ in range(12):
        k = np.linalg.solve((A * w[:, None]).T @ A + np.diag([0] + [len(y) * 0.004] * 8), (A * w[:, None]).T @ y)
        w = 1 / (1 + ((y - A @ k) / 0.12) ** 2)
    shade = light(N) @ k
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
    """The finished skin: light taken off, both halves helping each other, the close clean picture above, the picked face below, hair where the tied-back pictures show it."""
    P, m, on, S = head.P, head.mark, head.on, head.on.shape[0]
    px = S / 2048
    d = lambda sets, r: soft(1.35 - np.min([_far(P, on, q) for q in sets], 0) / r)
    edge = [head.p[head.lid[k][:, lines.EDGE]] for k in "LR"]
    fold = [head.p[head.lid[k][:, 6]] for k in "LR"]
    brow, eye, lip = d([m[s] for s in BROWS], 0.0075), np.maximum(d(edge, 0.0065), d(fold, 0.004)), d([head.p[head.mouth[:, lines.BORDER]]], 0.0045)
    x, z = np.abs(P[..., 0]), P[..., 2]
    beard = soft((m[2][2] + 0.002 - z) / 0.004) * soft((0.040 - x) / 0.012) * (P[..., 1] < -0.05) * soft((z - m[152][2] + 0.03) / 0.01)
    kind = head.tkind[np.maximum(head.who, 0)]
    face = (kind < 2) & on
    hole = soft(1.35 - np.minimum(_far(P, on, m[[98, 97, 2]]), _far(P, on, m[[327, 326, 2]])) / 0.0065) * (z < m[2][2] + 0.006)
    special = np.clip(brow + eye + lip + beard + hole, 0, 1)
    tone = np.array([0.3, 0.55, 0.15])
    above = soft((z - m[2][2] - 0.004) / 0.014)  # here the close picture speaks
    layers, weights, seen = [], [], {}
    say = {"eyes": 5.0, "f3": 1.0, "tied": 0.12, "tleft": 0.9, "t34": 0.12, "l34": 0.35}
    goal = None
    for name in say:
        r = R[name]
        ok = face & (r["cos"] > 0.05)
        c = unlit(head, r, ok)
        plain = ok & (r["skin"] > 0.8) & (r["cos"] > 0.5) & (special < 0.05) & (kind == 0)
        mid = np.median(c[plain], 0)
        goal = mid if goal is None else goal
        c = c * (goal / mid)
        dark = soft((0.62 - c @ tone / (goal @ tone)) / 0.25)
        w = np.clip(r["cos"], 0, 1) ** 2 * say[name]
        w = w * soft((r["skin"] - 0.3) / 0.5) * (1 - dark * (1 - special))
        w = w * {"eyes": soft((z - m[1][2] - 0.004) / 0.012), "t34": soft((P[..., 0] - 0.045) / 0.02), "l34": soft((P[..., 0] - 0.030) / 0.02), "tleft": soft((P[..., 0] - 0.055) / 0.015)}.get(name, 1)
        w = np.where(w < 0.02, 0, w).astype(np.float32)
        layers.append(c), weights.append(w)
        seen[name] = w
        layers.append(c[:, ::-1]), weights.append(w[:, ::-1] * (0.8 if name in ("tleft", "l34") else 0.1))  # the other half, where this one is not seen
    c = bands(layers, weights, [s * px for s in (3, 8, 20, 50)])
    c = np.maximum(fill(c, face & (np.sum(weights, 0) > 0.02)), 1e-3)
    y = np.log(c)
    dense = bearded(head, m)
    # the broad colour is asked of bare skin only, so that no light rim stays along the hair
    bare = face & (sum(w for w in weights[::2]) > 0.25) & (_over(P) < -4)
    a, b = (smooth(y, face, s * px)[0] for s in (7, 26))
    e, there = smooth(y, bare, 90 * px)
    e = np.where((there > 0.03)[..., None], e, fill(e, there > 0.03))
    b = np.where((_over(P) > -9)[..., None], 0.35 * b + 0.65 * e, b)
    even = e.mean(2, keepdims=True) - np.median(e[bare], 0).mean()
    broad = e - 0.50 * even
    hue = broad - broad.mean(2, keepdims=True)
    broad = broad - 0.30 * (hue - np.median(hue[bare], 0))
    low = np.maximum(soft((1.548 - z) / 0.035) * soft((P[..., 1] + 0.066) / 0.022), soft((1.520 - z) / 0.018) * soft((0.0 + P[..., 1] + 0.095) / 0.02))[..., None]  # the throat in one colour, so that the two parts of the picture meet
    d, t, b = y - a, a - b, b - e
    # the temple and the skull behind the ear carry only broken pieces of hair and ear in the pictures: plain skin there
    ear = soft(cv2.GaussianBlur(thin(head), (0, 0), 3 * px) / 0.25)
    bald = np.maximum(soft((x - 0.051) / 0.012) * soft((z - 1.612 + 0.028 * soft((P[..., 1] + 0.056) / 0.010)) / 0.014) * soft((0.010 - P[..., 1]) / 0.01), soft((P[..., 1] - 0.006) / 0.012)) * (1 - ear) * face
    spread_ = soft((x - 0.044) / 0.016) * (1 - ear)
    calm = lambda q, k: q * (1 - k) + q.mean(2, keepdims=True) * k
    side = soft((x - 0.052) / 0.014) * (1 - above * 0.4)  # towards the ears the pictures are stretched
    up = above[..., None]
    edge_ = 1 - 0.7 * soft((x - 0.040) / 0.012)[..., None]  # where the cheek turns away a lock of hair threw its shade
    pale = lambda q, lo, hi: np.clip(q.mean(2, keepdims=True), lo, hi) + 1.25 * np.clip(q - q.mean(2, keepdims=True), -0.08, 0.08)  # the red and brown spots stay, the marks of old wounds are held back
    broad = broad * (1 - bald[..., None]) + np.median(broad[bare], 0) * bald[..., None]
    live = broad + 0.85 * bloom(P, m) + (1 - low) * (1 - np.maximum(bald, 0.45 * spread_))[..., None] * (1.10 * np.clip(b, -0.26 * edge_, 0.16) + 1.45 * pale(t, (-0.10 - 0.05 * up) * edge_, 0.08) + (0.65 + 0.40 * up) * (1 - 0.5 * side[..., None]) * pale(d, -0.10 - 0.08 * up, 0.08 + 0.04 * up))
    keep = np.clip(np.maximum.reduce([brow, eye, hole, soft((dense - 0.05) / 0.25)]), 0, 1)[..., None]
    lit = np.maximum(eye, brow)[..., None]
    hairy = soft((dense - 0.05) / 0.25)[..., None]
    own = broad + np.where(b < 0, 1 - 0.75 * hairy, 1) * np.minimum(b, 0.03 + 0.12 * lit) + (1 - 0.35 * hairy) * np.minimum(t, 0.02 + 0.10 * lit) + np.where(d < 0, 1.3 - 0.4 * hairy * (1 - lit), 0.35 + 0.5 * lit) * np.maximum(d, -0.75 + 0.35 * hairy * (1 - lit))  # brows, lids and beard as they are, without the bright rims of the beard
    under = (soft((-head.N[..., 2] - 0.35) / 0.25) * soft((m[152][2] + 0.008 - z) / 0.005))[..., None] * hairy  # below the chin the pictures hold only shade: drawn hairs do it alone
    own = own * (1 - under) + live * under
    y = live * (1 - keep) + own * keep
    hue = y - y.mean(2, keepdims=True)
    off = hue - np.median(hue[bare], 0)
    y = y - off + 0.11 * np.tanh(off / 0.11)  # in folds and shade the pictures turn orange
    y = y * (1 - low) + low * (np.log(goal) - 0.10)
    red = np.maximum.reduce([np.exp(-(np.linalg.norm((P - m[i]) / r, axis=2) ** 2)) for i, r in ((50, 0.024), (280, 0.024), (4, 0.018), (152, 0.020))]) * face * (1 - keep[..., 0])
    y = y + (uneven(P, 0.016, 0.004, 5) * (0.35 + 0.65 * red))[..., None] * np.array([-0.010, -0.050, -0.045]) - freckles(head, m)[..., None] * np.array([0.22, 0.42, 0.50]) * (1 - keep)
    c = grown(head, np.exp(y), m, dense)
    # lips: their own colour, evened out, with the fine dry lines
    inside = _lips(head) * on
    soft_, _ = smooth(c, inside > 0.6, 6 * px)
    corner = soft(1.5 - np.minimum(*(np.linalg.norm(P - m[i], axis=2) for i in (61, 291))) / 0.006)
    lum = (np.clip(0.76 * soft_ @ tone, 0.045, 0.128) * (1 - 0.45 * corner))[..., None]
    part = np.interp(P[..., 0], m[[78, 82, 13, 312, 308], 0], m[[78, 82, 13, 312, 308], 2])  # where the lips meet
    top = soft((z - part + 0.0006) / 0.0012)[..., None]
    own = 0.35 * soft_ / np.maximum(soft_ @ tone, 1e-4)[..., None] + 0.65 * (np.array([1.86, 0.68, 0.62]) * top + np.array([2.05, 0.57, 0.80]) * (1 - top))
    lum = lum * (0.60 * top + 1.10 * (1 - top)) * (1 - 0.55 * np.exp(-(((z - part) / 0.0009) ** 2)))[..., None]
    fine = np.log(np.maximum(c @ tone, 1e-3)) - smooth(np.log(np.maximum(c, 1e-3)), face, 6 * px)[0] @ tone
    c = c * (1 - inside[..., None]) + own * lum * np.exp(0.9 * np.clip(fine, -0.35, 0.22))[..., None] * inside[..., None]
    fold = folds(head)
    c = c * np.exp(0.55 * np.minimum(cv2.GaussianBlur(fold, (0, 0), 3 * px), 0))[..., None] ** np.array([0.8, 1.05, 1.1])  # less light and more red down in the folds
    dim = cv2.GaussianBlur(cavity(head), (0, 0), 1.5 * px)[..., None]
    c = c * (1 - dim) + np.array([0.060, 0.020, 0.015]) * dim
    c = c * np.array([0.490, 0.432, 0.436])  # as dark as the picked face looks in the light of the game
    dark = scalp(head, _over(P)) * face * (1 - special) * (1 - ear)
    c = c * (1 - dark[..., None]) + np.array([0.012, 0.0100, 0.0092]) * dark[..., None]
    # inside the lids and the mouth
    c = np.where((kind == 2)[..., None], np.array([0.20, 0.08, 0.06]), c)
    c = np.where((kind == 3)[..., None], np.array([0.05, 0.012, 0.010]), c)
    c = fill(c, on)
    return dict(colour=c, brow=brow, eye=eye, lip=inside, beard=dense, hair=dark, face=face, goal=goal, fold=fold, bare=face * (1 - dark) * (1 - 0.6 * inside), above=above, seen=seen)


FOLDS = [  # line of marks on his right side and the same on his left, depth in mm, half width in mm: beside the nose, under the eyes, round the wings, under the lip
    ((129, 203, 206, 216), (358, 423, 426, 436), 0.55, 2.6),
    ((226, 31, 228, 229, 230, 231, 232, 233), (446, 261, 448, 449, 450, 451, 452, 453), 0.30, 1.7),
    ((198, 129, 64), (420, 358, 294), 0.70, 1.3),
    ((61, 57), (291, 287), 0.55, 1.6),
]


def cavity(head):
    """The inside of both nostrils, 0 to 1, from the points of the body."""
    v, step = lines.nostril(head.quads)
    out = np.zeros(len(head.p))
    out[v] = np.interp(step, [3, 6], [1, 0.75])
    other = lines.twins(head.raw, head.quads)
    out[other[v]] = out[v]
    return _painted(head, out)


def _painted(head, value):
    """A value of the points as a picture."""
    S = head.on.shape[0]
    corner = np.concatenate([head.uv[:, [0, 1, 2]], head.uv[:, [0, 2, 3]]])
    who, a, b, _ = raster(corner * S, np.zeros((len(corner), 3)), S, S)
    return spread(head.tri, value[:, None], who, a, b)[..., 0].astype(np.float32) * head.on


def folds(head):
    """Height of the folds in mm: beside the nose and the mouth, under the eyes, the groove over the lip, the edge of the lips."""
    P, m, on = head.P, head.mark, head.on
    h = np.zeros(on.shape, np.float32)
    front = (P[..., 1] < -0.05) & on
    for right, left, deep, wide in FOLDS:
        for k in (right, left):
            line = m[list(k)]
            s = np.linspace(0, len(line) - 1, 40)
            line = np.stack([PchipInterpolator(np.arange(len(line)), line[:, i])(s) for i in range(3)], 1)
            d = near(P[front], line, False) * 1000
            end = np.minimum(np.linalg.norm(P[front] - line[0], axis=1), np.linalg.norm(P[front] - line[-1], axis=1)) * 1000
            h[front] -= deep * np.exp(-((d / wide) ** 2)) * (0.35 + 0.65 * soft(end / 6))
    x, z = P[..., 0] * 1000, P[..., 2]
    over = soft((z - m[0][2]) / 0.002) * soft((m[2][2] - 0.001 - z) / 0.003) * front
    h += over * (0.45 * np.exp(-(((np.abs(x) - 4.2) / 1.5) ** 2)) - 0.35 * np.exp(-((x / 2.2) ** 2)))
    edge = _far(P * [1, 0, 1], on, head.p[head.mouth[:, lines.BORDER]] * [1, 0, 1]) * 1000
    ends = np.minimum(*(np.linalg.norm(P - m[i], axis=2) for i in (61, 291)))
    return h + 0.20 * np.exp(-((edge / 0.9) ** 2)) * front * soft((ends - 0.004) / 0.008)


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
    out += spot(brow + [0, 0, 0.030], (0.06, 0.05, 0.026), (-0.05, -0.12, -0.20))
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
    lash = np.maximum(lash, 0.8 * soft(1.2 - np.hypot(ax - corner - 0.0050, (z - m[61][2] + 0.0010) * 0.90) / 0.0065) * (np.hypot(ax - corner, z - m[61][2]) > 0.0018))
    tuft = 0.9 * soft(1.15 - np.hypot(x / 0.0095, (z - (low - 0.0060)) / 0.0065)) * (z < low - 0.0012)
    edge = np.interp(x, *m[[172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]][:, [0, 2]].T)
    chin = soft((edge + 0.016 - z) / 0.011) * soft((0.044 - ax) / 0.026) * soft((z - edge + 0.026) / 0.018) * soft((-0.036 - P[..., 1]) / 0.030)
    jaw = 0.10 * soft((edge + 0.022 - z) / 0.014) * soft((0.066 - ax) / 0.018) * (P[..., 1] < -0.02) * soft((z - edge + 0.02) / 0.012)
    rim = 0.95 * soft(1.25 - np.abs(z - edge - 0.0005) / 0.0065) * soft((0.056 - ax) / 0.020) * soft((-0.022 - P[..., 1]) / 0.020)  # the dark line along the jaw
    dense = np.clip(np.maximum.reduce([lash, tuft, 0.85 * chin, jaw, rim]), 0, 1) * np.maximum(front, chin > 0)
    return dense


def grown(head, c, m, dense, seed=8):
    """His brows, moustache and chin beard made denser with drawn hairs, over a soft shade of stubble."""
    rng, P, S = np.random.default_rng(seed), head.P, head.on.shape[0]
    x, z = P[..., 0], P[..., 2]
    front = soft((-0.055 - P[..., 1]) / 0.02) * (head.tkind[np.maximum(head.who, 0)] == 0) * head.on
    grey = np.array([0.016, 0.0115, 0.010])
    c = c + (((c @ np.array([0.3, 0.59, 0.11]))[..., None] * np.array([1.12, 0.98, 0.90])) - c) * cv2.GaussianBlur((0.6 * dense).astype(np.float32), (0, 0), 6 * S / 2048)[..., None]  # no red between the hairs
    shade = cv2.GaussianBlur((0.42 * dense).astype(np.float32), (0, 0), 5 * S / 2048)[..., None]
    c = c * (1 - shade) + np.array([0.044, 0.036, 0.031]) * shade
    roots = np.argwhere((rng.random(dense.shape) < dense * 0.021 * (2048 / S) ** 1.2 * (1 + 0.5 * (z < m[17][2])) ) & (dense > 0.02))
    y, u = roots[:, 0], roots[:, 1]
    q, N = P[y, u], head.N[y, u]
    up = (q[:, 2] > m[13][2])[:, None]
    way = np.where(up, np.c_[np.sign(q[:, 0]) * (0.45 + 22 * np.abs(q[:, 0])), 0 * y, -0.75 * np.ones(len(y))], np.c_[-np.sign(q[:, 0]) * 0.15, 0 * y, -np.ones(len(y))])
    way = way / np.linalg.norm(way, axis=1, keepdims=True) + rng.normal(0, 0.24, way.shape)
    way -= N * (way * N).sum(1, keepdims=True)
    hair = strokes(head, (y, u), way, rng.uniform(0.0030, 0.0068, len(y)), rng.uniform(0.55, 1.10, len(y)))
    for k, s in zip(BROWS, (-1, 1)):
        line = m[k]
        inner, outer = line[[0, 9]].mean(0), line[4:6].mean(0)
        t = np.clip((x - inner[0]) / (outer[0] - inner[0]), -0.1, 1.32)
        up_, down = np.interp(t, np.linspace(0, 1, 5), line[:5, 2]), np.interp(t, np.linspace(0, 1, 5), line[[9, 8, 7, 6, 5], 2])
        mid, half = (up_ + down) / 2 + 0.0008 + 0.0030 * soft((t - 0.45) / 0.55), np.abs(up_ - down) / 2 * np.interp(t, [0, 0.2, 0.6, 1.0, 1.30], [1.15, 1.6, 1.5, 1.15, 0.3])
        v = (z - mid) / np.maximum(half, 0.0012)
        there = soft((1.15 - np.abs(v)) / 0.6) * soft((t + 0.06) / 0.14) * soft((1.18 - t) / 0.24) * front
        roots = np.argwhere((rng.random(there.shape) < there * np.interp(t, [0.4, 0.8], [0.0066, 0.0098]) * (2048 / S) ** 1.2) & (there > 0.05))
        y, u = roots[:, 0], roots[:, 1]
        tt, vv = t[y, u], v[y, u]
        way = np.c_[s * np.interp(tt, [0, 0.15, 1], [0.30, 0.95, 1.0]), 0 * tt, np.interp(tt, [0, 0.15, 0.5, 1], [1.2, 0.65, 0.22, -0.25]) - 0.40 * vv] + rng.normal(0, 0.10, (len(y), 3))
        N = head.N[y, u]
        way -= N * (way * N).sum(1, keepdims=True)
        hair = np.maximum(hair, strokes(head, (y, u), way, rng.uniform(0.0055, 0.0095, len(y)), rng.uniform(0.45, 0.95, len(y))))
        k_ = cv2.GaussianBlur((np.interp(t, [0.4, 0.8], [0.22, 0.34]) * there * soft((1.0 - np.abs(v)) / 0.8)).astype(np.float32), (0, 0), 6 * S / 2048)[..., None]
        c = c * (1 - k_) + np.array([0.040, 0.028, 0.023]) * k_
    for k in "LR":  # a dark line of lashes along the upper lid, wet red along the lower one
        ring = head.p[head.lid[k][:, lines.EDGE]]
        up_, low = lines.halves(ring[:, [0, 2]])
        k_ = 0.65 * soft(1.4 - _far(P, front > 0, ring[up_], False) / 0.0005)
        k_ = cv2.GaussianBlur((k_ * (front > 0)).astype(np.float32), (0, 0), 1.5 * S / 2048)[..., None]
        c = c * (1 - k_) + np.array([0.030, 0.016, 0.012]) * k_
        wet = 0.55 * soft(1.4 - _far(P, front > 0, head.p[head.lid[k][low, 1]], False) / 0.0006)[..., None] * (front > 0)[..., None]
        c = c * (1 - wet) + np.array([0.34, 0.13, 0.10]) * wet
    hair = np.clip(hair, 0, 1)[..., None] * 0.88
    return c * (1 - hair) + grey * hair


def scalp(head, over, seed=6):
    """How dark his own hair makes the skin: full under the locks, single short hairs along the line where they begin, thin whiskers before the ear. over: degrees above that line."""
    rng, S, P = np.random.default_rng(seed), head.on.shape[0], head.P
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]
    whisker = soft(1.25 - np.abs(y + 0.022 + 0.10 * (1.60 - z)) / np.interp(z, [1.585, 1.64], [0.0055, 0.014])) * soft((z - 1.582) / 0.030) * soft((1.675 - z) / 0.01) * (x > 0.05)
    line = soft((over + 9) / 9) * soft((16 - over) / 4) * (z > 1.60)
    there = np.maximum(line, 0.80 * whisker) * head.on
    roots = np.argwhere(rng.random(over.shape) < there * 0.016 * (2048 / S) ** 2)
    v, u = roots[:, 0], roots[:, 1]
    q, N, w = P[v, u], head.N[v, u], (whisker * (over < 2))[v, u][:, None]
    s = np.sign(q[:, 0] - 0.003)
    way = np.c_[s * (0.25 + 8 * np.clip(np.abs(q[:, 0]), 0, 0.06)), np.full(len(v), 0.55), np.interp(np.abs(q[:, 0]), [0, 0.05, 0.07], [1.0, 0.5, -0.3])]
    way = way * (1 - w) + np.array([0, 0.25, -1.0]) * w + rng.normal(0, 0.20, (len(v), 3))
    way -= N * (way * N).sum(1, keepdims=True)
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    hair = np.clip(strokes(head, (v, u), way, rng.uniform(0.005, 0.011, len(v)) * (1 + 0.4 * w[:, 0]), rng.uniform(0.35, 0.8, len(v)) + 0.3 * w[:, 0]), 0, 1)
    shade = np.maximum(soft((over + 8.5 - 3 * _grain(P)) / 13) ** 1.2, np.interp(z, [1.59, 1.625], [0.35, 0.80]) * whisker)
    return np.maximum(0.985 * shade, 0.9 * hair * np.maximum(0.45 + 0.55 * soft((over + 5) / 8), whisker))


def _grain(P):
    """Uneven spots of about a centimetre, -1..1."""
    return np.sin(P[..., 0] * 700 + 2 * np.sin(P[..., 1] * 410)) * np.sin(P[..., 1] * 620 + 1.7 * np.sin(P[..., 0] * 530 + P[..., 2] * 300))


def _over(P):
    """How many degrees a place lies above the line where his hair begins."""
    import bpy  # noqa: F401, brings mathutils
    from head import LINE, MID

    d = P - MID
    a = np.degrees(np.arctan2(d[..., 0], -d[..., 1]))
    return np.degrees(np.arctan2(d[..., 2], np.hypot(d[..., 0], d[..., 1]))) - np.interp(np.abs(a), LINE[:, 0], LINE[:, 1])


def _lips(head):
    from matplotlib.path import Path

    P, o = head.P, head.p[head.mouth[:, lines.BORDER]]
    front = (P[..., 1] < -0.07) & head.on
    inside = Path(o[:, [0, 2]]).contains_points(P[..., [0, 2]].reshape(-1, 2)).reshape(P.shape[:2]) & front
    d = _far(P * [1, 0, 1], head.on, o * [1, 0, 1])
    return (soft((np.where(inside, d, -d) + 0.0010) / 0.0024) * front).astype(np.float32)


def _far(P, on, line, closed=True):
    out = np.full(on.shape, 1.0, np.float32)
    out[on] = near(P[on], line, closed)
    return out


def pores(picture, box, head, scale=17.25, fine=10, seed=3):
    """Real pores all over the head, laid together from patches of the close picture's clean cheek. scale: pixels of the picture in one mm, fine: the same for the field."""
    c = np.log(cv2.imread(picture)[box[1] : box[3], box[0] : box[2]].astype(np.float32).mean(2) + 1)
    c = cv2.GaussianBlur(c, (0, 0), 1.0) - cv2.GaussianBlur(c, (0, 0), 13)
    c = cv2.resize(c, None, fx=1.25 * fine / scale, fy=1.25 * fine / scale, interpolation=cv2.INTER_AREA)
    c = np.clip(c / c.std(), -3, 2)
    rng, w = np.random.default_rng(seed), 250 * fine
    k = min(c.shape) * 2 // 3
    win = np.outer(np.hanning(k + 2)[1:-1], np.hanning(k + 2)[1:-1]).astype(np.float32)
    out, sum_ = np.zeros((w + 2 * k, w + 2 * k), np.float32), np.full((w + 2 * k, w + 2 * k), 1e-6, np.float32)
    for y in range(0, w + k, k // 2):
        for x in range(0, w + k, k // 2):
            a, b = rng.integers(0, c.shape[0] - k + 1), rng.integers(0, c.shape[1] - k + 1)
            p = c[a : a + k, b : b + k]
            out[y : y + k, x : x + k] += (p[:, ::-1] if rng.random() < 0.5 else p) * win
            sum_[y : y + k, x : x + k] += win**2
    field = (out / np.sqrt(sum_))[k // 2 : k // 2 + w, k // 2 : k // 2 + w]
    # seen from the front, from the side and from above, so that nothing is stretched
    q, n = ((head.P - [0, 0, 1.6]) * 1000 * fine + w / 2).astype(np.float32), np.abs(head.N) ** 4
    look = lambda a, b: cv2.remap(field, q[..., a], q[..., b], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return (look(1, 2) * n[..., 0] + look(0, 2) * n[..., 1] + look(0, 1) * n[..., 2]) / np.maximum(np.sqrt((n**2).sum(2)), 1e-6)


def uneven(P, long, short, seed):
    """Soft spots between `short` and `long` metres wide, about -1 to 1."""
    rng = np.random.default_rng(seed)
    way = rng.normal(size=(36, 3))
    way *= 2 * np.pi / np.exp(rng.uniform(np.log(short), np.log(long), 36))[:, None] / np.linalg.norm(way, axis=1, keepdims=True)
    return sum(np.cos(P.astype(np.float32) @ w.astype(np.float32) + f) for w, f in zip(way, rng.uniform(0, 6.28, 36))) / 6


def freckles(head, m, count=170, seed=12):
    """Small brown spots over nose and cheeks, 0 to 1."""
    rng, P = np.random.default_rng(seed), head.P
    where = np.maximum.reduce([np.exp(-(np.linalg.norm((P - m[i]) / r, axis=2) ** 2)) for i, r in ((50, 0.022), (280, 0.022), (5, 0.018), (151, 0.030))]) * head.on
    out, r = np.zeros(head.on.shape, np.float32), 9 * len(P) // 2048
    for i in rng.choice(where.size, count, replace=False, p=(where / where.sum()).ravel()):
        y, x = divmod(int(i), len(P))
        box = np.s_[max(y - r, 0) : y + r, max(x - r, 0) : x + r]
        d = np.linalg.norm(P[box] - P[y, x], axis=2)
        out[box] = np.maximum(out[box], rng.uniform(0.25, 1.0) ** 1.5 * soft(1.4 - d / rng.uniform(0.0003, 0.0007)))
    return out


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
    return cv2.GaussianBlur(_painted(head, out), (0, 0), 5 * S / 2048)


def ears(p):
    """Where his ears are: no picture sits quite on them."""
    x, y, z = np.moveaxis(p, -1, 0)
    return (np.abs(x) > 0.066) & (np.abs(z - 1.62) < 0.05) & (y > -0.03) & (y < 0.045)


def carved(head, R, r, wide=12.0):
    """Folds, wrinkles and the grain of the skin as they face in the pictures: how steeply the skin runs against that of his head along both ways of the painting, and how sure that is.

    wide: broader shapes than so many mm are left to the points."""
    face, N = r["face"], head.N
    T, size = [], []
    for k in (1, 0):
        t = np.gradient(head.P, axis=k)
        size.append(np.median(np.linalg.norm(t[face], axis=1)) * 1000)
        t = t - N * (t * N).sum(2, keepdims=True)
        T.append(t / (np.linalg.norm(t, axis=2, keepdims=True) + 1e-9))
    total, sure = np.zeros(face.shape + (3,), np.float32), np.full(face.shape, 1e-6, np.float32)
    for name, w in r["seen"].items():
        n = R[name]["facing"]
        up = (n * N).sum(2)
        on = face & (w > 0.02) & (up > 0.35)
        s = np.dstack([-(n * t).sum(2) / np.maximum(up, 0.35) for t in T] + [np.zeros_like(up)]) * on[..., None]
        s = np.clip(s - smooth(s, on, wide / max(np.mean(size), 0.02))[0], -1, 1) * on[..., None]
        w = cv2.GaussianBlur(on.astype(np.float32), (0, 0), 6) * on * np.minimum(w, 1) ** 3  # the best view speaks nearly alone
        for a, v, side in ((s, w, 1), (s[:, ::-1] * np.float32([-1, 1, 1]), w[:, ::-1], 0.02)):  # the other half, where this one is not seen
            total += a * (v * side)[..., None]
            sure += v * side
    rims = np.concatenate([head.p[head.lid[k][:, lines.EDGE]] for k in "LR"] + [head.p[head.mouth[:, lines.SEAM]]])
    free = soft((_far(head.P, face, rims) - 0.0008) / 0.0015) * np.clip(1 - r["hair"] - 0.5 * r["brow"] - 0.5 * r["beard"], 0, 1) * ~ears(head.P) * face
    free = cv2.GaussianBlur((free * soft(sure / 0.01)).astype(np.float32), (0, 0), 3)
    return (total / sure[..., None])[..., :2] * free[..., None], free


def relief(head, r, grain, made=None):
    """Normal picture and roughness: pores everywhere, his own fine lines round eyes and lips, hairs in brows and beard."""
    S = head.on.shape[0]
    px, P = S / 2048, head.P
    y = np.log(np.maximum(r["colour"] @ np.array([0.3, 0.55, 0.15]), 1e-3)).astype(np.float32)
    fine = np.clip(y - cv2.GaussianBlur(y, (0, 0), 5 * px), -0.5, 0.4)
    wide = np.clip(cv2.GaussianBlur(y, (0, 0), 2.5 * px) - cv2.GaussianBlur(y, (0, 0), 14 * px), -0.2, 0.2)
    bare = (1 - r["hair"]) * r["face"]
    nose = soft(1.3 - _far(P, head.on, head.mark[[4, 5, 195]]) / 0.022)
    plain = r["bare"] * (1 - np.clip(r["eye"] + r["brow"] + r["beard"] + r["lip"], 0, 1))
    pore = 0.016 * grain * bare * (1 - 0.75 * r["lip"]) * (1 - 0.5 * r["eye"]) * (0.8 + 0.5 * nose)
    height = pore + 0.11 * fine * bare * ((0.35 + 0.6 * r["above"]) * plain + 0.55 * r["eye"] + 0.9 * r["lip"] + 0.35 * r["beard"] + 0.5 * r["brow"]) + 0.07 * fine * r["hair"] + 0.45 * wide * plain + r["fold"]  # in mm
    if made:  # what was read out of the pictures takes the place of what their light only hinted at
        height -= made[1] * (0.45 * wide * plain + 0.7 * r["fold"])
    size = [np.maximum(np.linalg.norm(np.gradient(P, axis=k), axis=2) * 1000, 0.02) for k in (1, 0)]  # mm in one pixel
    slope = [np.clip(cv2.Sobel(height.astype(np.float32), cv2.CV_32F, 1 - k, k, ksize=3) / 8 / size[k], -1.2, 1.2) * head.on for k in (0, 1)]
    if made:
        slope = [slope[k] + made[0][..., k] for k in (0, 1)]
    n = np.stack([-slope[0], -slope[1], np.ones_like(height)], -1)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    oily = np.maximum(nose, soft(1.2 - _far(P, head.on, head.mark[[10, 151, 9]]) / 0.03) * 0.7)
    rough = 0.59 - 0.11 * oily - 0.02 * r["lip"] + 0.40 * r["hair"] + 0.12 * r["beard"] + 0.03 * np.clip(grain, -2, 2)
    for k in "LR":  # the wet line along the lower lid and the wet corner at the nose
        ring = head.p[head.lid[k][:, 1]]
        low = lines.halves(ring[:, [0, 2]])[1]
        inner = ring[np.abs(ring[:, 0]).argmin()]
        wet = np.maximum(soft(1.6 - _far(P, r["face"] > 0, ring[low], False) / 0.0007), soft(1.4 - np.linalg.norm(P - inner, axis=2) / 0.0022))
        rough = rough * (1 - wet) + 0.12 * wet
    return n * 0.5 + 0.5, np.clip(rough, 0.10, 0.95)


def blink(head, drop=11.4, rise=1.2, least=0.3):
    """Weights of the joints of the lids, so that the game's own blink just closes his eyes: {'L': (upper, lower), 'R': ...}.

    The game moves an upper lid of the full weight 11.4 mm down and a lower one 1.6 mm up, and takes a weight of 0.3 as full: his eye is only 8 mm open.
    """
    p, out = head.p * 1000, {}
    for k in "LR":
        ring = head.lid[k]
        hi, lo = (ring[half] for half in lines.halves(p[ring[:, lines.EDGE]][:, [0, 2]]))
        a, b = p[hi[:, lines.EDGE]], p[lo[:, lines.EDGE]]
        by = np.argsort(a[:, 0]), np.argsort(b[:, 0])
        up, low = (lambda x, q=q[i]: np.interp(x, q[:, 0], q[:, 2]) for q, i in ((a, by[0]), (b, by[1])))
        lift = lambda x: rise * soft(np.minimum(x - b[:, 0].min(), b[:, 0].max() - x) / 7)
        fall = lambda x: np.maximum(up(x) - low(x) - lift(x) + 0.35 * soft((up(x) - low(x)) / 2), 0)
        x, z = p[:, 0], p[:, 2]
        near = (np.abs(x - a[:, 0].mean()) < 22) & (np.abs(z - a[:, 2].mean()) < 30) & (p[:, 1] < -40)
        high = z - up(x)  # further up the skin follows more evenly
        even = np.mean([fall(x + d) for d in np.linspace(-6, 6, 13)], 0)
        top = np.where(near & (high >= 0), (fall(x) + (even - fall(x)) * soft(high / 4)) * (1 - soft((high + 1) / 14)), 0)
        bottom = np.where(near & (z <= low(x)), lift(x) * (1 - soft((low(x) - z) / 11)), 0)
        for r in range(lines.EDGE + 2):  # the edge moves as one piece
            for v, w, line, zero in ((hi, top, fall, bottom), (lo, bottom, lift, top)):
                w[v[:, r]], zero[v[:, r]] = line(p[v[:, lines.EDGE], 0]), 0
        out[k] = top / drop * least, bottom / 1.6 * least
    return out
