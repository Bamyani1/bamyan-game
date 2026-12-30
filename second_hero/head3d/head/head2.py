"""Sketch of her head: her own face on the free body, her skin, brows, and a free hair style fitted by its .mhclo. head2.py <hair> <out folder>"""
import bpy, sys, os, glob, json, gzip
sys.path[:0] = ['/home/user/bamyan-game/tools/characters/jan', '/tmp/w/sc2']; sys.dont_write_bytecode = True
import numpy as np, cv2
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import head, wear, poses, teeth
from scipy.ndimage import gaussian_filter
which, dst = sys.argv[1], sys.argv[2]
head.layout = lambda uv: lambda corner, mid: (corner, None)
P = '/mnt/project-files/sangar/part1/sewing/scratch/pose_'; N, B, Q = poses.load(P + 'stand.npz', P + 'aim.npz', '/mnt/project-files/characters/base/hard_poses/hard_poses.npz'); T = Q['stand']
W = '/tmp/w/her/work'; BODY = os.environ.get('BODY', f'{W}/body.npz'); suit = wear.Suit(BODY); h = head.Head(suit, BODY, f'{W}/face3.npz'); rng = np.random.default_rng(5)
G = {}
def add(key, x, uv=None, col=None, normal=None):
    p = wear.bend(x.points, x.weights, T); q = wear.Piece(x.name, p, x.faces, x.weights, x.names); n = normal if normal is not None else q.normals()
    G.setdefault(key, []).append((p, np.asarray(n), x.faces, uv if uv is not None else (x.uv or [np.zeros((len(f), 2)) for f in x.faces]), col))
skin = h.skin(1)[0]; skin.uv = [np.c_[u[:, 0], 1 - u[:, 1]] for u in skin.uv]
for e in h.eyes(1): add('eye', e, col=e.colour)
for l in h.lashes(np.random.default_rng(3), 120): add('brow', l)
# brows: short hairs laid on the skin along two arcs above the eyes
tree = BVHTree.FromPolygons(skin.points.tolist(), skin.faces)
for S, (c, r, _) in h.ball.items():
    s = 1 if S == 'L' else -1; n = 950; t = rng.beta(1.15, 1.25, n); u = rng.normal(0, 1, n).clip(-1.6, 1.6)
    x = c[0] + s * (-.0165 + .0425 * t); arch = .0140 + float(os.environ.get('SLOPE', '.0044')) * t + float(os.environ.get('ARCH', '.0040')) * np.sin(np.pi * np.clip(t * .8, 0, 1) ** 1.15) - .0050 * t ** 3; wide = float(os.environ.get('BROW', '.0035')) * np.interp(t, [0, .15, .55, 1], [.8, 1.05, .85, .25])
    z = c[2] + arch + u * wide * .62; root = []; nor = []
    for a, b in zip(x, z): hit = tree.ray_cast(Vector((a, -.4, b)), Vector((0, 1, 0))); root.append(hit[0]); nor.append(hit[1])
    root, nor = np.array(root), np.array(nor); nor[nor[:, 1] > 0] *= -1
    way = np.c_[s * np.interp(t, [0, .2, 1], [.35, .8, 1.0]), np.zeros(n), np.interp(t, [0, .2, .6, 1], [1.0, .55, .1, -.45]) - .16 * u]; way -= nor * (way * nor).sum(1, keepdims=True) * .93; way /= np.linalg.norm(way, axis=1, keepdims=True)
    add('brow', wear.solid('brow', head.hairs(root + nor * .0002, way, rng.uniform(.0050, .0085, n) * np.interp(t, [0, .15, 1], [.8, 1, .75]), .000085, -nor * .10, steps=4), h.rigid, h.names))
import hair2
L = hair2.make(which, h)
for x in L:
    c = np.asarray(x.colour) * 2 - 1; q = wear.bend(x.points, x.weights, T); R = np.linalg.lstsq(x.points[:200] - x.points[:200].mean(0), q[:200] - q[:200].mean(0), rcond=None)[0]; f_ = c @ R; f_ = np.c_[f_[:, 0], f_[:, 2], -f_[:, 1]] * .5 + .5; add('hair', x, col=f_, normal=x.normal @ R); G['hair'][-1] += (x.shade,)
p = np.concatenate([x.points for x in L]); tri = sum(len(x.faces) * 2 for x in L)
# under the hair the scalp is coloured dark: how near is each skin point to the hair
a_ = hair2.over(skin.points); dark = np.clip(a_ / 7, 0, 1) * np.clip((skin.points[:, 2] - 1.555) / .02, 0, 1); an = np.abs(np.degrees(hair2.polar(skin.points)[0])); ear = (an > 74) & (an < 114) & (hair2.polar(skin.points)[1] < np.radians(4)); dark[ear] = 0
tone = 1 - dark[:, None] * np.array([.955, .965, .97])
add('skin', skin, col=tone)
gl = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]]
V, K, k = [], [], 0
for L in G.values():
    for q, n, f, uv, c, *_ in L: V.append(q); K += [[i + k for i in g] for g in f]; k += len(q)
tree = BVHTree.FromPolygons(np.concatenate(V).tolist(), K); u = np.random.default_rng(1).normal(size=(20, 3)); u /= np.linalg.norm(u, axis=1, keepdims=True)
def ao(p, n):
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); out = np.zeros(len(p))
    for i in range(len(p)):
        o = Vector(p[i] + n[i] * .0015); s = w = 0
        for d in u:
            c = float(d @ n[i]); d = -d if c < 0 else d; c = abs(c)
            if c < .1: continue
            w += c; r = tree.ray_cast(o, Vector(d), .2)[3]; s += c * (1 if r is None else min(1, (r / .2) ** .7))
        out[i] = s / max(w, 1e-6)
    return out
top, blob = {}, b''; Kh = np.array([.955, .97, .955]); Kb = np.array([.90, .97, .95])
for key, L in G.items():
    R = dict(position=[], normal=[], uv=[], color=[], ao=[], index=[]); k = 0
    for q, n, f, uv, c, *sh in L:
        a = ao(q, n) if key == 'skin' else sh[0] if sh else np.full(len(q), .85); fl = np.concatenate([np.array(g) for g in f]); w = np.concatenate([np.asarray(t) for t in uv]); kk = np.c_[fl, np.round(w * 8192)].astype(np.int64)
        un, first, inv = np.unique(kk, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); src = fl[first]; g = gl(q[src]); m = np.clip((g[:, 1:2] - 1.45) / .06, 0, 1); g = g * (Kb * (1 - m) + Kh * m)
        R['position'].append(g); R['normal'].append(gl(n[src])); R['uv'].append(w[first]); R['color'].append((c if c is not None else np.ones((len(q), 3)))[src]); R['ao'].append(a[src]); at = 0
        for t in f:
            for j in range(1, len(t) - 1): R['index'].append([k + inv[at], k + inv[at + j], k + inv[at + j + 1]])
            at += len(t)
        k += len(src)
    top[key] = {}
    for a, v in R.items():
        v = np.array(v).ravel().astype('<u4') if a == 'index' else np.concatenate(v).astype('<f4'); top[key][a] = [len(blob), v.size]; blob += v.tobytes()
json.dump(top, open(f'{dst}/{os.environ.get('NAME', 'head_' + which)}.json', 'w')); open(f'{dst}/{os.environ.get('NAME', 'head_' + which)}.bin', 'wb').write(blob); print(which, tri, {a: v['index'][1] // 3 for a, v in top.items()}, 'hair', p.min(0).round(3), p.max(0).round(3))
