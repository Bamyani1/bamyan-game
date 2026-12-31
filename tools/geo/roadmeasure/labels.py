"""Teaching picture for the road mask: 1 = road as Neon measured it, 0 = not road (beside a measured road, houses), 255 = not known.
Stretches in every fifth 512 m square, and round the 20 checked ones, are kept out for the test."""
import json
import numpy as np, shapely
from PIL import Image, ImageDraw
from kab import *
from answers import answers

Image.MAX_IMAGE_PIXELS = None
A = answers(); R = {r["id"]: r for r in json.load(open(W / "stretches.json"))}; P = {i: p for i, t, p in ways()}
w, h = Image.open(D / "bare.tif", formats=["TIFF"]).size
def held(x, z): return (int(x // 512) * 3 + int(z // 512)) % 5 == 0
near = [game(*Transformer.from_crs(32642, 4326, always_xy=True).transform(*c["mid"])) for c in json.load(open(S / "kit/roads/stretches.json"))]
def strip(r, lo, hi):
    """the ground between two offsets of a stretch as pixel corners; minus is left of the way, as in the pictures"""
    p = P[r["way"]]; cum = lengths(p); q, _, left = samples(p, cum, r["frm"], r["to"], 5.0)
    e = np.r_[q - left * lo, (q - left * hi)[::-1]]; return list(zip(*(v.tolist() for v in pixel(e[:, 0], e[:, 1]))))
lab = Image.new("L", (w, h), 255); d = ImageDraw.Draw(lab); test = []
for g in buildings():
    for q in getattr(g, "geoms", [g]):
        if q.geom_type == "Polygon": d.polygon(list(zip(*(v.tolist() for v in pixel(*np.array(q.exterior.coords).T)))), fill=0)
use = []
for i, a in A.items():
    r = R[i]; x, z = r["at"]
    if held(x, z) or any(np.hypot(x - u, z - v) < 60 for u, v in near): test.append(i); continue
    if a["confidence"] != "low": use.append((r, a))
for r, a in use:
    d.polygon(strip(r, a["top_m"] - 7, a["top_m"] - 1), fill=0); d.polygon(strip(r, a["bottom_m"] + 1, a["bottom_m"] + 7), fill=0)
for r, a in use:
    d.polygon(strip(r, a["top_m"] - 1, a["bottom_m"] + 1), fill=255)
for r, a in use:
    if a["bottom_m"] - a["top_m"] > 3: d.polygon(strip(r, a["top_m"] + 1, a["bottom_m"] - 1), fill=1)
for i, t, p in ways():      # the middle of side streets, so that the mask knows bare lanes too
    if kind(t)[0] in ("residential", "unclassified", "living_street") and not held(*p.mean(0)): d.line(list(zip(*(v.tolist() for v in pixel(p[:, 0], p[:, 1])))), fill=1, width=2)
lab.save(W / "labels.png"); json.dump(test, open(W / "held_out.json", "w"))
a = np.asarray(lab); print(len(use), "stretches teach,", len(test), "kept out; road", (a == 1).mean().round(4), "not road", (a == 0).mean().round(4))
