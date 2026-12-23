# Poplars as they stand in the valley: planted blocks and tight belts along plot edges, few loose ones in open fields.
# Where: next to the trees build_world.py put on dark satellite pixels. Runs once, stops if already done.
# uv run --with pillow --with numpy --with scipy python -I tools/geo/tree_belts.py <public/data> [dry]
import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, map_coordinates
P = sys.argv[1]; J = json.load(open(P + "/world.json"))
if J.get("belts"): sys.exit("belts already planted")
R = np.random.default_rng(11); T = np.fromfile(P + "/trees.bin", "<f4").reshape(-1, 6)
A = np.asarray(Image.open(P + "/splat_a.png").convert("RGB")); B = np.asarray(Image.open(P + "/splat_b.png").convert("RGB")).copy(); N = A.shape[0]; C = 4096 / (N - 1)
F, E, crop = A[..., 0] / 255., B[..., 1] / 255. * 6, np.round(B[..., 0] / 40.).astype(int)
px = lambda x, z: np.array([(np.asarray(z) + 2048) / C, (np.asarray(x) + 2048) / C]); at = lambda M, x, z, o=1: map_coordinates(M, px(x, z), order=o, mode="nearest")
def soft(size, seed): g = np.random.default_rng(seed).normal(size=(int(4096 / size) + 4,) * 2); v = np.arange(N) * C / size + 1; return map_coordinates(g, np.meshgrid(v, v, indexing="ij"), order=3)
# trees per 100 m2 around, without the rows along roads and water
road, wet = gaussian_filter(A[..., 1] / 255., 2), gaussian_filter(A[..., 2] / 255., 2); loose = (T[:, 3] < 2) & (at(road, T[:, 0], T[:, 2]) < .06) & (at(wet, T[:, 0], T[:, 2]) < .06)
cnt = np.zeros((N, N)); i = np.round(px(T[loose, 0], T[loose, 2])).astype(int); np.add.at(cnt, (i[0], i[1]), 1); dens = gaussian_filter(cnt, 11) / C**2 * 100
# 1. whole plots as plantations, the ones among the most trees
lab, n = label((E > 1.1) & (F > .6)); size = np.bincount(lab.ravel(), minlength=n + 1); mean = np.bincount(lab.ravel(), dens.ravel(), n + 1) / np.maximum(size, 1); mean[0] = 0; ok = (size * C * C > 350) & (size * C * C < 2600); score = mean * ok * R.uniform(.75, 1.25, n + 1)
wood = np.zeros(n + 1, bool); wood[np.argsort(-score)[:95]] = True; wood &= score > 0; W = wood[lab]; print("plots", n, "plantations", int(wood.sum()), "area ha", round(float(W.sum() * C * C / 1e4), 1))
new = []
zz, xx = np.nonzero(W)
for k in np.nonzero(wood)[0]:
    s = lab[zz, xx] == k; x, z = xx[s] * C - 2048, zz[s] * C - 2048; c = np.array([x.mean(), z.mean()]); d = np.c_[x, z] - c; w, v = np.linalg.eigh(d.T @ d); ax, bx = v[:, 1], v[:, 0]; L = np.abs(d @ ax).max(), np.abs(d @ bx).max()
    a, b = np.meshgrid(np.arange(-L[0], L[0], 3.4), np.arange(-L[1], L[1], 3.9)); q = c + a.ravel()[:, None] * ax + b.ravel()[:, None] * bx + R.normal(0, .28, (a.size, 2)); q = q[(at(lab, q[:, 0], q[:, 1], 0) == k) & (R.random(len(q)) > .07)]; new.append(np.c_[q, np.full(len(q), R.uniform(.8, 1.05))])
nw = sum(map(len, new))
# 2. belts on plot edges: long stretches chosen by a slow noise, more of them where trees were seen
pick = soft(75, 3) + 1.1 * np.clip(dens / np.percentile(dens[F > .6], 85), 0, 1.6); lim = np.percentile(pick[F > .6], 80); q = R.uniform(-2040, 2040, (5_000_000, 2)); e = at(E, q[:, 0], q[:, 1]); q = q[(e < 1.0) & (at(F, q[:, 0], q[:, 1]) > .55) & (at(pick, q[:, 0], q[:, 1]) > lim)]
grid = {}; keep = []; D = 2.5
for a, (x, z) in enumerate(q):
    i, k = int(x // D), int(z // D)
    if all((x - u)**2 + (z - v)**2 >= D * D for di in (-1, 0, 1) for dk in (-1, 0, 1) for u, v in grid.get((i + di, k + dk), ())): grid.setdefault((i, k), []).append((x, z)); keep.append(a)
q = q[keep]; new.append(np.c_[q, R.uniform(.72, 1.1, len(q))]); new = np.concatenate(new)
# 3. loose poplars leave the open plots, and all make room for the new rows
from scipy.spatial import cKDTree
o = T[:, [0, 2]]; mid = (T[:, 3] == 0) & loose & (at(E, o[:, 0], o[:, 1]) > 1.6) & (at(F, o[:, 0], o[:, 1]) > .6); go = (mid & (R.random(len(T)) < .72)) | (cKDTree(new[:, :2]).query(o)[0] < 2.0)
# not on houses
H = [np.array(b["p"]).reshape(-1, 2) for b in json.load(open(P + "/buildings.json"))]; pts = np.concatenate([np.concatenate([p + (np.roll(p, -1, 0) - p) * t for t in (0, .25, .5, .75)]) for p in H]); far = cKDTree(pts).query(new[:, :2])[0] > 3.5; ey = cKDTree(np.array([p.mean(0) for p in H])).query(new[:, :2])[0] > 5; new = new[far & ey]
print("plantation trees", nw, "belt trees", len(q), "after houses", len(new), "| loose removed", int(go.sum()), "of", len(T), "| total", len(T) - int(go.sum()) + len(new))
if len(sys.argv) > 2: np.save(sys.argv[2], np.concatenate([np.c_[T[~go][:, [0, 2]], np.zeros((~go).sum())], np.c_[new[:, :2], np.ones(len(new))]])); sys.exit("dry run, nothing written")
B[..., 0] = np.where(gaussian_filter(W * 1., 1) > .3, 200, B[..., 0])  # grass under the plantations, like orchards
out = np.concatenate([T[~go], np.c_[new[:, 0], np.zeros(len(new)), new[:, 1], np.zeros(len(new)), new[:, 2], R.uniform(0, 6.283, len(new))]]); out.astype("<f4").tofile(P + "/trees.bin"); Image.fromarray(B).save(P + "/splat_b.png")
J["belts"] = 1; json.dump(J, open(P + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
