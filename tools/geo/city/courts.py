# Open courts of Kabul's houses: the build takes only the outer line of an outline, so a school round a court stood there as one solid block, over the ways that go in. Here the finished tiles get them back from the open map, each such house as wings that touch:
#   python -I tools/geo/city/courts.py kabul public/data <kabul.osm.pbf>      (a second run changes nothing); then shops.mjs
# (numpy, shapely, osmium.) Courts under 50 m2 or narrower than 4 m stay shut. The wings keep the number of the house, so they look like one building.
import json, math, struct, sys, zlib
from pathlib import Path
import numpy as np, osmium, shapely, shapely.ops
from shapely.geometry import LineString, Polygon
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
from frame import Frame
from rehouse import light, read
from slopes import CITIES, M, PAD, T, heights

def wings(P: Polygon, holes: list[Polygon]) -> list[Polygon]:
    """two cuts just inside the long sides of each court leave no piece that goes round it"""
    out = [q for q in shapely.get_parts(P.difference(shapely.union_all(holes))) if q.geom_type == "Polygon"]
    for h in holes:
        r = np.array(h.minimum_rotated_rectangle.exterior.coords)[:4]; r = r if np.hypot(*(r[1] - r[0])) >= np.hypot(*(r[2] - r[1])) else np.roll(r, -1, 0); u = (r[1] - r[0]) / np.hypot(*(r[1] - r[0]))
        for a in (r[0] + (v := (r[2] - r[1]) / np.hypot(*(r[2] - r[1]))) * .4, r[2] - v * .4): out = [q for p in out for q in (shapely.get_parts(shapely.ops.split(p, LineString([a - u * 400, a + u * 400]))) if p.intersects(h.buffer(.5)) else [p])]
    out = [q.simplify(.15) for q in out]; small = [q for q in out if q.area < 12 or q.buffer(-.8).is_empty]; return [q for q in out if not any(q is s for s in small)]

def main(name: str, D: Path, pbf: Path) -> None:
    city = json.loads((CITIES / f"{name}.json").read_text()); g = Frame(city, (0, 0)); n, m = city["size"]; rel, need, way = [], set(), {}
    for o in osmium.FileProcessor(str(pbf)):
        if o.is_relation() and "building" in o.tags and (w := [q.ref for q in o.members if q.type == "w" and q.role == "inner"]): rel.append(w); need |= set(w)
    for o in osmium.FileProcessor(str(pbf)).with_locations():
        if o.is_way() and o.id in need: way[o.id] = g.xz(np.array([(q.lon, q.lat) for q in o.nodes if q.location.valid()]))
    tiles = {(i, k): [*read(D / f"{i}_{k}.bin")] for i in range(n) for k in range(m)}; H = [(c, h) for c, (_, j, _) in tiles.items() for h in j["own"]]; P = [Polygon(np.reshape(h["p"], (-1, 2))).buffer(0) for _, h in H]; tree = shapely.STRtree(P); court: dict = {}
    for q in (Polygon(way[w]).buffer(0) for ws in rel for w in ws if w in way and len(way[w]) > 3):
        if q.area < 50 or q.buffer(-2).is_empty: continue
        for j in tree.query(q, predicate="intersects"):
            if not H[j][1].get("hand") and P[j].intersection(q).area > .6 * q.area and P[j].area > 1.1 * q.area: court.setdefault(int(j), []).append(q.simplify(.3).intersection(P[j])); break
    new: dict = {}; sure = lambda h: (h["s"], *h["p"][:2])
    for j, holes in court.items():
        c, h = H[j]; G = heights(*tiles[c][1:]); W = wings(P[j], holes)
        if len(W) < 2: continue
        at = lambda x, z: G[min(M - 1, max(0, round((z + 2048 - c[1] * T) / 2) + 32)), min(M - 1, max(0, round((x + 2048 - c[0] * T) / 2) + 32))]; rows = []
        for q in sorted(W, key=lambda q: -q.area): p = shapely.geometry.polygon.orient(q, 1 if Polygon(np.reshape(h["p"], (-1, 2))).exterior.is_ccw else -1); a = np.round(np.array(p.exterior.coords)[:-1], 2); rows.append(h | dict(p=a.ravel().tolist(), lo=round(min(h["y"], *(float(at(*v)) for v in a)), 2)))
        new[sure(h)] = (c, rows); print(c, h.get("t"), round(P[j].area), "m2, courts", [round(q.area) for q in holes], "wings", [round(q.area) for q in W])
    head, body = light(D / "light.bin"); base = {(t[0], t[1]): t[2] for t in json.loads((D / "valley.json").read_text())["tiles"]}
    for t, p in zip(head, body):
        c = (t["i"], t["k"]); magic, j, rest = tiles[c]; w = 8 if t.get("roof") else 7; A = [*np.frombuffer(p[1], "<i2").reshape(-1, w).copy()]; was = json.dumps([j["own"], j["near"]])
        for k in ("own", "near"):
            for e, h in enumerate(j[k][:]):
                if sure(h) not in new: continue
                rows = new[sure(h)][1]; j[k][e] = rows[0]; j[k] += rows[1:]
                if k == "near": continue
                for f, h in enumerate(rows):
                    r = np.array(Polygon(np.reshape(h["p"], (-1, 2))).minimum_rotated_rectangle.exterior.coords)[:4]; a, d = r[1] - r[0], r[2] - r[1]; a, d = (d, a) if np.hypot(*a) < np.hypot(*d) else (a, d); q = r.mean(0)
                    v = np.rint([(q[0] + 2048 - c[0] * T - T / 2) * 16, (q[1] + 2048 - c[1] * T - T / 2) * 16, np.hypot(*a) * 8, np.hypot(*d) * 8, math.atan2(a[1], a[0]) / (2 * math.pi) % .5 * 10000, *A[e][5:]]).astype("<i2"); A[e if not f else len(A):e + 1 if not f else len(A)] = [v]
        if json.dumps([j["own"], j["near"]]) == was: continue
        p[1] = np.array(A, "<i2").tobytes(); t["houses"] = len(j["own"]); assert len(A) == len(j["own"]); u = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); u += b" " * (-len(u) % 4); (D / f"{c[0]}_{c[1]}.bin").write_bytes(zlib.compress(magic + struct.pack("<I", len(u)) + u + rest, 9))
    u = json.dumps(dict(tiles=head), separators=(",", ":")).encode(); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(u)) + u + b"".join(sum(body, [])), 9)); print("houses with courts", len(new))

if __name__ == "__main__": main(sys.argv[1], Path(sys.argv[2]) / sys.argv[1], Path(sys.argv[3]))
