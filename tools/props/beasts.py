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
def ear(base, tip, width, face, bone, a, inner, seg=7, across=4, cup=.35, bend=(0, 0, 0), tipw=.12, droop=0.0, rnd=False):
    """a leaf with an outer and an inner side. face: where the opening looks"""
    base, tip, face, bend = A3(*base), A3(*tip), unit(A3(*face)), A3(*bend); D = tip - base; X = unit(np.cross(D, face)); p = []; n = []; al = []; f = []; m = across + 1
    for side in (0, 1):
        for i in range(seg + 1):
            u = i / seg; c = base + D * u + bend * (u * (1 - u) * 4) ; w = width * (np.sin(np.pi * min(1, .16 + .84 * u)**.75) * (1 - tipw) + tipw * (1 - u)) * (1 if u < 1 else .02)
            if rnd: w = width * float(np.sqrt(max(.02, 1 - ((u - .48) / .53)**2)))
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
        y, z, x = s.hl(p); front = s.hoofh; q = 1 - ss(front * .92, front * 1.06, p[:, 1])
        if s.hoofc: paint(q, s.hoofc)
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
    bones = bones([(0, .56, -.33), (0, .56, -.05), (0, .56, .24)], [(0, .53, .265), (0, .68, .375), (0, .795, .455)], (0, .70, .665), [(0, .575, -.42), (0, .47, -.475), (0, .33, -.475)], [(.075, .50, .235), (.088, .375, .185), (.088, .215, .205), (.088, .075, .198), (.088, 0, .222)], [(.075, .53, -.27), (.092, .40, -.215), (.088, .235, -.33), (.088, .075, -.312), (.088, 0, -.288)], [(.045, .80, .47), (.10, .68, .47)])
    def build(s, b):
        b.add((0, .512, -.24), (0, .497, .14), .160, .168, .05, "hips", "chest", .88); b.add((0, .57, -.30), (0, .575, .20), .098, .098, .06, "hips", "chest", .95)
        b.add((0, .438, -.12), (0, .445, .15), .148, .142, .05, "hips", "chest", .95); b.add((.035, .53, -.31), (.04, .52, -.27), .125, .12, .05, "hips", None, .85); b.add((0, .47, .22), (0, .53, .29), .10, .09, .06, "chest", "neck1", .85)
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
        y, z, x = s.hl(p); L = s.hairlen(p, n); w = (fbm(p * 26, 8) - .5) * .5; dark = 1 - ss(.35, .65, L + w); blaze = (1 - ss(.02, .11, x + (fbm(p * 34, 2) - .5) * .22)) * ss(.0, .25, y) * (z > .0) * .6; patch = fbm(p * 4.2, 21) * .8 * (L > .3) * ss(.35, .75, fbm(p * 3.1, 5)); return np.maximum(blaze, patch), dark
    def loose(s, lod):
        r = s.eyes(lod); q = (7, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1)
        for k, n in ((1, "ear_L"), (-1, "ear_R")): r.append(ear(s.head(.06, .10, k * .20), (k * .114, .66, .478), .080, (k * .45, .1, 1), n, (.46, 0, 1, 0), (.36, .0, .8, 0), *q, cup=.4, bend=(k * .024, .022, 0)))
        return r

class Goat(Coat):
    """long-haired mountain goat: hair to the knees, long hanging ears, beard, horns swept back and apart, short tail held up"""
    width = .26; grid = .0062; cloven = True; hoofh = .042; hoofc = (.10, .08, .07); eye = (.35, .13, .23, .055); iris = (.42, .28, .08); nostril = (.95, .03, .075, .032); nosepad = None; mouth = (-.09, .0, .013, .70); hairs = (.0019, .05, .9); lock = ((950, 1, 1.25, 3), (360, 1.1, 1.9, 1), (160, 1.15, 2.9, 1)); tris = (6000, 2900, 1100, 400)
    bones = bones([(0, .60, -.31), (0, .60, -.05), (0, .60, .23)], [(0, .57, .25), (0, .715, .355), (0, .835, .425)], (0, .735, .625), [(0, .655, -.40), (0, .70, -.455), (0, .745, -.475)], [(.062, .53, .225), (.072, .40, .185), (.072, .225, .205), (.072, .075, .198), (.072, 0, .222)], [(.062, .56, -.265), (.078, .425, -.21), (.074, .25, -.33), (.074, .075, -.31), (.074, 0, -.285)], [(.040, .845, .435), (.085, .70, .445)])
    def build(s, b):
        b.add((0, .555, -.24), (0, .54, .14), .125, .138, .05, "hips", "chest", .80); b.add((0, .60, -.29), (0, .615, .20), .078, .078, .05, "hips", "chest", .85); b.add((0, .50, -.10), (0, .51, .15), .125, .118, .05, "hips", "chest", .88)
        b.add((.045, .635, -.255), (.04, .62, -.30), .040, .045, .04, "hips"); b.add((.03, .57, -.31), (.035, .56, -.27), .095, .10, .05, "hips", None, .8); b.add((0, .50, .21), (0, .57, .285), .080, .072, .05, "chest", "neck1", .8); b.add((.045, .62, .175), (.06, .50, .23), .062, .066, .045, "chest", "F*_upper", .65)
        b.add((0, .615, .235), (0, .73, .345), .080, .058, .05, "neck1", "neck2", .78); b.add((0, .73, .345), (0, .815, .415), .058, .050, .035, "neck2", "head", .82)
        s.legs((.080, .046, .025, .0255, .0175, .0215, .018), (.098, .058, .026, .029, .0185, .0225, .0185), .026, .028, .68)
        H = s.head; h = s.HL; b.add(H(.09, .02), H(.26, .05), .24 * h, .225 * h, .025, "head", None, .80); b.add(H(.26, .06), H(.62, .03), .175 * h, .135 * h, .022, "head", None, .78); b.add(H(.60, .025), H(.93, .0), .135 * h, .098 * h, .02, "head", None, .84); b.add(H(.20, -.09), H(.84, -.07), .145 * h, .078 * h, .022, "head", None, .70)
        b.add(H(.94, .02, .045), H(.96, -.005, .04), .055 * h, .05 * h, .01, "head"); b.add(H(.31, .16, .16), H(.40, .155, .165), .068 * h, .055 * h, .014, "head"); b.add((0, .655, -.36), (0, .705, -.44), .034, .024, .025, "hips", "tail", 1.2)
    def grow(s, p): return np.where((p[:, 1] > .40)[:, None], A3(0, -1, -.18), A3(0, -1, 0))
    def hairlen(s, p, n):
        y, z, x = s.hl(p); face = 1 - ss(-.12, .1, y + .5 * np.minimum(z + .25, 0)); low = ss(.20, .36, p[:, 1]); return np.where(p[:, 2] > .28, face * .55, low)
    def hang(s, p, n):
        h = s.hairlen(p, n); fl = ss(.75, .1, np.abs(n[:, 1] + .1)); r = np.zeros((len(p), 6)); r[:, :3] = flow(p, n, (0, -1, -.15)) + n * .22 + A3(0, -.25, 0); r[:, 3] = (h > .3) * (.045 + .055 * fl * ss(.68, .50, p[:, 1])); r[:, 4] = (h > .3) * (.5 + 1.5 * fl * (p[:, 1] < .62)); r[:, 5] = .010
        y, z, x = s.hl(p); chin = (y > .60) * (y < .80) * (z < -.11) * (x < .05); r[chin, :3] = A3(0, -1, -.05); r[chin, 3] = .10; r[chin, 4] = 14; r[chin, 5] = .012; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); q = p[:, 2] > .33; stripe = (1 - ss(.035, .075, np.abs(x - .17 + .05 * y))) * (y > .05) * (z > -.05) * (y < .85) * .62; legs = (1 - ss(.16, .27, p[:, 1])) * .60; muz = ss(.80, .90, y) * .45; patch = fbm(p * 3.4, 41) * .95 * ss(.38, .7, fbm(p * 2.3, 7)); belly = ss(-.55, -.9, n[:, 1]) * .5 * (p[:, 2] < .3)
        dark = np.maximum(ss(.03, .0, np.abs(p[:, 0])) * (p[:, 1] > .60) * (p[:, 2] < .3) * .8, (1 - ss(.05, .09, p[:, 1])) * .8); return np.where(q, np.maximum(np.maximum(stripe, muz), patch * .8), np.maximum(np.maximum(legs, belly), patch)), dark
    def loose(s, lod):
        r = s.eyes(lod); q = (7, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1); m = {0: 12, 2: 5, 3: 3}[lod]
        for k, nm in ((1, "ear_L"), (-1, "ear_R")):
            r.append(ear(s.head(.05, .08, k * .19), (k * .098, .685, .445), .052, (k * .5, .1, 1), nm, (.5, 0, .3, 0), (.42, .55, .3, 0), *q, cup=.3, bend=(k * .024, .018, 0)))
            t = np.linspace(0, 1, m); a = s.head(.13, .22, k * .10); pts = np.stack([a[0] + k * (.015 + .115 * t**1.4), a[1] + .205 * np.sin(t * 1.75) , a[2] - .035 * t - .185 * t**1.8], 1); r.append(tube(pts, .0175 * (1 - t)**.75 + .001, {0: 8, 2: 4, 3: 3}[lod], "head", (.5, 0, 0, 0), (.23, .19, .15, 1), flat=.62, ridge=.12 if lod == 0 else 0))
        return r

