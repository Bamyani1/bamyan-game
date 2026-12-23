"""Assemble, dress, skin and export the characters. Blender -P chars.py ; env NAMES=a,b  RENDER=1  EXPORT=1"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mats import *
from cast import *
from facemath import *
from mathutils.bvhtree import BVHTree
BONES = [str(b) for b in np.load(f'{W}/uv/{M15}.npz')['bones']]; BI = {b: i for i, b in enumerate(BONES)}
nrm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Part:
    def __init__(p, co, tri, uv, wt, mat): p.co, p.tri, p.uv, p.wt, p.mat = np.array(co, float), np.array(tri, int), np.array(uv, float), wt, mat
    def keep(p, m):
        t = p.tri[m]; u, inv = np.unique(t, return_inverse=True); return Part(p.co[u], inv.reshape(-1, 3), p.uv[m], None if p.wt is None else p.wt[u], p.mat)
    def bvh(p): return BVHTree.FromPolygons(p.co.tolist(), p.tri.tolist())
    def normals(p):
        a, b, c = (p.co[p.tri[:, i]] for i in range(3)); n = np.cross(b - a, c - a); N = np.zeros_like(p.co)
        for i in range(3): np.add.at(N, p.tri[:, i], n)
        return nrm(N)
    def neigh(p):
        e = np.concatenate([p.tri[:, [0, 1]], p.tri[:, [1, 2]], p.tri[:, [2, 0]]]); return np.concatenate([e, e[:, ::-1]])
    def smooth(p, k=1, w=.5, lock=None, X=None):
        e = p.neigh(); X = p.co if X is None else X; n = np.bincount(e[:, 0], minlength=len(X))[:, None]
        for _ in range(k):
            S = np.zeros_like(X); np.add.at(S, e[:, 0], X[e[:, 1]]); Y = X + w * (S / np.maximum(n, 1) - X); X = Y if lock is None else np.where(lock[:, None], X, Y)
        return X
    def cuv(p): c = p.uv.mean(1); return np.c_[c[:, 0], 1 - c[:, 1]]


def part(n, k, mat):
    d = np.load(f'{W}/uv/{n}.npz'); s = d['mat'] == matidx(d, k); o = [list(map(str, d['vg'])).index(b) for b in BONES]
    return Part(d['co'], d['tri'], np.zeros((len(d['tri']), 3, 2)), d['W'][:, o], mat)._sel(d, s)
def _sel(p, d, s): p.uv = d['uv'][d['tl']]; return p.keep(s)
Part._sel = _sel
def inbox(p, *b):
    c = p.cuv(); r = np.zeros(len(c), bool)
    for x0, y0, x1, y1 in b: r |= (c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1)
    return r
def join(*ps, mat=None):
    o = 0; T = []
    for p in ps: T.append(p.tri + o); o += len(p.co)
    return Part(np.concatenate([p.co for p in ps]), np.concatenate(T), np.concatenate([p.uv for p in ps]), None if ps[0].wt is None else np.concatenate([p.wt for p in ps]), mat or ps[0].mat)
def weld(p, d=2e-4):
    """Merge coincident vertices so smoothing works across UV seams."""
    _, i, inv = np.unique(np.round(p.co / d).astype(int), axis=0, return_index=True, return_inverse=True); return Part(p.co[i], inv.ravel()[p.tri], p.uv, None if p.wt is None else p.wt[i], p.mat)
def near(bvh, P): r = [bvh.find_nearest(Vector(x)) for x in P]; return np.array([a[0][:] for a in r]), np.array([a[1][:] for a in r]), np.array([a[2] for a in r])
def transfer(P, s, only_bones=None, soft=0):
    """Skin weights from the closest point of another part."""
    q, _, f = near(s.bvh(), P); t = s.tri[f]; a, b, c = (s.co[t[:, i]] for i in range(3)); v0, v1, v2 = b - a, c - a, q - a
    d00, d01, d11, d20, d21 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1), (v2 * v0).sum(1), (v2 * v1).sum(1); de = np.maximum(d00 * d11 - d01 ** 2, 1e-14)
    v = np.clip((d11 * d20 - d01 * d21) / de, 0, 1); w = np.clip((d00 * d21 - d01 * d20) / de, 0, 1); u = np.clip(1 - v - w, 0, 1); R = s.wt[t[:, 0]] * u[:, None] + s.wt[t[:, 1]] * v[:, None] + s.wt[t[:, 2]] * w[:, None]
    if only_bones:
        m = np.array([any(b.endswith(x) for x in only_bones) for b in BONES]); head = [i for i, b in enumerate(BONES) if BONES.index('Bip01_Head') < i < BONES.index('Bip01_L_Clavicle')]
        R[:, BI['Bip01_Head']] += R[:, head].sum(1); R = R * m
    return R / np.maximum(R.sum(1, keepdims=True), 1e-9)
def push_out(P, bvh, d):
    """Keep every point at least d outside the surface."""
    q, n, _ = near(bvh, P); s = ((P - q) * n).sum(1); d = np.broadcast_to(d, len(P)); return np.where((s < d)[:, None], q + n * d[:, None], P)
def ray(bvh, o, d, dist=1.0): h = bvh.ray_cast(Vector(o), Vector(d), dist); return None if h[0] is None else np.array(h[0][:])
def grid(P, uvw, mat, loop=False, two=False):
    """(rows, cols, 3) points -> part. loop closes the columns."""
    r, c = P.shape[:2]; tri, uv = [], []; I = lambda i, j: i * c + (j % c)
    for i in range(r - 1):
        for j in range(c if loop else c - 1):
            a, b, e, f = I(i, j), I(i, j + 1), I(i + 1, j + 1), I(i + 1, j); U = lambda x, y: (uvw[0] * y / (c if loop else c - 1), uvw[1] * x / (r - 1)); u = [U(i, j), U(i, j + 1), U(i + 1, j + 1), U(i + 1, j)]
            tri += [(a, b, e), (a, e, f)]; uv += [(u[0], u[1], u[2]), (u[0], u[2], u[3])]
    return Part(P.reshape(-1, 3), tri, uv, None, mat)
def flip_out(p, C):
    n = np.cross(p.co[p.tri[:, 1]] - p.co[p.tri[:, 0]], p.co[p.tri[:, 2]] - p.co[p.tri[:, 0]])
    if (n * (p.co[p.tri].mean(1) - C)).sum() < 0: p.tri = p.tri[:, ::-1]; p.uv = p.uv[:, ::-1]
    return p

# ---------- hats: all fitted to the bald head so any hair is tucked under ----------
SK = None; C = np.array([0, -.012, 1.655])
def skull():
    global SK
    if SK is None: SK = part(B04, 'head', 'x'); SK = SK.keep(~islands(SK.uv)); SK.b = SK.bvh()
    return SK
def skull_r(d):
    h = ray(skull().b, C + d * .4, -d, .4); return np.linalg.norm(h - C) if h is not None else .1
def turban(rows=18, cols=56):
    P = np.zeros((rows, cols, 3))
    for j in range(cols):
        t = 2 * np.pi * j / cols; f = np.cos(t)        # t=0 is the front
        p0 = np.radians(2 + 13 * f)
        for i in range(rows):
            v = max(0, (i - 1) / (rows - 2)); ph = p0 + (np.pi / 2 - p0) * v ** .92; d = np.array([np.sin(t) * np.cos(ph), -np.cos(t) * np.cos(ph), np.sin(ph)])
            ridge = 1 - abs((turban_phase(t, v) % 1) * 2 - 1) ** 2.2
            bulge = .034 * np.sin(np.pi * min(1, .12 + v * 1.02)) ** .7 * (1 + .12 * np.sin(2 * t + 1)); r = skull_r(d) + (.004 + bulge + .013 * ridge * (1 - v ** 3) if i else -.004); P[i, j] = C + d * r
    p = flip_out(grid(P, (1, 1), 'hat', True), C); return p
def turban_tail(body):
    """Loose end hanging behind the left shoulder."""
    n = 12; P = np.zeros((n, 6, 3)); b = body.bvh()
    for j in range(6):
        y = 0
        for i in range(n):
            z = 1.672 - .034 * i; x = .012 + .010 * j * (1 + .03 * i) + .0015 * i; h = ray(b, (x, .5, z), (0, -1, 0), .6); y = max(h[1] + .010 if h is not None else .05, y - .016); P[i, j] = (x, y + .004 * np.sin(j * 2.4 + .3 * i), z)
    p = grid(P, (.12, .3), 'hat'); p.uv += [0, .35]; return p
def pakol(cols=44):
    prof = [(-.004, .004), (.004, -.003), (.015, -.001), (.021, .008), (.019, .018), (.011, .023), (.018, .027), (.023, .036), (.019, .046), (.010, .051), (.004, .058), (-.006, .066), (-.028, .072), (-.060, .073)]
    P = np.zeros((len(prof) + 1, cols, 3)); z0 = 1.682
    for j in range(cols):
        t = 2 * np.pi * j / cols; d = np.array([np.sin(t), -np.cos(t), 0]); zz = z0 + .010 * np.cos(t); o = np.array([0, C[1], zz]); h = ray(skull().b, o + d * .4, -d, .4); r = np.linalg.norm(h - o) + .006
        for i, (a, z) in enumerate(prof): P[i, j] = o + d * max(.004, r + a + .002 * np.sin(5 * t + i)) + [0, 0, z + (.004 * np.cos(3 * t) if i > 9 else 0)]
        P[-1, j] = (0, C[1], zz + .073)
    return flip_out(grid(P, (3, 1), 'hat', True), C)
def woolcap(rows=16, cols=64):
    """Plain knitted cap: turned-up rim, soft crown, fine ribs."""
    P = np.zeros((rows, cols, 3))
    for j in range(cols):
        t = 2 * np.pi * j / cols; p0 = np.radians(9 + 15 * np.cos(t)); rib = .0009 * np.cos(t * 32)
        for i in range(rows):
            v = max(0, (i - 1) / (rows - 2)); ph = p0 + (np.pi / 2 - p0) * v; d = np.array([np.sin(t) * np.cos(ph), -np.cos(t) * np.cos(ph), np.sin(ph)])
            rim = .006 * np.clip((.26 - v) / .05, 0, 1); P[i, j] = C + d * (skull_r(d) + (.017 + rim + rib + .010 * np.sin(np.pi * min(1, v * 1.05)) * (1 - .3 * np.cos(t)) if i else -.002))
    return flip_out(grid(P, (3, 1), 'hat', True), C)
def cap(scale=1.0):
    h = part(M15, 'head', 'cap'); q = h.keep(inbox(h, (.1, .64, .87, .78), (.7, .73, 1, 1))); q.uv = np.stack([(q.uv[..., 0] - .10) / .90, q.uv[..., 1] / .36], -1); q.co = C + (q.co - C) * scale; q.wt = None; return q
def tuck(head, hat, hair=None):
    b = hat.bvh(); 
    def fix(p):
        hit = np.zeros(len(p.co), bool)
        for i, v in enumerate(p.co):
            d = v - C; r = np.linalg.norm(d); 
            if d[2] < -.02: continue
            h = ray(b, C + d / r * .4, -d / r, .4)
            if h is None: continue
            # innermost shell along the ray
            h2 = ray(b, C, d / r, .4); rh = min(np.linalg.norm(h - C), np.linalg.norm(h2 - C) if h2 is not None else 9)
            if r > rh - .005: p.co[i] = C + d / r * (rh - .007); hit[i] = True
        return hit
    fix(head); top = hat.co[:, 2].max() - .012; head.co[:, 2] = np.where((head.co[:, 2] > top - .03), top - .03 + (head.co[:, 2] - top + .03) * .1, head.co[:, 2])
    if hair is not None: m = fix(Part(hair.co.copy(), hair.tri, hair.uv, hair.wt, 'x')); up = hair.co[:, 2] > 1.69; hair = hair.keep(~((m | up)[hair.tri].any(1)))
    return hair

# ---------- cloth ----------
def cowl(under, front_tails=True):
    cols, rows = 56, 13; P = np.zeros((rows, cols, 3)); b = under.bvh()
    for j in range(cols):
        t = 2 * np.pi * j / cols; s, f = np.sin(t), np.cos(t)
        for i in range(rows):
            v = i / (rows - 1); rx = .078 + .080 * v ** .9; ry = .084 + .010 * max(0, f) + .058 * v ** .9; z = 1.487 + .012 * (-f) - v ** 1.6 * (.062 + .050 * max(0, f) ** 1.5 + .015 * max(0, -f)) + .016 * np.sin(np.pi * v)
            P[i, j] = (rx * s, .012 - ry * f, z)
    p = flip_out(grid(P, (3.2, .9), 'cowl', True), np.array([0, .01, 1.40])); v = np.repeat(np.arange(rows) / (rows - 1), cols); t = np.tile(2 * np.pi * np.arange(cols) / cols, rows)
    fold = .5 + .5 * np.sin(2 * np.pi * (2.6 * v + .30 * np.cos(t) + .08 * np.sin(2 * t + 1)) + .35 * np.sin(3 * t)); edge = np.minimum(1, np.minimum(v, 1 - v) * 6 + .15)
    p.co = push_out(p.co, b, .018); p.co = p.smooth(6, .5); p.co = push_out(p.co, b, .008); p.co = p.smooth(2, .4); q = p.normals(); q *= np.sign((q * (p.co - [0, .01, 1.40])).sum()); p.co = p.co + q * (.015 * fold * edge)[:, None]; p.co = push_out(p.co, b, .006); parts = [p]
    if front_tails:
        for x0, wd, z1, ph in ((.062, .10, 1.105, 0), (-.050, .085, 1.215, 2)):
            n, m = 16, 8; Q = np.zeros((n, m, 3)); F = np.zeros((n, m))
            for i in range(n):
                k = i / (n - 1); z = 1.425 - k * (1.425 - z1)
                for q in range(m):
                    u = q / (m - 1) - .5; x = x0 + u * wd * (.75 + .25 * k) + .006 * np.sin(4 * k + ph); h = ray(b, (x, -.6, z - (u * .012)), (0, 1, 0), 1); y = h[1] if h is not None else (Q[i - 1, q, 1] if i else -.1); F[i, q] = .008 + .010 * (.5 + .5 * np.cos(u * 2 * np.pi * 2.2 + ph + 1.5 * k)); Q[i, q] = (x, y - F[i, q], z - u * .012)
            for i in range(1, n): Q[i, :, 1] = np.minimum(Q[i, :, 1], Q[i - 1, :, 1] + .012)       # hang, do not hug
            parts.append(grid(Q, (.42, 1.2), 'cowl'))
    return join(*parts)
def shawl(under):
    """Patu: a thick wool blanket folded in pleats, hanging from the left shoulder front and back. One closed tube, so it has real edges."""
    b = under.bvh(); n, m, back = 38, 23, 7; Q = np.zeros((n, m, 3)); zc = 1.33
    for q in range(m):
        u = q / (m - 1); X = lambda w: .108 + (u - .5) * w; pts = []; lo, hi = 1.03 + .035 * u + .008 * np.sin(7 * u), .95 - .03 * u + .008 * np.sin(6 * u + 1)
        for k in np.linspace(0, 1, 15, endpoint=False): z = lo + (zc - lo) * k; x = X(.165 - .030 * k); h = ray(b, (x, -.6, z), (0, 1, 0), 1); pts.append(h if h is not None else np.array([x, -.12, z]))
        for a in np.linspace(0, np.pi, 11): x = X(.135 - .018 * np.sin(a)); d = np.array([0, -np.cos(a), np.sin(a)]); o = np.array([x, .015, zc]); h = ray(b, o + d * .5, -d, .5); pts.append(h if h is not None else o + d * .12)
        for k in np.linspace(0, 1, 13)[1:]: z = zc + (hi - zc) * k; x = X(.135 + .035 * k); h = ray(b, (x, .6, z), (0, -1, 0), 1); pts.append(h if h is not None else np.array([x, .12, z]))
        Q[:, q] = np.array(pts)
    for i in range(14, 0, -1): Q[i - 1, :, 1] = np.minimum(Q[i - 1, :, 1], Q[i, :, 1] + .006)      # hangs, does not hug
    for i in range(27, n): Q[i, :, 1] = np.maximum(Q[i, :, 1], Q[i - 1, :, 1] - .005)
    g = grid(Q, (1, 1), 'shawl'); g.co = g.smooth(5, .5); g.co = push_out(g.co, b, .010); N = g.normals(); N *= np.sign((N * (g.co - np.array([.1, .015, 1.2]))).sum()); Q = g.co.reshape(n, m, 3); N = N.reshape(n, m, 3)
    u = np.arange(m) / (m - 1); H = np.zeros((n, m))
    for i in range(n):
        s = i / (n - 1); hem = min(1, min(s, 1 - s) * 9); f = (u * 3.1 + .16 * np.sin(5.2 * s + 1) + .10 * np.sin(11 * s)) % 1; pleat = np.where(f < .82, 1 - f / .82, (f - .82) / .18); pleat = pleat * pleat * (3 - 2 * pleat)
        H[i] = .011 + .017 * pleat + .004 * np.sin(9 * s + 5 * u) + .006 * (1 - hem)
    H[:, 0] *= .8; H[:, -1] *= .8; top = Q + N * H[..., None]; under_ = (Q + N * .002)[:, np.linspace(m - 1, 0, back).round().astype(int)]; P = np.concatenate([top, under_], 1)
    end = lambda r: np.repeat(P[r].mean(0)[None], P.shape[1], 0) * .06 + (P[r] * .5 + np.concatenate([Q[r], Q[r][np.linspace(m - 1, 0, back).round().astype(int)]]) * .5) * .94
    P = np.concatenate([end(0)[None], P, end(-1)[None]]); p = flip_tube(grid(P, (.62, 1.0), 'shawl', True), Q, N, m); return p
def flip_tube(p, Q, N, m):
    """Faces outwards on the pleated side."""
    n = np.cross(p.co[p.tri[:, 1]] - p.co[p.tri[:, 0]], p.co[p.tri[:, 2]] - p.co[p.tri[:, 0]]); c = p.co[p.tri].mean(1); f = Q.reshape(-1, 3); M = N.reshape(-1, 3); near = np.array([((f - x) ** 2).sum(1).argmin() for x in c]); d = ((c - f[near]) * M[near]).sum(1); k = d > .008
    if (n[k] * M[near][k]).sum() < 0: p.tri = p.tri[:, ::-1]; p.uv = p.uv[:, ::-1]
    return p
def facecloth(head, body):
    cols, rows = 48, 12; h2 = head.keep(~islands(head.uv)); b = h2.bvh(); Rr = np.zeros((rows, cols)); Z = Rr.copy(); D = np.zeros((cols, 3)); y0 = -.012
    for j in range(cols):
        t = 2 * np.pi * j / cols; f = np.cos(t); D[j] = (np.sin(t), -np.cos(t), 0); top = 1.592 + .022 * max(0, f) ** 2 - .004 * max(0, -f); bot = 1.452 + .02 * max(0, -f)
        for i in range(rows):
            z = top + (bot - top) * i / (rows - 1); o = np.array([0, y0, z]); q = ray(b, o + D[j] * .4, -D[j], .4); Rr[i, j] = np.linalg.norm(q - o) if q is not None else .07; Z[i, j] = z
    for _ in range(3): Rr = np.maximum(Rr, (np.roll(Rr, 1, 1) + np.roll(Rr, -1, 1)) / 2)      # taut between cheeks and nose
    for i in range(1, rows): Rr[i] = np.maximum(Rr[i], Rr[i - 1] * .945)
    t = 2 * np.pi * np.arange(cols) / cols
    for i in range(rows):
        v = i / (rows - 1); fold = .5 + .5 * np.sin(2 * np.pi * (2.6 * v + .30 * np.cos(t)) + .8 * np.sin(2 * t)); Rr[i] += .005 + .007 * fold * min(1, .2 + v * 3)
    P = np.array([0, y0, 0]) + D[None] * Rr[..., None]; P[..., 2] = Z; P = np.concatenate([(np.array([0, y0, 0]) + D * (Rr[0] - .008)[:, None] + np.c_[np.zeros((cols, 2)), Z[0] - .004])[None], P])
    return flip_out(grid(P, (2.6, .9), 'mask', True), np.array([0, y0, 1.53]))
def waistcoat(shirt):
    """Cut from the tunic torso: straight hem at the hip, V neck, open front, turned edges."""
    import bmesh
    lab = charts(shirt.uv); cu = shirt.cuv(); t = shirt.keep((lab == lab[np.argmin(((cu - [.5, .75]) ** 2).sum(1))]) & (cu[:, 0] > .33) & (cu[:, 0] < .67)); bm = bmesh.new(); vs = [bm.verts.new(p) for p in t.co]; L = bm.loops.layers.uv.new('u')
    for a, u in zip(t.tri, t.uv):
        f = bm.faces.new([vs[i] for i in a])
        for l, w in zip(f.loops, u): l[L].uv = w
    HEM, V0, gap, slope = .885, 1.17, .012, .20; cuts = [((0, 0, HEM), (0, 0, 1)), ((gap, 0, 0), (1, 0, 0)), ((-gap, 0, 0), (1, 0, 0)), ((gap, 0, V0), (1, 0, -slope)), ((-gap, 0, V0), (1, 0, slope))]
    for co, no in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-5)
    def gone(f): c = f.calc_center_median(); return c.z < HEM or (c.y < 0.01 and abs(c.x) < gap + max(0, c.z - V0) * slope)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f)], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.verts.index_update(); v = Part([w.co[:] for w in bm.verts], [[w.index for w in f.verts] for f in bm.faces], [[l[L].uv[:] for l in f.loops] for f in bm.faces], None, 'vest'); edges = [(e.verts[0].index, e.verts[1].index, e.link_loops[0]) for e in bm.edges if e.is_boundary]
    lu = {(l.vert.index, l.link_loop_next.vert.index): (l[L].uv[:], l.link_loop_next[L].uv[:]) for _, _, l in edges}; bm.free()
    q, n, _ = near(shirt.bvh(), v.co); N = v.normals(); base = v.co.copy(); v.co = base + N * .013; hem = np.clip((HEM + .10 - base[:, 2]) / .10, 0, 1); v.co += N * (.004 * hem)[:, None]; k = len(v.co); T, U = [], []
    for (a, b), (ua, ub) in lu.items(): T += [(b + k, a + k, a + 2 * k), (b + k, a + 2 * k, b + 2 * k)]; U += [(ub, ua, ua), (ub, ua, ub)]
    v = Part(np.r_[v.co, v.co, base + N * .001], np.r_[v.tri, T], np.r_[v.uv, U], None, 'vest').keep(np.ones(len(v.tri) + len(T), bool)); v.uv = np.stack([(v.uv[..., 0] - .33) / .34, 1 - (1 - v.uv[..., 1]) / .93], -1); v.wt = transfer(v.co, shirt); return v
def old_waistcoat(shirt):
    v = part(B04, 'body', 'vest'); v = weld(v.keep(inbox(v, (.335, .08, .665, .465), (.30, .45, .475, .83), (.535, .45, .70, .83), (.30, .27, .35, .44), (.65, .27, .70, .44))))
    v.uv = np.stack([(v.uv[..., 0] - .28) / .44, (v.uv[..., 1] - .16) / .76], -1); b = shirt.bvh()
    for _ in range(4): v.co = push_out(v.co, b, .013); v.co = v.smooth(1, .3)
    v.co = push_out(v.co, b, .012); v.wt = transfer(v.co, shirt); return v
def sink(shirt, cover, d=.007):
    """Pull covered cloth inwards so it cannot poke through the layer above."""
    b = cover.bvh(); N = shirt.normals(); m = np.array([b.ray_cast(Vector(p), Vector(n), .05)[0] is not None for p, n in zip(shirt.co, N)]); e = shirt.neigh(); inner = m.copy(); np.logical_and.at(inner, e[:, 0], m[e[:, 1]]); shirt.co = shirt.co - N * (d * inner)[:, None]

def close_hole(p, near_pt):
    """Fan-fill the open edge loop closest to a point (left after removing the ponytail)."""
    from collections import Counter
    q = weld(p); e = Counter(tuple(sorted(x)) for t in q.tri for x in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0]))); nb = {}
    for (a, b), k in e.items():
        if k == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen, best = set(), None
    for s in nb:
        if s in seen: continue
        comp, st = [], [s]
        while st:
            v = st.pop()
            if v in seen: continue
            seen.add(v); comp.append(v); st += nb[v]
        d = np.linalg.norm(q.co[comp].mean(0) - near_pt)
        if best is None or d < best[0]: best = (d, comp)
    comp = best[1]; print('   hole', len(comp), round(best[0], 3)); c = len(p.co); lab = {tuple(np.round(q.co[v], 5)): v for v in comp}; idx = {}
    for i, x in enumerate(q.co): idx[i] = x
    old = {v: int(np.argmin(((p.co - q.co[v]) ** 2).sum(1))) for v in comp}; uvs = {}
    for t, u in zip(p.tri, p.uv):
        for i, w in zip(t, u): uvs[int(i)] = w
    ctr = p.co[[old[v] for v in comp]].mean(0); T, U = [], []
    for v in comp:
        for w in nb[v]:
            if v < w: a, b = old[v], old[w]; n = np.cross(p.co[b] - p.co[a], ctr - p.co[a]); a, b = (a, b) if n @ (ctr - C) > 0 else (b, a); T.append((a, b, c)); U.append((uvs[a], uvs[b], uvs[a]))
    return Part(np.r_[p.co, ctr[None]], np.r_[p.tri, T], np.r_[p.uv, U], np.r_[p.wt, p.wt[old[comp[0]]][None]], p.mat)
def slim_legs(body):
    """Trousers hidden under the dress are pulled in towards the leg so they stay covered when seated."""
    m = np.unique(body.tri[inbox(body, (0, .63, .29, 1), (.71, .63, 1, 1))]); p0 = {str(b): x for b, x in zip(np.load(f'{W}/uv/{F06}.npz')['bones'], np.load(f'{W}/uv/{F06}.npz')['bp'])}
    for i in m:
        v = body.co[i]; s = 'L' if v[0] > 0 else 'R'; a, b, c = (p0[f'Bip01_{s}_{k}'] for k in ('Thigh', 'Calf', 'Foot')); a, b = (a, b) if v[2] > b[2] else (b, c); t = np.clip((v[2] - a[2]) / (b[2] - a[2]), 0, 1); ax = a + (b - a) * t; k = np.clip((v[2] - .33) / .12, 0, 1) * .42; body.co[i, :2] = v[:2] + (ax[:2] - v[:2]) * k
def reshape_face(head, hn, s, gw, extra, female):
    """Blend the face relief towards another avatar's, matched through the shared UV landmarks."""
    dt, ds = np.load(f'{W}/uv/{hn}.npz'), np.load(f'{W}/uv/{s}.npz'); a, b = marks(dt), marks(ds); ua, ub, xa, xb = pairs(a, b); f = tps(ua, ub); sim = similarity(xb, xa); S = part(s, 'head', 'x'); S = S.keep(~islands(S.uv))
    T3 = np.c_[S.uv.reshape(-1, 2), np.zeros(len(S.uv) * 3)]; B = BVHTree.FromPolygons(T3.tolist(), np.arange(len(T3)).reshape(-1, 3).tolist())
    isl = islands(head.uv); vuv = np.full((len(head.co), 2), np.nan); vuv[head.tri[~isl].ravel()] = head.uv[~isl].reshape(-1, 2); sel = ~np.isnan(vuv[:, 0]); c = np.array([ua[:, 0].mean(), (a['LEyeBlinkTop'][0][1] + a['MBottomLip'][0][1]) / 2]); hx = abs(a['LOuterEyebrow'][0][0] - a['ROuterEyebrow'][0][0]) / 2
    r = np.sqrt(((vuv[:, 0] - c[0]) / (hx * 1.7)) ** 2 + ((vuv[:, 1] - c[1]) / (hx * 1.75)) ** 2); w = np.clip((1.05 - np.nan_to_num(r, nan=9)) / .5, 0, 1); w = w * w * (3 - 2 * w) * gw; D = np.zeros_like(head.co)
    for i in np.where(w > 0)[0]:
        q = f(vuv[i:i + 1])[0]; p, _, k, _ = B.find_nearest(Vector((q[0], q[1], 0))); t = S.uv[k]; e = np.array([t[1] - t[0], t[2] - t[0]]).T; g = np.linalg.lstsq(e, np.array(p[:2]) - t[0], rcond=None)[0]; X = S.co[S.tri[k]]; D[i] = (sim((X[0] + g[0] * (X[1] - X[0]) + g[1] * (X[2] - X[0]))[None])[0] - head.co[i]) * w[i]
    n = np.linalg.norm(D, axis=1); D *= np.minimum(1, .02 / np.maximum(n, 1e-9))[:, None]; D[sel] = head.smooth(2, .4, X=D)[sel]
    lid = {k: (a[k + 'EyeBlinkTop'][1] + a[k + 'EyeBlinkBottom'][1]) / 2 for k in 'LR'}; face = np.where(sel)[0]
    mv = lambda P: D[face[np.argsort(((head.co[face] - P) ** 2).sum(1))[:24]]].mean(0)
    dl = {k: mv(v) for k, v in lid.items()}; dm = mv(a['MBottomLip'][1]); iv = np.unique(head.tri[isl]); iv = iv[~sel[iv]]
    for i in iv: D[i] = (dl['L'] if head.co[i, 0] > 0 else dl['R']) if head.co[i, 2] > (lid['L'][2] + a['MNose'][1][2]) / 2 else dm
    old = head.co.copy(); head.co = head.co + D
    for x in extra:
        if x is not None: j = np.array([np.argmin(((old[face] - q) ** 2).sum(1)) for q in x.co]); x.co = x.co + D[face[j]]

