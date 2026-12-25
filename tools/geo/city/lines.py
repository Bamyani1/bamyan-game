# Roads with their nodes, rivers, bridges and walls of a city from Overture, in the form of valley.json. Heights come later (ground.py).
# Names come from names.py: the open map carries political, military and private ones.
import json, math
from collections import Counter
from pathlib import Path
import duckdb, numpy as np, shapely
from scipy.ndimage import gaussian_filter1d
from shapely import STRtree
from shapely.geometry import LineString, Point
from roads3 import resample
from valley_lib import say
from frame import Frame

WIDE = dict(trunk=10, primary=9, secondary=8, tertiary=7, unclassified=5.5, residential=4.6, living_street=4, service=4.5, track=3.2, path=1.8, footway=1.8, pedestrian=3, steps=1.8)
LEAST = dict(unclassified=4.6, residential=3.2, living_street=3.2, service=3.4)    # lanes between walls get narrower, down to this
NAME = dict(trunk="primary", living_street="residential", pedestrian="footway", steps="path")
TAR = {"trunk", "primary", "secondary", "tertiary"}

def rows(f: Path, what: str = "*", where: str = "true") -> list[tuple]: return duckdb.sql(f"SELECT {what} FROM '{f}' WHERE {where} ORDER BY id").fetchall()
def smooth(v: np.ndarray) -> np.ndarray:
    if len(v) < 7: return v
    m = np.c_[gaussian_filter1d(v[:, 0], 1.0, mode="nearest"), gaussian_filter1d(v[:, 1], 1.0, mode="nearest")]; m[0], m[-1] = v[0], v[-1]; return m

def roads(g: Frame, raw: Path, houses: np.ndarray, first: int, called: dict[str, tuple[str, str]]) -> tuple[list[dict], list[list[float]]]:
    """roads with their points q (every 5 m); a and b are numbers of nodes, counted from `first`"""
    S = rows(raw / "segment.parquet", "id, g, class, connectors, road_flags, road_surface, access_restrictions, rec", "subtype = 'road'"); G = g.shapes([s[1] for s in S]); use: Counter = Counter()
    for s in S:
        n = len(s[3])
        for j, c in enumerate(s[3]): use[c["connector_id"]] += 2 if j in (0, n - 1) else 1
    nodes: list[list[float]] = []; num: dict = {}; out = []; tree = STRtree(houses); stat: Counter = Counter()
    def node(key: object, p: np.ndarray) -> int:
        if key not in num: num[key] = len(nodes); nodes.append([round(float(p[0]), 1), round(float(p[1]), 1)])
        return first + num[key]
    for (i, _, cls, con, flags, surf, deny, rec), L in zip(S, G):
        en, fa = called.get((rec or "").lstrip("w").split("@")[0], ("", ""))
        if cls not in WIDE: stat["left out"] += 1; continue
        fl = [(v, f["between"] or [0, 1]) for f in flags or [] for v in f["values"]]
        if any(v == "is_tunnel" for v, _ in fl): stat["tunnels"] += 1; continue
        one = any(d["access_type"] == "denied" and (d["when"] or {}).get("heading") == "backward" for d in deny or []); face = (surf or [{}])[0].get("value"); paved = face == "paved" or face is None and cls in TAR
        cut = [c for j, c in enumerate(con) if j in (0, len(con) - 1) or use[c["connector_id"]] > 1]
        for a, b in zip(cut[:-1], cut[1:]):
            piece = shapely.ops.substring(L, a["at"], b["at"], normalized=True); inside = piece.intersection(g.zone)
            for q in getattr(inside, "geoms", [inside]):
                if q.geom_type != "LineString" or q.length < 1.5: continue
                p = np.array(q.coords); ends = [math.dist(p[0], piece.coords[0]) > .5, math.dist(p[-1], piece.coords[-1]) > .5]
                if any(ends) and q.length < 30: stat["stubs at the edge"] += 1; continue
                v = smooth(np.array(resample(p, 5))); w = 7 if one and cls in ("trunk", "primary", "secondary") else WIDE[cls]
                if cls in LEAST and q.length > 24:
                    at = shapely.points([q.interpolate(s).coords[0] for s in np.arange(8, q.length - 8, 4)]); d = shapely.distance(at, houses[tree.nearest(at)]); w = min(w, max(LEAST[cls], round(2 * float(np.percentile(d, 15)) - .6, 1)))
                mid = (a["at"] + b["at"]) / 2; keys = [(i, "in", a["at"]) if ends[0] else a["connector_id"], (i, "out", b["at"]) if ends[1] else b["connector_id"]]
                out.append(dict(cls=NAME.get(cls, cls), w=w, paved=paved, oneway=one, name=fa, en=en, a=node(keys[0], v[0]), b=node(keys[1], v[-1]), q=v, out=[int(e) for e in ends], bridge=any(n == "is_bridge" and lo <= mid <= hi for n, (lo, hi) in fl)))
    say("roads", len(out), "km", round(sum(LineString(r["q"]).length for r in out) / 1000), "nodes", len(nodes), dict(stat)); return out, nodes