class Donkey(Coat):
    """small grey donkey: big head, pale muzzle, eye rings and belly, dark cross on the shoulders, upright mane"""
    width = .36; grid = .0095; cloven = False; hoofh = .052; hoofc = (.13, .115, .10); eye = (.34, .115, .205, .046); iris = (.035, .022, .014); nostril = (.925, .055, .10, .034); nosepad = None; mouth = (-.115, .0, .011, .80); hairs = (.0036, .035, .42); lock = ((620, 1, 1, 2), (130, 1.05, 2.0, 1), (56, 1.1, 3.0, 1)); tris = (6200, 2900, 1200, 460)
    bones = bones([(0, .90, -.45), (0, .90, -.08), (0, .90, .29)], [(0, .81, .33), (0, 1.0, .48), (0, 1.17, .60)], (0, .985, .915), [(0, .93, -.585), (0, .69, -.655), (0, .40, -.665)], [(.090, .74, .33), (.105, .585, .275), (.105, .345, .30), (.105, .115, .295), (.105, 0, .335)], [(.090, .79, -.40), (.115, .625, -.325), (.108, .385, -.495), (.108, .115, -.478), (.108, 0, -.44)], [(.050, 1.215, .595), (.115, 1.455, .555)])
    def build(s, b):
        b.add((0, .815, -.33), (0, .795, .20), .205, .215, .07, "hips", "chest", .90); b.add((0, .885, -.40), (0, .895, .24), .130, .125, .07, "hips", "chest", .90); b.add((0, .745, -.10), (0, .755, .20), .190, .175, .07, "hips", "chest", .98)
        b.add((.075, .915, -.35), (.07, .90, -.44), .062, .07, .06, "hips"); b.add((.055, .845, -.44), (.06, .83, -.38), .155, .165, .07, "hips", None, .78); b.add((0, .72, .29), (0, .82, .40), .125, .105, .08, "chest", "neck1", .85); b.add((.07, .905, .25), (.092, .70, .335), .095, .105, .07, "chest", "F*_upper", .68)
        b.add((0, .885, .30), (0, 1.045, .455), .130, .090, .08, "neck1", "neck2", .66); b.add((0, .80, .37), (0, .985, .50), .085, .070, .06, "neck1", "neck2", .7); b.add((0, 1.045, .455), (0, 1.155, .575), .090, .075, .05, "neck2", "head", .72)
        s.legs((.125, .073, .042, .044, .0275, .034, .0285), (.150, .092, .043, .049, .029, .0355, .029), .042, .045, .70)
        H = s.head; h = s.HL; b.add(H(.10, -.01), H(.26, .03), .235 * h, .22 * h, .04, "head", None, .80); b.add(H(.26, .045), H(.66, .02), .165 * h, .135 * h, .035, "head", None, .82); b.add(H(.66, .015), H(.93, .0), .130 * h, .122 * h, .03, "head", None, .86); b.add(H(.20, -.125), H(.45, -.12), .165 * h, .11 * h, .035, "head", None, .62); b.add(H(.45, -.10), H(.90, -.07), .09 * h, .085 * h, .03, "head", None, .80)
        b.add(H(.92, .045, .065), H(.95, .02, .06), .055 * h, .05 * h, .014, "head"); b.add(H(.29, .135, .15), H(.39, .13, .155), .06 * h, .05 * h, .02, "head"); b.add(H(.30, -.02, .13), H(.58, -.02, .10), .045 * h, .03 * h, .03, "head")
        b.add((0, .925, -.53), (0, .70, -.645), .034, .021, .035, "tail"); b.add((0, .70, -.645), (0, .42, -.66), .021, .013, .02, "tail2")
    def hang(s, p, n):
        r = np.zeros((len(p), 6)); y, z, x = s.hl(p); crest = (p[:, 2] > .27) * (np.abs(p[:, 0]) < .022) * (n[:, 1] > .25) * (y < .16); r[crest, :3] = n[crest] + A3(0, .5, .1); r[crest, 3] = .058; r[crest, 4] = 7; r[crest, 5] = .022
        t = (p[:, 2] < -.6) * (p[:, 1] < .60); r[t, :3] = A3(0, -1, 0) + n[t] * .16; r[t, 3] = .13; r[t, 4] = 1; r[t, 5] = .013; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); hd = (p[:, 2] > .52); w = (fbm(p * 14, 3) - .5) * .12; muz = ss(.70, .80, y + w) * hd; ring = (1 - ss(.075, .12, np.sqrt((y - .34)**2 + ((z - .115) * 1.2)**2) + w * .3)) * hd * (x > .08); belly = ss(-.35, -.75, n[:, 1] + w * 2) * (p[:, 1] > .45) * ~hd; inner = ss(.35, .8, -n[:, 0] * np.sign(p[:, 0])) * (p[:, 1] < .72) * (p[:, 1] > .12) * .9; throat = ss(-.15, -.3, z) * hd * (y > 0) * .8
        light = np.maximum.reduce([muz, ring * .56, belly, inner * .62, throat * .5]); back = (1 - ss(.010, .020, np.abs(p[:, 0]))) * (n[:, 1] > .5) * (p[:, 2] < .40); cross = (1 - ss(.010, .022, np.abs(p[:, 2] - .235 - .10 * (p[:, 1] - .9)))) * ss(.74, .84, p[:, 1]) * (np.abs(n[:, 0]) > .1) * .9; socks = (1 - ss(.10, .19, p[:, 1])) * .55; tuft = (p[:, 2] < -.6) * ss(.62, .5, p[:, 1]); return light, np.maximum.reduce([back, cross, socks, tuft * .9])
    def loose(s, lod):
        r = s.eyes(lod); q = (8, 4) if lod == 0 else (4, 2) if lod == 2 else (3, 1)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear((k * .048, 1.205, .592), (k * .118, 1.46, .552), .078, (k * .42, .1, .9), nm, (.52, 0, .25, 0), (.36, .75, .1, 0), *q, cup=.55, bend=(k * .016, 0, .012)))
        return r

