"""beasts.py [names...] : bodies, joints, coats and hair locks of the animals in public/assets/animals.
Needs numpy, scikit-image, xatlas, pymeshlab, Pillow. No Blender. About 20 s for one animal.
Every body is a table of muscles and bones (round cones that melt into each other), measured by eye against photos; nothing is copied from a model.
Space: metres, y up, nose towards +z, +x is the left side."""
import sys, os, json, struct, zlib
import numpy as np
from skimage.measure import marching_cubes
import xatlas, pymeshlab
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/assets/animals")
A3 = lambda *a: np.array(a, "f4")
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# ---------------------------------------------------------------- noise
def vnoise(p, seed=0):
    """smooth random values 0..1 in space, one cell a unit"""
    i = np.floor(p).astype(np.int64); f = (p - i).astype("f4"); f = f * f * (3 - 2 * f); r = 0
    for c in range(8):
        o = [(c >> k) & 1 for k in range(3)]; w = 1
        for k in range(3): w = w * (f[..., k] if o[k] else 1 - f[..., k])
        h = (i[..., 0] + o[0]) * 73856093 ^ (i[..., 1] + o[1]) * 19349663 ^ (i[..., 2] + o[2]) * 83492791 ^ (seed * 7919)
        h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF; h ^= h >> 16; r = r + w * ((h & 0xFFFF) / 65535.0).astype("f4")
    return r
def fbm(p, seed=0, n=3): return sum(vnoise(p * 2**k, seed + k) * .5**k for k in range(n)) / sum(.5**k for k in range(n))
def cells(p, seed=0):
    """nearest and second nearest of scattered points, for curls of wool"""
    i = np.floor(p).astype(np.int64); a = np.full(p.shape[:-1], 9, "f4"); b = a.copy()
    for c in range(27):
        j = i + np.array([c % 3 - 1, c // 3 % 3 - 1, c // 9 - 1]); h = (j[..., 0] * 73856093 ^ j[..., 1] * 19349663 ^ j[..., 2] * 83492791 ^ seed) & 0x7FFFFFFF; q = []
        for k in range(3): h = (h * 1103515245 + 12345) & 0x7FFFFFFF; q.append(j[..., k] + ((h >> 8) & 1023) / 1023.0)
        d = np.sqrt(sum((p[..., k] - q[k])**2 for k in range(3))).astype("f4"); b = np.where(d < a, a, np.minimum(b, d)); a = np.minimum(a, d)
    return a, b

# ---------------------------------------------------------------- body from muscles
class Body:
    def __init__(s, bones): s.P = []; s.bones = bones; s.B = {b[0]: b for b in bones}; s.idx = {b[0]: i for i, b in enumerate(bones)}
    def at(s, n, u=0): b = s.B[n]; return A3(*b[2]) * (1 - u) + A3(*b[3]) * u
    def add(s, a, b, ra, rb, k, wa, wb=None, sx=1.0, cut=False):
        """round cone from a to b; k: how softly it melts in; wa, wb: joints that move its two ends; sx: narrower (<1) or wider across"""
        s.P.append((A3(*a), A3(*b), ra, rb, k, wa, wb or wa, sx, cut))
    def parts(s, p):
        """distance to every part and place along it, for points with x >= 0"""
        for a, b, ra, rb, k, wa, wb, sx, cut in s.P:
            q = p - a; ba = b - a; 
            if sx != 1: c = A3(1 / sx, 1, 1); q = q * A3(1, 1, 1); q[..., 0] = (p[..., 0] - a[0]) / sx; ba = ba * c
            l = float(ba @ ba) + 1e-9; u = np.clip((q @ ba) / l, 0, 1); d = np.sqrt(((q - u[..., None] * ba)**2).sum(-1)) - (ra + (rb - ra) * u); yield d, u, k, wa, wb, cut
    def sdf(s, p):
        p = np.asarray(p, "f4").copy(); p[..., 0] = np.abs(p[..., 0]); D = None
        for d, u, k, *_, cut in s.parts(p):
            if D is None: D = d; continue
            if cut: h = np.clip(.5 - .5 * (D + d) / k, 0, 1); D = D * (1 - h) - d * h + k * h * (1 - h); continue
            h = np.clip(.5 + .5 * (D - d) / k, 0, 1); D = D * (1 - h) + d * h - k * h * (1 - h)
        return np.maximum(D, -p[..., 1])
    def normal(s, p, e=.004): return unit(np.stack([s.sdf(p + A3(*(e * np.eye(3)[k]))) - s.sdf(p - A3(*(e * np.eye(3)[k]))) for k in range(3)], -1))
    def weights(s, p):
        """which joints move a point: the parts it lies on, blended over their soft seams"""
        W = np.zeros((len(p), len(s.bones)), "f4"); q = p.copy(); q[:, 0] = np.abs(q[:, 0]); L = p[:, 0] >= 0; ix = np.arange(len(p))
        def j(n, side): return s.idx[n.replace("*", side)]
        for d, u, k, wa, wb, cut in s.parts(q):
            if cut: continue
            w = np.exp(-np.maximum(d + .002, 0) / (k * .28 + .002)) * np.exp(-np.minimum(d, 0) / .03) ; u = ss(.1, .9, u)
            for n, f in ((wa, 1 - u), (wb, u)):
                for side, m in (("L", L), ("R", ~L)): W[ix[m], j(n, side)] += (w * f)[m]
        return W

def smooth_w(W, F, n=4):
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); deg = np.bincount(E[:, 0], minlength=len(W))[:, None] + 1e-6; W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    for _ in range(n): A = np.zeros_like(W); np.add.at(A, E[:, 0], W[E[:, 1]]); W = .5 * W + .5 * A / deg
    return W
def four(W, n=4):
    ix = np.argsort(-W, 1)[:, :n]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); I = np.zeros((len(W), 4), "u1"); Q = np.zeros((len(W), 4), "u1"); I[:, :n] = ix; Q[:, :n] = q; return I, Q
