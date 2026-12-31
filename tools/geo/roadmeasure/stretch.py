"""Every stretch of road with its house-to-house gap and the parallel carriageway, if any: main roads by 50 m, with `side` side streets by 100 m."""
import json, sys
import numpy as np, shapely
from shapely import STRtree
from kab import *

SIDES = sys.argv[1:] == ["side"]; REACH, SIZE, WANT, LETTER, FILE = (20.0, 100, SIDE, "s", "stretches_side.json") if SIDES else (40.0, 50, MAIN, "m", "stretches.json")
B = buildings(); Btree = STRtree(B); Bedge = shapely.boundary(B); Etree = STRtree(Bedge)
ALL = list(ways())
MW = [(i, t, p) for i, t, p in ALL if kind(t)[0] in MAIN]
segs, owner, sdir = [], [], []
for i, t, p in MW:
    for a, b in zip(p[:-1], p[1:]):
        n = np.hypot(*(b - a))
        if n < 0.2: continue
        segs.append(shapely.linestrings([a, b])); owner.append(i); sdir.append((b - a) / n)
Stree = STRtree(segs); owner = np.array(owner); sdir = np.array(sdir)

def nearest_hit(rays, tree, geoms, keep=None):
    """for each ray the distance from its start to the first thing it crosses (inf if none)"""
    best = np.full(len(rays), np.inf)
    r, g = tree.query(rays, predicate="intersects")
    if keep is not None:
        ok = keep(r, g); r, g = r[ok], g[ok]
    if len(r):
        x = shapely.intersection(rays[r], np.asarray(geoms, object)[g])
        d = shapely.distance(shapely.get_point(rays[r], 0), x)
        np.minimum.at(best, r, d)
    return best

out = []
for wid, tags, p in ALL:
    cls, building_site = kind(tags)
    if cls not in WANT: continue
    cum = lengths(p)
    for a, b in cut(p, SIZE):
        q, d, left = samples(p, cum, a, b)
        rec = dict(way=wid, frm=round(float(a), 1), to=round(float(b), 1), cls=cls)
        if building_site: rec["construction"] = True
        for side, n in (("l", left), ("r", -left)):
            rays = shapely.linestrings(np.stack([q, q + n * REACH], axis=1))
            house = nearest_hit(rays, Etree, Bedge)
            sib = nearest_hit(rays, Stree, segs, lambda r, g: (owner[g] != wid) & (np.abs((sdir[g] * d[r]).sum(1)) > 0.94))
            sib = np.where(sib < 2.5, np.inf, sib)        # the same street going on, not a second carriageway
            inside = Btree.query(shapely.points(q), predicate="within")[0]
            house[np.unique(inside)] = 0
            found = house[np.isfinite(house)]
            rec["house_" + side] = round(float(np.median(found)), 1) if len(found) >= len(q) / 2 else None
            rec["seen_" + side] = round(len(found) / len(q), 2)
            s = sib[np.isfinite(sib)]
            rec["sib_" + side] = round(float(np.median(s)), 1) if len(s) >= len(q) * 0.6 else None
        mid = along(p, cum, [(a + b) / 2])[0]
        d0 = along(p, cum, [b])[0] - along(p, cum, [a])[0]
        rec["at"] = [round(float(mid[0]), 1), round(float(mid[1]), 1)]
        rec["heading"] = [round(float(v), 3) for v in d0 / max(np.hypot(*d0), 1e-9)]
        rec["tags"] = {k: tags[k] for k in ("lanes", "width", "surface", "oneway", "bridge", "tunnel", "layer", "junction", "name:en", "name", "median", "divider", "sidewalk") if k in tags}
        out.append(rec)
for n, r in enumerate(out):
    r["id"] = f"{LETTER}{n:04d}"
json.dump(out, open(W / FILE, "w"), ensure_ascii=False)
km = sum(r["to"] - r["frm"] for r in out) / 1000
print(len(out), "stretches,", round(km, 1), "km,", sum(1 for r in out if r.get("construction")), "on the unbuilt flyover line")
print({c: sum(1 for r in out if r["cls"] == c) for c in sorted({r["cls"] for r in out})})
h = [r["house_l"] + r["house_r"] for r in out if r["house_l"] is not None and r["house_r"] is not None]
print("houses both sides:", len(h), "median gap", np.median(h), "| parallel carriageway:", sum(1 for r in out if r["sib_l"] or r["sib_r"]))
