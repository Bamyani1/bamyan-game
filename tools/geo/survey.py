"""Merge OSM pieces, print a survey, and draw a check map over the satellite image."""
import json, sys, glob, collections, math
import numpy as np
from PIL import Image, ImageDraw
src = sys.argv[1]
nodes, ways, rels = {}, {}, {}
for f in glob.glob(src + "/osmq/*.json"):
    for e in json.load(open(f))["elements"]:
        {"node": nodes, "way": ways, "relation": rels}[e["type"]][e["id"]] = e
json.dump({"nodes": {k: (v["lat"], v["lon"], v.get("tags", {})) for k, v in nodes.items()},
           "ways": {k: (v["nodes"], v.get("tags", {})) for k, v in ways.items()},
           "rels": {k: (v["members"], v.get("tags", {})) for k, v in rels.items()}}, open(src + "/osm_merged.json", "w"))
print(len(nodes), "nodes", len(ways), "ways", len(rels), "rels")
c = collections.Counter()
for typ, S in (("n", nodes), ("w", ways), ("r", rels)):
    for e in S.values():
        for k in ("building", "highway", "waterway", "natural", "landuse", "historic", "tourism", "amenity", "shop", "aeroway", "barrier", "power"):
            if k in e.get("tags", {}): c[(typ, k, e["tags"][k])] += 1
print(", ".join(f"{t}:{k}={v} {n}" for (t, k, v), n in c.most_common(75)))
def pos(e):
    if e["type"] == "node": return e["lat"], e["lon"]
    p = [nodes[i] for i in e.get("nodes", []) if i in nodes]
    return (sum(q["lat"] for q in p) / len(p), sum(q["lon"] for q in p) / len(p)) if p else (0, 0)
seen = set()
for S in (nodes, ways):
    for e in S.values():
        t = e.get("tags", {}); n = t.get("name:en") or t.get("name")
        if n and n not in seen:
            seen.add(n); la, lo = pos(e)
            if 34.80 < la < 34.85 and 67.79 < lo < 67.88:
                print(f"{n} | {la:.5f},{lo:.5f} |", " ".join(f"{k}={v}" for k, v in t.items() if k in ("historic", "tourism", "amenity", "building", "natural", "place", "shop", "aeroway", "highway", "waterway", "landuse")))
z = 14; N = 2**z * 256
px = lambda la, lo: ((lo + 180) / 360 * N, (1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * N)
x0, y0 = px(34.852, 67.79); x1, y1 = px(34.80, 67.88); S = 1.6
tiles = [tuple(map(int, f.split("_")[-2:])) for f in (g[:-4] for g in glob.glob(src + "/tiles/s2_14_*.jpg"))]
tx0 = min(t[0] for t in tiles); ty0 = min(t[1] for t in tiles)
im = Image.new("RGB", ((max(t[0] for t in tiles) - tx0 + 1) * 256, (max(t[1] for t in tiles) - ty0 + 1) * 256))
for x, y in tiles: im.paste(Image.open(f"{src}/tiles/s2_14_{x}_{y}.jpg"), ((x - tx0) * 256, (y - ty0) * 256))
im.save(src + "/s2_near.png")
im = im.crop((int(x0 - tx0 * 256), int(y0 - ty0 * 256), int(x1 - tx0 * 256), int(y1 - ty0 * 256))).resize((int((x1 - x0) * S), int((y1 - y0) * S)))
raw = im.copy(); d = ImageDraw.Draw(im)
for w in ways.values():
    t = w.get("tags", {}); p = [((a - x0) * S, (b - y0) * S) for a, b in (px(nodes[i]["lat"], nodes[i]["lon"]) for i in w["nodes"] if i in nodes)]
    if len(p) < 2: continue
    if "building" in t: d.line(p, fill=(255, 90, 60))
    elif "highway" in t: d.line(p, fill=(255, 255, 0) if t["highway"] in ("primary", "secondary", "tertiary", "trunk") else (240, 240, 240))
    elif "waterway" in t: d.line(p, fill=(40, 160, 255), width=2)
    elif "historic" in t or "natural" in t: d.line(p, fill=(255, 0, 255))
im.save(src + "/map.png"); raw.save(src + "/sat.png"); print(im.size)