class Horse(Donkey):
    """light mountain horse"""
    width = .44; grid = .0115; hoofh = .062; eye = (.32, .115, .185, .040); mouth = (-.10, .0, .010, .82); lock = ((520, 1, 1, 3), (110, 1.05, 2.4, 1), (50, 1.1, 3.6, 1))
    bones = bones([(0, 1.15, -.57), (0, 1.15, -.10), (0, 1.15, .37)], [(0, 1.05, .42), (0, 1.31, .63), (0, 1.54, .80)], (0, 1.32, 1.16), [(0, 1.20, -.73), (0, .90, -.84), (0, .52, -.86)], [(.115, .96, .42), (.130, .765, .355), (.130, .445, .385), (.130, .15, .38), (.130, 0, .43)], [(.115, 1.02, -.50), (.140, .81, -.42), (.134, .495, -.635), (.134, .15, -.61), (.134, 0, -.565)], [(.045, 1.60, .81), (.075, 1.735, .80)])
    def build(s, b):
        b.add((0, 1.045, -.42), (0, 1.02, .26), .255, .265, .09, "hips", "chest", .88); b.add((0, 1.14, -.50), (0, 1.17, .30), .160, .140, .09, "hips", "chest", .92); b.add((0, .965, -.10), (0, .97, .25), .225, .215, .09, "hips", "chest", .95)
        b.add((.095, 1.18, -.44), (.09, 1.15, -.56), .085, .09, .08, "hips"); b.add((.07, 1.08, -.56), (.075, 1.06, -.48), .20, .21, .09, "hips", None, .78); b.add((0, .93, .37), (0, 1.06, .51), .165, .14, .10, "chest", "neck1", .9); b.add((.09, 1.16, .32), (.118, .90, .43), .125, .135, .09, "chest", "F*_upper", .70)
        b.add((0, 1.13, .38), (0, 1.36, .60), .175, .115, .10, "neck1", "neck2", .60); b.add((0, 1.02, .47), (0, 1.27, .66), .11, .085, .08, "neck1", "neck2", .7); b.add((0, 1.36, .60), (0, 1.52, .765), .115, .090, .07, "neck2", "head", .68)
        s.legs((.165, .096, .053, .054, .033, .042, .034), (.195, .122, .054, .060, .035, .043, .035), .054, .055, .72)
        H = s.head; h = s.HL; b.add(H(.09, -.01), H(.26, .02), .21 * h, .20 * h, .05, "head", None, .78); b.add(H(.26, .03), H(.68, .01), .15 * h, .115 * h, .04, "head", None, .80); b.add(H(.68, .005), H(.94, -.005), .112 * h, .105 * h, .035, "head", None, .84); b.add(H(.18, -.12), H(.42, -.115), .165 * h, .10 * h, .04, "head", None, .58); b.add(H(.42, -.09), H(.91, -.065), .08 * h, .075 * h, .035, "head", None, .78)
        b.add(H(.93, .04, .06), H(.96, .02, .055), .05 * h, .045 * h, .016, "head"); b.add(H(.28, .125, .135), H(.37, .12, .14), .055 * h, .045 * h, .025, "head"); b.add(H(.28, -.02, .12), H(.58, -.02, .09), .04 * h, .028 * h, .035, "head"); b.add((0, 1.19, -.68), (0, .95, -.82), .045, .03, .05, "tail")
    def hang(s, p, n):
        r = np.zeros((len(p), 6)); y, z, x = s.hl(p); crest = (p[:, 2] > .36) * (np.abs(p[:, 0]) < .045) * (p[:, 0] < .012) * (n[:, 1] > .1) * (y < .12); r[crest, :3] = A3(-.42, -1, 0) + n[crest] * .32; r[crest, 3] = .19; r[crest, 4] = 7; r[crest, 5] = .026
        t = (p[:, 2] < -.68) * (p[:, 1] < 1.19); r[t, :3] = A3(0, -1, -.05) + n[t] * .08; r[t, 3] = .42; r[t, 4] = 1.2; r[t, 5] = .03; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); star = (1 - ss(.03, .06, np.hypot(x, (y - .32) * .7))) * (z > 0) * .62; muz = ss(.82, .95, y) * .5; socks = (1 - ss(.32, .50, p[:, 1])) * .85; tail = (p[:, 2] < -.70) * .95; crest = (p[:, 2] > .36) * (np.abs(p[:, 0]) < .03) * (n[:, 1] > .2) * (y < .2); return star, np.maximum.reduce([muz, socks, tail, crest * .95])
    def loose(s, lod):
        r = s.eyes(lod); q = (6, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear((k * .042, 1.59, .805), (k * .070, 1.735, .795), .062, (k * .3, .1, .95), nm, (.52, 0, .2, 0), (.34, 0, .5, 0), *q, cup=.6))
        return r