def surface(body, lo, hi, h):
    x = np.arange(0, hi[0] + h, h, "f4"); y = np.arange(-2 * h, hi[1], h, "f4"); z = np.arange(lo[2], hi[2], h, "f4"); S = np.empty((len(x), len(y), len(z)), "f4")
    for i, X in enumerate(x): g = np.stack(np.meshgrid(A3(X), y, z, indexing="ij"), -1)[0]; S[i] = body.sdf(g)
    V = np.concatenate([S[:0:-1], S]); v, f, _, _ = marching_cubes(V, 0); return (v * h + A3(-(len(x) - 1) * h, y[0], z[0])).astype("f4"), f.astype("i4")
def less(v, f, n):
    if len(f) <= n: return v, f
    ms = pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(v.astype("f8"), f)); ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n), qualitythr=.4, preservenormal=True, preservetopology=True, optimalplacement=True, planarquadric=True); m = ms.current_mesh(); return m.vertex_matrix().astype("f4"), m.face_matrix().astype("i4")

# ---------------------------------------------------------------- loose parts: ears, horns, eyes, locks of hair
class Part:
    """p, n, f; bone; a = coat masks (shade, light, dark, hair), b = fixed colour with strength"""
    def __init__(s, p, n, f, bone, a=(.5, 0, 0, 0), b=(0, 0, 0, 0)):
        m = len(p); s.p = np.asarray(p, "f4"); s.n = unit(np.asarray(n, "f4")); s.f = np.asarray(f, "i4"); s.w = bone if isinstance(bone, np.ndarray) else None; s.bone = bone; full = lambda q: np.broadcast_to(np.asarray(q, "f4"), (m, 4)).copy(); s.a = full(a); s.b = full(b)
def tube(pts, rad, sides, bone, a, b, flat=1.0, ridge=0.0):
    """swept along points; the end closes to a tip"""
    P = np.asarray(pts, "f4"); T = unit(np.gradient(P, axis=0)); X = unit(np.cross(T, A3(0, .3, 1))); Y = np.cross(X, T); an = np.arange(sides) / sides * 2 * np.pi; p = []; n = []
    for i in range(len(P)):
        r = rad[i] * (1 + ridge * (i % 2)); o = np.cos(an)[:, None] * X[i] * flat + np.sin(an)[:, None] * Y[i]; p.append(P[i] + o * r); n.append(o)
    f = [];
    for i in range(len(P) - 1):
        for k in range(sides): q = (k + 1) % sides; a0, a1, b0, b1 = i * sides + k, i * sides + q, (i + 1) * sides + k, (i + 1) * sides + q; f += [(a0, a1, b0), (a1, b1, b0)]
    return fix(Part(np.concatenate(p), np.concatenate(n), f, bone, a, b))
def fix(P):
    """faces look the way of their normals"""
    q = P.p[P.f]; g = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); bad = (g * P.n[P.f].sum(1)).sum(1) < 0; P.f[bad] = P.f[bad][:, ::-1]; return P
