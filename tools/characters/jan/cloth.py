"""Lays the pictures of a piece of clothing on its shape: unfolds the shape, straightens each picture until its marks meet, takes the light out and joins the views."""

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator

from trousers import HIGH, LOW, RELIEF
from skin import bands, fill, linear, normals, raster, smooth, soft, spread, srgb
from weave import tooth

TONE = np.array([0.3, 0.55, 0.15])
# right of the picture and away from the camera
VIEWS = {"front": ((1, 0, 0), (0, 1, 0)), "look": ((1, 0, 0), (0, 1, 0)), "back": ((-1, 0, 0), (0, -1, 0)), "left": ((0, 1, 0), (-1, 0, 0)), "right": ((0, -1, 0), (1, 0, 0))}


def unfold(points, faces, seams=None, margin=0.004, angle=None):
    """Flat place of every face corner in one square. seams: edges to cut along; angle: cut by itself where the shape turns more than this."""
    import bmesh
    import bpy

    d = bpy.data.meshes.new("flat")
    d.from_pydata([tuple(map(float, q)) for q in points], [], [[int(i) for i in f] for f in faces])
    o = bpy.data.objects.new("flat", d)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    cut = seams or set()
    b = bmesh.new()
    b.from_mesh(d)
    for e in b.edges:
        i, j = e.verts[0].index, e.verts[1].index
        e.seam = (min(i, j), max(i, j)) in cut
    b.to_mesh(d)
    b.free()
    d.uv_layers.new(name="flat")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if angle:
        bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=margin, area_weight=0.3)
    else:
        bpy.ops.uv.unwrap(method="ANGLE_BASED", margin=margin)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=margin, rotate=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    flat = np.zeros(len(d.loops) * 2, np.float32)
    d.uv_layers["flat"].data.foreach_get("uv", flat)
    bpy.data.objects.remove(o)
    ends = np.cumsum([len(f) for f in faces])[:-1]
    return np.split(flat.reshape(-1, 2).astype(float), ends)


def corners(faces, uv):
    tri = np.array([(f[0], f[k], f[k + 1]) for f in faces for k in range(1, len(f) - 1)])
    return tri, np.array([(t[0], t[k], t[k + 1]) for t in uv for k in range(1, len(t) - 1)])


class Flat:
    """The unfolded piece as a picture: which place of the shape each pixel shows."""

    def __init__(self, points, faces, uv, size, part=None):
        """part: a number a face, for marks that belong to one part only."""
        self.p, self.size = np.asarray(points, float), size
        self.tri, tuv = corners(faces, uv)
        self.n = normals(self.p, self.tri)
        who, a, b, _ = raster(tuv * size, np.zeros((len(tuv), 3)), size, size)
        self.on, self.who, self.a, self.b = who >= 0, who, a, b
        self.P = spread(self.tri, self.p, who, a, b)
        n = spread(self.tri, self.n, who, a, b)
        self.N = n / (np.linalg.norm(n, axis=2, keepdims=True) + 1e-9)
        many = np.concatenate([[k] * (len(f) - 2) for f, k in zip(faces, np.zeros(len(faces), int) if part is None else part)])
        self.part = np.where(self.on, many[np.maximum(who, 0)], -1)
        area = np.linalg.norm(np.cross(self.p[self.tri[:, 1]] - self.p[self.tri[:, 0]], self.p[self.tri[:, 2]] - self.p[self.tri[:, 0]]), axis=1).sum()
        d1, d2 = tuv[:, 1] - tuv[:, 0], tuv[:, 2] - tuv[:, 0]
        self.metre = size * np.sqrt(np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]).sum() / area)  # pixels a metre



def lay(flat, picture, view, marks, block=(), bend=20.0, sharp=3.0, back=None, edge=0.006):
    """One picture on the piece. marks: for each part ((right, up) in metres, (x, y) in pixels). block: (points, faces) that stand in front. edge: how much of its rim is left out. Returns colour and how well it is seen."""
    right, away = np.array(VIEWS[view][0], float), np.array(VIEWS[view][1], float)
    im = cv2.imread(picture)[:, :, ::-1] if isinstance(picture, str) else picture
    h, w = im.shape[:2]
    P = flat.P[flat.on]
    q = np.c_[P @ right, P[:, 2]]
    lo, hi = q.min(0) - 0.02, q.max(0) + 0.02
    gx, gy = np.meshgrid(np.linspace(lo[0], hi[0], 90), np.linspace(lo[1], hi[1], 90))
    g = np.c_[gx.ravel(), gy.ravel()]
    sheet = lambda v: np.pad(v, (0, -len(v) % 1024)).reshape(-1, 1024).astype(np.float32)
    s = (q - lo) / (hi - lo) * 89
    xy, part = np.zeros((len(q), 2), np.float32), flat.part[flat.on]
    for k, M in marks.items():
        X, m = np.array([a for a, _ in M], float), np.array([b for _, b in M], float)
        A = np.c_[X, np.ones(len(X))]
        fit = np.linalg.lstsq(A, m, rcond=None)[0]
        size = np.sqrt(abs(np.linalg.det(fit[:2])))
        at = np.c_[g, np.ones(len(g))] @ fit
        if len(X) > 3:
            pull = RBFInterpolator(X * 1000, m - A @ fit, kernel="thin_plate_spline", smoothing=bend)
            at += pull(g * 1000)
            print(view, k, "px per metre", size.round(), "marks off by mm", (np.linalg.norm(m - A @ fit - pull(X * 1000), axis=1) / size * 1000).mean().round(1), flush=True)
        at = at.reshape(90, 90, 2).astype(np.float32)
        on = part == k
        xy[on] = cv2.remap(at, sheet(s[on, 0]), sheet(s[on, 1]), cv2.INTER_LINEAR).reshape(-1, 2)[: on.sum()]
    lin = linear(im.astype(np.float32) / 255).astype(np.float32)
    c = cv2.remap(lin, sheet(xy[:, 0]), sheet(xy[:, 1]), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[: len(q)]
    ground = np.median(np.r_[im[:20].reshape(-1, 3), im[-20:].reshape(-1, 3)], 0) if back is None else np.array(back)
    lab = cv2.cvtColor(im, cv2.COLOR_RGB2LAB).astype(np.float32)
    far = np.linalg.norm(lab - cv2.cvtColor(np.uint8([[ground]]), cv2.COLOR_RGB2LAB)[0, 0].astype(np.float32), axis=2)
    there = cv2.erode((cv2.GaussianBlur(far, (0, 0), 1.5) > 26).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(size * edge) + 1,) * 2)).astype(np.float32)
    ok = cv2.remap(there, sheet(xy[:, 0]), sheet(xy[:, 1]), cv2.INTER_LINEAR, borderValue=0).ravel()[: len(q)]
    # what stands in front hides it
    all_p, all_t = [flat.p], [flat.tri]
    for p, f in block:
        t = np.array([(k[0], k[i], k[i + 1]) for k in f for i in range(1, len(k) - 1)])
        all_t.append(t + sum(map(len, all_p)))
        all_p.append(p)
    V, T = np.concatenate(all_p), np.concatenate(all_t)
    scale = 700
    e = np.c_[V @ right - lo[0], hi[1] - V[:, 2]] * scale
    deep = raster(e[T], (V @ away)[T], int((hi[0] - lo[0]) * scale) + 2, int((hi[1] - lo[1]) * scale) + 2)[3]
    front = cv2.erode(deep, np.ones((5, 5)))
    free = P @ away < front[np.clip(((hi[1] - q[:, 1]) * scale).astype(int), 0, deep.shape[0] - 1), np.clip(((q[:, 0] - lo[0]) * scale).astype(int), 0, deep.shape[1] - 1)] + 0.010
    cos = np.clip(-(flat.N[flat.on] @ away), 0, 1)
    colour, weight = np.zeros((*flat.on.shape, 3), np.float32), np.zeros(flat.on.shape, np.float32)
    colour[flat.on], weight[flat.on] = np.clip(c, 0, 1), soft((cos - 0.12) / 0.3) * cos**sharp * ok * free * np.isin(part, list(marks))
    return colour, weight


def even(flat, layers, weights, kinds, goals, wide=0.045, fold=0.5, broad=0.3, grain=1.0, fresh=None, steps=(1.5, 5, 12, 30), near_by=0.6, join=6, top=0.8, most=0.45, deep=1.2):
    """Joins the views and evens the light out. kinds: which material a pixel is; goals: its colour (linear). fold, broad, grain: how much of the medium, large and fine changes stay. near_by, join: how closely unseen places follow what is around them, and how softly they begin."""
    px = flat.metre
    keep, w0 = [], []
    for c, w in zip(layers, weights):
        out = np.zeros_like(c)
        for k, goal in enumerate(goals):
            on = (kinds == k) & flat.on
            if not (on & (w > 0.3)).any():
                continue
            y = np.log(np.maximum(c, 2e-3))
            low = smooth(y, on & (w > 0.02), wide * px)[0]
            out[on] = (y - low * (1 - broad) - broad * np.median(y[on & (w > 0.3)], 0))[on]
        keep.append(out)
        w0.append(np.where(w < 0.02, 0, w))
    seen = np.sum(w0, 0) > 0.02
    y = bands(keep, w0, [s * px / 1600 for s in steps])
    if fresh is None:
        y = fill(y, seen & flat.on)
    else:
        near = soft((cv2.GaussianBlur(seen.astype(np.float32), (0, 0), join) - 0.5) * 2)[..., None]
        around = fill(smooth(y, seen, 0.012 * px)[0], seen & flat.on)
        around = smooth(around, flat.on, 0.02 * px)[0]
        y = np.where(seen[..., None], y, 0) * near + (fresh + around * near_by) * (1 - near)
    a = smooth(y, flat.on, 0.007 * px)[0]
    b = smooth(y, flat.on, 0.035 * px)[0]
    y = np.clip(y - a, -deep, top) * grain + np.clip((a - b) * fold, -most, most) + b
    goal = np.array(goals)[np.clip(kinds, 0, len(goals) - 1)]
    return np.exp(y) * goal, y @ TONE, seen


