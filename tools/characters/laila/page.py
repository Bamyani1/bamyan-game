"""Laila as she stands for the test page of look.mjs: page.py <body.npz> <dress.pkl> <face3.npz> <out folder> [pose] ; writes her.json and her.bin, without the head."""
import json, os, pickle, sys, zlib
import bpy  # noqa: F401
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'jan')]
import numpy as np
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
import head, pose as poses_, wear
body, dress, face, out = sys.argv[1:5]; name = sys.argv[5] if len(sys.argv) > 5 else 'stand'; T = poses_.own(body, name); suit = wear.Suit(body); D = pickle.load(open(dress, 'rb')); SCALE = .97
D['skin'] = dict(hand=[head.Head(suit, body, face).skin(0)[1]]); KEY = {('boots', 'leather'): 'bootleather', ('boots', 'dark'): 'bootpad', ('trousers', 'cotton'): 'trousers', ('gear', 'dark'): 'soft', ('gear', 'plastic'): 'case', ('sweater', 'jersey'): 'sweater'}; G = {}
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); gl = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]] * 1.
for part, d in D.items():
    for m, L in d.items():
        if m == 'flat': continue
        for x in L:
            q = wear.Piece(x.name, wear.bend(x.points, x.weights, T), x.faces, x.weights, x.names); n = q.normals()
            f = np.concatenate([np.asarray(g) for g in x.faces]); w = np.zeros((len(f), 2)) if x.uv is None else np.concatenate(x.uv); size = np.array([len(g) for g in x.faces]); start = np.r_[0, np.cumsum(size)[:-1]]
            _, first, inv = np.unique(np.c_[f, np.round(w * 8192)].astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); t = np.concatenate([np.c_[start[size > j + 1], start[size > j + 1] + j, start[size > j + 1] + j + 1] for j in range(1, size.max() - 1)]); src = f[first]
            G.setdefault('hood' if x.name == 'hood' else KEY.get((part, m), m), []).append((q.points[src], n[src], w[first], inv[t]))
P = np.concatenate([a[0][a[3]] for L in G.values() for a in L]); S = rtcore_scene.EmbreeScene(); TriangleMesh(S, P.astype(np.float32)); far = unit(np.random.default_rng(1).normal(size=(40, 3)))
def shade(p, n):
    got, all_ = np.zeros(len(p)), np.zeros(len(p)); n = unit(n)
    for d in far:
        v = np.where((n @ d)[:, None] > 0, d, -d); c = (n * v).sum(1); r = S.run((p + n * .0015).astype(np.float32), v.astype(np.float32), np.full(len(p), .3, np.float32), output=1)['tfar']; got += c * np.where(c < .08, 0, np.minimum(1, np.where(r < .3, r / .3, 1)) ** .7); all_ += c * (c >= .08)
    return got / np.maximum(all_, 1e-6)
top, blob = {}, b''
for key, L in G.items():
    at = np.cumsum([0] + [len(a[0]) for a in L]); p, n, uv = (np.concatenate([a[i] for a in L]) for i in range(3)); R = dict(position=gl(p) * SCALE, normal=gl(n), uv=uv, color=np.ones((len(p), 3)), ao=shade(p, n), index=np.concatenate([a[3] + k for a, k in zip(L, at)])); top[key] = {}
    for a, v in R.items(): v = np.asarray(v).ravel().astype('<u4' if a == 'index' else '<f4'); top[key][a] = [len(blob), v.size]; blob += v.tobytes()
os.makedirs(out, exist_ok=True); json.dump(top, open(f'{out}/her_{name}.json', 'w')); open(f'{out}/her_{name}.bin', 'wb').write(blob); print({k: v['index'][1] // 3 for k, v in top.items()}, len(blob) >> 20, 'MB')
