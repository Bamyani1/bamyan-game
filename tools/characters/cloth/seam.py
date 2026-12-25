"""Cloth keeps its shade across a seam. Every piece was shaded for itself, so where two meet the light jumped along a row of teeth. seam.py <open.mjs json> <material> <colour in> <colour out> [x0,y0,x1,y1 ...: spots that came out too light, in 2048ths]"""
import json, sys, numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as G, distance_transform_edt as far, zoom; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
L = next(l for l in json.load(open(sys.argv[1]))['L'] if l['mat'].endswith(sys.argv[2])); im = Image.open(sys.argv[3]); alpha = im.getchannel('A') if im.mode == 'RGBA' else None; im = im.convert('RGB'); n = im.size[0]; a = np.maximum((np.asarray(im).astype(np.float32) / 255) ** 2.2, 1e-3)
P = np.array(L['pos']).reshape(-1, 3); U = np.array(L['uv']).reshape(-1, 2) * n; T = np.array(L['ix']).reshape(-1, 3); _, key = np.unique(np.round(P / 2e-4).astype(int), axis=0, return_inverse=True); key = key.ravel()
_, isle = connected_components(coo_matrix((np.ones(len(T) * 2), (np.r_[T[:, 0], T[:, 1]], np.r_[T[:, 1], T[:, 2]])), (len(P), len(P))), False); im = Image.new('I', (n, n), 0); d = ImageDraw.Draw(im); [d.polygon([tuple(U[v]) for v in t], fill=int(isle[t[0]]) + 1) for t in T]; own = np.asarray(im); gap, (iy, ix) = far(own == 0, return_indices=True); near = own[iy, ix]
for box in sys.argv[5:]:
    x0, y0, x1, y1 = (int(int(v) * n / 2048) for v in box.split(',')); m = 26 * n // 2048; s = (slice(max(0, y0 - m), y1 + m), slice(max(0, x0 - m), min(n, x1 + m))); q = a[s]; yy, xx = np.mgrid[s]; inside = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1); l = q.mean(-1); edge = ~inside & (own[s] > 0); lim = np.percentile(l[edge], 55); bad = G((inside & (l > lim * 1.12)).astype(np.float32), 2.5) > .12
    w = G((~bad & (own[s] > 0)).astype(np.float32), 16) + 1e-4; fill = np.dstack([G(q[..., c] * (~bad & (own[s] > 0)), 16) / w for c in range(3)]); k = np.clip(G(bad.astype(np.float32), 3) * 1.6, 0, 1)[..., None]; a[s] = q + (fill - q) * k
E = {}
for t in T:
    mid = U[t].mean(0)
    for i in range(3):
        p, q = t[i], t[(i + 1) % 3]; p, q = (p, q) if key[p] < key[q] else (q, p); E.setdefault((key[p], key[q]), []).append((U[p], U[q], mid, isle[p]))
pairs = []
for e in E.values():
    if len(e) != 2 or np.abs(e[0][0] - e[1][0]).max() + np.abs(e[0][1] - e[1][1]).max() < 1.5: continue
    k = max(2, int(max(np.linalg.norm(x[1] - x[0]) for x in e) / 1.5)); u = (np.arange(k) + .5)[:, None] / k; pairs.append([(x[0] + (x[1] - x[0]) * u, x[2], x[3] + 1) for x in e])
print(len(pairs), 'seam edges'); at = lambda q: tuple(np.clip(np.round(q).astype(int), 0, n - 1).T[::-1])
for turn in range(3):
    soft = np.log(np.dstack([G(a[..., c], 1.5) for c in range(3)])); H = n // 2; wt = np.zeros((H, H), np.float32); need = np.zeros((H, H, 3), np.float32)
    for x, y in pairs:
        c = []
        for line, mid, _ in (x, y): v = mid - line; c.append(soft[at(line + v / np.maximum(1, np.linalg.norm(v, axis=1, keepdims=True)) * np.minimum(4, np.linalg.norm(v, axis=1, keepdims=True)))])
        g = np.clip((c[1] - c[0]) / 2, -.7, .7); v = c[1] - c[0]; ok = (np.abs(v).max(1) < 1.6) & (np.abs(v[:, 0] - v[:, 2]) < .3)  # cloth and skin do not mix
        for (line, _, _), s in ((x, 1), (y, -1)): i = tuple(v // 2 for v in at(line)); np.add.at(wt, i, ok.astype(np.float32)); [np.add.at(need[..., c], i, g[:, c] * s * ok) for c in range(3)]
    half = near[::2, ::2]; full = np.zeros((H, H, 3), np.float32)
    for k in np.unique(half[wt > 0]):
        me = half == k; ys, xs = np.where(me); s = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1)); w = wt[s] * me[s]
        if not w.any(): continue
        dist = far(w == 0); wide = 3 * n / 1024, 10 * n / 1024; F = []
        for r in wide: W = G(w, r) + 1e-6; F.append(np.dstack([G(need[s][..., c] * me[s], r) / W for c in range(3)]))
        h = np.clip(dist / (7 * n / 1024), 0, 1)[..., None]; f = (F[0] * (1 - h) + F[1] * h) * np.exp(-(dist / (17 * n / 1024)) ** 2)[..., None]; full[s] += f * me[s][..., None]
    a *= np.exp(np.dstack([zoom(full[..., c], 2, order=1, grid_mode=True, mode='nearest') for c in range(3)]))
    print('jump', round(float(np.abs(need[wt > 0] / wt[wt > 0][:, None]).mean()), 3))
out = Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)); alpha and out.putalpha(alpha); out.save(sys.argv[4], quality=90, method=6)
