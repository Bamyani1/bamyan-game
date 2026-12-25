"""felt caps and wool shawls that were one flat colour: fibres, yarn and the shade between the rolls of the cap: wool.py <opened.json> <hat|shawl> <colour in> <colour out> [normals out]"""
import sys, json, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G, gaussian_filter1d as G1
D = json.load(open(sys.argv[1])); part = sys.argv[2]; S = 512; rng = np.random.default_rng(5); W = dict(mode='wrap'); unit = lambda a: (a - a.mean()) / a.std(); mesh = lambda p: next(l for l in D['L'] if l['mat'].endswith(p))
def strokes(n, long, bend):  # short fibres that lie across each other
    o = np.zeros((S, S)); p = rng.random((n, 2)) * S; a = rng.random(n) * np.pi * 2; c = rng.normal(0, bend, n); v = rng.choice([-1, 1], n) * rng.random(n)
    for _ in range(long): np.add.at(o, (p[:, 1].astype(int) % S, p[:, 0].astype(int) % S), v); p += np.c_[np.cos(a), np.sin(a)]; a += c
    return unit(G(o, .7, **W))
def shade(L, near=.05):  # how open each height of the cap is; the picture goes round three times, so only the height counts
    P = np.concatenate([np.array(m['pos']).reshape(-1, 3)[np.array(m['ix']).reshape(-1, 3)] for m in (L, mesh('_head'))]); a, e, f = P[:, 0], P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; T = np.array(L['ix']).reshape(-1, 3); V, N, U = (np.array(L[k]).reshape(-1, n) for k, n in (('pos', 3), ('nor', 3), ('uv', 2)))
    t = rng.integers(0, len(T), 900); g = rng.dirichlet([1, 1, 1], 900)[..., None]; p, n = (V[T[t]] * g).sum(1), (N[T[t]] * g).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True); h = (U[T[t]] * g).sum(1)[:, 1]; occ = np.zeros(900)
    for _ in range(40):
        d = rng.normal(size=(900, 3)); d = n + d / np.linalg.norm(d, axis=1, keepdims=True); d /= np.linalg.norm(d, axis=1, keepdims=True); q = np.cross(d[:, None], f[None]); det = (e * q).sum(-1); s = (p + n * .0015)[:, None] - a; i = 1 / np.where(abs(det) < 1e-12, 1e-12, det); u = (s * q).sum(-1) * i; r = np.cross(s, e[None]); v = (d[:, None] * r).sum(-1) * i; z = (f * r).sum(-1) * i; occ += ((u > 0) & (v > 0) & (u + v < 1) & (z > 0) & (z < near)).any(1) / 40
    y = (np.arange(S) + .5) / S; w = np.exp(-((y[:, None] - h) / .012) ** 2); return 1 - (w * occ).sum(1) / (w.sum(1) + 1e-6)
c = np.asarray(Image.open(sys.argv[3]).convert('RGB').resize((S, S))).astype(float) / 255; fib = strokes(34000, 9, .1); soft = unit(G(rng.normal(size=(S, S)), 9, **W))
if part == 'hat': k = shade(mesh('_hat')); print('shade', k.min().round(2), k.max().round(2)); m = (1 + .06 * fib + .035 * soft) * np.clip(.42 + .62 * k / k.max(), 0, 1.04)[:, None]; h = fib * .5 + soft * 1.6
else:
    warp = unit(G1(rng.normal(size=(S, S)), 26, 0, **W) - G1(G1(rng.normal(size=(S, S)), 26, 0, **W), 6, 1, **W)); weft = unit(G1(rng.normal(size=(S, S)), 20, 1, **W)); y, x = np.mgrid[:S, :S]; twill = np.sin((x + y) * np.pi / 2.0)
    m = 1 + .05 * warp + .045 * weft + .03 * fib + .02 * soft + .02 * twill; h = .5 * warp + .45 * weft + .25 * fib + soft
Image.fromarray((np.clip(c * m[..., None], 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[4], quality=80, method=6)
if len(sys.argv) > 5: gx, gy = [np.roll(h, -1, a) - np.roll(h, 1, a) for a in (1, 0)]; n = np.dstack([-gx * .16, gy * .16, np.ones((S, S))]); n /= np.linalg.norm(n, axis=2, keepdims=True); Image.fromarray(((n * .5 + .5) * 255 + .5).astype(np.uint8)).save(sys.argv[5], quality=82, method=6)
