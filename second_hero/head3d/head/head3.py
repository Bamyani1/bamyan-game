"""Sketch of her head: her own face on the free body, her skin, brows, and a free hair style fitted by its .mhclo. head2.py <hair> <out folder>"""
import bpy, sys, os, glob, json, gzip
sys.path[:0] = ['/tmp/w/janpy', '/tmp/w/h3', '/tmp/w/h3/head']; import linesher; sys.dont_write_bytecode = True
import numpy as np, cv2
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import head, wear, poses, teeth
from scipy.ndimage import gaussian_filter
which, W, dst = sys.argv[1:4]
P = '/mnt/project-files/sangar/part1/sewing/scratch/pose_'; N, B, Q = poses.load(P + 'stand.npz', P + 'aim.npz', '/mnt/project-files/characters/base/hard_poses/hard_poses.npz'); T = Q['stand']
suit = wear.Suit(f'{W}/body.npz'); h = head.Head(suit, f'{W}/body.npz', f'{W}/face3.npz'); rng = np.random.default_rng(5)
G = {}
def add(key, x, uv=None, col=None, normal=None):
    p = wear.bend(x.points, x.weights, T); q = wear.Piece(x.name, p, x.faces, x.weights, x.names); n = normal if normal is not None else q.normals()
    G.setdefault(key, []).append((p, np.asarray(n), x.faces, uv if uv is not None else (x.uv or [np.zeros((len(f), 2)) for f in x.faces]), col))
skin = h.skin(1)[0]
def rims(x):
    """The edge of the nostrils as a smooth ring; the finer mesh leaves it jagged."""
    import lines, skin as paint; H = paint.Head(f'{W}/body.npz', f'{W}/face3.npz', 64); R = np.array(lines.RIM); tw = lines.twins(H.raw, H.quads); c = np.array(lines.nostril(H.quads)[0]); c = np.setdiff1d(np.r_[c, tw[c]], np.r_[R, tw[R]])
    m = np.zeros((8192, 8192), np.uint8); cv2.fillPoly(m, [np.round(H.uv[i] * 8192).astype(np.int32) for i in np.where(np.isin(H.quads, c).any(1))[0]], 1); cave = np.array([m[tuple((np.asarray(u).mean(0) * 8192).astype(int)[::-1].clip(0, 8191))] for u in x.uv], bool)
    p = x.points; side = {}
    for i, f in enumerate(x.faces):
        for a, b in zip(f, [*f[1:], f[0]]): side.setdefault((min(a, b), max(a, b)), []).append(cave[i])
    ring = np.array([k for k, v in side.items() if len(v) == 2 and v[0] != v[1]]); E = np.array(list(side)); on = np.unique(ring); print('nostril faces', int(cave.sum()), 'ring points', len(on))
    def mean(E, q): s, n = np.zeros_like(q), np.zeros(len(q)); [np.add.at(s, E[:, i], q[E[:, 1 - i]]) or np.add.at(n, E[:, i], 1) for i in (0, 1)]; return s / np.maximum(n, 1)[:, None]
    q = p.copy()
    for _ in range(12):
        for k in (.55, -.50): q[on] += k * (mean(ring, q) - q)[on]
    out = np.unique(np.concatenate([f for f, c in zip(x.faces, cave) if not c and np.isin(f, on).any()])); out = np.setdiff1d(out, on); far = np.unique(np.concatenate([f for f, c in zip(x.faces, cave) if not c and np.isin(f, out).any()])); far = np.setdiff1d(far, on); both = np.union1d(out, far)
    for _ in range(4): q[both] += .4 * (mean(E, q) - q)[both]
    print('rings moved mm', (np.linalg.norm(q - p, axis=1).max() * 1000).round(2)); x.points = q
rims(skin)
def ears(x):
    """New ears, traced from the side view (earpiece.py), in place of those of the free body."""
    import earpiece, lines, skin as paint; from rounder import rounder; H = paint.Head(f'{W}/body.npz', f'{W}/face3.npz', 64); r = rounder(H); used = np.zeros(len(r), bool); used[np.unique(H.quads)] = True; out = []
    for sg in (-1, 1):
        p, f, uv, n, _, base = earpiece.make(r, used, sg); flat = earpiece.press(x, sg, base); e = wear.Piece('skin', p, f, np.broadcast_to(h.rigid, (len(p), len(h.rigid))).copy(), h.names); e.uv = [np.asarray(q) for q in uv]; out.append((e, n)); print('ear', sg, 'faces', len(f), 'points laid flat', flat, 'x', np.abs(p[:, 0]).min().round(4), np.abs(p[:, 0]).max().round(4))
    return out
