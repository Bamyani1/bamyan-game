# Cuts the main streets and places of a city out of the open map, for the levels full, road and quiet (sangar/plan/city-format.md, section 8):
# uv run --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba --with duckdb python -I tools/geo/city/streets.py mazar <work> <folder>
# Reads cities/<name>_streets.json: for each street the points it runs through (lat, lon), for each place its middle and size. Needs <work>/raw of city.py. Writes streets.geojson and places.csv.
# part "line": the shortest way along mapped roads, one line for each street. part "other side": second carriageways and ramps beside it.
import csv, json, math, sys
from collections import Counter, defaultdict
from heapq import heappop, heappush
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, shapely
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, MultiLineString
from frame import Frame, load
from lines import rows
from valley_lib import STAY

DEAR = dict(trunk=1, primary=1, secondary=1, tertiary=1.1, unclassified=1.2, residential=1.25, living_street=1.25, pedestrian=1.25, service=1.6, track=2)   # a way along lanes counts as longer; footways only where nothing else goes
BIG = ("trunk", "primary", "secondary", "tertiary")
BESIDE = 32                                  # metres to a second carriageway

class Net:
    """all mapped roads, cut where they meet"""
    def __init__(self, g: Frame, raw: Path) -> None:
        S = rows(raw / "segment.parquet", "id, g, class, connectors", "subtype = 'road'"); use = Counter(c["connector_id"] for s in S for c in s[3]); self.e: list[tuple] = []; self.next = defaultdict(list); at: dict = {}
        for (_, _, cls, con), L in zip(S, g.shapes([s[1] for s in S])):
            cut = [c for j, c in enumerate(con) if j in (0, len(con) - 1) or use[c["connector_id"]] > 1]
            for a, b in zip(cut[:-1], cut[1:]):
                q = shapely.ops.substring(L, a["at"], b["at"], normalized=True)
                if q.geom_type != "LineString" or q.length < .1: continue
                n, i, j = len(self.e), a["connector_id"], b["connector_id"]; self.e.append((cls, q)); at[i], at[j] = q.coords[0], q.coords[-1]; c = q.length * DEAR.get(cls, 3); self.next[i].append((j, n, c)); self.next[j].append((i, n, c))
        self.id = list(at); self.tree = cKDTree(np.array([at[i] for i in self.id])); self.geo = STRtree([q for _, q in self.e])
    def way(self, p: tuple, q: tuple) -> list[int]:
        """numbers of the pieces from the crossing nearest to p to the one nearest to q"""
        (dp, a), (dq, b) = self.tree.query(p), self.tree.query(q); a, b = self.id[a], self.id[b]
        if max(dp, dq) > 60: raise SystemExit(f"no road within 60 m: {p} {q}")
        best = {a: 0.}; by: dict = {}; todo = [(0., a)]
        while todo:
            d, i = heappop(todo)
            if i == b: break
            if d > best[i]: continue
            for j, n, c in self.next[i]:
                if d + c < best.get(j, math.inf): best[j] = d + c; by[j] = (i, n); heappush(todo, (d + c, j))
        if b not in best: raise SystemExit(f"no way from {p} to {q}")
        out = []
        while b != a: b, n = by[b]; out.append(n)
        return out[::-1]
    def beside(self, line: list[int]) -> list[int]:
        L = shapely.union_all([self.e[n][1] for n in line]); near = L.buffer(BESIDE); out = []
        for n in sorted(set(self.geo.query(near, predicate="contains")) - set(line)):
            cls, q = self.e[n]; a, b = q.coords[0], q.coords[-1]; p, r = (L.interpolate(L.project(shapely.Point(v))) if L.geom_type == "LineString" else shapely.ops.nearest_points(L, shapely.Point(v))[0] for v in (a, b)); u, v = (b[0] - a[0], b[1] - a[1]), (r.x - p.x, r.y - p.y); k = math.hypot(*u) * math.hypot(*v)
            if cls in BIG and (q.length < 60 or k and abs(u[0] * v[0] + u[1] * v[1]) / k > .8): out.append(n)
        return out

