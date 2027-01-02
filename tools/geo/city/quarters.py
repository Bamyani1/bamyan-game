# The kinds of quarter of a city where nobody drew them, for cities/<name>_zones.json (read by kinds.py): python -I tools/geo/city/quarters.py kabul_wide <work> <public/data> <kabul.osm.pbf>   (numpy, scipy, shapely, osmium)
# MIL, CAMPUS, GREEN: land use of the open map. The others are measured on a grid of 64 m from the houses within 90 m: HILL where the ground climbs 15 % or more, PLANNED where the houses stand in line with each other (.9 of 1) and are 70 m2 or more, else INFORMAL; these two limits give back 88 % of the quarters of today's Kabul.
# "drawn" in cities/<name>.json goes first: quarters read off the picture by eye. The rule is the one of the first map (sangar/kabul/README.md); `of` names the older city whose own quarters the rule is held against.
import json, struct, sys, zlib
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, osmium, shapely
from scipy.ndimage import median_filter
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Polygon, box
from frame import load
HERE = Path(__file__).resolve().parents[1] / "cities"; CELL, REACH = 64, 90
USE = dict(MIL={"landuse": {"military"}}, CAMPUS={"amenity": {"school", "university", "college", "hospital"}}, GREEN={"leisure": {"park", "garden", "pitch", "stadium", "recreation_ground"}, "landuse": {"cemetery", "farmland", "orchard", "grass", "meadow", "recreation_ground", "forest", "village_green"}})

name, work, data, pbf = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]; city, g = load(name, False)
q, size, turn, hang = [], [], [], []
for i, k in g.tiles:
    b = zlib.decompress((data / name / f"{i}_{k}.bin").read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); S = 577 * 577; d = np.frombuffer(b, np.uint8, 2 * S, 8 + n).astype(np.int64); H = ((d[:S] + (d[S:] << 8)).reshape(577, 577).cumsum(0).cumsum(1) & 0xffff) / 100
    gz, gx = np.gradient(H[::4, ::4], 8); slope = np.hypot(gx, gz)
    for h in j["own"]:
        p = np.array(h["p"]).reshape(-1, 2); e = np.roll(p, -1, 0) - p; l = np.hypot(*e.T); m = p.mean(0); a = abs(np.dot(p[:, 0], np.roll(p[:, 1], -1)) - np.dot(p[:, 1], np.roll(p[:, 0], -1))) / 2
        if a < 20: continue
        t = np.angle((l * np.exp(4j * np.arctan2(e[:, 1], e[:, 0]))).sum()) / 4; c = ((m - [1024 * i - 2048 - 64, 1024 * k - 2048 - 64]) / 8).astype(int).clip(0, 144); q.append(m); size.append(a); turn.append(t); hang.append(slope[c[1], c[0]])
q, size, turn, hang = map(np.array, (q, size, turn, hang)); tree = cKDTree(q)
X, Z = np.arange(g.wx + CELL / 2, g.wx + g.wide, CELL), np.arange(g.wz + CELL / 2, g.wz + g.deep, CELL); G = np.zeros((len(Z), len(X)), int); stat = np.zeros((len(Z), len(X), 3))      # 0 nothing 1 HILL 2 PLANNED 3 INFORMAL
for v, z in enumerate(Z):
    for u, near in enumerate(tree.query_ball_point(np.c_[X, np.full(len(X), z)], REACH)):
        if len(near) < 8: continue
        line = abs((np.exp(4j * turn[near])).mean()); stat[v, u] = np.median(hang[near]), line, np.median(size[near]); G[v, u] = 1 if stat[v, u, 0] >= .15 else 2 if line >= city.get("in_line", .9) and stat[v, u, 2] >= city.get("plan_from", 70) else 3
G = np.where(G > 0, median_filter(G, 3), 0); G = np.where((G == 0) & (stat[..., 2] > 0), 3, G)
Z_ = [dict(id=z, how="drawn by eye on the satellite picture of 2022", wkt=shapely.to_wkt(Polygon([(float(a), float(b)) for a, b in zip(*g.lonlat(*np.array(p).reshape(-1, 2).T))]), rounding_precision=6)) for z, p in city.get("drawn", [])]
land = {z: [] for z in USE}
for o in osmium.FileProcessor(pbf).with_locations().with_areas():
    if not o.is_area(): continue
    for z, w in USE.items():
        if any(o.tags.get(k) in v for k, v in w.items()):
            for r in o.outer_rings():
                c = g.xz(np.array([[n.lon, n.lat] for n in r if n.location.valid()])) if len(r) > 3 else []
                if len(c) > 3 and (P := Polygon(c).buffer(0)).area > 1500 and P.intersects(g.zone): land[z].append(P)
back = lambda P: shapely.transform(P, lambda a: np.c_[g.lonlat(a[:, 0], a[:, 1])]); out = lambda z, how, P: dict(id=z, how=how, wkt=shapely.to_wkt(back(shapely.simplify(P, 2)), rounding_precision=6))
Z_ += [out(z, "OSM land use", shapely.union_all(l)) for z, l in land.items() if l]; how = {1: ("HILL", "measured: median slope 15 % or more within 90 m"), 2: ("PLANNED", "measured: houses aligned and median footprint of 70 m2 or more"), 3: ("INFORMAL", "measured: slope under 15 %, houses not aligned or small")}
for n, (z, h) in how.items(): Z_.append(out(z, h, shapely.union_all([box(X[u] - CELL / 2, Z[v] - CELL / 2, X[u] + CELL / 2, Z[v] + CELL / 2) for v, u in zip(*np.nonzero(G == n))])))
Z_ = [dict(z, wkt=z["wkt"]) for z in Z_]; (HERE / f"{name}_zones.json").write_text(json.dumps(Z_, separators=(",", ":"))); print("quarters", Counter(how[int(n)][0] for n in G[G > 0]), {z: len(l) for z, l in land.items()})
if "of" in city:
    old = json.loads((HERE / f"{city['of']}_zones.json").read_text()); A = {z["id"]: g.shapes([z["wkt"]])[0] for z in old if z["id"] in ("HILL", "PLANNED", "INFORMAL")}; t = Counter()
    for v, z in enumerate(Z):
        for u, x in enumerate(X):
            if G[v, u] and (w := next((n for n, P in A.items() if P.contains(shapely.Point(x, z))), None)): t[w, how[int(G[v, u])][0]] += 1
    print("held against", city["of"], dict(t), "alike", round(sum(n for (a, b), n in t.items() if a == b) / max(1, sum(t.values())), 2))
