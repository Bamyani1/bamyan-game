# The two irrigation channels below the cliff: 1 to 2 m of calm water between grassy banks, not a stream 5 m wide over cobbles.
# python -I tools/geo/jui4.py <public/data>      (after cover3.py; needs numpy, scipy, pillow). Source: photo "Irrigation channel and cliffs in the Bamiyan Valley" (Wikimedia Commons) and the satellite picture.
# Narrows the bed in height.bin, the wet ground in splat_a.png and the width in world.json, where "jui" marks a channel done.
import json, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
D = sys.argv[1]; J = json.load(open(D + "/world.json")); HALF, N = 2048., 2049; q = J["height"]; k = (q["max"] - q["min"]) / 65535
START = [(-327, -630), (-283, -606)]; R = [r for r in J["rivers"] if any(np.hypot(r["p"][0] - a, r["p"][1] - b) < 4 for a, b in START) and not r.get("jui")]
if len(R) != 2: sys.exit("channels are narrow already")
H = np.fromfile(D + "/height.bin", "<u2").reshape(N, N).astype(float) * k + q["min"]; A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).copy(); B = np.asarray(Image.open(D + "/splat_b.png").convert("RGB")); v = np.linspace(-HALF, HALF, N); X, Z = np.meshgrid(v, v)
def dense(r):
    p = np.array(r["p"]).reshape(-1, 2); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.linspace(0, s[-1], int(s[-1] * 4)); return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1]), np.interp(u, s, r["y"])]
others = cKDTree(np.concatenate([dense(r)[:, :2] for r in J["rivers"] if r not in R])).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=14)[0].reshape(N, N)
P = np.concatenate([dense(r) for r in R]); d, i = cKDTree(P[:, :2]).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=7.5); d = d.reshape(N, N); near = np.isfinite(d) & (others > 12) & (A[..., 1] < 25); y = np.where(near, P[np.where(np.isfinite(d.ravel()), i, 0), 2].reshape(N, N), 0)
bank = np.clip((d - .55) / 1.35, 0, 1); bank = bank * bank * (3 - 2 * bank); want = y - .38 + .62 * bank; new = np.where(near & (d < 6), np.maximum(H, want), H); new = np.where(near & (d < .8), np.minimum(new, y - .3), new); print("cells raised", int((new > H + .02).sum()), "mean %.2f m" % (new - H)[new > H + .02].mean())
wet = np.where(near, np.clip(1.5 - d / 1.5, 0, 1), A[..., 2] / 255.); green = near & (d > 1.5) & (d < 7) & (A[..., 2] > 0); A[..., 2] = (wet * 255).astype(np.uint8); A[..., 0] = np.where(green, np.maximum(A[..., 0], 200), A[..., 0])
B = B.copy(); B[..., 0] = np.where(green & (A[..., 0] == 200), 200, B[..., 0])   # grass, as under trees
np.clip(np.round((new - q["min"]) / k), 0, 65535).astype("<u2").tofile(D + "/height.bin"); Image.fromarray(A).save(D + "/splat_a.png", optimize=True)
from PIL import PngImagePlugin
note = PngImagePlugin.PngInfo(); [note.add_text(a, b) for a, b in Image.open(D + "/splat_b.png").info.items() if isinstance(b, str)]; Image.fromarray(B).save(D + "/splat_b.png", optimize=True, pnginfo=note)
for r in R: r["w"] = 1.8; r["jui"] = 1
json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