class Cow(Coat):
    """small lean valley cow: hip bones and ribs show, loose skin under the neck, short horns, ears held out sideways"""
    width = .42; grid = .0105; cloven = True; hoofh = .062; hoofc = (.12, .10, .085); eye = (.34, .10, .235, .043); iris = (.03, .02, .013); nostril = (.945, .045, .105, .036); nosepad = (.86, (.055, .045, .042)); mouth = (-.115, .0, .010, .72); hairs = (.0038, .03, .40); lock = ((60, 1, 1, 2), (24, 1.1, 2.2, 1), (12, 1.2, 3, 1)); tris = (6800, 2900, 1300, 520)
    bones = bones([(0, .98, -.56), (0, .97, -.11), (0, .96, .36)], [(0, .83, .42), (0, .96, .59), (0, 1.055, .745)], (0, .80, 1.06), [(0, 1.02, -.735), (0, .76, -.775), (0, .42, -.775)], [(.110, .80, .40), (.130, .61, .335), (.130, .35, .36), (.130, .125, .352), (.130, 0, .395)], [(.115, .86, -.50), (.150, .67, -.42), (.138, .42, -.60), (.138, .125, -.575), (.138, 0, -.53)], [(.105, 1.065, .755), (.235, 1.045, .72)])
    def build(s, b):
        b.add((0, .875, -.36), (0, .83, .26), .225, .235, .08, "hips", "chest", .92); b.add((0, .975, -.50), (0, .975, .32), .125, .125, .07, "hips", "chest", .95); b.add((0, .755, -.20), (0, .765, .24), .225, .195, .08, "hips", "chest", .98); b.add((0, 1.075, .20), (0, 1.065, .32), .066, .078, .07, "chest", None, .8)
        b.add((.150, 1.015, -.385), (.135, 1.005, -.42), .045, .05, .05, "hips"); b.add((.075, .985, -.66), (.075, .97, -.69), .042, .042, .05, "hips"); b.add((.06, .90, -.54), (.065, .87, -.47), .165, .175, .07, "hips", None, .75); b.add((0, .71, .36), (0, .82, .47), .14, .115, .08, "chest", "neck1", .75); b.add((.095, .98, .30), (.115, .75, .405), .10, .115, .07, "chest", "F*_upper", .62)
        b.add((0, .92, .38), (0, .99, .58), .150, .105, .08, "neck1", "neck2", .62); b.add((0, .99, .58), (0, 1.045, .715), .105, .088, .05, "neck2", "head", .74); b.add((0, .585, .37), (0, .80, .62), .045, .04, .06, "chest", "neck2", .45); b.add((0, .70, .47), (0, .87, .66), .05, .035, .05, "neck1", "neck2", .45)
        s.legs((.145, .085, .049, .051, .0335, .042, .036), (.170, .105, .049, .058, .035, .043, .036), .049, .05, .68)
        H = s.head; h = s.HL; b.add(H(.08, .0), H(.27, .015), .235 * h, .215 * h, .04, "head", None, 1.0); b.add(H(.27, .02), H(.68, .0), .165 * h, .135 * h, .035, "head", None, .92); b.add(H(.68, .0), H(.93, .0), .135 * h, .128 * h, .03, "head", None, 1.12); b.add(H(.18, -.12), H(.88, -.085), .135 * h, .085 * h, .035, "head", None, .85); b.add(H(.93, .035, .08), H(.96, .01, .07), .055 * h, .05 * h, .014, "head"); b.add(H(.29, .11, .185), H(.39, .10, .185), .058 * h, .05 * h, .02, "head")
        b.add((0, 1.005, -.68), (0, .76, -.765), .036, .021, .04, "tail"); b.add((0, .76, -.765), (0, .43, -.77), .020, .014, .02, "tail2"); b.add((0, .585, -.36), (0, .60, -.27), .075, .055, .06, "hips", None, 1.2); b.add((.04, .535, -.375), (.04, .495, -.378), .014, .010, .012, "hips"); b.add((.036, .54, -.31), (.036, .50, -.313), .013, .010, .012, "hips")
        for i in range(4): z = .08 - i * .085; b.add((.2205, .88, z), (.236, .74, z - .05), .004, .004, .030, "chest", None, 1, True)
    def hang(s, p, n): r = np.zeros((len(p), 6)); t = (p[:, 2] < -.7) * (p[:, 1] < .52); r[t, :3] = A3(0, -1, 0) + n[t] * .2; r[t, 3] = .13; r[t, 4] = 1; r[t, 5] = .014; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); hd = p[:, 2] > .66; w = (fbm(p * 9, 3) - .5) * .2; muz = np.exp(-((y - .82) / .055)**2) * hd * .75; belly = ss(-.35, -.85, n[:, 1] + w) * (p[:, 1] > .42) * ~hd * .8; patch = fbm(p * 2.4, 61) * .98; star = (1 - ss(.04, .10, np.hypot(x, (y - .24) * .8) + w * .2)) * hd * (z > 0) * .85; inner = ss(.4, .8, -n[:, 0] * np.sign(p[:, 0])) * (p[:, 1] < .60) * .7
        dark = np.maximum.reduce([(1 - ss(.12, .34, p[:, 1])) * .55, ss(.55, .0, 1 - np.clip(y, 0, 1)) * hd * .45, (p[:, 2] > .30) * ss(.92, .72, p[:, 1]) * .55 * ~hd, (p[:, 2] < -.7) * ss(.6, .45, p[:, 1]), (1 - ss(.14, .2, np.hypot(y - .34, z - .1))) * hd * .6]); return np.maximum.reduce([muz, belly, patch, star, inner]), dark
    def loose(s, lod):
        r = s.eyes(lod); q = (7, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1); m = {0: 9, 2: 5, 3: 3}[lod]
        for k, nm in ((1, "ear_L"), (-1, "ear_R")):
            r.append(ear(s.head(.10, .07, k * .20), (k * .255, 1.035, .715), .098, (0, -.15, 1), nm, (.5, 0, .3, 0), (.34, .5, .2, 0), *q, cup=.5, bend=(0, .012, 0)))
            t = np.linspace(0, 1, m); a = s.head(-.02, .17, k * .13); pts = np.stack([a[0] + k * (.12 * np.sin(t * 1.9)), a[1] + .15 * t**1.5, a[2] + .055 * t], 1); c = np.stack([.30 - .22 * t, .26 - .20 * t, .20 - .15 * t, np.ones(m)], 1); h = tube(pts, .024 * (1 - t)**.6 + .002, {0: 8, 2: 4, 3: 3}[lod], "head", (.5, 0, 0, 0), (0, 0, 0, 1)); h.b = np.repeat(c, len(h.p) // m, 0); r.append(h)
        return r

class Dog(Coat):
    """big mountain herding dog: heavy head, cropped ears, thick neck, deep chest, bushy tail carried in a curve"""
    width = .26; grid = .0062; cloven = False; hoofh = .02; hoofc = None; eye = (.45, .125, .205, .040); iris = (.09, .045, .015); nostril = (.985, .035, .045, .028); nosepad = (.935, (.02, .017, .016)); mouth = (-.105, .0, .012, .58); hairs = (.0021, .045, .8); lock = ((1000, 1, 1.15, 2), (330, 1.1, 1.9, 1), (140, 1.2, 2.8, 1)); tris = (6000, 2900, 1100, 400)
    bones = bones([(0, .585, -.28), (0, .585, -.03), (0, .585, .21)], [(0, .60, .235), (0, .675, .315), (0, .748, .385)], (0, .695, .645), [(0, .60, -.355), (0, .60, -.47), (0, .70, -.555)], [(.070, .53, .225), (.080, .385, .175), (.080, .215, .195), (.080, .065, .20), (.080, 0, .235)], [(.066, .55, -.26), (.082, .405, -.195), (.080, .215, -.325), (.080, .065, -.312), (.080, 0, -.272)], [(.066, .815, .40), (.092, .85, .395)])
    def build(s, b):
        b.add((0, .54, -.21), (0, .52, .13), .105, .142, .05, "hips", "chest", .82); b.add((0, .59, -.26), (0, .60, .19), .080, .085, .05, "hips", "chest", .88); b.add((0, .47, .02), (0, .475, .16), .112, .118, .05, "chest", None, .84); b.add((.03, .545, -.28), (.035, .53, -.24), .095, .10, .05, "hips", None, .82); b.add((0, .50, .21), (0, .56, .275), .095, .085, .05, "chest", "neck1", .9); b.add((.045, .60, .165), (.062, .47, .225), .072, .075, .045, "chest", "F*_upper", .72)
        b.add((0, .59, .21), (0, .675, .31), .116, .098, .05, "neck1", "neck2", .9); b.add((0, .675, .31), (0, .74, .372), .098, .09, .04, "neck2", "head", .95)
        s.legs((.084, .054, .036, .031, .027, .028, .025), (.106, .068, .034, .032, .0265, .028, .025), .031, .028, .74)
        for F, z in (("F", .235), ("H", -.272)):
            for x, dz in ((.062, -.004), (.075, .008), (.089, .008), (.101, -.004)): b.add((x, .014, z - .012 + dz), (x, .012, z + .014 + dz), .0135, .0125, .006, F + "*_hoof")
        H = s.head; h = s.HL; b.add(H(.13, .0), H(.32, .015), .285 * h, .26 * h, .025, "head", None, 1.04); b.add(H(.42, -.02), H(.90, .0), .175 * h, .140 * h, .022, "head", None, 1.0); b.add(H(.30, -.13), H(.86, -.11), .16 * h, .095 * h, .025, "head", None, .95); b.add(H(.26, -.05, .13), H(.36, -.06, .13), .12 * h, .10 * h, .025, "head"); b.add(H(.955, .035), H(.985, .025), .062 * h, .055 * h, .012, "head", None, 1.15); b.add(H(.37, .13, .125), H(.45, .115, .13), .065 * h, .045 * h, .018, "head")
        b.add((0, .605, -.32), (0, .60, -.47), .045, .046, .035, "tail"); b.add((0, .60, -.47), (0, .69, -.55), .046, .040, .03, "tail2"); b.add((0, .69, -.55), (0, .75, -.555), .040, .018, .03, "tail2")
    def hairlen(s, p, n):
        y, z, x = s.hl(p); face = 1 - ss(-.05, .16, y + .4 * np.minimum(z + .25, 0)); low = ss(.20, .42, p[:, 1]); return np.where(p[:, 2] > .30, face, np.maximum(low * .85, (p[:, 2] < -.40) * (p[:, 1] > .45) * 1.))
    def hang(s, p, n):
        h = s.hairlen(p, n); ruff = ss(.12, .26, p[:, 2]) * (h > .4); tail = (p[:, 2] < -.42) * (p[:, 1] > .5); under = ss(.1, -.5, n[:, 1]); breech = (p[:, 2] < -.27) * (p[:, 1] < .50) * (p[:, 1] > .28); r = np.zeros((len(p), 6)); r[:, :3] = flow(p, n, (0, -.7, -.8)) + n * .30; r[tail, :3] = A3(0, -.55, -.35) + n[tail] * .45; r[:, 3] = (h > .35) * (.026 + .022 * ruff + .02 * under + .02 * breech + .035 * tail); r[:, 4] = (h > .35) * (.45 + 1.1 * ruff + .9 * under + 1.2 * breech + 1.6 * tail); r[:, 5] = .009; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); hd = p[:, 2] > .40; w = (fbm(p * 12, 3) - .5) * .3; chest = ss(.18, .27, p[:, 2] + w * .1) * (p[:, 1] < .56) * (p[:, 1] > .25) * (1 - ss(.045, .08, np.abs(p[:, 0]) + w * .05)) * .9; paws = (1 - ss(.05, .15, p[:, 1] + w * .15)) * .85; belly = ss(-.4, -.85, n[:, 1]) * ~hd * .7; patch = fbm(p * 3.0, 71) * .80; tip = ss(.69, .74, p[:, 1]) * (p[:, 2] < -.45) * .8
        muz = ss(.42, .62, y + w * .3) * hd * .92; ears = 0; saddle = ss(.35, .9, n[:, 1] + w) * (p[:, 2] < .2) * (p[:, 1] > .5) * .38; ey = (1 - ss(.07, .13, np.hypot(y - .43, z - .1))) * hd * .7; return np.maximum.reduce([chest, paws, belly, patch, tip]), np.maximum.reduce([muz, saddle, ey])
    def loose(s, lod):
        r = s.eyes(lod); q = (4, 3) if lod == 0 else (2, 2) if lod == 2 else (1, 1)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear(s.head(.10, .22, k * .20), (k * .112, .822, .425), .072, (k * .35, 0, 1), nm, (.5, 0, .75, 0), (.4, 0, .6, 0), *q, cup=.25))
        return r

