# Small channels (jui) between the plots. No open map shows them, and the free satellite pictures are too coarse, so this is worked out, not mapped: water leaves the mapped streams and the river and runs along the borders of the plots, never uphill.
# python -I tools/geo/channels5.py <public/data>      (after plots4.py; needs numpy, scipy, pillow)
# Writes world.json "channels": lines [x, z, x, z, ...] in the direction of the water. Can be run again.
import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as gf
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
D = sys.argv[1]; J = json.load(open(D + "/world.json")); A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).astype(int); B = np.asarray(Image.open(D + "/splat_b.png").convert("RGB")).astype(int); N = len(A); HALF = 2048.; R = np.random.default_rng(11)
H = gf(np.fromfile(D + "/height.bin", "<u2").reshape(N, N) * ((J["height"]["max"] - J["height"]["min"]) / 65535) + J["height"]["min"], 1.5); v = np.linspace(-HALF, HALF, N); X, Z = np.meshgrid(v, v); C = v[1] - v[0]
field, road, wet = A[..., 0] > 110, A[..., 1] > 90, A[..., 2]; edge = B[..., 1] / 255 * 6
ways = np.zeros((N, N), bool)                                                      # the mapped water itself
for r in J["rivers"]:
    p = np.array(r["p"]).reshape(-1, 2)
    for a, b in zip(p[:-1], p[1:]):
        for t in np.linspace(0, 1, int(np.hypot(*(b - a)) / 1.5) + 2): x, z = a + (b - a) * t; i, k = int(round((x + HALF) / C)), int(round((z + HALF) / C)); ways[max(0, min(N - 1, k)), max(0, min(N - 1, i))] = True
far = edt(~ways) * C; keep = np.hypot(X + 1649, Z + 583) > 40                      # the field of mission 11 stays as it is
near = far < 26; run = ((edge < 1.1) & field & keep | near) & ~road                # where a channel may lie: on borders, and over the bank at its start
run &= ~((B[..., 2] > 150) & ~near)
k, i = np.nonzero(run); idx = -np.ones((N, N), int); idx[k, i] = np.arange(len(k)); src = np.nonzero((far < 2.5)[k, i])[0]; E = []
for dk, di in ((0, 1), (1, 0), (1, 1), (1, -1)):
    a = idx[max(0, -dk):N - max(0, dk), max(0, -di):N - max(0, di)]; b = idx[max(0, dk):, max(0, di):] if di >= 0 else idx[dk:, :di]; a = idx[:N - dk, -di:] if di < 0 else a; a = a[:b.shape[0], :b.shape[1]]; m = (a >= 0) & (b >= 0); p, q = a[m], b[m]
    hp, hq = H[k[p], i[p]], H[k[q], i[q]]; L = C * np.hypot(dk, di); mid = (edge[k[p], i[p]] + edge[k[q], i[q]]) * .5; base = L * (1 + 1.2 * np.minimum(mid, 1.5))
    E += [(p, q, base + 60 * np.maximum(0, hq - hp - .02)), (q, p, base + 60 * np.maximum(0, hp - hq - .02))]
G = coo_matrix((np.concatenate([e[2] for e in E]), (np.concatenate([e[0] for e in E]), np.concatenate([e[1] for e in E]))), (len(k),) * 2).tocsr(); cost, prev, _ = dijkstra(G, indices=src, min_only=True, return_predecessors=True)
ends = np.nonzero(np.isfinite(cost) & (cost < 620) & (far[k, i] > 60) & (edge[k, i] < .8))[0]; print("border cells", len(k), "that water can reach", len(ends))
# ---- the farthest ends first, each at least 95 m from the channels there are; where two would run side by side only one stays
taken = np.zeros((N, N), bool); lines = []; gap = np.full((N, N), 1e9); use = np.zeros(len(k), bool)
for e in ends[np.argsort(-cost[ends] + R.uniform(0, 160, len(ends)))]:
    if gap[k[e], i[e]] < 95: continue
    path = [e]
    while prev[path[-1]] >= 0 and not use[path[-1]]: path.append(prev[path[-1]])
    if len(path) < 24: continue
    use[path] = True; taken[k[path], i[path]] = True; gap = edt(~taken) * C; lines.append(path[::-1])
def simple(p, tol):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b - a; L = np.hypot(*d) or 1; q = np.abs((p[:, 0] - a[0]) * d[1] - (p[:, 1] - a[1]) * d[0]) / L; m = q.argmax()
    return p[[0, -1]] if q[m] < tol else np.r_[simple(p[:m + 1], tol)[:-1], simple(p[m:], tol)]
def calm(p):   # takes the stairs of the 2 m cells out of a line; its ends stay
    q = p.copy(); q[2:-2] = sum(p[a:len(p) - 4 + a] for a in range(5)) / 5; return q
out = [simple(calm(np.c_[v[i[l]], v[k[l]]]), 1.2) for l in lines]; J["channels"] = [[round(float(c), 1) for c in p.ravel()] for p in out]; print("channels", len(out), "metres", int(sum(np.hypot(*np.diff(p, axis=0).T).sum() for p in out)), "points", sum(map(len, out)))
json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
