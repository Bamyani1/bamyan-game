"""Width of every stretch from the road mask, and how it agrees with Neon and with the reading by eye.
usage: mask_measure.py   (needs out/mask.png)"""
import json
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from kab import *
from answers import answers

Image.MAX_IMAGE_PIXELS = None
M = np.asarray(Image.open(W / "mask.png"), np.float32) / 255; OFF = np.arange(-25, 25.01, 0.5); MID = len(OFF) // 2

def run(row, reach):
    """the road strip nearest to the map line: from and to as offsets, or nothing"""
    on = row > 0.5; j = np.flatnonzero(on)
    if not len(j): return None
    k = j[np.argmin(np.abs(j - MID))]
    if abs(k - MID) > reach * 2: return None
    a = b = k
    while a > 0 and on[a - 1]: a -= 1
    while b < len(on) - 1 and on[b + 1]: b += 1
    return OFF[a] - 0.25, OFF[b] + 0.25

def measure(p, a, b, reach):
    cum = lengths(p); q, _, left = samples(p, cum, a, b, 2.5); pts = q[:, None] - left[:, None] * OFF[None, :, None]
    px, py = pixel(pts[..., 0].ravel(), pts[..., 1].ravel()); v = map_coordinates(M, [py - 0.5, px - 0.5], order=1, mode="nearest").reshape(len(q), -1)
    got = [g for g in (run(r, reach) for r in v) if g]
    if len(got) < len(q) * 0.4: return None
    lo, hi = np.median(np.array(got), axis=0); w = np.array([h - l for l, h in got])
    return dict(lo=round(float(lo), 1), hi=round(float(hi), 1), seen=round(len(got) / len(q), 2), spread=round(float(np.percentile(w, 75) - np.percentile(w, 25)), 1))

if __name__ == "__main__":
    P = {i: p for i, t, p in ways()}; out = {}
    for f, reach in (("stretches.json", 6), ("stretches_side.json", 4)):
        for r in json.load(open(W / f)):
            m = measure(P[r["way"]], r["frm"], r["to"], reach)
            if m: out[r["id"]] = m
    json.dump(out, open(W / "mask_widths.json", "w")); print(len(out), "stretches measured on the mask")
    A = answers(); held = json.load(open(W / "held_out.json"))
    d = np.array([(out[i]["hi"] - out[i]["lo"]) - (A[i]["bottom_m"] - A[i]["top_m"]) for i in held if i in out and i in A and A[i]["confidence"] != "low"])
    if len(d): print("kept-out stretches, mask minus Neon:", len(d), "median", np.median(d), "typical miss", np.median(abs(d)), "within 3 m", (abs(d) <= 3).mean().round(2))
    truth = json.load(open(S / "kit/truth_roads.json")); back = Transformer.from_crs(32642, 4326, always_xy=True); e = []
    for c in json.load(open(S / "kit/roads/stretches.json")):
        p = P[c["way"]]; cum = lengths(p); x, z = game(*back.transform(*c["mid"])); s = np.arange(0, cum[-1], 1.0); k = float(s[np.argmin(((along(p, cum, s) - [float(x), float(z)]) ** 2).sum(1))])
        m = measure(p, max(0, k - 25), min(cum[-1], k + 25), 6); t = truth[c["id"]]
        if m: e.append(min(abs(m["hi"] - m["lo"] - v) for v in (t["bottom"] - t["top"], t.get("alt_width", 1e9))))
    e = np.array(e); print("against the eye:", len(e), "of 20 found, within 3 m", (e <= 3).sum(), "median", np.median(e), "mean", e.mean().round(1), "worst", e.max())