class Paws(Dog):
    """small soft-footed animals; every size is a share of S, the height of the shoulder in metres"""
    S = .27; feet = (.045, .040); cloven = False
    pupil = .60
    def prep(s):
        """the eyes sit where the skin really is: outwards from the middle of the skull"""
        super().prep(); y, z, x, r = s.eye; a = A3(*s.head(y - .32, z, x * .35)); d = unit(A3(*s.head(y, z, x)) - a); t = np.linspace(0, .7 * s.HL, 400); i = np.where(s.body.sdf((a + d * t[:, None]).astype("f4")) < 0)[0].max(); s.ep = a + d * t[i]; s.ed = d; q = s.ep - s.H0; s.eye = (q @ s.Hd / s.HL, q @ s.Hu / s.HL, s.ep[0] / s.HL, r)
    def eyes(s, lod):
        if lod > 2: return []
        R = s.eye[3] * s.HL; o = []
        for k in (1, -1):
            m = A3(k, 1, 1); o.append(ball((s.ep - s.ed * R * .68) * m, R, "head", (*s.iris, 1), 10 if lod == 0 else 6))
            if lod == 0: o.append(ball((s.ep - s.ed * R * .17) * m, R * s.pupil, "head", (.004, .004, .004, 1), 8))
        return o
    def pads(s, b):
        k = s.S
        for F, z in (("F", s.body.at("FL_hoof", 1)[2]), ("H", s.body.at("HL_hoof", 1)[2])):
            x0 = s.body.at(F + "L_hoof", 1)[0]
            for x, dz in ((-.034, -.01), (-.011, .02), (.013, .02), (.036, -.01)): b.add((x0 + x * k, .034 * k, z + (dz - .06) * k), (x0 + x * k, .027 * k, z + (dz + .03) * k), .031 * k, .026 * k, .016 * k, F + "*_hoof")
    def hairlen(s, p, n):
        y, z, x = s.hl(p); face = 1 - ss(-.05, .2, y + .4 * np.minimum(z + .25, 0)); low = ss(.35, .7, p[:, 1] / s.S); return np.where(p[:, 2] > s.B0, face, low)