def assemble(name):
    c = CAST[name]; bn, hn = c['body'], c['head']; body = part(bn, 'body', 'body'); head = part(hn, 'head', 'head'); mats = [str(m) for m in np.load(f'{W}/uv/{hn}.npz')['mats']]; hair = part(hn, 'opacity', 'opacity') if any('opacity' in m for m in mats) else None; out = []
    if c.get('shoes'): s = part(c['shoes'], 'body', 'body'); body = join(body.keep(~shoes(body.uv)), s.keep(shoes(s.uv)))
    if hn == M15: head = head.keep(~inbox(head, (.1, .64, .87, .78), (.7, .73, 1, 1)))
    if c.get('drop_ponytail'): head = head.keep(~inbox(head, (.53, .63, 1, 1))); hc = hair.co[hair.tri].mean(1); hair = hair.keep(~((hc[:, 1] > .06) & (hc[:, 2] < 1.66))); head = close_hole(head, np.array([0, .09, 1.60]))
    if c.get('face'): reshape_face(head, hn, c['face'][0], c['face'][1], [hair], bn.startswith('F'))
    if hn != bn:      # neck skin stays under the collar
        nk = head.co[:, 2] < 1.478; q, n, _ = near(body.bvh(), head.co); sd = ((head.co - q) * n).sum(1); m = nk & (sd > -.005) & (head.co[:, 2] < 1.462); head.co = np.where(m[:, None], q - n * .006, head.co)
    if bn == F06: slim_legs(body)
    under = body
    if c.get('vest'): v = waistcoat(body); sink(body, v); out.append(v); under = join(body, v)
    hat = None
    if c.get('hat') == 'cap': hat = cap(1.05 if name == 'boy' else 1.0)
    if c.get('hat') == 'pakol': hat = pakol()
    if c.get('hat') == 'pakol' and hn == M15:      # this head is open under its own cap: close it with a lining
        E = np.radians(np.linspace(-12, 40, 7)); T = np.linspace(0, 2 * np.pi, 28, endpoint=False); L = np.zeros((7, 28, 3))
        for i, e in enumerate(E):
            for j, t in enumerate(T): d = np.array([np.sin(t) * np.cos(e), np.cos(t) * np.cos(e), np.sin(e)]); L[i, j] = C + d * (skull_r(d) + .002 - .012 * np.clip(.35 - np.cos(t), 0, 1))
        lining = flip_out(grid(L, (3, 1), 'hat', True), C)
    if c.get('hat') == 'turban': hat = turban()
    if c.get('hat') == 'woolcap': hat = woolcap()
    if hat is not None:
        if not (hn == M15 and c['hat'] == 'cap'): hair = tuck(head, hat, hair)
        if c['hat'] == 'turban': hat = join(hat, turban_tail(join(under, head)))
        if c['hat'] == 'pakol' and hn == M15: hat = join(hat, lining)
        hat.wt = np.zeros((len(hat.co), len(BONES))); hat.wt[:, BI['Bip01_Head']] = 1; out.append(hat)
        if c['hat'] == 'turban': low = np.clip((1.60 - hat.co[:, 2]) / .14, 0, 1); hat.wt[:, BI['Bip01_Head']] -= low; hat.wt[:, BI['Bip01_Neck']] += low
    TORSO = ('Head', 'Neck', 'Spine2', 'Spine1', 'Spine', 'Pelvis', 'Clavicle', 'UpperArm')
    if c.get('mask'):
        f = facecloth(head, body); f.wt = transfer(f.co, head, ('Head', 'Neck', 'Spine2')); out.append(f)
        w = cowl(under, False); w.mat = 'mask'; w.wt = transfer(w.co, under, TORSO); w.wt = w.smooth(3, .5, X=w.wt); out.append(w)
        inside = (head.co[:, 2] < 1.575) & (head.co[:, 1] < .02) & (head.co[:, 2] > 1.47); ctr = np.array([0, -.012, 0]); d = head.co - ctr; d[:, 2] = 0; head.co = np.where(inside[:, None], head.co - nrm(d) * .004, head.co)
    if c.get('cowl'): w = cowl(under); w.wt = transfer(w.co, under, TORSO); w.wt = w.smooth(3, .5, X=w.wt); out.append(w)
    if c.get('shawl'):
        w = shawl(under)
        if c.get('vest'): sink(v, w, .012)
        w.wt = transfer(w.co, under, TORSO); w.wt = w.smooth(4, .5, X=w.wt); out.append(w)
    if c.get('ring'):
        bp = np.load(f'{W}/uv/{M15}.npz'); bi = list(map(str, bp['bones'])); a, b = (bp['bp'][bi.index(k)] for k in ('Bip01_R_Finger3', 'Bip01_R_Finger31')); ax = nrm(b - a); o = a + (b - a) * .55; r = np.linalg.norm(body.co - o, axis=1).min() + .0022
        u = nrm(np.cross(ax, [0, 0, 1.])); v = np.cross(ax, u); T = np.linspace(0, 2 * np.pi, 14, endpoint=False); S = np.linspace(0, 2 * np.pi, 7); rg = grid(np.array([[o + (u * np.cos(q) + v * np.sin(q)) * (r + .0012 * np.cos(w)) + ax * .0022 * np.sin(w) for q in T] for w in S]), (1, 1), 'ring', loop=True); rg.wt = np.zeros((len(rg.co), len(BONES))); rg.wt[:, BI['Bip01_R_Finger3']] = 1; out.append(rg)
    if name == 'police': e = part(P01, 'equipment', 'equipment'); out.append(e)
    parts = [body, head] + ([hair] if hair is not None and len(hair.tri) else []) + out
    if c.get('head_scale'):      # children: bigger head on the shared skeleton, blended out down the neck
        bp = np.load(f'{W}/uv/{M15}.npz'); J = bp['bp'][list(map(str, bp['bones'])).index('Bip01_Head')]; hb = np.array([BONES.index('Bip01_Head') <= i < BONES.index('Bip01_L_Clavicle') for i in range(len(BONES))])
        for p in parts: w = p.wt[:, hb].sum(1, keepdims=True); p.co = J + (p.co - J) * (1 + (c['head_scale'] - 1) * w)
    return parts


