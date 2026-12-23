# Cuts a real channel for each river and sets its water below the lower bank. Does nothing on a second run.
# uv run --with numpy --with scipy python -I tools/geo/deepen_rivers.py <public/data> [dry]
import json, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
D = sys.argv[1]; J = json.load(open(D + "/world.json")); W = J["height"]; n, lo, hi = W["res"], W["min"], W["max"]
if J.get("channels"): sys.exit("already cut")
H = np.fromfile(D + "/height.bin", "<u2").reshape(n, n); m = lo + (hi - lo) / 65535 * H.astype(np.float64)
def at(x, z):
    u, v = np.clip((np.asarray(x) + 2048) * (n - 1) / 4096, 0, n - 1.001), np.clip((np.asarray(z) + 2048) * (n - 1) / 4096, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (m[j, i] * (1 - f) + m[j, i + 1] * f) * (1 - g) + (m[j + 1, i] * (1 - f) + m[j + 1, i + 1] * f) * g
def over(p, y, hw):  # how far the water stands above the lower bank
    t = np.gradient(p, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; nx, nz = -t[:, 1], t[:, 0]
    return np.min([np.max([at(p[:, 0] + s * nx * (hw + d), p[:, 1] + s * nz * (hw + d)) for d in (1, 2, 3, 4)], axis=0) for s in (1, -1)], axis=0)
line = []
for r in J["rivers"]:
    p = np.array(r["p"]).reshape(-1, 2); y = np.array(r["y"], float); hw = r["w"] / 2; top = over(p, y, hw); want = np.minimum(y, top - .3)
    new = np.minimum(gaussian_filter1d(want, 2.5, mode="nearest"), np.maximum(top - .12, want)); print("water above the bank before", int((y > top - .05).sum()), "after", int((new > top - .05).sum()), "of", len(y), "| lowered by", (y - new).mean().round(2), "max", (y - new).max().round(2))
    r["y"] = [round(float(v), 2) for v in new]; k = np.linspace(0, len(p) - 1, len(p) * 6); g = np.arange(len(p))
    line.append(np.c_[np.interp(k, g, p[:, 0]), np.interp(k, g, p[:, 1]), np.interp(k, g, new), np.full(len(k), hw)])
L = np.concatenate(line); c = np.arange(n) * 4096 / (n - 1) - 2048; X, Z = np.meshgrid(c, c); d, i = cKDTree(L[:, :2]).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=9, workers=-1); d = d.reshape(n, n); ok = np.isfinite(d); i = np.where(ok, i.reshape(n, n), 0)
lv, hw = L[i, 2], L[i, 3]; t = np.clip((d - hw * .35) / (hw * .65 + .3), 0, 1); deep = np.where(hw > 4, .95, .65) * (1 - t * t * (3 - 2 * t))
aim = np.where(d <= hw + .3, lv - deep, lv + (d - hw - .3) / 2 * .45); cut = ok & (d < hw + 2.3)
nar = np.concatenate([np.array(r["p"]).reshape(-1, 3)[:, [0, 2]] for r in J["roads"] if r["w"] < 4.5]); fd, _ = cKDTree(nar).query(np.c_[X[cut], Z[cut]], distance_upper_bound=9); keep = fd < 3.2  # tracks and paths ford the stream where they did before
new = m.copy(); v = np.minimum(m[cut], aim[cut]); v[keep] = m[cut][keep]; new[cut] = v
q = H.copy(); ch = new < m - .004; q[ch] = np.clip(np.round((new[ch] - lo) / (hi - lo) * 65535), 0, 65535).astype("<u2")
print("cells cut", int(ch.sum()), "deepest cut", (m - new).max().round(2), "median", np.median((m - new)[ch]).round(2), "| kept for tracks", int(keep.sum()))
if len(sys.argv) > 2: sys.exit("dry run, nothing written")
J["channels"] = 1; q.tofile(D + "/height.bin"); json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