class Cat(Paws):
    """village cat: round skull, short nose, pointed ears, thin tail"""
    width = .13; grid = .0034; S = .27; B0 = .15; hoofh = .008; hoofc = None; tris = (5200, 2400, 900, 340); eye = (.72, .15, .235, .088); iris = (.25, .24, .05); nostril = (.95, -.02, .04, .018); nosepad = (.925, (.22, .09, .075)); mouth = (-.16, .0, .012, .72); hairs = (.0014, .018, .7); lock = None
    bones = bones([(0, .262, -.125), (0, .262, -.013), (0, .26, .09)], [(0, .262, .107), (0, .290, .14), (0, .318, .168)], (0, .300, .262), [(0, .262, -.155), (0, .245, -.25), (0, .225, -.35)], [(.029, .236, .103), (.034, .181, .080), (.034, .101, .086), (.034, .036, .088), (.034, 0, .101)], [(.028, .245, -.116), (.034, .181, -.073), (.034, .101, -.153), (.034, .036, -.140), (.034, 0, -.125)], [(.022, .362, .180), (.032, .402, .176)])
    def build(s, b):
        b.add((0, .240, -.095), (0, .234, .065), .050, .054, .02, "hips", "chest", .82); b.add((0, .264, -.115), (0, .262, .075), .036, .038, .02, "hips", "chest", .85); b.add((0, .222, -.05), (0, .226, .04), .047, .046, .02, "hips", "chest", .85); b.add((.016, .238, -.125), (.018, .232, -.100), .042, .044, .02, "hips", None, .8); b.add((0, .232, .085), (0, .255, .118), .040, .036, .02, "chest", "neck1", .85); b.add((.022, .258, .080), (.028, .215, .095), .028, .028, .018, "chest", "F*_upper", .7)
        b.add((0, .262, .098), (0, .300, .152), .038, .033, .02, "neck1", "neck2", .9)
        s.legs((.032, .019, .0135, .0128, .0105, .0115, .0105), (.046, .027, .014, .0135, .0105, .012, .0105), .0125, .012, .78); s.pads(b)
        H = s.head; h = s.HL; b.add(H(.20, .08), H(.38, .08), .41 * h, .37 * h, .012, "head", None, 1.06); b.add(H(.60, .03), H(.86, -.03), .15 * h, .085 * h, .012, "head", None, 1.0); b.add(H(.70, -.12, .07), H(.84, -.11, .055), .13 * h, .095 * h, .008, "head"); b.add(H(.55, -.20), H(.80, -.22), .15 * h, .075 * h, .010, "head"); b.add(H(.90, .02), H(.93, .015), .05 * h, .045 * h, .006, "head", None, 1.2)
        b.add((0, .258, -.145), (0, .245, -.25), .016, .0125, .015, "tail"); b.add((0, .245, -.25), (0, .225, -.345), .0125, .0095, .01, "tail2")
    def masks(s, p, n):
        """tabby: dark rings over the back, legs and tail, pale chin, chest and paws"""
        y, z, x = s.hl(p); hd = (y > -.05) * (p[:, 2] > .15); w = (fbm(p * 45, 3) - .5); ring = ss(.15, .75, np.sin((p[:, 2] * 1.0 + .25 * np.abs(p[:, 1] - .25) + w * .030) * 245)) * ss(.13, .2, p[:, 1]) * (~hd) * .75; leg = ss(.3, .8, np.sin(p[:, 1] * 330 + w * 5)) * (p[:, 1] < .17) * .55; tail = ss(.0, .6, np.sin(p[:, 2] * 260)) * (p[:, 2] < -.17) * .8; spine = (1 - ss(.006, .014, np.abs(p[:, 0]))) * (n[:, 1] > .5) * (~hd) * .7
        fore = hd * ss(.2, .8, np.sin(x * 60 + 1)) * (z > .22) * .6; cheek = hd * ss(.4, .9, np.sin((z + .3 * y) * 38)) * (x > .25) * (y < .5) * .5; pale = np.maximum.reduce([hd * ss(-.05, -.14, z) * ss(.4, .6, y) * .95, ss(-.5, -.9, n[:, 1]) * .7 * ~hd, (1 - ss(.02, .05, p[:, 1] + w * .03)) * .8, (p[:, 2] > .09) * (~hd) * ss(.3, .8, n[:, 2]) * .6, fbm(p * 9, 71) * .7]); return pale, np.maximum.reduce([ring, leg, tail, spine, fore, cheek])
    def loose(s, lod):
        r = s.eyes(lod); q = (4, 3) if lod == 0 else (4, 2) if lod == 2 else (2, 2)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear((k * .021, .338, .182), (k * .033, .386, .180), .052, (k * .4, .1, .9), nm, (.5, 0, .35 * (1 if lod == 0 else .5), 0), (.42, .45, 0, 0), *q, cup=.4))
        return r