def normal(flat, height):
    """Height in metres to a normal picture (rows run the same way as the second flat direction)."""
    h = (height * flat.metre).astype(np.float32)
    n = np.stack([-cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8, -cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5


def rim(flat, a, wide=8):
    """Carries the colour a few pixels past the edges, so that no seam shows."""
    out, on = a.astype(np.float32).copy(), flat.on.astype(np.float32)
    for _ in range(wide):
        k = cv2.blur(on, (3, 3))
        v = cv2.blur(out * on[..., None], (3, 3)) / np.maximum(k, 1e-6)[..., None]
        new = (on < 0.5) & (k > 0)
        out[new], on[new] = v[new], 1
    out[on < 0.5] = out[flat.on].mean(0)
    return out


def save(path, a, quality=93):
    cv2.imwrite(path, np.clip(a[..., ::-1] * 255 + 0.5, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, quality])


def follow(piece, base, flat_uv, group=None, own=None):
    """A sewn-on piece takes its place in the flat picture from the cloth right below it."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    tri, tuv = corners(base.faces, flat_uv)
    kind = np.zeros(len(tri), int) if group is None else group
    trees = {k: (BVHTree.FromPolygons(base.points.tolist(), tri[kind == k].tolist()), np.flatnonzero(kind == k)) for k in np.unique(kind)}
    whole = BVHTree.FromPolygons(base.points.tolist(), tri.tolist())
    out = []
    for f in piece.faces:
        q = piece.points[f]
        k = kind[whole.find_nearest(Vector(q.mean(0)))[2]] if own is None else own
        tree, at = trees[k]
        uv = []
        for x in q:
            hit, _, i, _ = tree.find_nearest(Vector(x))
            i = at[i]
            a, b, c = base.points[tri[i]]
            m = np.linalg.lstsq(np.c_[b - a, c - a], np.array(hit) - a, rcond=None)[0]
            uv.append(tuv[i][0] * (1 - m.sum()) + tuv[i][1] * m[0] + tuv[i][2] * m[1])
        out.append(np.array(uv))
    return out


# places read off the pictures for each part (0 trunk and collar, 1 left and 2 right sleeve): (right, up) on him in metres, (x, y) in the picture
JACKET = {
    "front": (
        "jacket_front_back_1",
        (0, 0, 1360, 1530),
        {
            0: [((-0.184, 1.298), (411, 570)), ((-0.109, 1.293), (566, 572)), ((-0.1586, 1.2586), (477, 620)), ((-0.182, 1.264), (400, 612)), ((-0.111, 1.266), (556, 605)), ((-0.196, 1.161), (413, 750)), ((-0.181, 1.145), (436, 777)), ((-0.13, 1.145), (528, 777)), ((-0.116, 1.159), (551, 750)), ((-0.092, 1.277), (616, 608)), ((-0.101, 1.186), (613, 757)), ((-0.104, 1.085), (610, 907)), ((-0.1064, 0.9836), (601, 1060)), ((-0.1036, 0.8736), (592, 1216)), ((-0.077, 1.277), (648, 608)), ((-0.085, 1.085), (643, 907)), ((-0.087, 0.985), (636, 1060)), ((-0.0836, 0.8486), (612, 1250)), ((-0.089, 0.903), (631, 1185)), ((-0.098, 1.427), (558, 425)), ((-0.196, 1.397), (476, 430)), ((-0.255, 1.4086), (393, 400)), ((-0.199, 1.0), (401, 920)), ((-0.199, 0.893), (403, 1152)), ((-0.194, 0.839), (420, 1205)), ((0.0864, 1.292), (794, 565)), ((0.1657, 1.289), (945, 568)), ((0.1321, 1.2514), (883, 618)), ((0.0864, 1.264), (806, 605)), ((0.166, 1.26), (955, 613)), ((0.0864, 1.157), (808, 745)), ((0.102, 1.145), (831, 775)), ((0.152, 1.141), (923, 778)), ((0.1686, 1.157), (946, 750)), ((0.0486, 1.277), (722, 608)), ((0.058, 1.085), (723, 907)), ((0.066, 0.984), (730, 1060)), ((0.0757, 0.848), (748, 1250)), ((0.0757, 0.906), (734, 1185)), ((0.187, 1.391), (893, 428)), ((0.0986, 1.4236), (808, 425)), ((0.2457, 1.402), (998, 410)), ((0.19, 1.0), (958, 920)), ((0.2, 0.907), (956, 1160)), ((0.2, 0.8536), (945, 1200))],
            1: [((0.2457, 1.402), (998, 410)), ((0.2736, 1.3), (1068, 568)), ((0.279, 1.2), (1096, 722)), ((0.2986, 1.1), (1122, 876)), ((0.308, 1.0), (1138, 1031)), ((0.315, 0.916), (1136, 1188)), ((0.3186, 0.846), (1131, 1270)), ((0.2236, 0.8357), (1006, 1255)), ((0.217, 0.907), (1005, 1195)), ((0.204, 1.0), (975, 1031)), ((0.2107, 0.95), (1000, 1108))],
            2: [((-0.255, 1.4086), (393, 400)), ((-0.282, 1.3), (288, 568)), ((-0.287, 1.2), (258, 722)), ((-0.3086, 1.1), (238, 876)), ((-0.312, 1.0), (226, 1031)), ((-0.319, 0.918), (223, 1185)), ((-0.3214, 0.8536), (230, 1270)), ((-0.2264, 0.85), (353, 1250)), ((-0.2214, 0.9086), (355, 1188)), ((-0.203, 1.0), (388, 1031)), ((-0.212, 0.95), (363, 1108))],
        },
    ),
    "back": (
        "jacket_front_back_1",
        (1360, 0, 2720, 1530),
        {
            0: [((0, 1.468), (2043, 318)), ((-0.1836, 1.4486), (1886, 340)), ((0.191, 1.4557), (2200, 340)), ((0, 1.342), (2043, 478)), ((-0.162, 1.322), (1746, 520)), ((0.17, 1.33), (2336, 515)), ((-0.2464, 1.3986), (1725, 420)), ((0.257, 1.409), (2360, 423)), ((-0.1957, 1.0), (1766, 1000)), ((-0.199, 0.907), (1770, 1150)), ((-0.2, 0.8536), (1778, 1205)), ((0.199, 0.891), (2316, 1150)), ((0.196, 0.839), (2313, 1205)), ((0, 0.898), (2043, 1155)), ((0, 0.839), (2043, 1228))],
            1: [((-0.2464, 1.3986), (1725, 420)), ((-0.2714, 1.3), (1678, 573)), ((-0.278, 1.2), (1640, 726)), ((-0.298, 1.1), (1600, 879)), ((-0.312, 1.0), (1586, 1032)), ((-0.3157, 0.8964), (1591, 1185)), ((-0.319, 0.844), (1603, 1260)), ((-0.223, 0.839), (1713, 1250)), ((-0.218, 0.888), (1716, 1195)), ((-0.198, 1.0), (1743, 1032)), ((-0.205, 0.95), (1733, 1108)), ((-0.2457, 1.1486), (1658, 803)), ((-0.255, 1.0), (1658, 1017)), ((-0.287, 1.068), (1606, 900)), ((-0.2229, 1.0786), (1718, 900))],
            2: [((0.257, 1.409), (2360, 423)), ((0.2807, 1.3), (2418, 573)), ((0.2857, 1.2), (2456, 726)), ((0.3057, 1.1), (2485, 879)), ((0.3164, 1.0), (2498, 1032)), ((0.318, 0.9036), (2500, 1185)), ((0.3214, 0.852), (2486, 1260)), ((0.227, 0.843), (2370, 1255)), ((0.2214, 0.893), (2368, 1195)), ((0.2036, 1.0), (2336, 1032)), ((0.25, 1.1536), (2425, 803)), ((0.259, 1.0107), (2428, 1017)), ((0.225, 1.0786), (2370, 900)), ((0.2914, 1.0857), (2481, 900))],
        },
    ),
    "left": (
        "jacket_left_right_1",
        (0, 0, 1360, 1530),
        {
            0: [((0.1357, 1.3), (912, 558)), ((0.1286, 1.1), (932, 858)), ((0.1307, 1.0), (937, 1008)), ((0.1357, 0.9014), (935, 1145)), ((0.1336, 0.844), (922, 1200)), ((-0.1336, 1.3), (500, 558)), ((-0.143, 1.2), (485, 708)), ((-0.139, 1.1), (472, 858)), ((-0.146, 1.0), (457, 1008)), ((-0.1536, 0.9036), (440, 1150)), ((-0.143, 0.848), (435, 1202)), ((0.107, 1.463), (804, 303)), ((-0.063, 1.389), (612, 432)), ((0.0157, 1.4014), (742, 408)), ((-0.0586, 1.332), (642, 520)), ((0.0979, 1.346), (877, 510))],
            1: [((0.0157, 1.4014), (742, 408)), ((-0.0586, 1.332), (642, 520)), ((0.0979, 1.346), (877, 510)), ((-0.0364, 1.2), (644, 708)), ((-0.0357, 1.1), (657, 858)), ((-0.0514, 1.0), (622, 1008)), ((-0.0786, 0.95), (602, 1083)), ((-0.087, 0.9157), (572, 1205)), ((-0.107, 0.862), (550, 1267)), ((-0.018, 0.8264), (677, 1312)), ((0.005, 0.884), (700, 1245)), ((0.0857, 1.2), (872, 708)), ((0.089, 1.1), (857, 858)), ((0.057, 1.0), (807, 1008)), ((0.027, 0.95), (772, 1083)), ((0.0807, 1.1486), (840, 810)), ((0.064, 1.071), (772, 910)), ((0.057, 1.002), (797, 1040))],
        },
    ),
    "right": (
        "jacket_left_right_1",
        (1360, 0, 2720, 1530),
        {
            0: [((-0.1357, 1.3), (1812, 558)), ((-0.1264, 1.1), (1794, 858)), ((-0.1286, 1.0), (1788, 1008)), ((-0.1357, 0.9), (1788, 1145)), ((-0.132, 0.841), (1800, 1202)), ((0.127, 1.3), (2212, 558)), ((0.1414, 1.2), (2230, 708)), ((0.1407, 1.1), (2244, 858)), ((0.148, 1.0), (2257, 1008)), ((0.1536, 0.9), (2269, 1145)), ((0.144, 0.8514), (2269, 1205)), ((-0.0964, 1.463), (1922, 308)), ((0.062, 1.405), (2112, 430)), ((-0.0143, 1.4107), (1967, 408)), ((0.0557, 1.339), (2067, 510)), ((-0.0986, 1.3536), (1827, 510))],
            2: [((-0.0143, 1.4107), (1967, 408)), ((0.0557, 1.339), (2067, 510)), ((-0.0986, 1.3536), (1827, 510)), ((0.0379, 1.2), (2084, 708)), ((0.0414, 1.1), (2070, 858)), ((0.057, 1.0), (2087, 1008)), ((0.0786, 0.95), (2104, 1083)), ((0.0914, 0.925), (2152, 1205)), ((0.109, 0.868), (2172, 1267)), ((0.0214, 0.8357), (2050, 1315)), ((-0.0014, 0.894), (2017, 1248)), ((-0.0836, 1.2), (1852, 708)), ((-0.082, 1.1), (1870, 858)), ((-0.0486, 1.0), (1917, 1008)), ((-0.025, 0.95), (1947, 1083)), ((-0.0736, 1.1536), (1882, 812)), ((-0.05, 1.071), (1962, 910)), ((-0.0514, 1.009), (1937, 1040))],
        },
    ),
}


# places on the trousers, the same way
TROUSERS = {
    "front": ("trousers_front_back_1", (0, 0, 1360, 1530), [((-0.1464, 0.9608), (430, 119)), ((-0.0008, 0.9608), (678, 156)), ((0.1464, 0.9608), (924, 119)), ((-0.1504, 0.9225), (420, 201)), ((-0.0008, 0.9225), (678, 212)), ((0.1512, 0.9225), (934, 201)), ((-0.0853, 0.9392), (531, 184)), ((0.0853, 0.9392), (823, 184)), ((-0.0008, 0.7367), (682, 543)), ((-0.1847, 0.7683), (366, 505)), ((-0.1416, 0.7667), (444, 511)), ((-0.1603, 0.7167), (427, 592)), ((-0.1981, 0.7108), (361, 584)), ((-0.1651, 0.5775), (433, 811)), ((-0.1816, 0.5775), (374, 804)), ((0.1425, 0.7692), (914, 508)), ((0.1848, 0.7658), (993, 508)), ((0.1642, 0.7117), (931, 592)), ((0.1924, 0.7117), (995, 581)), ((0.1642, 0.5775), (920, 811)), ((0.1854, 0.5775), (985, 804)), ((-0.1847, 0.5), (385, 891)), ((-0.1893, 0.3917), (371, 1102)), ((-0.192, 0.275), (368, 1299)), ((-0.1769, 0.2025), (371, 1412)), ((-0.0367, 0.5), (596, 898)), ((-0.0305, 0.4458), (585, 997)), ((-0.0401, 0.3917), (585, 1102)), ((-0.0371, 0.2917), (589, 1271)), ((-0.0566, 0.2025), (547, 1412)), ((-0.015, 0.6333), (641, 680)), ((-0.0287, 0.5583), (614, 806)), ((0.1886, 0.5), (974, 891)), ((0.1883, 0.3917), (988, 1102)), ((0.1877, 0.25), (990, 1328)), ((0.17, 0.2025), (976, 1405)), ((0.0356, 0.5), (765, 898)), ((0.0394, 0.4458), (772, 997)), ((0.0372, 0.3917), (776, 1102)), ((0.0427, 0.2917), (800, 1285)), ((0.0574, 0.2025), (821, 1419)), ((0.0188, 0.6333), (726, 680)), ((0.0327, 0.5583), (748, 806)), ((-0.1751, 0.8458), (392, 321)), ((-0.1764, 0.7958), (385, 412)), ((0.1751, 0.8458), (972, 321)), ((0.1773, 0.7958), (976, 412))]),
    "back": ("trousers_front_back_1", (1360, 0, 2720, 1530), [((-0.0008, 0.9608), (2036, 106)), ((-0.0008, 0.9225), (2036, 175)), ((-0.1464, 0.9608), (1798, 123)), ((0.1464, 0.9608), (2287, 123)), ((-0.1504, 0.9225), (1787, 197)), ((0.1512, 0.9225), (2294, 197)), ((-0.0802, 0.9392), (1873, 152)), ((0.0802, 0.9392), (2207, 152)), ((-0.0008, 0.7367), (2038, 543)), ((-0.1847, 0.7683), (1742, 494)), ((-0.1215, 0.7667), (1787, 497)), ((-0.1433, 0.7208), (1776, 584)), ((-0.1914, 0.7108), (1734, 581)), ((-0.1622, 0.5792), (1804, 804)), ((-0.1874, 0.5775), (1742, 804)), ((0.1215, 0.7667), (2287, 499)), ((0.1848, 0.7667), (2339, 497)), ((0.1358, 0.7233), (2305, 584)), ((0.1971, 0.7108), (2353, 578)), ((0.1622, 0.5792), (2270, 799)), ((0.1816, 0.5775), (2336, 804)), ((-0.1847, 0.5), (1745, 905)), ((-0.1795, 0.3917), (1734, 1102)), ((-0.1876, 0.3083), (1721, 1257)), ((-0.188, 0.2375), (1724, 1349)), ((-0.1769, 0.2025), (1748, 1419)), ((-0.0338, 0.5), (1960, 905)), ((-0.0353, 0.3917), (1945, 1102)), ((-0.0436, 0.2917), (1939, 1257)), ((-0.0522, 0.2025), (1911, 1412)), ((-0.015, 0.6333), (2001, 680)), ((-0.0287, 0.5583), (1977, 821)), ((0.1857, 0.5), (2339, 905)), ((0.1883, 0.3917), (2350, 1102)), ((0.1892, 0.275), (2356, 1271)), ((0.1734, 0.2025), (2336, 1419)), ((0.0356, 0.5), (2129, 905)), ((0.0392, 0.3917), (2139, 1102)), ((0.0389, 0.2917), (2142, 1257)), ((0.0592, 0.2025), (2160, 1419)), ((0.0188, 0.6333), (2080, 680)), ((0.0327, 0.5583), (2111, 821)), ((-0.1751, 0.8458), (1766, 299)), ((-0.1764, 0.7958), (1756, 412)), ((0.1751, 0.8458), (2318, 299)), ((0.1773, 0.7958), (2334, 412))]),
    "look": ("S3_final_look", (448, 3213, 2320, 5530), [((-0.004, 0.885), (1367, 3325)), ((-0.004, 0.8425), (1367, 3452)), ((-0.004, 0.8), (1375, 3579)), ((-0.0008, 0.737), (1378, 3773)), ((-0.1847, 0.7683), (780, 3688)), ((-0.1416, 0.7667), (916, 3729)), ((-0.1603, 0.7167), (881, 3856)), ((-0.1981, 0.7108), (769, 3818)), ((-0.1651, 0.5775), (914, 4274)), ((-0.1816, 0.5775), (822, 4252)), ((0.1425, 0.7692), (1835, 3709)), ((0.1848, 0.7658), (1978, 3699)), ((0.1642, 0.7117), (1868, 3853)), ((0.1924, 0.7117), (1978, 3823)), ((0.1642, 0.5775), (1830, 4267)), ((0.1854, 0.5775), (1920, 4252)), ((-0.1897, 0.6781), (754, 3960)), ((-0.187, 0.6055), (784, 4184)), ((-0.183, 0.5062), (822, 4483)), ((-0.1826, 0.4308), (807, 4708)), ((-0.1824, 0.3805), (819, 4857)), ((-0.1846, 0.2772), (780, 5066)), ((-0.1775, 0.2062), (799, 5208)), ((-0.0063, 0.712), (1345, 3856)), ((-0.0105, 0.6684), (1322, 3990)), ((-0.0249, 0.5813), (1263, 4259)), ((-0.0324, 0.5062), (1228, 4483)), ((-0.0366, 0.4559), (1215, 4633)), ((-0.0409, 0.3906), (1233, 4827)), ((-0.0458, 0.3071), (1222, 5006)), ((-0.0556, 0.21), (1203, 5201)), ((0.0078, 0.6878), (1416, 3930)), ((0.0173, 0.6297), (1452, 4110)), ((0.0245, 0.5861), (1494, 4244)), ((0.0334, 0.4911), (1546, 4528)), ((0.0362, 0.4609), (1561, 4618)), ((0.0404, 0.4006), (1536, 4797)), ((0.0449, 0.322), (1543, 4977)), ((0.0546, 0.2174), (1569, 5186)), ((0.1882, 0.6781), (1987, 3960)), ((0.1866, 0.6055), (1957, 4184)), ((0.1835, 0.5413), (1920, 4379)), ((0.1828, 0.481), (1935, 4558)), ((0.1812, 0.4308), (1942, 4708)), ((0.1824, 0.3805), (1940, 4857)), ((0.1843, 0.2772), (1984, 5066)), ((0.1782, 0.21), (1957, 5201))]),
    "left": ("trousers_left_pocket_1", (0, 0, 1360, 1530), [((-0.1325, 0.9608), (512, 159)), ((0.0908, 0.9608), (836, 106)), ((-0.1325, 0.9225), (512, 208)), ((0.0925, 0.9225), (853, 184)), ((-0.01, 0.9392), (726, 156)), ((-0.0935, 0.7683), (570, 499)), ((0.0823, 0.7667), (791, 497)), ((-0.1007, 0.725), (558, 567)), ((0.055, 0.7167), (782, 570)), ((-0.0131, 0.7108), (670, 585)), ((-0.0745, 0.5775), (561, 795)), ((0.0606, 0.5775), (778, 795)), ((-0.1325, 0.8458), (509, 328)), ((-0.1342, 0.8042), (512, 391)), ((-0.1196, 0.7083), (529, 539)), ((-0.1044, 0.6), (547, 736)), ((-0.0839, 0.525), (550, 863)), ((-0.0733, 0.4667), (571, 975)), ((-0.0615, 0.4167), (596, 1046)), ((-0.0591, 0.35), (618, 1145)), ((-0.0691, 0.2667), (613, 1299)), ((-0.0669, 0.2025), (611, 1391)), ((0.0975, 0.85), (884, 285)), ((0.1033, 0.8042), (874, 391)), ((0.0885, 0.75), (839, 497)), ((0.0726, 0.6667), (813, 623)), ((0.076, 0.6), (804, 792)), ((0.0851, 0.5333), (799, 863)), ((0.0893, 0.4583), (811, 975)), ((0.089, 0.4), (820, 1074)), ((0.0994, 0.35), (818, 1173)), ((0.1011, 0.2833), (818, 1314)), ((0.0894, 0.2025), (782, 1419))]),
}
# places on one boot by itself (0 upper, 1 sole): toe to the right, toe to the left, from the front and from behind
BOOT = {
    "front": ("boot_sheet_1", (1024, 1024, 2048, 2048), {0: [((-0.0013, 0.0479), (1123, 1736)), ((0.105, 0.0396), (1362, 1774)), ((0.1508, 0.0333), (1507, 1802)), ((0.23, 0.0333), (1729, 1808)), ((0.3, 0.05), (1946, 1730)), ((0.2987, 0.0667), (1940, 1691)), ((0.28, 0.0758), (1896, 1660)), ((0.2383, 0.08), (1784, 1656)), ((0.205, 0.0917), (1707, 1624)), ((0.1988, 0.0883), (1671, 1669)), ((0.1508, 0.0679), (1529, 1689)), ((0.1217, 0.0492), (1440, 1736)), ((0.1883, 0.1), (1643, 1627)), ((0.1729, 0.1158), (1590, 1591)), ((0.1592, 0.1321), (1542, 1558)), ((0.1454, 0.1483), (1499, 1517)), ((0.135, 0.1642), (1470, 1463)), ((0.1267, 0.1808), (1457, 1399)), ((0.1217, 0.1996), (1440, 1332)), ((0.0133, 0.2112), (1168, 1300)), ((0.0146, 0.1625), (1173, 1419)), ((0.1092, 0.1617), (1379, 1400)), ((0.1021, 0.2104), (1382, 1280)), ((0.1237, 0.2375), (1453, 1217)), ((0.1133, 0.2271), (1379, 1263)), ((0.0029, 0.1179), (1138, 1558))], 1: [((-0.0063, 0.0021), (1107, 1867)), ((0.3125, 0.0417), (1976, 1774)), ((-0.0075, 0.0438), (1107, 1744)), ((0.1508, 0.0333), (1507, 1808)), ((0.3092, 0.045), (1971, 1747)), ((0.0917, 0.0013), (1353, 1878)), ((0.1508, 0.0021), (1573, 1880))]}),
    "back": ("boot_sheet_1", (1024, 0, 2048, 1024), {0: [((0.0012, 0.0479), (1962, 717)), ((-0.1029, 0.0383), (1723, 750)), ((-0.1508, 0.0325), (1540, 778)), ((-0.23, 0.0325), (1318, 783)), ((-0.3, 0.05), (1123, 711)), ((-0.2967, 0.0667), (1134, 670)), ((-0.28, 0.0758), (1184, 644)), ((-0.2383, 0.08), (1296, 637)), ((-0.205, 0.0917), (1373, 606)), ((-0.1983, 0.0883), (1407, 644)), ((-0.15, 0.0679), (1551, 667)), ((-0.1217, 0.0492), (1634, 706)), ((-0.1883, 0.1), (1437, 597)), ((-0.1738, 0.1158), (1488, 563)), ((-0.1596, 0.1321), (1538, 530)), ((-0.1454, 0.1483), (1590, 486)), ((-0.135, 0.1642), (1618, 433)), ((-0.1267, 0.1808), (1634, 370)), ((-0.1217, 0.1996), (1649, 302)), ((-0.0154, 0.2112), (1920, 274)), ((-0.0133, 0.1617), (1920, 391)), ((-0.1092, 0.1617), (1712, 372)), ((-0.1017, 0.2104), (1709, 248)), ((-0.1217, 0.2375), (1629, 192)), ((-0.11, 0.2271), (1709, 239)), ((0.0, 0.1179), (1940, 539))], 1: [((0.0067, 0.0042), (1973, 844)), ((-0.3125, 0.0417), (1096, 772)), ((0.0075, 0.0458), (1971, 720)), ((-0.1508, 0.0312), (1551, 789)), ((-0.3113, 0.045), (1101, 728)), ((-0.0917, 0.0013), (1709, 852)), ((-0.155, 0.0021), (1507, 852))]}),
    "left": ("boot_sheet_1", (0, 0, 1024, 1024), {0: [((-0.0429, 0.0458), (343, 772)), ((0.0492, 0.0458), (671, 767)), ((0.0, 0.08), (504, 639)), ((0.0, 0.0458), (507, 789)), ((-0.0354, 0.0812), (369, 661)), ((0.0458, 0.0792), (660, 656)), ((-0.0438, 0.15), (379, 417)), ((0.0437, 0.15), (654, 417)), ((-0.05, 0.2104), (382, 244)), ((0.0508, 0.2104), (651, 244)), ((-0.0396, 0.1996), (404, 286)), ((0.0388, 0.1996), (621, 286)), ((-0.0275, 0.0979), (424, 594)), ((0.0304, 0.0992), (610, 592)), ((0.0, 0.2375), (507, 186))], 1: [((-0.05, 0.0271), (327, 794)), ((0.0583, 0.0271), (688, 794)), ((-0.05, 0.0), (327, 852)), ((0.0575, 0.0), (688, 852)), ((0.0, 0.0438), (507, 778)), ((0.0, 0.0), (507, 858))]}),
    "right": ("boot_sheet_1", (0, 1024, 1024, 2048), {0: [((-0.05, 0.2104), (377, 1291)), ((0.05, 0.2104), (652, 1291)), ((-0.0471, 0.1633), (379, 1406)), ((0.0467, 0.1633), (657, 1406)), ((0.0, 0.1179), (510, 1566)), ((-0.0438, 0.0458), (371, 1760)), ((0.0396, 0.0458), (643, 1760)), ((-0.0438, 0.1125), (382, 1580)), ((0.0375, 0.0917), (654, 1602)), ((0.0, 0.05), (507, 1760)), ((0.0, 0.2375), (507, 1219))], 1: [((-0.0563, 0.0292), (366, 1780)), ((0.0396, 0.0292), (646, 1780)), ((-0.0563, 0.0008), (373, 1880)), ((0.0396, 0.0008), (643, 1882))]}),
}
# the backpack was measured from these pictures, so three places are enough
PACK = {
    "back": ("backpack_sheet_1", (0, 0, 1024, 1024), [((0, 0), (511, 935)), ((0.1, 0), (663, 935)), ((0, 0.514), (511, 155))]),
    "right": ("backpack_sheet_1", (1024, 0, 2048, 1024), [((0, 0), (1650, 945)), ((-0.25, 0), (1260, 945)), ((0, 0.514), (1650, 160))]),
    "left": ("backpack_sheet_1", (1024, 1024, 2048, 2048), [((0, 0), (1416, 1974)), ((0.25, 0), (1806, 1974)), ((0, 0.514), (1416, 1184))]),
}


def shots(flat, views, folder, away=(), **more):
    """Every view in turn. away: (picture, x, y, radius, from where) of things that are shapes of their own and are painted over with the cloth beside them."""
    for view, (name, (x0, y0, x1, y1), marks) in views.items():
        marks = marks if isinstance(marks, dict) else {k: marks for k in np.unique(flat.part) if k >= 0}
        whole = cv2.imread(f"{folder}/{name}.jpg")
        for x, y, n, (dx, dy) in [a[1:] for a in away if a[0] == name]:
            m = cv2.circle(np.zeros((4 * n, 4 * n), np.float32), (2 * n, 2 * n), n, 1, -1)
            m, at = cv2.GaussianBlur(m, (0, 0), n / 6)[..., None], np.s_[y - 2 * n : y + 2 * n, x - 2 * n : x + 2 * n]
            whole[at] = whole[at] * (1 - m) + whole[y + dy - 2 * n : y + dy + 2 * n, x + dx - 2 * n : x + dx + 2 * n] * m
        im = whole[y0:y1, x0:x1, ::-1]
        yield lay(flat, im, view, {k: [(a, (x - x0, y - y0)) for a, (x, y) in m] for k, m in marks.items()}, **more)


def level(y, on, r):
    """Mean of a single number within r pixels."""
    return smooth(np.repeat(y[..., None], 3, 2), on, r)[0][..., 0]


def swatch(picture, box, metres, flat, seed=1):
    """An even piece of cloth from a picture, laid over the whole flat picture without a visible repeat: log of its colour against its own mean."""
    x0, y0, x1, y1 = box
    c = linear(cv2.imread(picture)[y0:y1, x0:x1, ::-1].astype(np.float32) / 255).astype(np.float32)
    n = max(8, int(round(metres * flat.metre)))
    y = np.log(np.maximum(cv2.resize(c, (n, int(round(n * (y1 - y0) / (x1 - x0)))), interpolation=cv2.INTER_AREA), 2e-3))
    y -= cv2.GaussianBlur(y, (0, 0), n / 8, borderType=cv2.BORDER_REFLECT)
    rng = np.random.default_rng(seed)
    S, k = flat.size, min(y.shape[:2]) // 2
    out, sure = np.zeros((S + 2 * k, S + 2 * k, 3), np.float32), np.zeros((S + 2 * k, S + 2 * k, 1), np.float32)
    edge = np.minimum(np.arange(2 * k), np.arange(2 * k)[::-1]) / max(1.0, k * 0.25)
    w = np.clip(np.minimum(edge[None], edge[:, None]) + 0.02, 0, 1)[..., None].astype(np.float32)
    step = int(k * 1.6)
    for i in range(0, S + 1, step):
        for j in range(0, S + 1, step):
            a, b = rng.integers(0, y.shape[0] - 2 * k + 1), rng.integers(0, y.shape[1] - 2 * k + 1)
            q = y[a : a + 2 * k, b : b + 2 * k]
            q = q[:: rng.choice([-1, 1]), :: rng.choice([-1, 1])]
            q = q * w
            t = out[i : i + 2 * k, j : j + 2 * k]
            t += q[: t.shape[0], : t.shape[1]]
            sure[i : i + 2 * k, j : j + 2 * k] += w[: t.shape[0], : t.shape[1]]
    return (out / np.maximum(sure, 1e-3))[:S, :S]


def flecks(c, where, px, rng):
    """Short light and dark hairs spun into the wool, a few on each square centimetre."""
    n, out = c.shape[0], c.copy()
    for many, tone, much in ((2.6, [0.115, 0.108, 0.098], 0.55), (1.3, [0.105, 0.080, 0.058], 0.5), (3.0, [0.006, 0.005, 0.005], 0.6)):
        k = int(many * (n / px * 100) ** 2)
        at, a, long = rng.uniform(0, n, (k, 2)), rng.uniform(0, np.pi, k), rng.uniform(0.0006, 0.0021, k) * px
        sheet = np.zeros((n, n), np.uint8)
        d = np.stack([np.cos(a), np.sin(a)], 1) * long[:, None] / 2
        for (p, q), s in zip(np.round(np.stack([at - d, at + d], 1) * 16).astype(int), rng.uniform(70, 255, k)):
            cv2.line(sheet, p.tolist(), q.tolist(), int(s), 1, cv2.LINE_AA, 4)
        m = (sheet / 255.0 * much * where)[..., None]
        out = out * (1 - m) + np.array(tone) * m
    return out


def checked(f, c, where, rng, pitch=0.0118, light=(0.150, 0.147, 0.139), dark=(0.0135, 0.0130, 0.0140)):
    """The woven hound's tooth of the scarf drawn clean over the pictures, which keep only the light and shade of the folds. pitch: metres from tooth to tooth."""
    n, px = c.shape[0], f.metre
    y, x = np.mgrid[0:n, 0:n] / px
    wobble = lambda s, much: cv2.GaussianBlur(rng.normal(size=(n, n)).astype(np.float32), (0, 0), s * px) * s * px * 3.5 * much
    u, v = x + wobble(0.012, 0.0012) + wobble(0.0009, 0.00022), y + wobble(0.012, 0.0012) + wobble(0.0009, 0.00022)
    dark_ = cv2.GaussianBlur(tooth(u / pitch, v / pitch).astype(np.float32), (0, 0), max(0.5, 0.0003 * px))
    lum = np.log(np.maximum(c.mean(2), 0.004)).astype(np.float32)
    on = f.on.astype(np.float32)
    blur = lambda a, s: cv2.GaussianBlur(a * on, (0, 0), s * px) / np.maximum(cv2.GaussianBlur(on, (0, 0), s * px), 1e-3)
    fold = np.clip(blur(lum, 0.009) - blur(lum, 0.045), -0.75, 0.45)
    thread = 1 + 0.10 * np.sin(2 * np.pi * x / 0.0011) * np.sin(2 * np.pi * y / 0.0011) + 0.09 * wobble(0.0007, 1)
    new = (np.array(light) * (1 - dark_[..., None]) + np.array(dark) * dark_[..., None]) * (np.exp(0.8 * fold) * thread)[..., None]
    k = where[..., None]
    return c * (1 - k) + new * k, np.where(where > 0.5, 0.8 * fold + 0.10 * thread + 0.10 * (1 - dark_), np.log(np.maximum(c.mean(2), 0.004)))


def jacket(points, faces, uv, part, wide, elbow, cuff, folder, out, size=2048):
    """Colour, relief and roughness of the jacket. points: as he stands; wide: metres across the flat picture; elbow, cuff: (middle, half length) and (start, end) along the arm."""
    f = Flat(points, faces, uv, size, part)
    got = list(shots(f, JACKET, folder, away=BUTTONS))
    (_, front), (_, back), *_ = got
    trunk = f.part == 0
    for _, w in got:  # the top of the shoulders is seen by no picture, only smeared
        w *= 1 - soft((f.N[..., 2] - 0.66) / 0.16)
        w *= cv2.morphologyEx((w > 0.02).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))  # no lonely slivers
    out_, z = np.abs(f.P[..., 0]), f.P[..., 2]
    front *= np.where(trunk, soft((0.192 - out_) / 0.015), soft((out_ - np.interp(z, [1.15, 1.20, 1.36, 1.40], [0.0, 0.185, 0.200, 0.24])) / 0.01))
    back *= np.where(trunk, soft((np.interp(z, [1.0, 1.25, 1.32], [0.185, 0.160, 0.21]) - out_) / 0.02), soft((out_ - np.interp(z, [1.15, 1.20, 1.36, 1.40], [0.0, 0.185, 0.200, 0.24])) / 0.01))
    got = [(c, w if i < 2 else np.where(trunk, w * (1 - soft(np.maximum(front, back) / 0.12)), w)) for i, (c, w) in enumerate(got)]
    x, y = (np.arange(size) + 0.5)[None] / size * wide, (np.arange(size) + 0.5)[:, None] / size * wide
    t, g = x - 0.035 - np.where(x > 0.61, 0.585, 0), (y - 0.745) / 0.052 - np.pi / 2
    arm, collar = f.part > 0, y > 1.085
    for _, w in got:  # in the pictures the collar lies half in shade: plain wool there
        w *= ~collar
    for _, w in got[2:]:  # the patch comes from the back only
        w *= 1 - arm * soft(1.6 - np.hypot((t - elbow[0] - 0.02) / 0.085, (g - 0.3) / 0.75))
    round_ = 0.78 * np.sqrt(np.maximum(0, 1 - np.minimum(1, np.abs(t - elbow[0]) / elbow[1]) ** 2.6))
    kinds = np.where(arm & ((np.abs(g - 0.28) < round_) | (t > cuff[0])), 1, 0)
    fresh = swatch(f"{folder}/jacket_front_back_1.jpg", (1930, 560, 2160, 800), 0.159, f)
    c, y, seen = even(f, [a for a, _ in got], [b for _, b in got], kinds, WOOL, fresh=fresh, grain=0.62, top=0.75)
    px, rng = f.metre, np.random.default_rng(8)
    fibres = cv2.GaussianBlur(y, (0, 0), 0.0008 * px) - cv2.GaussianBlur(y, (0, 0), 0.0055 * px)
    felt = sum(k * cv2.GaussianBlur(rng.normal(size=y.shape).astype(np.float32), (0, 0), s) * s * 3.5 for k, s in ((0.6, 0.55), (0.5, 1.1), (0.3, 2.2)))
    change = np.where(kinds == 1, 0, 0.13 * np.clip(felt, -2, 2) - 0.6 * fibres)  # felted wool: loose fibres stay quiet, the grain carries
    c, y = c * np.exp(change)[..., None], y + change
    c = flecks(c, np.where(kinds == 1, 0, 1), px, rng)
    fine = y - cv2.GaussianBlur(y, (0, 0), 0.0035 * px)
    fold = cv2.GaussianBlur(y, (0, 0), 0.0015 * px) - level(y, f.on, 0.018 * px)
    h = np.where(kinds == 1, 0.00012, 0.00019) * np.clip(fine, -0.8, 0.6) + 0.0011 * np.clip(fold, -0.6, 0.5)
    rough = np.where(kinds == 1, 0.72 - 0.20 * np.clip(fold, -0.3, 0.3) + 0.1 * np.clip(fine, -0.5, 0.5), 0.95)
    save(f"{out}/jacket_col.jpg", srgb(rim(f, c)))
    save(f"{out}/jacket_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    save(f"{out}/jacket_rough.jpg", np.repeat(rough[..., None], 3, 2), 88)
    return f, c


BUTTONS = [("jacket_front_back_1", x, y, 21, (0, 46)) for x, y in ((616, 608), (612, 759), (611, 907), (602, 1060))] + [("jacket_front_back_1", x, y, 17, (0, -34) if y > 1000 else (32, 0)) for x, y in ((593, 1217), (477, 619), (883, 619))]
WOOL = [np.array([0.0262, 0.0226, 0.0198]), np.array([0.0165, 0.0125, 0.0108])]


def backpack(points, faces, uv, kind, folder, out, size=2048):
    """Colour, relief and roughness of the sewn parts of the bag. points: the bag by itself, his back at 0; kind: 0 canvas, 1 brown bottom, 2 name patch, 3 mended patch."""
    f = Flat(points, faces, uv, size, kind)
    ((c0, w0),), ((c1, w1), (c2, w2)) = shots(f, {"back": PACK["back"]}, folder, sharp=2.0, back=(255, 0, 255)), shots(f, {k: PACK[k] for k in ("right", "left")}, folder, sharp=2.0)
    x, y, z = f.P[..., 0], f.P[..., 1], f.P[..., 2]
    # straps, bottle and rope are shapes of their own, so they are taken out of the cloth
    inside = lambda a, lo, hi: (a > lo) & (a < hi)
    w0 *= ~(inside(np.abs(x), 0.083, 0.125) & inside(z, 0.045, 0.36)) * (np.abs(x) < np.interp(z, [0.0, 0.05, 0.14, 0.34, 0.41, 0.45, 0.485, 0.51], [0.12, 0.150, 0.158, 0.150, 0.138, 0.120, 0.085, 0.0])) * (z > 0.005)
    w1 *= ~(inside(y, 0.040, 0.140) & inside(z, 0.195, 0.33)) * (y < 0.20)
    w2 *= ~(inside(y, 0.020, 0.132) & inside(z, 0.0, 0.32)) * ~(inside(y, 0.0, 0.17) & inside(z, 0.255, 0.33)) * (y < 0.20)
    w1, w2 = (w * (1 - soft(w0 / 0.15)) for w in (w1, w2))
    c1[w1 <= 0], c2[w2 <= 0] = 0, 0
    fresh = swatch(f"{folder}/backpack_angled_1.jpg", (975, 520, 1230, 780), 0.095, f)
    c, h_, seen = even(f, [c0, c1, c2], [w0, w1, w2], f.part, BAG, wide=0.20, fold=0.85, broad=0.75, fresh=fresh)
    n = np.maximum(level(z, f.on, 2), 0)
    dust = (soft((0.13 - z) / 0.12) * 0.35 * (f.part == 0) + 0.10 * soft((0.03 - np.abs(z - 0.06)) / 0.03))[..., None] * np.clip(0.7 + 0.8 * cloud(size, 60), 0, 1)[..., None]
    c = c * (1 - dust) + np.array([0.105, 0.085, 0.062]) * dust * np.exp(0.5 * np.clip(h_, -0.6, 0.6))[..., None]
    px = f.metre
    fine = h_ - cv2.GaussianBlur(h_, (0, 0), 0.003 * px)
    fold = cv2.GaussianBlur(h_, (0, 0), 0.0015 * px) - level(h_, f.on, 0.016 * px)
    h = 0.00016 * np.clip(fine, -0.8, 0.6) + 0.0009 * np.clip(fold, -0.6, 0.6)
    save(f"{out}/pack_col.jpg", srgb(rim(f, c)))
    tile = fresh[: size // 4, : size // 4]  # the shoulder straps wear the same canvas, mirrored so that it repeats
    tile = np.concatenate([tile, tile[:, ::-1]], 1)
    save(f"{out}/strap_col.jpg", srgb(0.42 * np.exp(np.concatenate([tile, tile[::-1]]) * 0.22)))
    save(f"{out}/pack_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


def cloud(size, soft_, seed=4):
    """Slow noise between about -1 and 1."""
    a = np.random.default_rng(seed).normal(size=(size // 8, size // 8)).astype(np.float32)
    a = cv2.GaussianBlur(a, (0, 0), soft_ / 8)
    return cv2.resize(a / a.std() * 0.5, (size, size), interpolation=cv2.INTER_CUBIC)


BAG = [np.array([0.0385, 0.0445, 0.0545]), np.array([0.052, 0.040, 0.030]), np.array([0.42, 0.33, 0.21]), np.array([0.052, 0.036, 0.026])]


def trousers(points, faces, uv, folder, out, size=2048):
    """Colour and relief of the trousers, laid on the drawn places of trousers.py; the front is the picked look itself. His right side is the picture of the left one, turned round.
    The large creases go back to trousers.py as a small picture of heights."""
    f = Flat(points, faces, uv, size)
    name, (x0, y0, x1, y1), marks = TROUSERS["left"]
    im = cv2.imread(f"{folder}/{name}.jpg")[y0:y1, x0:x1, ::-1]
    (c0, w0), (c1, w1) = shots(f, {k: TROUSERS[k] for k in ("front", "back")}, folder)
    ((c4, w4),) = shots(f, {"look": TROUSERS["look"]}, folder, back=(255, 0, 255), sharp=1.6)
    c2, w2 = lay(f, im, "left", {0: marks})
    c3, w3 = lay(f, im[:, ::-1].copy(), "right", {0: [((-u, z), (x1 - x0 - 1 - x, y)) for (u, z), (x, y) in marks]})
    x, y, z = f.P[..., 0], f.P[..., 1], f.P[..., 2]
    w2, w3 = w2 * (x > 0.02), w3 * (x < -0.02)
    ahead = -f.N[..., 1]
    w0, w4, w1 = w0 * soft((ahead - 0.22) / 0.25), w4 * soft((ahead - 0.30) / 0.25), w1 * soft((-ahead - 0.22) / 0.25)  # nothing of the ground beside the legs
    pocket = soft((np.abs(x) - 0.115) / 0.02) * soft((z - 0.555) / 0.02) * soft((0.80 - z) / 0.02)  # pockets come from the side only
    side = np.maximum(w2, w3)
    w4 = w4 * soft((0.79 - z) / 0.03) * soft((z - 0.205) / 0.006)
    w0 = w0 * (1 - soft(w4 / 0.12))
    w0, w1, w4 = (w * (1 - pocket * soft(side / 0.2)) for w in (w0, w1, w4))
    w2, w3 = (w * np.maximum(pocket, 1 - soft(np.maximum(np.maximum(w0, w1), w4) / 0.55)) for w in (w2, w3))
    between = np.maximum(soft((-f.N[..., 0] * np.sign(x) - 0.10) / 0.30), soft((-f.N[..., 2] - 0.25) / 0.30)) * soft((z - 0.42) / 0.08) * soft((0.86 - z) / 0.03)  # no picture sees the cloth between the legs: plain there
    w0, w1, w2, w3, w4 = (w * (1 - between) for w in (w0, w1, w2, w3, w4))
    fresh = swatch(f"{folder}/trousers_front_back_1.jpg", (1772, 838, 1932, 933), 0.093, f)
    fresh = 0.8 * (fresh - cv2.GaussianBlur(fresh, (0, 0), 0.0022 * f.metre)) + 0.05 * cloud(size, 60, 11)[..., None]  # only the threads: spots of the piece would come back like a camouflage
    c, h_, seen = even(f, [c0, c1, c2, c3, c4], [w0, w1, w2, w3, w4], np.zeros_like(f.part), [COTTON], wide=0.16, fold=1.0, broad=0.35, grain=1.0, fresh=fresh)
    px = f.metre
    # light falls from above: what is bright leans up, so the way down adds up to the shape of the creases
    known = cv2.GaussianBlur(seen.astype(np.float32), (0, 0), 0.006 * px) ** 2
    lean = (cv2.GaussianBlur(h_, (0, 0), 0.0036 * px) - level(h_, f.on, 0.032 * px)) * known
    tall = (HIGH - LOW) / size
    high = np.cumsum((np.clip(lean, -0.7, 0.7) * f.on)[::-1], 0)[::-1] * tall * 1.0
    on = f.on.astype(np.float32)
    down = lambda a: cv2.sepFilter2D(a.astype(np.float32), -1, np.ones(1), cv2.getGaussianKernel(int(0.022 / tall) * 6 + 1, 0.022 / tall))
    high = (high - down(high * on) / np.maximum(down(on), 0.05)) * on
    high = cv2.GaussianBlur(high, (0, 0), 0.0030 * px) * np.interp(z, [0.20, 0.215, 0.56, 0.74, 0.80, 0.86], [0.2, 1.0, 1.0, 0.7, 0.35, 0.0]) * (1 - 0.8 * pocket)
    small = cv2.resize(rim(f, np.repeat(high[..., None], 3, 2), 20)[..., 0], (384, 768), interpolation=cv2.INTER_AREA)
    cv2.imwrite(RELIEF, np.clip(small / 0.024 * 65535 + 32768, 0, 65535).astype(np.uint16))
    worn = (np.exp(-(((z - 0.48) / 0.08) ** 2)) + 0.5 * np.exp(-(((z - 0.68) / 0.08) ** 2))) * soft((-y + 0.02) / 0.06) * np.clip(0.6 + 0.6 * cloud(size, 70, 8), 0, 1)
    dust = 0.7 * soft((0.30 - z) / 0.10) * np.clip(0.6 + 0.8 * cloud(size, 40, 9), 0, 1)
    k = np.clip(0.16 * worn + 0.30 * dust, 0, 0.5)[..., None]
    c = c * np.exp(-0.40 * lean)[..., None]  # half of the shade now comes from the shape
    c = c * (1 - k) + np.array([0.040, 0.039, 0.036]) * np.exp(0.6 * h_)[..., None] * k
    fine = h_ - cv2.GaussianBlur(h_, (0, 0), 0.0025 * px)
    fold = cv2.GaussianBlur(h_, (0, 0), 0.0012 * px) - level(h_, f.on, 0.008 * px)
    h = 0.00010 * np.clip(fine, -0.8, 0.6) + 0.0008 * np.clip(fold, -0.5, 0.5)
    c = 0.92 * c * (1 + np.array([0.52, 0.44, 0.32]) * (1 - soft((c.mean(2) - 0.014) / 0.030))[..., None])  # his picture was taken in the shade: the dark parts lighter, the dusty ones as they are
    save(f"{out}/trousers_col.jpg", srgb(rim(f, c)))
    save(f"{out}/trousers_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


COTTON = np.array([0.0150, 0.0156, 0.0196])


def boot(points, faces, uv, part, folder, out, size=2048):
    """Colour and relief of one boot, used for both. points: the boot by itself, toe along the first direction; part: 0 upper, 1 sole, 2 tongue."""
    f = Flat(points, faces, uv, size, np.minimum(part, 1) * (part == 1))
    got = [(c, w) for c, w in shots(f, BOOT, folder, sharp=2.0, edge=0.002)]
    u, v = (np.arange(size)[None] + 0.5) / size * 2 - 1, (np.arange(size)[:, None] + 0.5) / size / 0.62
    upper = v < 1
    throat = upper & (np.abs(u) < np.interp(v, [0.44, 0.47, 0.62, 1.0], [0, 0.135, 0.16, 0.20])) | (v > 1) & (v < 1.40)
    pad = upper & (v > 0.79) & (np.abs(u) > 0.355)
    kinds = np.where(f.part == 1, 2, np.where(pad, 1, 0))
    for _, w in got:
        w *= ~throat & ((np.arange(size)[:, None] + 0.5) / size < 0.945)  # laces are shapes of their own, and between the treads shines the ground
    fresh = swatch(f"{folder}/boot_angled_1.jpg", (430, 720, 660, 900), 0.046, f)
    c, h_, seen = even(f, [a for a, _ in got], [b for _, b in got], kinds, HIDE, wide=0.05, fold=0.9, broad=0.7, fresh=fresh, near_by=1.0, join=26)
    c = c * np.where(throat & (v < 1), 0.75, 1)[..., None]
    z = f.P[..., 2]
    dust = 0.34 * np.maximum(soft((0.065 - z) / 0.04), 0.8 * soft((f.P[..., 0] - 0.27) / 0.03)) * np.clip(0.55 + 0.9 * cloud(size, 40, 11), 0, 1)
    c = c * (1 - dust[..., None]) + np.array([0.085, 0.064, 0.045]) * (dust * np.exp(0.7 * h_))[..., None]
    px = f.metre
    fine = h_ - cv2.GaussianBlur(h_, (0, 0), 0.0015 * px)
    fold = cv2.GaussianBlur(h_, (0, 0), 0.0008 * px) - level(h_, f.on, 0.009 * px)
    h = 0.00006 * np.clip(fine, -0.8, 0.6) + 0.00065 * np.clip(fold, -0.6, 0.5)
    save(f"{out}/boot_col.jpg", srgb(rim(f, c)))
    save(f"{out}/boot_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


HIDE = [np.array([0.038, 0.0185, 0.0115]), np.array([0.0165, 0.0135, 0.012]), np.array([0.026, 0.021, 0.0165])]


# the open hand in its own frame (metres from the wrist: across to the thumb, along to the middle finger), on the pictures of his right hand
HAND = {
    "front": ("hand_right_back_palm_1", (1360, 0, 2720, 1530), [((-0.0304, 0.0817), (1812, 765)), ((-0.0300, 0.1058), (1780, 650)), ((-0.0292, 0.1183), (1745, 560)), ((-0.0121, 0.0892), (1895, 690)), ((-0.0104, 0.1192), (1890, 530)), ((-0.0092, 0.1404), (1875, 405)), ((0.0096, 0.0921), (2000, 680)), ((0.0113, 0.1271), (1998, 490)), ((0.0121, 0.1521), (1998, 340)), ((0.0321, 0.0879), (2140, 680)), ((0.0342, 0.1175), (2152, 505)), ((0.0350, 0.1388), (2160, 395)), ((0.0313, 0.0225), (2200, 1000)), ((0.0450, 0.0408), (2270, 870)), ((0.0546, 0.0646), (2340, 730)), ((0, 0), (2010, 1200)), ((-0.0292, 0.1346), (1722, 425)), ((-0.0079, 0.1646), (1868, 255)), ((0.0142, 0.1763), (1995, 190)), ((0.0354, 0.1633), (2165, 248)), ((0.0604, 0.0854), (2425, 605)), ((0.0217, 0.0967), (2092, 630)), ((0, 0.0975), (1950, 637)), ((-0.0213, 0.0913), (1843, 705)), ((-0.0404, 0.0496), (1768, 930)), ((-0.0346, 0.0308), (1795, 1060)), ((-0.0258, 0.0017), (1855, 1200)), ((0.0279, 0.0017), (2182, 1200)), ((-0.0375, -0.0504), (1848, 1480)), ((0.0171, -0.0504), (2190, 1480)), ((0.0558, 0.0350), (2345, 930)), ((0.0438, 0.0142), (2260, 1090))]),
    "back": ("hand_right_back_palm_1", (0, 0, 1360, 1530), [((0.0304, 0.0817), (905, 810)), ((0.0300, 0.1058), (965, 635)), ((0.0292, 0.1183), (990, 540)), ((0.0121, 0.0892), (820, 770)), ((0.0104, 0.1192), (835, 540)), ((0.0092, 0.1404), (860, 380)), ((-0.0096, 0.0921), (700, 765)), ((-0.0113, 0.1271), (702, 475)), ((-0.0121, 0.1521), (710, 315)), ((-0.0321, 0.0879), (565, 750)), ((-0.0342, 0.1175), (545, 505)), ((-0.0350, 0.1388), (548, 365)), ((-0.0313, 0.0225), (510, 1000)), ((-0.0450, 0.0408), (430, 880)), ((-0.0546, 0.0646), (365, 750)), ((0, 0), (705, 1190)), ((0.0292, 0.1346), (1000, 425)), ((0.0079, 0.1646), (858, 255)), ((-0.0142, 0.1763), (720, 190)), ((-0.0354, 0.1633), (550, 250)), ((-0.0604, 0.0854), (320, 605)), ((-0.0217, 0.0967), (635, 625)), ((0, 0.0975), (760, 630)), ((0.0213, 0.0913), (880, 700)), ((0.0404, 0.0640), (958, 860)), ((0.0292, 0.0308), (925, 1060)), ((0.0263, 0.0017), (868, 1190)), ((-0.0271, 0.0017), (530, 1180)), ((-0.0558, 0.0433), (362, 900)), ((-0.0438, 0.0142), (440, 1060)), ((-0.0217, -0.0504), (540, 1480)), ((0.0354, -0.0504), (868, 1480))]),
}


def hand(points, faces, uv, joint, tone, folder, out, size=1024):
    """Colour and relief of one hand, used for both. points: the left hand with straight fingers; tone: the colour of the face (linear)."""
    mid = sum(joint[f"L_Finger{k}"] for k in "1234") / 4 - joint["L_Hand"]
    al = mid / np.linalg.norm(mid)
    n = np.cross(joint["L_Finger1"] - joint["L_Finger4"], al)
    n /= np.linalg.norm(n)
    q = (points - joint["L_Hand"]) @ np.stack([np.cross(al, n), n, al]).T
    f = Flat(q, faces, uv, size)
    f.N, f.n = -f.N, -f.n  # the frame is mirrored, as his pictures show the right hand
    got = list(shots(f, HAND, folder, sharp=1.5, edge=0.0008))
    fresh = swatch(f"{folder}/hand_right_back_palm_1.jpg", (580, 1290, 830, 1520), 0.044, f)
    c, h_, seen = even(f, [a for a, _ in got], [b for _, b in got], np.zeros_like(f.part), [tone], wide=0.03, fold=0.9, broad=0.45, grain=1.0, fresh=fresh)
    px = f.metre
    fine = h_ - cv2.GaussianBlur(h_, (0, 0), 0.0008 * px)
    fold = cv2.GaussianBlur(h_, (0, 0), 0.0004 * px) - level(h_, f.on, 0.004 * px)
    h = 0.00005 * np.clip(fine, -0.5, 0.5) + 0.00035 * np.clip(fold, -0.5, 0.5)
    save(f"{out}/hand_col.jpg", srgb(rim(f, c)))
    save(f"{out}/hand_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


SHIRT = {
    "front": ("man_nojacket_front_back_1", (0, 0, 1360, 1530), [((0, 1.400), (675, 372)), ((0, 0.870), (675, 742)), ((-0.155, 1.0), (545, 650)), ((0.155, 1.0), (812, 650)), ((-0.155, 0.88), (541, 733)), ((0.155, 0.88), (816, 733)), ((-0.160, 1.28), (535, 480)), ((0.160, 1.28), (820, 480))]),
}


def shirt(points, faces, uv, folder, out, size=1024):
    f = Flat(points, faces, uv, size)
    ((c0, w0),) = shots(f, SHIRT, folder)
    rng = np.random.default_rng(3)
    y, x = np.mgrid[0:size, 0:size]
    knit = np.sin(x * 1.9) * np.sin(y * 1.9 + 0.9 * np.sin(x * 0.95))
    fresh = np.repeat((0.05 * knit + 0.05 * rng.normal(size=(size, size)))[..., None], 3, 2).astype(np.float32)
    c, h_, _ = even(f, [c0], [w0], np.zeros_like(f.part), [np.array([0.0090, 0.0088, 0.0118])], wide=0.08, fold=1.2, broad=0.5, fresh=fresh)
    px = f.metre
    fold = cv2.GaussianBlur(h_, (0, 0), 0.003 * px) - level(h_, f.on, 0.022 * px)
    h = 0.0022 * np.clip(fold, -0.5, 0.5) + 0.00008 * knit
    save(f"{out}/shirt_col.jpg", srgb(rim(f, c * (1 + fresh[..., :1]))))
    save(f"{out}/shirt_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


# the scarf round his neck: (right, up) on him in metres, (x, y) in the picture
SCARF = {
    "front": ("scarf_neck_front_back_1", (0, 700, 1360, 1530), [((0, 1.468), (650, 1064)), ((0, 1.448), (650, 1112)), ((0, 1.420), (650, 1155)), ((-0.060, 1.500), (495, 985)), ((0.060, 1.500), (800, 990)), ((-0.0785, 1.535), (446, 880)), ((0.0785, 1.535), (925, 870)), ((-0.098, 1.482), (398, 1030)), ((0.098, 1.482), (975, 1010)), ((-0.080, 1.416), (436, 1200)), ((0.080, 1.416), (928, 1190)), ((-0.065, 1.377), (482, 1300)), ((0.065, 1.377), (880, 1285)), ((-0.049, 1.341), (520, 1405)), ((0.049, 1.341), (820, 1400)), ((-0.021, 1.303), (596, 1500)), ((0.021, 1.303), (745, 1490)), ((-0.050, 1.452), (520, 1090)), ((0.050, 1.452), (785, 1092))]),
    "back": ("scarf_neck_front_back_1", (1360, 600, 2720, 1100), [((0, 1.545), (2040, 784)), ((0, 1.517), (2035, 852)), ((0, 1.488), (2030, 975)), ((-0.060, 1.537), (1870, 800)), ((0.060, 1.537), (2210, 800)), ((-0.092, 1.480), (1722, 975)), ((0.092, 1.480), (2345, 965)), ((-0.080, 1.515), (1790, 865)), ((0.080, 1.515), (2280, 865))]),
    "left": ("scarf_neck_left_right_1", (0, 700, 1360, 1530), [((-0.076, 1.468), (520, 1040)), ((-0.094, 1.425), (460, 1130)), ((-0.050, 1.485), (650, 1040)), ((0.0, 1.515), (790, 945)), ((0.050, 1.540), (890, 870)), ((0.085, 1.500), (1000, 960)), ((0.045, 1.478), (920, 1080)), ((-0.010, 1.462), (850, 1150)), ((-0.115, 1.283), (560, 1490)), ((-0.103, 1.341), (690, 1330))]),
    "right": ("scarf_neck_left_right_1", (1360, 700, 2720, 1530), [((0.076, 1.468), (2230, 1040)), ((0.094, 1.425), (2270, 1130)), ((0.050, 1.485), (2080, 1050)), ((0.0, 1.515), (1950, 960)), ((-0.050, 1.540), (1850, 875)), ((-0.085, 1.500), (1735, 965)), ((-0.045, 1.478), (1815, 1080)), ((0.010, 1.462), (1880, 1160)), ((0.115, 1.283), (2190, 1490)), ((0.103, 1.341), (2050, 1330))]),
}
# pulled over his nose; one picture serves both sides
MASK = {
    "front": ("scarf_overface_front_left_1", (0, 400, 1360, 1100), [((0, 1.6225), (690, 540)), ((0, 1.578), (690, 650)), ((0, 1.534), (690, 765)), ((0, 1.491), (690, 868)), ((0, 1.468), (690, 925)), ((0.043, 1.613), (812, 564)), ((-0.043, 1.613), (568, 560)), ((0.075, 1.61), (888, 606)), ((-0.075, 1.61), (484, 592)), ((0.069, 1.571), (885, 690)), ((-0.069, 1.571), (490, 690)), ((0.063, 1.532), (868, 780)), ((-0.063, 1.532), (506, 780)), ((0.05, 1.493), (830, 860)), ((-0.05, 1.493), (550, 860)), ((0.053, 1.459), (828, 925)), ((-0.053, 1.459), (556, 925))]),
    "left": ("scarf_overface_front_left_1", (1360, 400, 2720, 1100), [((-0.133, 1.622), (1746, 540)), ((-0.129, 1.578), (1734, 650)), ((-0.111, 1.534), (1764, 765)), ((-0.081, 1.491), (1822, 868)), ((-0.075, 1.468), (1840, 912)), ((-0.11, 1.613), (1797, 560)), ((-0.08, 1.61), (1862, 582)), ((-0.043, 1.602), (1946, 607)), ((-0.009, 1.585), (2023, 634)), ((0.016, 1.568), (2080, 658)), ((-0.09, 1.532), (1815, 765)), ((-0.058, 1.532), (1885, 765)), ((-0.034, 1.532), (1945, 762)), ((-0.008, 1.529), (2005, 752)), ((0.015, 1.524), (2065, 738)), ((-0.052, 1.493), (1893, 850)), ((-0.032, 1.497), (1935, 830)), ((-0.009, 1.5), (1985, 805)), ((0.017, 1.502), (2045, 775))]),
}
MASK["right"] = (*MASK["left"][:2], [((-a, b), at) for (a, b), at in MASK["left"][2]])
GAUZE = np.array([0.043, 0.043, 0.0425])


def scarf(points, faces, uv, folder, out, name="scarf", views=SCARF, size=2048, plain=((520, 1335, 575, 1400), 0.022), hair=1.0, tone=1.0):
    """Colour and relief of the scarf. points: as he stands; faces of rolls and point in one list. plain: piece of cloth for the unseen places and its metres; hair: behind this line the picture shows his hair."""
    f = Flat(points, faces, uv, size)
    got = []
    for (view, v), (c, w) in zip(views.items(), shots(f, views, folder, edge=0.0015, sharp=2.0, bend=8.0, back=(206, 206, 204))):
        lab = cv2.cvtColor(np.clip(srgb(c), 0, 1).astype(np.float32), cv2.COLOR_RGB2LAB)
        w = w * ~cv2.dilate(((np.hypot(lab[..., 1], lab[..., 2]) > 13) & (w > 0)).astype(np.uint8), np.ones((9, 9))).astype(bool)  # skin and hair of the picture
        got.append((c, w * soft((hair - f.P[..., 1]) / 0.012)))
    first = len(got) - 2  # the sides fill what front and back leave open
    front = np.max([w for _, w in got[:first]], 0)
    got = got[:first] + [(c, w * (1 - soft(front / 0.3))) for c, w in got[first:]]
    fresh = swatch(f"{folder}/{views['front'][0]}.jpg", *plain, f) * 0.7
    c, h_, seen = even(f, [a for a, _ in got], [b for _, b in got], np.zeros_like(f.part), [GAUZE * tone], wide=0.05, fold=1.0, broad=0.55, fresh=fresh, near_by=0.8, top=0.9, most=1.3, deep=1.9)
    px, rows = f.metre, np.arange(size)[:, None] / size
    c, drawn = checked(f, c, np.broadcast_to(soft((rows - 0.345) / 0.004) if name == "scarf" else 1.0, f.on.shape).astype(np.float32), np.random.default_rng(3), pitch=0.0118 if name == "scarf" else 0.0125)
    h_ = np.where((rows > 0.345) | (name != "scarf"), drawn, h_)
    fine = h_ - cv2.GaussianBlur(h_, (0, 0), 0.0008 * px)
    fold = cv2.GaussianBlur(h_, (0, 0), 0.0035 * px) - level(h_, f.on, 0.016 * px)
    h = 0.00010 * np.clip(fine, -0.6, 0.6) + 0.0012 * np.clip(fold, -0.5, 0.5)
    save(f"{out}/{name}_col.jpg", srgb(rim(f, c)))
    save(f"{out}/{name}_nor.jpg", np.where(f.on[..., None], normal(f, h), [0.5, 0.5, 1.0]))
    return f, c


def main(work, pictures, out, sewing="/mnt/project-files/sangar/part1/sewing/scratch/pose_", hard="/mnt/project-files/characters/base/hard_poses/hard_poses.npz", only="jacket,pack,boots,trousers,shirt,scarf,hand"):
    """All pictures of the clothes and hands. work: holds body.npz, face3.npz and the dress.pkl of build.py; out: must hold face_col.jpg, the hands take its colour. only: which parts."""
    import pickle

    import bpy  # noqa: F401  (must come before wear, it brings bmesh)

    import head
    import jacket as cut
    import poses
    import wear

    suit, D = wear.Suit(f"{work}/body.npz"), pickle.load(open(f"{work}/dress.pkl", "rb"))
    pose = poses.load(f"{sewing}stand.npz", f"{sewing}aim.npz", hard)[2]["stand"]
    only = only.split(",")
    if "jacket" in only:
        p, c = D["jacket"]["flat"]
        elbow, _ = cut.suit_length(suit)
        end = cut.round_arm(p.rest[(p.sleeve > 0.6) & (p.points[:, 0] > 0)], suit, "L", 1)[1].max()
        stand = [wear.bend(a.points, a.weights, pose) for a in (p, c)]
        faces = p.faces + [[i + len(p.points) for i in f] for f in c.faces]
        jacket(np.concatenate(stand), faces, list(p.uv) + list(c.uv), np.r_[p.part, np.zeros(len(c.faces), int)], cut.WIDE, (elbow + 0.012, 0.068), (end - cut.CUFF, end), pictures, out)
    if "pack" in only:
        backpack(*D["pack"]["flat"], pictures, out)
    if "boots" in only:
        points, faces, uv, part = D["boots"]["flat"]
        boot(points, faces, uv, np.array(part), pictures, out)
    if "trousers" in only:
        a = D["trousers"]["cotton"][0]
        trousers(a.plain, a.faces, a.uv, pictures, out)
    if "shirt" in only:
        a = D["shirt"]["jersey"][0]
        shirt(a.points, a.faces, a.uv, pictures, out)
    if "scarf" in only:
        from scarf import make

        worn = D["scarf"]["scarf"]
        up = [x for x in make(suit, pose, D["shirt"]["jersey"], over=True)["scarf"] if x.name == "mask"]
        for pieces, how in ((worn, {}), (up, {"name": "scarfup", "views": MASK, "plain": ((600, 600, 790, 790), 0.075), "hair": 0.012, "tone": 0.95})):
            p, f, uv, k = [], [], [], 0
            for x in pieces:
                p.append(wear.bend(x.points, x.weights, pose))
                f += [[i + k for i in q] for q in x.faces]
                uv += list(x.uv)
                k += len(x.points)
            scarf(np.concatenate(p), f, uv, pictures, out, **how)
    if "hand" in only:
        h = head.Head(suit, f"{work}/body.npz", f"{work}/face3.npz")
        h.relax = lambda p: None  # the pictures show straight fingers
        h = h.skin(fine=0)[1]
        face = linear(cv2.imread(f"{out}/face_col.jpg")[900:1300, 500:1500, ::-1] / 255.0).reshape(-1, 3)
        left = [i for i, f in enumerate(h.faces) if h.points[f, 0].mean() > 0]
        hand(h.points, [h.faces[i] for i in left], [h.uv[i] for i in left], suit.joint, np.median(face[face.mean(1) > 0.05], 0) * [0.72, 0.66, 0.66], pictures, out)


if __name__ == "__main__":
    import sys

    main(*sys.argv[1:4], **({"only": sys.argv[4]} if len(sys.argv) > 4 else {}))