def ear(base, tip, width, face, bone, a, inner, seg=7, across=4, cup=.35, bend=(0, 0, 0), tipw=.12, droop=0.0):
    """a leaf with an outer and an inner side. face: where the opening looks"""
    base, tip, face, bend = A3(*base), A3(*tip), unit(A3(*face)), A3(*bend); D = tip - base; X = unit(np.cross(D, face)); p = []; n = []; al = []; f = []; m = across + 1
    for side in (0, 1):
        for i in range(seg + 1):
            u = i / seg; c = base + D * u + bend * (u * (1 - u) * 4) ; w = width * (np.sin(np.pi * min(1, .16 + .84 * u)**.75) * (1 - tipw) + tipw * (1 - u)) * (1 if u < 1 else .02)
            if u == 0: w = width * .5
            for k in range(m): t = k / across * 2 - 1; q = c + X * w * t * .5 + face * (cup * w * (t * t - .5)) + face * (.004 if side else -.004) * (1 - t * t); p.append(q); n.append((face if side else -face) + X * t * (-.5 if side else .7) * (1 + cup)); al.append(inner if side else a)
        o = side * (seg + 1) * m
        for i in range(seg):
            for k in range(across): a0 = o + i * m + k; f += [(a0, a0 + 1, a0 + m), (a0 + 1, a0 + m + 1, a0 + m)]
    P = fix(Part(p, n, f, bone)); P.a = np.asarray(al, "f4"); return P