def mats_for(name, parts, lod=False):
    t = f'{W}/tex/{name}'; out = {}
    for k in {p.mat for p in parts}:
        s = 'l' if lod else ''; c = f'{t}/{k}_c{s}.png'; n = None if lod else f'{t}/{k}_n.png'
        if k == 'equipment': c, n = f'{t}/equipment_c{s}.png', None
        if k in ('opacity', 'ring'): n = None
        out[k] = material(f'{name}_{k}', c, n, rough={'ring': .25, 'head': .6, 'equipment': .5, 'opacity': .85}.get(k, .92), orm=f'{t}/head_orm.png' if k == 'head' and not lod else None, alpha=k == 'opacity', two_sided=k in ('opacity', 'cowl', 'shawl', 'mask', 'hat', 'vest', 'body'))
    return out
def to_object(name, parts, arm, mats):
    order = sorted({p.mat for p in parts}, key='body head vest cowl shawl mask hat cap ring equipment opacity'.split().index); co = np.concatenate([p.co for p in parts]); o = 0; T = []; mi = []
    for p in parts: T.append(p.tri + o); o += len(p.co); mi += [order.index(p.mat)] * len(p.tri)
    T = np.concatenate(T); uv = np.concatenate([p.uv for p in parts]).reshape(-1, 2); wt = np.concatenate([p.wt for p in parts]); me = bpy.data.meshes.new(name); me.from_pydata(co.tolist(), [], T.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.ravel())
    me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(T)); [me.materials.append(mats[k]) for k in order]; me.validate(); me.update(); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    idx = np.argsort(-wt, 1)[:, :4]; w4 = np.take_along_axis(wt, idx, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); groups = [ob.vertex_groups.new(name=b) for b in BONES]
    for i in range(len(co)):
        for g, w in zip(idx[i], w4[i]):
            if w > .004: groups[g].add([i], float(w), 'REPLACE')
    bind(ob, arm); return ob