EARS = ears(skin)
import mass, skin as paint, eye3, eyeskin, lash, eyeblink, pickle; from rounder import rounder
HH = paint.Head(f'{W}/body.npz', f'{W}/face3.npz', 64); skin, EY = eyeskin.put(skin, HH, rounder(HH), mass.cam); pickle.dump(EY, open(f"{W}/{os.environ.get('EYES_PKL', 'eyes.pkl')}", 'wb')); lash.picture(f"{os.environ.get('TEX', dst + '/tex')}/lash.png")
BLINK = float(os.environ.get('BLINK', 0)); ga, gb = np.radians([float(v) for v in os.environ.get('GAZE', '0,0').split(',')])   # for tests: eyes shut by 0 to 1, look to her left and up by degrees
for k_, r_ in EY.items():
    e_ = r_['eye']; lids_ = eyeblink.Lids(e_, r_); s_ = np.sin(ga) * e_.s; turn_ = np.array([[1, 0, 0], [0, np.cos(gb), -np.sin(gb)], [0, np.sin(gb), np.cos(gb)]]) @ np.array([[np.cos(ga), s_, 0], [-s_, np.cos(ga), 0], [0, 0, 1]])
    q_, f_, a_ = eye3.globe(1); c_ = eye3.shade(e_, r_, q_); right = k_ == 'R'; f_ = [g[::-1] for g in f_] if right else f_; a_ = np.c_[q_[:, 0] * e_.s, q_[:, 2]] / eye3.R
    o_ = head.solid('eye', (e_.back(q_ @ turn_.T) / 1000, f_, a_), h.ball[k_][2], h.names); o_.colour = c_; add('eye', o_, col=c_, normal=np.stack([g for g in (lambda n: [n[:, 0] * e_.s, -n[:, 1], n[:, 2]])(eye3.out(q_) @ turn_.T)], 1))
    l_, f_, u_, b_ = lash.sheets(e_, r_); l_ = eyeblink.shut(l_, *lids_.lash(l_, b_), BLINK); add('lash', head.solid('lash', (e_.back(l_) / 1000, f_, u_), h.rigid, h.names)); skin.points = np.array(skin.points); skin.points[r_['idx']] = e_.back(eyeblink.shut(r_['points'], *lids_.patch(), BLINK)) / 1000
import photocam; EYE = [head.solid('eye', (q, [[0, 1, 2]], q[:, :2]), h.rigid, h.names) for q in [skin.points[::97]]][0]; photocam.save('/tmp/w/h3/photo_cam.json', EYE.points, wear.bend(EYE.points, EYE.weights, T), .97); photocam.views('/tmp/w/h3', EYE.points, wear.bend(EYE.points, EYE.weights, T), .97)
import hair2; LL = np.load(f'{W}/hairline.npy'); hair2.LINE = LL; import hair3
L = hair3.make(which, h)
for x in L:
    c = np.asarray(x.colour) * 2 - 1; q = wear.bend(x.points, x.weights, T); R = np.linalg.lstsq(x.points[:200] - x.points[:200].mean(0), q[:200] - q[:200].mean(0), rcond=None)[0]; f_ = c @ R; f_ = np.c_[f_[:, 0], f_[:, 2], -f_[:, 1]] * .5 + .5; key = x.name if x.name in ('mass', 'braid') else 'hair'; add(key, x, col=f_, normal=x.normal @ R); G[key][-1] += (x.shade,)
    if key == 'mass': np.savez('/tmp/w/h3/page_move.npz', M=np.linalg.lstsq(np.c_[x.points, np.ones(len(x.points))], q, rcond=None)[0])
p = np.concatenate([x.points for x in L]); tri = sum(len(x.faces) * 2 for x in L)
add('skin', skin)
for e, n in EARS: add('skin', e, normal=n)
gl = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]]
V, K, k = [], [], 0
for key, L in G.items():
    if key in ('mass', 'hair', 'braid', 'lash'): continue   # the photo has the shadow under the hair already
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
top, blob = {}, b''; Kh = np.array([.97, .97, .97]); Kb = np.array([.90, .97, .95])
for key, L in G.items():
    R = dict(position=[], normal=[], uv=[], color=[], ao=[], index=[]); k = 0
    for q, n, f, uv, c, *sh in L:
        a = np.maximum(ao(q, n), skin.light if len(q) == len(skin.light) else 0) if key == 'skin' else sh[0] if sh else np.full(len(q), .85); fl = np.concatenate([np.array(g) for g in f]); w = np.concatenate([np.asarray(t) for t in uv]); kk = np.c_[fl, np.round(w * 8192)].astype(np.int64)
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
