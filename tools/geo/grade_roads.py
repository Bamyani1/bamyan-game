# Takes the lumps out of the paved roads: smooths the ground along and across them and blends it into the sides. Runs once.
# uv run --with numpy --with scipy python -I tools/geo/grade_roads.py <public/data> [dry]
import json, sys
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
D = sys.argv[1]; J = json.load(open(D + "/world.json")); W = J["height"]; n, lo, hi = W["res"], W["min"], W["max"]
if J.get("graded"): sys.exit("already graded")
H = np.fromfile(D + "/height.bin", "<u2").reshape(n, n); m = lo + (hi - lo) / 65535 * H.astype(np.float64); C = 4096 / (n - 1)
c = np.arange(n) * C - 2048; X, Z = np.meshgrid(c, c); ss = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); SIDE, SOFT, STEPS = 1.4, 5.0, 45
def dense(p):
    o = [p[:1]]
    for a, b in zip(p[:-1], p[1:]):
        k = max(1, int(np.hypot(*(b - a)) / .5)); o.append(a + (b - a) * (np.arange(1, k + 1) / k)[:, None])
    return np.concatenate(o)
P, R = [], []
for r in J["roads"]:
    if r["paved"] and r["w"] >= 5: q = dense(np.array(r["p"]).reshape(-1, 3)[:, [0, 2]]); P.append(q); R.append(np.full(len(q), r["w"] / 2))
P, R = np.concatenate(P), np.concatenate(R); d, i = cKDTree(P).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=14, workers=4); ok = np.isfinite(d); e = np.full(n * n, 99.0); e[ok] = d[ok] - R[i[ok]]; e = e.reshape(n, n); M = e <= SIDE
s = np.where(M, m, 0.0); k = M.astype(float)
nb = lambda a: np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)
w = k + nb(k)
for _ in range(STEPS): s = np.where(M, (s + nb(s)) / np.maximum(w, 1), 0)
de = np.where(M, s - m, 0.0); t, (a, b) = distance_transform_edt(~M, return_indices=True); de = np.clip(de[a, b], -.9, .9) * (1 - ss(t * C / SOFT))
for r in J["rivers"]:  # the river bed and its banks stay as they are
    q = dense(np.array(r["p"]).reshape(-1, 2)); near = t * C < SOFT; g = np.full(n * n, 99.0); g[near.ravel()] = cKDTree(q).query(np.c_[X[near], Z[near]])[0]; de *= ss((g.reshape(n, n) - r["w"] / 2 - 1.5) / 4)
for q in J["bridges"]: de *= ss((np.hypot(X - q["x"], Z - q["z"]) - q["len"] / 2 - 2) / 8)
q = np.clip(np.round((m + de - lo) / (hi - lo) * 65535), 0, 65535).astype("<u2"); ch = np.abs(de) > .004; q[~ch] = H[~ch]; new = lo + (hi - lo) / 65535 * q.astype(np.float64)
def at(F, x, z):
    u, v = np.clip((np.asarray(x) + 2048) / C, 0, n - 1.001), np.clip((np.asarray(z) + 2048) / C, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (F[j, i] * (1 - f) + F[j, i + 1] * f) * (1 - g) + (F[j + 1, i] * (1 - f) + F[j + 1, i + 1] * f) * g
B = json.load(open(D + "/buildings.json")); mv = []
for b in B:
    p = np.array(b["p"]).reshape(-1, 2); g0, g1 = at(m, p[:, 0], p[:, 1]), at(new, p[:, 0], p[:, 1])
    if abs(g1 - g0).max() > .02: y = b["y"]; b["y"], b["lo"] = round(float(b["y"] + (g1 - g0).mean()), 2), round(float(min(b["lo"] + (g1 - g0).min(), g1.min())), 2); mv.append(b["y"] - y)
nr = 0
for r in J["roads"]:
    p = np.array(r["p"]).reshape(-1, 3); dd = at(new, p[:, 0], p[:, 2]) - at(m, p[:, 0], p[:, 2])
    if abs(dd).max() > .01: p[:, 1] = np.round(p[:, 1] + dd, 2); r["p"] = [float(v) for v in p.ravel()]; nr += 1
def rough(F):  # bend over 4 m along the middle of the roads, in cm
    o = []
    for r in J["roads"]:
        if r["paved"] and r["w"] >= 5: g = dense(np.array(r["p"]).reshape(-1, 3)[:, [0, 2]]); y = at(F, g[:, 0], g[:, 1]); o.append(np.abs(y[8:] + y[:-8] - 2 * y[4:-4])) if len(y) > 16 else 0
    return np.percentile(np.concatenate(o) * 100, [50, 90, 99]).round(1)
print("change on the road, m: p50", np.percentile(np.abs(de[M]), 50).round(2), "p95", np.percentile(np.abs(de[M]), 95).round(2), "max", np.abs(de).max().round(2), "| lumps cm before", rough(m), "after", rough(new)); mv = np.abs(mv)
print("cells", int(ch.sum()), "| houses moved", len(mv), "p50", np.median(mv).round(3), "p95", np.percentile(mv, 95).round(2), "max", mv.max().round(2), "| roads", nr)
if len(sys.argv) > 2: sys.exit("dry run, nothing written")
J["graded"] = 1; q.tofile(D + "/height.bin"); json.dump(B, open(D + "/buildings.json", "w"), separators=(",", ":"), ensure_ascii=False); json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
