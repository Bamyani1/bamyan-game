# Real trees from the Meta/WRI 1 m canopy height map, checked with Sentinel-2 greenness: tall narrow crowns = poplar, wide low crowns = willow, small ones on orchard plots = fruit.
# uv run --with numpy --with scipy --with pillow --with rasterio python -I tools/geo/trees3.py <public/data> <geo folder>      (after cover3.py)
# Writes trees.bin: rows of 6 float32 x, y, z, kind (0 poplar, 1 willow, 2 fruit), scale, rotation. Prints how many real tree pixels have a tree within 10 m.
import json, os, runpy, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf, map_coordinates, maximum_filter
from scipy.spatial import cKDTree
from cover3 import HALF, N, canopy, folders, polys, say
D, G = folders(); R = np.random.default_rng(21); MAX = 31000
J = json.load(open(D + "/world.json")); K = {k: v.astype(np.float32) for k, v in np.load(G + "/cover3.npz").items()}; H = np.fromfile(D + "/height.bin", "<u2").reshape(N, N) * ((J["height"]["max"] - J["height"]["min"]) / 65535) + J["height"]["min"]
K["hd"] = edt(polys([b["p"] for b in json.load(open(D + "/buildings.json"))], 2) == 0)[::2, ::2].astype(np.float32)  # the houses as they are now
at = lambda M, x, z, o=1: map_coordinates(M, [(z + HALF) * (M.shape[0] - 1) / 4096, (x + HALF) * (M.shape[0] - 1) / 4096], order=o, mode="nearest")
c1 = canopy(G, 1.); n1 = c1.shape[0]; say("canopy")
# crown tops: highest point within a crown radius that grows with height
v = np.arange(n1) - HALF; tops = []
for lo, hi, r in ((1.8, 5, 1.6), (5, 9, 2.1), (9, 40, 2.6)):
    k = int(np.ceil(r)); o = np.hypot(*np.mgrid[-k:k + 1, -k:k + 1]) <= r; q = c1 + R.random(c1.shape) * .02; m = (maximum_filter(q, footprint=o) == q) & (c1 >= lo) & (c1 < hi); i, j = np.nonzero(m); tops.append(np.c_[v[j], v[i], c1[i, j]])