def rivers(g: Frame, raw: Path) -> list[dict]:
    """rivers and streams, each running down as it is drawn on the map; small drains are left out"""
    L: dict = {}; main = g.city["main_rivers"]
    for i, t, c, rec in rows(raw / "water.parquet", "id, g, class, rec", "g LIKE 'LINE%'"):
        if c in ("river", "stream", "canal"): L.setdefault((c, rec[1:].split("@")[0]), []).append(shapely.from_wkt(t))
    out = []
    for (c, way), parts in sorted(L.items()):
        line = shapely.transform(shapely.line_merge(shapely.MultiLineString(parts)), g.xz).intersection(g.zone)
        for q in getattr(line, "geoms", [line]):
            if q.geom_type == "LineString" and q.length > 60: out.append(dict(w=main.get(way, dict(river=8, stream=2.4, canal=3)[c]), p=smooth(np.array(resample(np.array(q.coords)[:, :2], 6))), way=way))
    say("water", [(r["way"], r["w"], round(LineString(r["p"]).length)) for r in out if r["w"] > 4], "small", sum(r["w"] <= 4 for r in out)); return out

def bridges(R: list[dict], W: list[dict]) -> list[dict]:
    """where a road for cars crosses water, lying along the road"""
    B = []; water = [(LineString(r["p"]), r["w"]) for r in W]; tree = STRtree([w for w, _ in water])
    for r in sorted(R, key=lambda r: -r["w"]):
        if r["cls"] == "track": continue
        L = LineString(r["q"])
        for j in sorted(tree.query(L, predicate="intersects")):
            w, wide = water[j]; x = L.intersection(w)
            for q in getattr(x, "geoms", [x]):
                if q.geom_type != "Point" or any(math.dist((q.x, q.y), (b["x"], b["z"])) < max(b["len"], b["w"]) / 2 + 3 for b in B): continue
                s = L.project(q); a, b = L.interpolate(max(0, s - 3)), L.interpolate(min(L.length, s + 3)); d = w.project(q); c, e = w.interpolate(max(0, d - 4)), w.interpolate(d + 4); u, v = np.array([b.x - a.x, b.y - a.y]), np.array([e.x - c.x, e.y - c.y])
                sin = max(.45, abs(u[0] * v[1] - u[1] * v[0]) / max(math.hypot(*u) * math.hypot(*v), 1e-6)); B.append(dict(x=round(q.x, 1), z=round(q.y, 1), y=0., yaw=round(math.atan2(u[0], u[1]), 3), w=round(r["w"] + (1.4 if r["w"] >= 3 else .8), 1), len=round(min(40, wide / sin + (12 if wide > 7 else 4)), 1)))
    say("bridges", len(B)); return B

def walls(g: Frame, raw: Path) -> list[dict]:
    out = []
    for _, t, c in rows(raw / "infrastructure.parquet", "id, g, class", "class IN ('wall', 'fence', 'city_wall') AND g LIKE 'LINE%'"):
        q = g.shapes([t])[0].intersection(g.zone); out += [dict(k="fence" if c == "fence" else "wall", h=1.8 if c == "fence" else 2.4, p=[round(v, 1) for p in s.coords for v in p]) for s in getattr(q, "geoms", [q]) if s.geom_type == "LineString" and s.length > 1]
    say("walls and fences", len(out)); return out