def ntri(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def decimate(ob, target):
    only(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / ntri(ob)); m.use_collapse_triangulate = True
    while ob.modifiers[0] != m: bpy.ops.object.modifier_move_up(modifier='d')
    bpy.ops.object.modifier_apply(modifier='d')
def refine(ob, target):
    """Hero only: subdivide for round silhouettes, then thin back to budget."""
    only(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.tris_convert_to_quads(face_threshold=.7, shape_threshold=.7, uvs=True, materials=True); bpy.ops.object.mode_set(mode='OBJECT')
    m = ob.modifiers.new('s', 'SUBSURF'); m.levels = 1; m.uv_smooth = 'PRESERVE_BOUNDARIES'; m.boundary_smooth = 'PRESERVE_CORNERS'; only(ob)
    while ob.modifiers[0] != m: bpy.ops.object.modifier_move_up(modifier='s')
    bpy.ops.object.modifier_apply(modifier='s'); decimate(ob, target)
def export(ob, arm, path):
    only(arm, ob); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_yup=True, export_apply=False, export_tangents=False, export_image_format='AUTO', export_def_bones=False, export_influence_nb=4)

def hair_cards(head, name, rng=np.random.default_rng(3)):
    """Overlapping strand tufts over the crown, back and sides, so the hair has depth and a broken outline."""
    im = bpy.data.images.load(f'{W}/tex/{name}/head_cl.png'); w, h = im.size; px = np.array(im.pixels[:]).reshape(h, w, -1)[..., :3].mean(-1); bvh = head.bvh(); parts = []; cr = np.array([0, .045, 1.76])
    for el in (82, 68, 54, 41, 29, 17, 5, -7, -18, -28):
        n = max(6, int(round(34 * np.cos(np.radians(el)))))
        for k in range(n):
            az = np.radians(360 * (k + .5 * (el % 2) + rng.uniform(-.25, .25)) / n); e = np.radians(el + rng.uniform(-4, 4)); d = np.array([np.sin(az) * np.cos(e), np.cos(az) * np.cos(e), np.sin(e)])
            if d[1] < (-.15 if el > 30 else .22 if el > 0 else .45): continue      # clear of the forehead, sideburns and ears
            hit = bvh.ray_cast(Vector(C + d * .4), Vector(-d), .4)
            if hit[0] is None: continue
            P, N = np.array(hit[0]), np.array(hit[1]); t = head.uv[hit[2]].mean(0)
            if px[int(np.clip(t[1], 0, .999) * h), int(np.clip(t[0], 0, .999) * w)] > .17: continue      # bare skin or ear
            f = P - cr; f = f / (np.linalg.norm(f) + 1e-6) + np.array([0, .25, -.9]); L = rng.uniform(.046, .066) * (.8 if el < 0 else 1); wd = rng.uniform(.024, .034); lift = rng.uniform(.004, .010); rows = []; turn = rng.uniform(-.35, .35)
            for i in range(4):
                f = f - N * (f @ N); f = nrm(f); sd = np.cross(N, f); g = nrm(f + sd * turn * (i / 3)); q = -.0015 + lift * (i / 3) ** 1.3; ww = wd * (1 - .55 * (i / 3) ** 1.5)
                rows.append([P + N * (q - .0015 * abs(j)) + sd * ww * .5 * j for j in (-1, 0, 1)]); P2 = P + g * L / 3; r = bvh.find_nearest(Vector(P2)); P = np.array(r[0]); M = np.array(r[1]); N = nrm(N * .4 + M * .6) if M @ N > .2 else N
            u0, u1 = (.285, .485) if rng.random() < .5 else (.485, .285); m = .5 * (u0 + u1); A = np.array(rows).reshape(-1, 3); tri, uv = [], []; U = lambda i, j: ((u0, m, u1)[j], 1 - (.195 - .175 * i / 3))
            for i in range(3):
                for j in range(2):
                    q4 = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; I = [a * 3 + b for a, b in q4]; V = [U(*x) for x in q4]; tri += [(I[0], I[1], I[2]), (I[0], I[2], I[3])]; uv += [(V[0], V[1], V[2]), (V[0], V[2], V[3])]
            c = Part(A, tri, uv, None, 'opacity'); nn = np.cross(A[1] - A[0], A[3] - A[0])
            if nn @ (A[0] - C) < 0: c.tri = c.tri[:, ::-1]; c.uv = c.uv[:, ::-1]
            parts.append(c)
    p = join(*parts); p.wt = np.zeros((len(p.co), len(BONES))); p.wt[:, BI['Bip01_Head']] = 1; print('@@ hair cards', len(parts), len(p.tri), flush=True); return p

def build(name):
    s = reset(); src_mesh, arm = load(CAST[name]['body']); bpy.data.objects.remove(src_mesh); parts = assemble(name); mats = mats_for(name, parts); ob = to_object(name, parts, arm, mats); print('@@', name, 'raw', ntri(ob), {p.mat: len(p.tri) for p in parts}, flush=True)
    if name == 'hero':
        hc = hair_cards(next(p for p in parts if p.mat == 'head'), name); refine(ob, 28900 - len(hc.tri)); co = to_object('cards', [hc], arm, mats)
        hp = weld(next(p for p in parts if p.mat == 'head')); hN = hp.normals(); q, _, f = near(hp.bvh(), hc.co); vn = nrm(hN[hp.tri[f]].mean(1) + np.repeat(np.random.default_rng(5).normal(0, .10, (len(hc.co) // 12, 3)), 12, 0)); co.data.normals_split_custom_set_from_vertices(vn.tolist())      # shade like the scalp, not like flat cards
        bpy.ops.object.select_all(action='DESELECT'); co.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.object.join()
    elif ntri(ob) > 11900: decimate(ob, 11900)
    sc = CAST[name].get('scale', 1); arm.scale = (sc,) * 3
    return s, arm, ob, parts, sc

if __name__ == '__main__':
    import json
    for name in os.environ.get('NAMES', ','.join(CAST)).split(','):
        s, arm, ob, parts, sc = build(name); bpy.context.view_layer.update(); z = max((arm.matrix_world @ v.co).z for v in ob.data.vertices); info = dict(triangles=ntri(ob), height=round(z, 3), scale=sc)
        if os.environ.get('EXPORT'):
            os.makedirs(f'{OUT}/glb', exist_ok=True); export(ob, arm, f'{OUT}/glb/{name}.glb')
            if name != 'hero' or True:
                lod_parts = [p.keep(~(islands(p.uv) & (p.uv[:, :, 0].mean(1) < .20))) if p.mat == 'head' else p for p in parts if p.mat not in ('opacity', 'ring')]; lo = to_object(name + '_lod1', lod_parts, arm, mats_for(name, lod_parts, True)); decimate(lo, 2450); info['lod1_triangles'] = ntri(lo); ob.hide_render = True; ob.hide_set(True); export(lo, arm, f'{OUT}/glb/{name}_lod1.glb'); ob.hide_set(False); ob.hide_render = False; lo.hide_render = True
            json.dump(info, open(f'{OUT}/glb/{name}.json', 'w'))
        print('@@', name, info, flush=True)
        if os.environ.get('RENDER'):
            os.makedirs(f'{OUT}/r', exist_ok=True); studio(360, 640, 16)
            with bpy.data.libraries.load(f'{OUT}/anims.blend') as (a, b): b.actions = list(a.actions)
            arm.animation_data_create(); H = .9 * sc
            def pose(n, k): a = bpy.data.actions[n]; arm.animation_data.action = a; arm.animation_data.action_slot = a.slots[0]; s.frame_set(int(k * a.frame_range[1]))
            jobs = [('idle', 0, 0, 'front'), ('idle', 0, 90, 'side'), ('idle', 0, 180, 'back'), ('walk', .25, 40, 'walk'), ('run', .22, 60, 'run'), ('drive', 0, 50, 'drive'), ('sit_ground', 0, 25, 'sit'), ('ride', 0, 55, 'ride')]
            if os.environ.get('RENDER') == '2': jobs += [('sprint', .3, 130, 'sprint'), ('sit_chair', 0, 40, 'chair'), ('crouch_walk', .4, 60, 'crouch'), ('kick', .4, 60, 'kick'), ('punch_r', .4, 40, 'punch'), ('wave', .45, 20, 'wave'), ('talk_a', .4, 20, 'talk'), ('photo', .3, 20, 'photo')]
            for a, k, y, lab in jobs: pose(a, k); shot(f'{OUT}/r/{name}_{lab}.png', yaw=y, target=(0, 0, H), dist=3.5 * max(sc, .85), lens=55)
            pose('idle', 0); s.render.resolution_y = 360; hz = (arm.matrix_world @ arm.pose.bones['Bip01_Head'].matrix).translation.z
            for y in (0, 35, 150): shot(f'{OUT}/r/{name}_z{y}.png', yaw=y, target=(0, -.02, hz + .06 * sc), dist=1.0 * sc, lens=62, height=.02)