P = np.concatenate(tops); P[:, :2] += R.normal(0, .3, (len(P), 2)); say("crown tops", len(P))
# the map blurs a closed stand into one lump: fill what no top covers with trees at planting distance
def thin(P, d):
    """Keeps the highest first; d: free distance per tree."""
    cell = {}; keep = []; X = P[:, :2].tolist(); d = d.tolist()
    for a in np.argsort(-P[:, 2] - 1e-3 * R.random(len(P))):
        x, z = X[a]; r = d[a]; i, k = int(x // 6), int(z // 6)
        if all((x - u)**2 + (z - w)**2 >= r * r for p in (-1, 0, 1) for q in (-1, 0, 1) for u, w in cell.get((i + p, k + q), ())): cell.setdefault((i, k), []).append((x, z)); keep.append(a)
    return P[keep]
i, j = np.nonzero(c1 > 2.6); s = R.random(len(i)) < .16; fill = np.c_[v[j[s]] + R.uniform(-.5, .5, s.sum()), v[i[s]] + R.uniform(-.5, .5, s.sum()), c1[i[s], j[s]]]; far = cKDTree(P[:, :2]).query(fill[:, :2], workers=4)[0] > 2.6; P = np.concatenate([P, fill[far]]); say("with fill", len(P))
# shape around each tree: share of canopy near and how it lies
wide = gf((c1 > 2.5).astype(np.float32), 7); dens = at(wide, P[:, 0], P[:, 1]); green = at(K["top"], P[:, 0], P[:, 1]); ok = (green > .2) & (at(K["rd"], P[:, 0], P[:, 1]) > 1.4) & (at(K["rv"], P[:, 0], P[:, 1]) > .6) & (at(K["hd"], P[:, 0], P[:, 1]) > 1.6) & (np.abs(P[:, :2]) < HALF - 6).all(1)
cl = np.array(J["cliff"]["pts"]).reshape(-1, 2); nr = np.array(J["cliff"]["normal"]).reshape(-1, 2); q, i = cKDTree(cl).query(P[:, :2]); ok &= ~((q < 90) & (-((P[:, :2] - cl[i]) * nr[i]).sum(1) > -22))
L = np.hypot(2019, 731); a, b = (P[:, 0] + 2040) * 2019 / L - (P[:, 1] - 1893) * 731 / L, (P[:, 0] + 2040) * 731 / L + (P[:, 1] - 1893) * 2019 / L; ok &= ~((np.abs(b) < 45) & (a > -20) & (a < L + 20))  # runway
FREE = [(35, -345, 30), (-250, 257, 12), (629, 511, 12), (623, 514, 9), (-292, -470, 8), (0, 116, 6), (-952, -647, 8), (-990, -698, 12), (-644, -568, 6), (-648, -582, 5), (738, 739, 9)]  # places of missions and work
for x, z, r in FREE: ok &= np.hypot(P[:, 0] - x, P[:, 1] - z) > r
P, dens = P[ok], dens[ok]; say("allowed", len(P))
def kinds(P, dens):
    """Poplar unless the crown is low and near water, or small on an orchard plot."""
    h, wet, orch = P[:, 2], at(K["rv"], P[:, 0], P[:, 1]), at(K["crop"], P[:, 0], P[:, 1], 0) == 5; patch = at(gf(R.normal(size=(257, 257)), 1.3), P[:, 0], P[:, 1]) * 6
    k = np.zeros(len(P)); k[(h < 11) & (wet < 9) & (patch > -.3)] = 1; k[(h < 9) & (dens < .12) & (patch > .5)] = 1; k[(h < 6) & (dens > .1) & (dens < .45) & orch & (wet > 12) & (patch > -.2)] = 2; k[(h < 4.5) & (at(gf((K["hd"] < 1).astype(np.float32), 5), P[:, 0], P[:, 1]) > .1) & (patch > 0)] = 2; return k
lo, hi = 2.6, 6.
for _ in range(7):  # planting distance that gives the number of trees the game can draw
    m = (lo + hi) / 2; Q = thin(P, np.where(P[:, 2] > 5, m, m * .92) * (1 + .22 * np.clip(dens / .8, 0, 1))); lo, hi = (m, hi) if len(Q) > MAX else (lo, m)
P = Q; dens = at(wide, P[:, 0], P[:, 1]); k = kinds(P, dens); say("trees", len(P), "distance %.2f" % m, "poplar %d willow %d fruit %d" % tuple((k == a).sum() for a in range(3)))
# scale: the models are about 15.5 m (poplar), 7.4 m (willow) and 4.4 m (fruit) high; the map smooths tops away, so real heights are a little higher
h = P[:, 2] * 1.12 + .6; sc = np.where(k == 0, np.clip(h / 15.3, .42, 1.45), np.where(k == 1, np.clip(h / 7.4, .5, 1.5), np.clip(h / 4.4, .6, 1.35)))
# trees.ts draws a poplar by its row number: 30 % single trunk, 60 % clump, 10 % young (7 m). Rows with "young" numbers go to the lowest poplars.
rnd = lambda i, q: (lambda s: s - np.floor(s))(np.sin(i * 127.1 + q * 311.7) * 43758.5453)
pop = np.nonzero(k == 0)[0]; rest = np.nonzero(k != 0)[0]; total = len(P); pop = pop[np.argsort(P[pop, 2])]; r = rnd(np.arange(total), 7); young = np.nonzero(r >= .9)[0]; ny = min(len(young), int((P[pop, 2] < 7).sum())); slot = np.full(total, -1); slot[young[:ny]] = pop[:ny]; left = np.concatenate([pop[ny:], rest]); R.shuffle(left); slot[slot < 0] = left; sc[pop[:ny]] = np.clip(h[pop[:ny]] / 7.2, .5, 1.25)
T = np.c_[P[:, 0], at(H, P[:, 0], P[:, 1]), P[:, 1], k, sc, R.uniform(0, 6.283, total)][slot].astype("<f4")
def score(T, name):
    i, j = np.nonzero(c1 > 3); q = np.c_[v[j], v[i]]; d = cKDTree(T[:, [0, 2]]).query(q, workers=4)[0]; t = at(maximum_filter(c1, 21), T[:, 0], T[:, 2], 0) > 3; print("%s: real tree pixels with a tree within 10 m %.3f, within 4 m %.3f; trees with real canopy within 10 m %.3f; trees %d, most in 100 m square %d" % (name, (d < 10).mean(), (d < 4).mean(), t.mean(), len(T), np.histogram2d(T[:, 0], T[:, 2], bins=41, range=[[-2048, 2048]] * 2)[0].max()))
old = D + "/trees.bin"; score(np.fromfile(old, "<f4").reshape(-1, 6), "before"); score(T, "after")
park = (T[:, 0] > -309) & (T[:, 0] < -269) & (T[:, 2] < 1455) & (T[:, 2] > 1419); T[~park].tofile(old); say("written")
sys.argv = ["plant_park.py", D]
try: runpy.run_path(os.path.dirname(os.path.abspath(__file__)) + "/plant_park.py")
except SystemExit as e: print(e)