class Fox(Paws):
    """red fox of the dry hills: slim, long thin legs with dark socks, sharp nose, big ears, a brush that nearly touches the ground"""
    width = .16; grid = .0044; S = .38; B0 = .22; hoofh = .01; hoofc = None; tris = (5600, 2700, 1000, 380); eye = (.42, .11, .16, .050); iris = (.19, .10, .02); nostril = (.985, .03, .035, .022); nosepad = (.95, (.02, .017, .016)); mouth = (-.075, .0, .010, .55); hairs = (.0017, .035, .8); lock = ((420, 1, .8, 2), (160, 1.1, 1.3, 1), (70, 1.2, 2.0, 1))
    bones = bones([(0, .372, -.174), (0, .372, -.018), (0, .370, .126)], [(0, .368, .15), (0, .41, .195), (0, .452, .235)], (0, .408, .385), [(0, .365, -.215), (0, .30, -.34), (0, .20, -.47)], [(.041, .330, .144), (.046, .252, .111), (.046, .141, .120), (.046, .051, .123), (.046, 0, .141)], [(.038, .345, -.162), (.046, .252, -.102), (.046, .141, -.213), (.046, .051, -.195), (.046, 0, -.174)], [(.030, .505, .246), (.052, .58, .240)])
    def build(s, b):
        b.add((0, .345, -.13), (0, .335, .085), .058, .073, .025, "hips", "chest", .80); b.add((0, .375, -.16), (0, .372, .11), .046, .050, .025, "hips", "chest", .85); b.add((0, .312, .02), (0, .315, .095), .060, .062, .025, "chest", None, .84); b.add((.020, .338, -.17), (.022, .330, -.14), .054, .056, .025, "hips", None, .8); b.add((0, .325, .115), (0, .355, .165), .058, .052, .025, "chest", "neck1", .85); b.add((.028, .365, .105), (.038, .295, .135), .040, .040, .025, "chest", "F*_upper", .7)
        b.add((0, .362, .135), (0, .425, .212), .068, .060, .025, "neck1", "neck2", .92)
        s.legs((.044, .025, .0165, .0155, .0125, .014, .0125), (.062, .036, .0165, .016, .0125, .0145, .0125), .015, .015, .76); s.pads(b)
        H = s.head; h = s.HL; b.add(H(.12, .02), H(.30, .03), .285 * h, .24 * h, .016, "head", None, 1.06); b.add(H(.40, -.02), H(.94, .0), .135 * h, .062 * h, .018, "head", None, .95); b.add(H(.30, -.09), H(.85, -.055), .125 * h, .055 * h, .016, "head", None, .95); b.add(H(.965, .025), H(.985, .02), .036 * h, .034 * h, .006, "head", None, 1.1)
        b.add((0, .362, -.195), (0, .32, -.29), .026, .046, .025, "tail"); b.add((0, .31, -.31), (0, .235, -.42), .052, .050, .03, "tail", "tail2"); b.add((0, .235, -.42), (0, .17, -.50), .048, .016, .025, "tail2")
    def hang(s, p, n):
        h = s.hairlen(p, n); tail = p[:, 2] < -.23; ruff = (p[:, 2] > .08) * (p[:, 2] < .26) * (p[:, 1] < .42); r = np.zeros((len(p), 6)); r[:, :3] = flow(p, n, (0, -.6, -.9)) + n * .25; r[:, 3] = (h > .4) * (.016 + .014 * ruff + .02 * tail); r[:, 4] = (h > .4) * (.3 + .9 * ruff + 1.6 * tail) * ((p[:, 1] < .33) | tail | ruff); r[:, 5] = .007; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); hd = (y > -.05) * (p[:, 2] > .22); w = (fbm(p * 22, 3) - .5) * .4; cheek = hd * ss(.02, -.06, z + w * .1 - .10 * (y < .5)) * ss(.05, .3, y) * .95; throat = (p[:, 2] > .10) * (~hd) * ss(.1, .6, n[:, 2] - .6 * n[:, 1] + w) * ss(.42, .39, p[:, 1]) * ss(.25, .31, p[:, 1]) * .9; belly = ss(-.4, -.85, n[:, 1]) * ~hd * .7 * ss(.22, .28, p[:, 1]); tip = (1 - ss(.20, .225, p[:, 1] + w * .02)) * (p[:, 2] < -.40) * .95
        socks = (1 - ss(.15, np.where(p[:, 2] > 0, .29, .24), p[:, 1] + w * .1)) * (p[:, 2] > -.35) * .95; brush = (p[:, 2] < -.26) * ss(.15, .7, fbm(p * 30, 9) + .3 * n[:, 1]) * .55 * (1 - tip); saddle = ss(.5, 1, n[:, 1]) * (~hd) * .22; tear = hd * (1 - ss(.03, .08, np.abs(z - .06 + .22 * (y - .5)))) * (y > .45) * (y < .8) * (x > .05) * .5; return np.maximum.reduce([cheek, throat, belly, tip]), np.maximum.reduce([socks, brush, saddle, tear])
    def loose(s, lod):
        r = s.eyes(lod); q = (5, 3) if lod == 0 else (4, 2) if lod == 2 else (2, 2)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear((k * .029, .470, .250), (k * .050, .540, .242), .074, (k * .4, .05, .9), nm, (.4, 0, .95 if lod == 0 else .5, 0), (.45, .5, 0, 0), *q, cup=.45))
        return r