def joined(q: list[LineString]) -> LineString:
    """pieces in their order as one line"""
    p = list(q[0].coords)
    if len(q) > 1 and min(math.dist(p[0], q[1].coords[e]) for e in (0, -1)) < min(math.dist(p[-1], q[1].coords[e]) for e in (0, -1)): p.reverse()
    for s in q[1:]: c = list(s.coords); p += (c if math.dist(p[-1], c[0]) <= math.dist(p[-1], c[-1]) else c[::-1])[1:]
    return LineString(p)

def ends(g: Frame, net: Net) -> list[tuple[str, float, float]]:
    """main roads where the playable ground ends"""
    rim = g.zone.buffer(-STAY, join_style="mitre").exterior; out: list = []
    for cls in BIG:
        for c, q in net.e:
            if c != cls: continue
            x = q.intersection(rim)
            for p in getattr(x, "geoms", [x]):
                if p.geom_type == "Point" and all(math.dist((p.x, p.y), o[1:]) > 45 for o in out): out.append((cls, p.x, p.y))
    return sorted(out, key=lambda o: math.atan2(o[1] - g.cx, g.cz - o[2]) % (2 * math.pi))        # clockwise from the north

def main() -> None:
    name, work, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]); _, g = load(name, False); J = json.loads((Path(__file__).resolve().parents[1] / "cities" / f"{name}_streets.json").read_text()); net = Net(g, work / "raw"); F = []; out.mkdir(parents=True, exist_ok=True)
    deg = lambda q: shapely.transform(q, lambda a: np.round(np.c_[g.lonlat(a[:, 0], a[:, 1])], 6)); xz = lambda p: tuple(g.xz(np.array([[p[1], p[0]]]))[0]); taken: set = set(); W = [(s, [n for a, b in zip(s["via"][:-1], s["via"][1:]) for n in net.way(xz(a), xz(b))]) for s in J["streets"]]
    for _, w in W: taken |= set(w)
    for s, w in W:
        base = {k: s[k] for k in ("id", "show_en", "show_fa", "missions")}; L = joined([net.e[n][1] for n in w]).intersection(g.zone); F.append((dict(base, part="line", length_m=round(L.length)), L)); o = [n for n in net.beside(w) if n not in taken]; taken |= set(o)
        if o: M = MultiLineString([net.e[n][1] for n in o]); F.append((dict(base, part="other side", length_m=round(M.length)), M))
    J_ = dict(type="FeatureCollection", about=f"{J['about']} Lines from OpenStreetMap via Overture (ODbL). part line = one line for each street; other side = second carriageway and ramps beside it.", features=[dict(type="Feature", properties=p, geometry=json.loads(shapely.to_geojson(deg(q)))) for p, q in F])
    (out / "streets.geojson").write_text(json.dumps(J_, ensure_ascii=False)); X = ends(g, net)
    with (out / "places.csv").open("w", newline="") as f:
        w = csv.writer(f); w.writerow("id,kind,what,lat,lon,radius_m,missions,how_sure,rule,show_en,show_fa".split(","))
        for p in J["places"]: w.writerow([p["id"], p.get("kind", "place"), p["what"], *p["at"], p.get("radius", ""), p.get("missions", ""), p.get("sure", "map"), p.get("rule", ""), p.get("show_en", ""), p.get("show_fa", "")])
        for i, (c, x, z) in enumerate(X, 1): lo, la = g.lonlat(np.array([x]), np.array([z])); w.writerow([f"X{i}", "edge", f"{c} road leaves the playable ground", round(float(la[0]), 5), round(float(lo[0]), 5), "", "", "map", "", "", ""])
    for p, _ in F: print(p["id"], p["show_en"], p["part"], p["length_m"])
    print("km in one line", round(sum(p["length_m"] for p, _ in F if p["part"] == "line") / 1000, 1), "with the other sides", round(sum(p["length_m"] for p, _ in F) / 1000, 1), "edges", len(X))

if __name__ == "__main__": main()
