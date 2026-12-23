# Levels the runway and apron and moves the houses and roads on that ground with it. Does nothing if already level.
# uv run --with numpy python -I tools/geo/level_runway.py <public/data>
import json, sys
import numpy as np
D = sys.argv[1]; J = json.load(open(D + "/world.json")); W = J["height"]; n, lo, hi = W["res"], W["min"], W["max"]
H = np.fromfile(D + "/height.bin", "<u2").reshape(n, n); m = lo + (hi - lo) / 65535 * H.astype(np.float64)
c = np.arange(n) * 4096 / (n - 1) - 2048; X, Z = np.meshgrid(c, c); ss = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); PAD, SOFT = 2.9, 40
def box(x0, z0, ax, az, a0, a1, b0, b1):  # along and across a line; gives the distance outside the box and the place along it
    a, b = (X - x0) * ax + (Z - z0) * az, -(X - x0) * az + (Z - z0) * ax
    return np.hypot(np.maximum(np.maximum(a0 - a, a - a1), 0), np.maximum(np.maximum(b0 - b, b - b1), 0)), a
L = np.hypot(2019, 731); dr, s = box(-2040, 1893, 2019 / L, -731 / L, 0, L, -18, 18); yr = np.interp(s, [0, 900, 2147], [98, 85.2, 84])
da, _ = box(-65.7, 1183.4, -.939, -.343, 0, 90, -36, 32)
dt = np.hypot(np.maximum(np.maximum(-134 - X, X + 88), 0), np.maximum(np.maximum(1076 - Z, Z - 1106), 0))  # the terminal keeps its ground
wr, wa = 1 - ss((dr - PAD) / SOFT), (1 - ss((da - PAD) / SOFT)) * ss(dt / 10)
new = m * (1 - wa) + 83.9 * wa; new = new * (1 - wr) + yr * wr
on = dr <= PAD
if abs(m[on] - yr[on]).max() < .03: sys.exit("already level")
print("cut and fill on the runway", (yr - m)[on].min().round(1), (yr - m)[on].max().round(1), "apron", (83.9 - m)[da <= PAD].min().round(1), (83.9 - m)[da <= PAD].max().round(1))
q = np.clip(np.round((new - lo) / (hi - lo) * 65535), 0, 65535).astype("<u2"); ch = (wr > 0) | (wa > 0); q[~ch] = H[~ch]; new = lo + (hi - lo) / 65535 * q.astype(np.float64)
def at(F, x, z):
    u, v = np.clip((np.asarray(x) + 2048) * (n - 1) / 4096, 0, n - 1.001), np.clip((np.asarray(z) + 2048) * (n - 1) / 4096, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (F[j, i] * (1 - f) + F[j, i + 1] * f) * (1 - g) + (F[j + 1, i] * (1 - f) + F[j + 1, i + 1] * f) * g
B = json.load(open(D + "/buildings.json")); nb = 0
for b in B:
    p = np.array(b["p"]).reshape(-1, 2); d = at(new, p[:, 0], p[:, 1]) - at(m, p[:, 0], p[:, 1])
    if abs(d).max() > .01: g = at(new, p[:, 0], p[:, 1]); b["y"], b["lo"] = round(float(g.mean()), 2), round(float(g.min()), 2); nb += 1
nr = 0
for r in J["roads"]:
    p = np.array(r["p"]).reshape(-1, 3); d = at(new, p[:, 0], p[:, 2]) - at(m, p[:, 0], p[:, 2])
    if abs(d).max() > .01: p[:, 1] = np.round(p[:, 1] + d, 2); r["p"] = [float(v) for v in p.ravel()]; nr += 1
g = np.hypot(*np.gradient(new, 4096 / (n - 1)))
print("steepest slope around it", g[ch].max().round(2), "| on the runway", g[dr <= 0].max().round(3), "| cells", ch.sum(), "| houses moved", nb, "| roads moved", nr, "| terminal ground", at(new, -111, 1090.5).round(2), at(m, -111, 1090.5).round(2))
if len(sys.argv) > 2: sys.exit("dry run, nothing written")
q.tofile(D + "/height.bin"); json.dump(B, open(D + "/buildings.json", "w"), separators=(",", ":"), ensure_ascii=False); json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
