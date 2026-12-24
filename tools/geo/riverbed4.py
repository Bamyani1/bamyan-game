# The river behind the bazaar: a gravel bed 16 to 23 m wide between steep banks, with a stream of 3 to 8 m that winds from side to side and parts round gravel islands where it is widest.
# python -I tools/geo/riverbed4.py <public/data>      (after jui4.py; needs numpy, scipy, pillow). Seen in the satellite picture between x 60 and 560; how the stream winds changes every year, so its bends are made up.
# Changes height.bin, the wet ground in splat_a.png and the line of the river in world.json, where "bed" marks it done.
import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d as g1
from scipy.spatial import cKDTree
D = sys.argv[1]; J = json.load(open(D + "/world.json")); HALF, N = 2048., 2049; q = J["height"]; k = (q["max"] - q["min"]) / 65535; r = max(J["rivers"], key=lambda a: a["w"])
if r.get("bed"): sys.exit("the bed is wide already")
H = np.fromfile(D + "/height.bin", "<u2").reshape(N, N).astype(float) * k + q["min"]; A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).copy(); v = np.linspace(-HALF, HALF, N); X, Z = np.meshgrid(v, v)
P = np.array(r["p"]).reshape(-1, 2); Y = np.array(r["y"]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; u = np.arange(0, s[-1], .5); C = np.c_[np.interp(u, s, P[:, 0]), np.interp(u, s, P[:, 1])]; y = np.interp(u, s, Y)
t = np.gradient(g1(C, 12, axis=0), axis=0); t /= np.hypot(*t.T)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; S = lambda x, a, b: (lambda h: h * h * (3 - 2 * h))(np.clip((x - a) / (b - a), 0, 1))
on = S(C[:, 0], 55, 95) * (1 - S(C[:, 0], 520, 565))
# room on each side: 2.5 m from houses, 1.5 m from roads; at footbridges the bed stays within their span
B = np.concatenate([np.concatenate([p + (np.roll(p, -1, 0) - p) * f for f in np.arange(0, 1, .08)]) for p in (np.array(b["p"]).reshape(-1, 2) for b in json.load(open(D + "/buildings.json")))]); hb = cKDTree(B)
R = np.concatenate([np.c_[np.repeat(p[:-1], 10, 0) + np.repeat(np.diff(p, axis=0), 10, 0) * np.tile(np.arange(10) / 10, len(p) - 1)[:, None], np.full((len(p) - 1) * 10, w["w"] / 2)] for w in J["roads"] for p in [np.array(w["p"]).reshape(-1, 3)[:, ::2]]]); hr = cKDTree(R[:, :2])
room = []
for side in (-1, 1):
    e = np.full(len(C), 11.5)
    for d in np.arange(11.5, 4, -.5):
        c = C + n * side * (d + 1.6); near, i = hr.query(c, k=4); e = np.where((hb.query(c)[0] < 2.5) | ((near - R[i, 2]) < 1.5).any(1), d - .5, e)
    for b in J["bridges"]: e = np.where(np.hypot(C[:, 0] - b["x"], C[:, 1] - b["z"]) < b["w"] / 2 + 7, np.minimum(e, b["len"] / 2 - 3), e)
    room.append(np.minimum(g1(e, 14), np.minimum.reduce([np.roll(e, a) for a in range(-6, 7, 2)]) + .6))
a, b = room; ph = np.cumsum(np.full(len(u), .5) * 2 * np.pi / (74 + 26 * np.sin(u / 97))); swing = .62 * np.sin(ph) + .38 * np.sin(ph * .43 + 1); wide = np.clip(.5 + .42 * np.sin(u / 11.3 + 1.5 * np.sin(u / 31)) + .25 * np.sin(u / 5.1 + 2), 0, 1); reach = lambda w: np.maximum(w - 2.9 - 1.9 * wide, 0); off = g1(np.where(swing > 0, swing * reach(b), swing * reach(a)), 8) * on
T = cKDTree(C); d, i = T.query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=16); ok = np.isfinite(d); i = np.where(ok, i, 0); xz = np.c_[X.ravel(), Z.ravel()]; e = ((xz - C[i]) * n[i]).sum(1); w = on[i] * ok; wid = np.where(e > 0, b[i], a[i]); m = np.abs(e - off[i])
bank = S(np.abs(e) - wid, 0, 1.8); hw = .9 + 2.3 * wide[i]; stream = (1 - S(m, hw, hw + 1.7)) * (1 - S(wide[i], .72, .92) * (1 - S(m, .5, 1.7))); noise = np.sin(xz[:, 0] * .21 + 2 * np.sin(xz[:, 1] * .17)) * np.sin(xz[:, 1] * .26 + 1.3) * .19; h = H.ravel(); floor = y[i] + .2 + noise - (.72 + noise) * stream; want = np.where(np.abs(e) < wid, floor, floor * (1 - bank) + h * bank); go = (w > 0) & (np.abs(e) < wid + 1.8) & (A[..., 1].ravel() < 60)
new = np.where(go, h * (1 - w) + want * w, h); print("cells lowered", int((new < h - .1).sum()), "bed width", np.round(np.percentile((a + b)[on > .9], [5, 50, 95]), 1), "swing", np.round(np.abs(off).max(), 1))
wet = np.where(go, np.maximum(np.where(np.abs(e) < wid + .6, .42, 0), np.clip(stream * 1.4, 0, 1)), 0); old = A[..., 2].ravel() / 255.; A[..., 2] = (np.where(go, old * (1 - w) + wet * w, old) * 255).reshape(N, N).astype(np.uint8); A[..., 0] = np.where((go & (w > .5)).reshape(N, N), 0, A[..., 0])
np.clip(np.round((new.reshape(N, N) - q["min"]) / k), 0, 65535).astype("<u2").tofile(D + "/height.bin"); Image.fromarray(A).save(D + "/splat_a.png", optimize=True)
near = np.searchsorted(u, s).clip(0, len(u) - 1); P = P + n[near] * off[near][:, None]; r["p"] = [round(float(a), 2) for a in P.ravel()]; r["bed"] = 1; json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