class Pika(Paws):
    """Afghan pika, made four times its real size (the game scales it down): an egg with round ears and no tail"""
    width = .32; grid = .008; S = .40; B0 = .20; hoofh = .012; hoofc = None; tris = (2600, 1600, 600, 240); eye = (.50, .16, .30, .062); iris = (.008, .006, .005); nostril = (.95, .03, .05, .03); nosepad = None; mouth = (-.16, .0, .014, .84); hairs = (.004, .06, .9); lock = None
    bones = bones([(0, .30, -.20), (0, .31, -.05), (0, .29, .10)], [(0, .29, .13), (0, .31, .17), (0, .33, .20)], (0, .285, .42), [(0, .24, -.30), (0, .23, -.32), (0, .22, -.335)], [(.07, .24, .11), (.085, .17, .075), (.085, .10, .10), (.085, .045, .10), (.085, 0, .14)], [(.09, .26, -.16), (.12, .17, -.06), (.12, .09, -.19), (.12, .045, -.17), (.12, 0, -.11)], [(.08, .44, .22), (.12, .54, .20)])
    def build(s, b):
        b.add((0, .235, -.17), (0, .22, .06), .165, .135, .06, "hips", "chest", 1.0); b.add((0, .28, -.13), (0, .27, .04), .135, .12, .06, "hips", "chest", 1.0); b.add((.05, .20, -.19), (.055, .19, -.12), .125, .12, .05, "hips", None, .95); b.add((0, .25, .08), (0, .31, .20), .125, .115, .06, "chest", "neck2", 1.0)
        s.legs((.06, .042, .034, .030, .026, .026, .024), (.09, .06, .036, .032, .028, .028, .026), .026, .035, .9); s.pads(b)
        H = s.head; h = s.HL; b.add(H(.10, .02), H(.38, .03), .48 * h, .42 * h, .04, "head", None, 1.0); b.add(H(.48, -.05), H(.78, -.03), .31 * h, .19 * h, .05, "head", None, 1.05); b.add(H(.4, -.12, .16), H(.62, -.12, .13), .19 * h, .15 * h, .03, "head")
    def masks(s, p, n):
        y, z, x = s.hl(p); w = (fbm(p * 14, 3) - .5) * .5; collar = np.exp(-((y + .32 + w * .2) / .22)**2) * ss(-.6, .1, z + .1) * (p[:, 2] > 0) * .75; belly = ss(-.3, -.8, n[:, 1]) * .85; return np.maximum(collar, belly), ss(.3, 1, n[:, 1] + w) * .30 * (p[:, 2] < .2)
    def loose(s, lod):
        r = s.eyes(lod); q = (5, 4) if lod == 0 else (3, 2) if lod == 2 else (2, 1)
        for k, nm in ((1, "ear_L"), (-1, "ear_R")): r.append(ear((k * .10, .395, .215), (k * .160, .475, .195), .105, (k * .45, .1, .85), nm, (.45, 0, .5, 0), (.4, .35, .3, 0), *q, cup=.2, rnd=True))
        return r

class Ibex(Goat):
    """Siberian ibex ram: heavy body on short strong legs, short grey-brown coat, dark front of the legs, beard, horns like sabres with knots"""
    bones = [(*b[:2], *{"tail": ((0, .645, -.385), (0, .60, -.415)), "tail2": ((0, .60, -.415), (0, .55, -.43))}[b[0]], *b[4:]) if b[0] in ("tail", "tail2") else b for b in Goat.bones]
    hoofc = (.05, .045, .04); lock = ((160, 1, 1.0, 3), (60, 1.1, 1.6, 1), (30, 1.15, 2.4, 1)); hairs = (.0017, .02, .45); iris = (.38, .24, .07); width = .28
    def build(s, b):
        Goat.build(s, b); b.P.pop(); b.add((0, .64, -.365), (0, .56, -.425), .022, .013, .02, "hips", "tail", 1.3); b.add((0, .555, -.20), (0, .545, .16), .140, .160, .05, "hips", "chest", .84); b.add((0, .60, .20), (0, .72, .34), .100, .076, .05, "neck1", "neck2", .82); b.add((0, .64, .10), (0, .635, .19), .070, .072, .05, "chest", None, .7)
    def hairlen(s, p, n): y, z, x = s.hl(p); return ((y > .45) * (z < -.09) + ss(.0, .05, .30 - np.abs(p[:, 2] - .30)) * ss(.66, .54, p[:, 1]) * ss(.42, .47, p[:, 1]) * ss(.12, .2, p[:, 2]) * .5) * 1.
    def hang(s, p, n): r = Goat.hang(s, p, n); y, z, x = s.hl(p); chin = (y > .55) * (y < .85) * (z < -.10) * (x < .06); r[~chin, 4] *= .25; r[~chin, 3] *= .45; r[chin, :3] = A3(0, -1, -.08); r[chin, 3] = .13; r[chin, 4] = 26; r[chin, 5] = .013; return r
    def masks(s, p, n):
        y, z, x = s.hl(p); q = p[:, 2] > .36; w = (fbm(p * 14, 3) - .5) * .4; belly = ss(-.35, -.85, n[:, 1] + w * .3) * .85 * ~q; saddle = (.45 + .55 * ss(.30, .65, fbm(p * 2.6, 19))) * ss(.56, .70, p[:, 1] + w * .15) * ss(.36, .22, p[:, 2]) * .85; back = (p[:, 1] < .42) * ss(.1, .6, -n[:, 2]) * .6
        legs = (1 - ss(.36, .46, p[:, 1] + w * .1)) * ss(-.1, .5, n[:, 2] + w) * .9; spine = (1 - ss(.012, .03, np.abs(p[:, 0]))) * (n[:, 1] > .4) * .85 * ~q; flank = np.exp(-((p[:, 1] - .455 + w * .03) / .025)**2) * (np.abs(p[:, 2]) < .24) * .6; chest = ss(.16, .26, p[:, 2]) * ss(.66, .50, p[:, 1] + w * .1) * (~q) * ss(.0, .8, n[:, 2]) * .6; nose = q * (x < .1) * (z > .02) * (y > .3) * .3; beard = (y > .55) * (z < -.12) * .95; return np.maximum.reduce([belly, saddle, back]), np.maximum.reduce([legs, spine, flank, chest, nose, beard])
    def loose(s, lod):
        r = s.eyes(lod); q = (5, 3) if lod == 0 else (3, 2) if lod == 2 else (2, 1); m = {0: 44, 2: 8, 3: 5}[lod]
        for k, nm in ((1, "ear_L"), (-1, "ear_R")):
            r.append(ear(s.head(.02, .10, k * .20), (k * .135, .845, .385), .046, (k * .5, .1, 1), nm, (.5, 0, .2, 0), (.42, .55, .2, 0), *q, cup=.45)); t = np.linspace(0, 1, m); a = s.head(.17, .19, k * .085); f = t * 2.55; R = .27; knob = 1 + (.30 * np.maximum(0, np.sin(t * 58)) * (1 - t) if lod == 0 else 0)
            pts = np.stack([a[0] + k * (.004 + .10 * t**1.3), a[1] + R * np.sin(f) * 1.05, a[2] + .02 - R * (1 - np.cos(f)) * .95 + .03 * np.sin(f)], 1); r.append(tube(pts, (.036 * (1 - t)**.62 + .003) * knob, {0: 8, 2: 5, 3: 3}[lod], "head", (.5, 0, 0, 0), (.27, .21, .15, .9), flat=.72, ridge=0))
        return r

SPECS = dict(sheep=Sheep, goat=Goat, donkey=Donkey, cow=Cow, dog=Dog, horse=Horse, cat=Cat, fox=Fox, pika=Pika, ibex=Ibex)
if __name__ == "__main__":
    for n in sys.argv[1:] or SPECS: make(n)