def ball(c, r, bone, b, n=8, squash=(1, 1, 1)):
    p = []; f = [];
    for i in range(n // 2 + 1):
        for k in range(n): th, ph = np.pi * i / (n // 2), 2 * np.pi * k / n; p.append((np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)))
    for i in range(n // 2):
        for k in range(n): q = (k + 1) % n; f += [(i * n + k, i * n + q, i * n + n + k), (i * n + q, i * n + n + q, i * n + n + k)]
    p = np.array(p, "f4"); return fix(Part(p * r * A3(*squash) + A3(*c), p, f, bone, (.5, 0, 0, 0), b))

def locks(rng, body, spec, p, n, a, w, count, long, wide, seg):
    """Opaque pointed strands that hang from the skin and break up the outline. p, n, a, w: the skin; spec.hang gives direction and length."""
    if not count: return None
    ln = spec.hang(p, n); ok = ln[:, 3] > .001; pr = ok * ln[:, 4]; 
    if pr.sum() < 1e-6: return None
    ix = rng.choice(len(p), count, p=pr / pr.sum()); P = p[ix]; N = n[ix]; D = unit(ln[ix, :3]); L = ln[ix, 3] * long * rng.uniform(.65, 1.3, count); X = unit(np.cross(D, N) + rng.normal(0, .25, (count, 3))); W_ = ln[ix, 5] * wide * rng.uniform(.7, 1.3, count); D = unit(D + rng.normal(0, .16, (count, 3))); rows = []; m = 2 * seg + 1
    for i in range(seg):
        u = i / seg; c = P + D * (L * u)[:, None] + N * ((.10 * np.sin(np.pi * u) * L) - .003)[:, None] + A3(0, -1, 0) * (.16 * u * u * L)[:, None]; k = (W_ * (.62 if i == 0 else 1 - .45 * u))[:, None] * .5; rows += [c - X * k, c + X * k]
    rows.append(P + D * L[:, None] + A3(0, -1, 0) * (.16 * L)[:, None] + N * -.004); q = np.stack(rows, 1).reshape(-1, 3); f = []
    for i in range(seg - 1): f += [(2 * i, 2 * i + 1, 2 * i + 2), (2 * i + 1, 2 * i + 3, 2 * i + 2)]
    f.append((2 * seg - 2, 2 * seg - 1, 2 * seg)); F = (np.array(f)[None] + np.arange(count)[:, None, None] * m).reshape(-1, 3); nn = np.repeat(N, m, 0); r = Part(q, nn, F, np.repeat(w[ix], m, 0)); r.a = np.repeat(a[ix], m, 0); u = np.tile(np.concatenate([np.repeat(np.arange(seg) / seg, 2), [1]]), count); r.a[:, 0] = np.clip(r.a[:, 0] * (.70 + .42 * u) * np.repeat(rng.uniform(.75, 1.15, count), m), 0, 1); r.a[:, 3] = 0; r.w = r.bone; return fix(r)

# ---------------------------------------------------------------- one animal
def legbones(fore, hind):
    """fore, hind: 5 points (x, y, z)"""
    r = []
    for n, par, J in (("FL", "chest", fore), ("FR", "chest", fore), ("HL", "hips", hind), ("HR", "hips", hind)):
        s = 1 if n[1] == "L" else -1; p = par
        for i, m in enumerate(("upper", "lower", "pastern", "hoof")): q = lambda j: [s * j[0], j[1], j[2]]; r.append((f"{n}_{m}", p, q(J[i]), q(J[i + 1]))); p = f"{n}_{m}"
    return r
def bones(spine, neck, head, tail, fore, hind, ear):
    l = [("root", None, [0, 0, 0], [0, 0, .1]), ("hips", "root", spine[0], spine[1]), ("chest", "hips", spine[1], spine[2]), ("neck1", "chest", neck[0], neck[1]), ("neck2", "neck1", neck[1], neck[2]), ("head", "neck2", neck[2], head), ("tail", "hips", tail[0], tail[1]), ("tail2", "tail", tail[1], tail[2])] + legbones(fore, hind) + [("ear_L", "head", ear[0], ear[1]), ("ear_R", "head", [-ear[0][0], *ear[0][1:]], [-ear[1][0], *ear[1][1:]])]
    ix = {b[0]: i for i, b in enumerate(l)}; return [[b[0], ix.get(b[1], -1), [round(float(v), 4) for v in b[2]], [round(float(v), 4) for v in b[3]]] for b in l]

class Spec:
    grid = .007; tris = (6200, 2900, 1150, 420); lock = ((700, 1, 1, 3), (230, 1.1, 1.7, 1), (110, 1.15, 2.4, 1)); wool = 0.0; bright = 1.0; hairs = (.0022, .03, .35); parts = (0,)
    def head(s, y, z, x=0):
        """y along the nose, z above it, in head lengths"""
        H = s.H0 + s.Hd * (y * s.HL) + s.Hu * (z * s.HL); return (x * s.HL, H[1], H[2])
    def prep(s):
        s.body = Body(s.bones); a, b = s.body.at("head"), s.body.at("head", 1); s.H0 = a; s.HL = float(np.linalg.norm(b - a)); s.Hd = (b - a) / s.HL; s.Hu = A3(0, s.Hd[2], -s.Hd[1]); s.build(s.body)
    def hl(s, p):
        """a point in head lengths: along the nose, above it, across"""
        q = p - s.H0; return q @ s.Hd / s.HL, q @ s.Hu / s.HL, np.abs(p[..., 0]) / s.HL
    def hang(s, p, n): return np.zeros((len(p), 6))
    def loose(s, lod): return []
    def lockset(s, lod): return None
    # legs from the joints. r: thigh or shoulder top, elbow or stifle, above the knee, knee, shin, fetlock, pastern
    def legs(s, r, rh, hoof, k=.03, sx=.8):
        b = s.body; q = lambda n, u=0: b.at(n, u)
        for F, r in (("F", r), ("H", rh)):
            f = F == "F"; up, lo, pa, ho = [F + "L_" + m for m in ("upper", "lower", "pastern", "hoof")]; U, L, P, O, E = q(up), q(lo), q(pa), q(ho), q(ho, 1); w = lambda n: n.replace("L_", "*_"); body = "chest" if f else "hips"
            b.add(U, L, r[0], r[1], k * 1.6, body, w(up), sx)
            b.add(L, P + (L - P) * .22, r[1] * .96, r[2], k, w(up), w(lo), sx + .08)
            b.add(L + (P - L) * .15, L + (P - L) * .55 + A3(0, 0, -.25 * r[1] if f else -.3 * r[1]), r[1] * .8, r[2] * .95, k, w(lo), None, sx + .08)
            if f: b.add(P + A3(0, r[3] * .4, .1 * r[3]), P - A3(0, r[3] * .5, -.05 * r[3]), r[3], r[3] * .92, k * .4, w(lo), w(pa))
            else: b.add(P + A3(0, r[3] * .9, -r[3] * .62), P - A3(0, r[3] * .7, 0), r[3] * .66, r[3] * .9, k * .4, w(lo), w(pa), .85); b.add(P + A3(0, r[3] * .8, -r[3] * .7), L + (P - L) * .45 + A3(0, 0, -r[2] * 1.1), r[3] * .38, r[2] * .5, k * .5, w(lo), None, .7)
            b.add(P, O, r[4], r[4] * .92, k * .5, w(pa), None, .88); b.add(O + A3(0, 0, -.12 * r[5]), O + A3(0, -.1 * r[5], 0), r[5], r[5] * .95, k * .35, w(pa), w(ho))
            c = E + A3(0, hoof * 1.05, -hoof * .15); b.add(O, c, r[6], r[6] * .98, k * .35, w(ho)); b.add(c + A3(0, -.1 * hoof, 0), E + A3(0, hoof * .28, hoof * .3), hoof * .82, hoof * .98, k * .25, w(ho), None, .92)

def bake(spec, v, uv, f, tris_part, size, coat):
    """position and normal of the skin under every texel, then the coat painted there"""
    n = size; pos = np.full((n, n, 3), np.nan, "f4"); T = uv[f] * n; P = v[f]
    pid = np.zeros((n, n), "i4") - 1; bc = np.zeros((n, n, 3), "f4")
    lo = np.maximum(np.floor(T.min(1) - 2), 0).astype(int); hi = np.minimum(np.ceil(T.max(1) + 2), n - 1).astype(int); d = (T[:, 1, 0] - T[:, 0, 0]) * (T[:, 2, 1] - T[:, 0, 1]) - (T[:, 2, 0] - T[:, 0, 0]) * (T[:, 1, 1] - T[:, 0, 1]); best = np.full((n, n), -9., "f4")
    for i in range(len(f)):
        if abs(d[i]) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(lo[i, 0], hi[i, 0] + 1) + .5, np.arange(lo[i, 1], hi[i, 1] + 1) + .5); t = T[i]; a = ((X - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (Y - t[0, 1])) / d[i]; b = ((t[1, 0] - t[0, 0]) * (Y - t[0, 1]) - (X - t[0, 0]) * (t[1, 1] - t[0, 1])) / d[i]; e = np.minimum(np.minimum(a, b), 1 - a - b); s = (slice(lo[i, 1], hi[i, 1] + 1), slice(lo[i, 0], hi[i, 0] + 1)); g = np.sqrt(abs(d[i])); ok = (e * g > -2.2) & (e > best[s]); best[s] = np.where(ok, e, best[s]); pid[s] = np.where(ok, i, pid[s]); bc[s] = np.where(ok[..., None], np.stack([1 - a - b, a, b], -1), bc[s])
    m = pid >= 0; F = f[pid[m]]; B = bc[m][..., None]; return m, F, B

def make(name):
    s = SPECS[name](); s.name = name; s.prep(); body = s.body; rng = np.random.default_rng(zlib.crc32(name.encode())); J = np.array([b[2] for b in s.bones] + [b[3] for b in s.bones]); lo, hi = J.min(0) - .22, J.max(0) + .3; hi[0] = s.width
    V, F = surface(body, lo, hi, s.grid)
    # only the largest piece
    lods = []; l_solid = []; texA = texB = None
    sv, sf = V, F
    for lod, n in enumerate(s.tris):
        sv, sf = less(sv, sf, n); v, f = sv, sf
        for _ in range(2): v = v - body.normal(v) * body.sdf(v)[:, None] * .9
        nn = body.normal(v, .006 if lod < 2 else .012); W = smooth_w(body.weights(v), f, 2 if lod < 2 else 1); a, b = s.coat(v, nn, lod); parts = [Part(v, nn, f, W)]; parts[0].a = a; parts[0].b = b; parts[0].w = W
        if lod != 1: parts += s.loose(lod)
        solid = sum(len(q.f) for q in parts); L = None if lod == 1 or not s.lock else s.lock[0 if lod == 0 else lod - 1]
        if L: k = locks(rng, body, s, v, nn, a, W, *L); parts += [k] if k else []
        for extra in (s.lockset(lod) or []): parts.append(extra)
        o = 0; p_, n_, f_, w_, a_, b_, own = [], [], [], [], [], [], []
        for i, q in enumerate(parts):
            w = q.w if q.w is not None else np.eye(len(s.bones), dtype="f4")[[body.idx[q.bone]] * len(q.p)]; p_.append(q.p); n_.append(q.n); f_.append(q.f + o); w_.append(w); a_.append(q.a); b_.append(q.b); own.append(np.full(len(q.p), i)); o += len(q.p)
        p, nn, f, w, a, b, own = map(np.concatenate, (p_, n_, f_, w_, a_, b_, own)); uv = np.zeros((len(p), 2), "f4")
        if lod < 2:
            sk = own == 0; nb = int(sk.sum()); fb = f[(f < nb).all(1)]; at = xatlas.Atlas(); at.add_mesh(p[:nb], fb.astype("u4"), nn[:nb]); c = xatlas.ChartOptions(); c.max_iterations = 2; po = xatlas.PackOptions(); po.padding = 4; po.resolution = 1024 if lod == 0 else 512; po.bilinear = True; at.generate(c, po); mp, fi, u = at[0]
            rest = f[(f >= nb).all(1)] - nb + len(mp); take = np.concatenate([mp.astype(int), np.arange(nb, len(p))])
            if lod == 0:
                # loose parts have no picture: a corner of 1, 1 tells the shader to take the colours of their points
                uv = np.concatenate([u * np.array([1, .94]), np.ones((len(p) - nb, 2))])
            else: uv = np.concatenate([u, np.zeros((len(p) - nb, 2), "f4")])
            p, nn, w, a, b, f = p[take], nn[take], w[take], a[take], b[take], np.concatenate([fi.astype("i4"), rest])
            if lod == 0:
                nm = len(mp); m, Fi, B = bake(s, p, uv, f[(f < nm).all(1)], None, 1024, None); P = (p[Fi] * B).sum(1); N = unit((nn[Fi] * B).sum(1)); P = P - N * body.sdf(P)[:, None]; N = body.normal(P, .005); ca, cb = s.coat(P, N, -1); texA = np.zeros((1024, 1024, 3), "f4"); texA[...] = a[:nm, :3].mean(0); texB = np.zeros((1024, 1024, 4), "f4"); texA[m] = ca[:, :3]; texB[m] = cb
        l_solid.append(solid * 3)  # indices before the locks of hair: the shadow mesh leaves the hair out
        I, Q = four(w, 4 if lod < 2 else 2); lods.append(dict(position=p.astype("f4"), normal=np.concatenate([np.round(nn * 127), np.zeros((len(p), 1))], 1).astype("i1"), index=f.astype("u2"), uv=np.round(np.clip(uv, 0, 1) * 65535).astype("u2"), skinIndex=I, skinWeight=Q, pa=np.round(np.clip(a, 0, 1) * 255).astype("u1"), pb=np.round(np.clip(b, 0, 1) * 255).astype("u1")))
        print(name, "lod", lod, "tris", len(f), "verts", len(p))
    blob = b""; heads = []
    for l in lods:
        h = {}
        for k, arr in l.items(): blob += b"\0" * (-len(blob) % 4); h[k] = [len(blob), int(arr.size), {"f4": "float32", "i1": "int8", "u2": "uint16", "u1": "uint8"}[arr.dtype.str[1:]]]; blob += arr.tobytes()
        h["solid"] = l_solid[len(heads)]; heads.append(h)
    js = json.dumps(dict(bones=s.bones, lods=heads), separators=(",", ":")).encode(); js += b" " * (-(4 + len(js)) % 4); open(f"{OUT}/{name}.bin", "wb").write(struct.pack("<I", len(js)) + js + blob)
    im = lambda t: Image.fromarray(np.round(np.clip(t, 0, 1) * 255).astype("u1")); im(texA).save(f"{OUT}/{name}_a.webp", quality=88, method=4); im(texB).save(f"{OUT}/{name}_b.webp", quality=84, method=4, exact=True); print(name, "done", len(blob))

# ---------------------------------------------------------------- coats
def flow(p, n, d=(0, -.75, -.65)): D = np.broadcast_to(A3(*d), p.shape); return unit(D - n * (D * n).sum(-1, keepdims=True) + 1e-6)
def strands(p, n, w, l, seed=0, d=(0, -.75, -.65), steps=9):
    """hairs that lie along the coat: fine noise smeared along the way they grow. w width, l length in metres"""
    D = flow(p, n, d); wob = (vnoise(p / (w * 9), seed + 5) - .5)[..., None] * np.cross(D, n) * w * 5; r = sum(vnoise((p + wob + D * (t * l)) / w, seed) for t in np.linspace(-.5, .5, steps)) / steps; return np.clip(.5 + (r - .5) * 2.4, 0, 1)
class Coat(Spec):
    """common painting: shade from hair and from the depth of folds; eyes, hooves and nose by place"""
    def ao(s, p, n): r = 0; hs = (.02, .05, .11); return np.clip(sum(np.clip(s.body.sdf(p + n * h) / h, 0, 1) for h in hs) / 2.7, 0, 1)
    def coat(s, p, n, lod):
        a = np.zeros((len(p), 4), "f4"); b = np.zeros((len(p), 4), "f4"); fine = lod == -1; k = s.ao(p, n); hair = s.hairlen(p, n) if hasattr(s, "hairlen") else np.zeros(len(p)); a[:, 3] = hair
        det = np.full(len(p), .5, "f4")
        if fine:
            w, l, amp = s.hairs; q = strands(p, n, w, l, 3, s.grow(p) if hasattr(s, "grow") else (0, -.75, -.65)); det = .5 + (q - .5) * amp
            q2 = strands(p, n, w * 4, l * 1.8, 11); long = np.clip(hair, 0, 1); det += (q2 - .5) * (.12 + .45 * long) * (0 if s.wool else 1)
            if s.wool: c1, c2 = cells(p / s.wool + (fbm(p / (s.wool * 1.6), 4)[..., None] - .5) * .9, 9); lock = np.clip(1.1 - c1 * 1.1, 0, 1); gap = ss(-.12, .16, c2 - c1); big = fbm(p / (s.wool * 3.2) * A3(1, .6, 1), 31) - .5; wl = .50 + .42 * (lock * gap - .5) + .34 * (q - .5) + .5 * big; det = det * (1 - long) + wl * long
        a[:, 0] = np.clip(det * (.55 + .5 * k) * s.bright, 0, 1); a[:, 1], a[:, 2] = s.masks(p, n); s.fixed(p, n, b, fine); return a, b
    def fixed(s, p, n, b, fine):
        def paint(m, c): m = np.clip(m, 0, 1)[:, None]; b[:, :3] = b[:, :3] * (1 - m) + np.array(c) * m; b[:, 3] = np.maximum(b[:, 3], m[:, 0])
        y, z, x = s.hl(p); front = s.hoofh; q = 1 - ss(front * .92, front * 1.06, p[:, 1]); paint(q, s.hoofc)
        if s.cloven and fine:
            for L in ("FL_hoof", "HL_hoof"): h = s.body.at(L, 1); near = np.abs(p[:, 2] - h[2]) < .12; paint((np.abs(np.abs(p[:, 0]) - h[0]) < .0035) * near * (p[:, 1] < front * .95) * (n[:, 2] > .2), (.02, .015, .01))
        ey = s.eye; d = np.sqrt((y - ey[0])**2 + ((z - ey[1]) * 1.25)**2 + ((x - ey[2]) * .7)**2) / ey[3]; paint((1 - ss(1.12, 1.5, d)) * .85, (.03, .022, .018))
        no = s.nostril; d = np.sqrt(((y - no[0]) / 1.5)**2 + (z - no[1])**2 + (x - no[2])**2) / no[3]; paint(1 - ss(.75, 1.15, d), (.025, .015, .012)); 
        if s.nosepad: paint(ss(s.nosepad[0], s.nosepad[0] + .03, y - .25 * np.abs(z + .02)) * (z > -.12), s.nosepad[1])
        m = s.mouth; paint(np.exp(-((z - m[0] - m[1] * (1 - y)) / m[2])**2) * ss(m[3], m[3] + .06, y) * .75, (.05, .035, .03))
    def eyes(s, lod):
        if lod > 2: return []
        e = s.eye; r = []
        for k in (1, -1): r.append(ball(s.head(e[0], e[1], k * (e[2] - e[3] * .72)), e[3] * s.HL * .95, "head", (*s.iris, 1), 10 if lod == 0 else 6))
        return r

class Sheep(Coat):
    """Afghan fat-tailed sheep: long neck, bowed nose, hanging ears, no horns, bare face and legs, fleece that stops above knee and hock"""
    width = .3; wool = .013; hairs = (.0021, .02, .45); grid = .0065; cloven = True; hoofh = .042; hoofc = (.16, .12, .09); eye = (.36, .13, .245, .062); iris = (.05, .03, .015); nostril = (.94, .02, .09, .035); nosepad = None; mouth = (-.105, .0, .014, .72); lock = ((900, 1, 1, 2), (260, 1.15, 1.8, 1), (120, 1.3, 2.6, 1))
    bones = bones([(0, .56, -.33), (0, .56, -.05), (0, .56, .24)], [(0, .58, .27), (0, .69, .37), (0, .795, .455)], (0, .70, .665), [(0, .575, -.42), (0, .47, -.475), (0, .33, -.475)], [(.075, .50, .235), (.088, .375, .185), (.088, .215, .205), (.088, .075, .198), (.088, 0, .222)], [(.075, .53, -.27), (.092, .385, -.185), (.088, .235, -.335), (.088, .075, -.312), (.088, 0, -.288)], [(.045, .80, .47), (.10, .68, .47)])
    def build(s, b):
        b.add((0, .515, -.24), (0, .50, .15), .150, .158, .05, "hips", "chest", .86); b.add((0, .57, -.30), (0, .575, .20), .098, .098, .06, "hips", "chest", .95)
        b.add((0, .455, -.12), (0, .465, .16), .135, .13, .05, "hips", "chest", .92); b.add((.035, .53, -.31), (.04, .52, -.27), .125, .12, .05, "hips", None, .85); b.add((0, .47, .22), (0, .53, .29), .10, .09, .06, "chest", "neck1", .85)
        b.add((.055, .56, .18), (.07, .45, .235), .085, .082, .05, "chest", "F*_upper", .7)
        b.add((0, .565, .25), (0, .685, .365), .100, .073, .06, "neck1", "neck2", .82); b.add((0, .685, .365), (0, .775, .445), .073, .062, .04, "neck2", "head", .85)
        s.legs((.095, .052, .027, .026, .0185, .0225, .0185), (.115, .068, .027, .030, .0195, .0235, .019), .0265, .03, .72)
        H = s.head; h = s.HL; b.add(H(.10, .02), H(.24, .04), .27 * h, .245 * h, .03, "head", None, .82); b.add(H(.25, .06), H(.62, .085), .20 * h, .165 * h, .025, "head", None, .80); b.add(H(.60, .075), H(.92, -.005), .16 * h, .105 * h, .025, "head", None, .85); b.add(H(.22, -.10), H(.82, -.075), .165 * h, .085 * h, .025, "head", None, .72)
        b.add(H(.93, .015, .055), H(.95, -.01, .05), .062 * h, .055 * h, .012, "head"); b.add(H(.33, .165, .17), H(.42, .165, .175), .075 * h, .06 * h, .015, "head")
        # the fat tail: two lobes that hang to the hocks
        b.add((0, .555, -.385), (0, .50, -.435), .075, .085, .05, "hips", "tail", 1.1); b.add((.05, .49, -.445), (.058, .39, -.468), .072, .074, .035, "tail", None, .95); b.add((.045, .39, -.468), (.012, .315, -.47), .062, .030, .03, "tail", "tail2", .95)
    def hairlen(s, p, n):
        y, z, x = s.hl(p); face = 1 - ss(-.10, .06, y + .5 * np.minimum(z + .25, 0)); body = ss(.29, .34, p[:, 1]) ; low = np.where(np.abs(p[:, 0]) > .045, ss(.335, .42, p[:, 1] + .03 * (p[:, 2] < 0)), 1); return np.where(p[:, 2] > .30, np.maximum(face, 0), np.where(p[:, 2] < -.42, 1, body * low)) * 1.
    def hang(s, p, n):
        h = s.hairlen(p, n) > .6; under = ss(.3, -.35, n[:, 1]); r = np.zeros((len(p), 6)); r[:, :3] = flow(p, n, (0, -1, -.35)) + n * .55; r[:, 3] = h * (.022 + .018 * under); r[:, 4] = h * (.35 + 1.3 * under); r[:, 5] = .017; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); L = s.hairlen(p, n); w = (fbm(p * 26, 8) - .5) * .5; dark = 1 - ss(.35, .65, L + w); blaze = (1 - ss(.05, .13, x + (fbm(p * 40, 2) - .5) * .1)) * ss(-.05, .1, y) * (z > .0) * .62; patch = fbm(p * 4.2, 21) * .8 * (L > .3) * ss(.35, .75, fbm(p * 3.1, 5)); return np.maximum(blaze, patch), dark
    def loose(s, lod):
        r = s.eyes(lod); q = (7, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1)
        for k, n in ((1, "ear_L"), (-1, "ear_R")): r.append(ear(s.head(.06, .10, k * .20), (k * .108, .665, .475), .062, (k * .45, .1, 1), n, (.46, 0, 1, 0), (.36, .0, .8, 0), *q, cup=.25, bend=(k * .024, .022, 0)))
        return r

SPECS = dict(sheep=Sheep)
if __name__ == "__main__":
    for n in sys.argv[1:] or SPECS: make(n)
