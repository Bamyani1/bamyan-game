# Roads with their nodes, rivers, bridges and walls of a city from Overture, in the form of valley.json. Heights come later (ground.py).
# Names come from names.py: the open map carries political, military and private ones.
import json, math
from collections import Counter
from pathlib import Path
import duckdb, numpy as np, shapely
from scipy.ndimage import gaussian_filter1d, median_filter
from shapely import STRtree
from shapely.geometry import LineString, Point
from roads3 import resample
from valley_lib import say
from valley_roads import clear, onward
from frame import Frame

WIDE = dict(trunk=10, primary=9, secondary=8, tertiary=7, unclassified=5.5, residential=4.6, living_street=4, service=4.5, track=3.2, path=1.8, footway=1.8, pedestrian=3, steps=1.8)
LEAST = dict(unclassified=4.6, residential=3.2, living_street=3.2, service=3.4)    # lanes between walls get narrower, down to this
NAME = dict(trunk="primary", living_street="residential", pedestrian="footway", steps="path")
WET = dict(river=8, stream=2.4, canal=3)
BANK = 8.                                     # the slopes of both banks together: the map draws the bed from wall to wall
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
                keys = [(i, *p[0]) if ends[0] else a["connector_id"], (i, *p[-1]) if ends[1] else b["connector_id"]]
                deck = [tuple((min(max(v, a["at"]), b["at"]) - a["at"]) / (b["at"] - a["at"]) * q.length for v in t) for n, t in fl if n == "is_bridge" and t[1] > a["at"] and t[0] < b["at"]] if not any(ends) else []
                if any(ends) and g.city.get("dry_beds"): deck = [tuple(q.project(L.interpolate(v, normalized=True)) for v in t) for n, t in fl if n == "is_bridge" and a["at"] <= t[0] and t[1] <= b["at"] and q.distance(L.interpolate(t[0], normalized=True)) < .1]
                out.append(dict(cls=NAME.get(cls, cls), map=cls, w=w, paved=paved, oneway=one, name=fa, en=en, a=node(keys[0], v[0]), b=node(keys[1], v[-1]), q=v, out=[int(e) for e in ends], deck=deck))
    say("roads", len(out), "km", round(sum(LineString(r["q"]).length for r in out) / 1000), "nodes", len(nodes), dict(stat)); return out, nodes

def join(parts: list[tuple[str, object]]) -> list[tuple[list[str], np.ndarray]]:
    """short ways of one kind that go on in each other, kept in the direction in which they are drawn: numbers of the ways and the points"""
    P = [(n, np.array(q.coords)[:, :2]) for n, q in parts]; key = lambda p: (round(p[0], 1), round(p[1], 1)); start, end = Counter(key(p[0]) for _, p in P), Counter(key(p[-1]) for _, p in P); go = {key(p[0]): i for i, (_, p) in enumerate(P)}; on = lambda i: (k := key(P[i][1][-1])) in go and start[k] == end[k] == 1
    fed = {go[key(P[i][1][-1])] for i in range(len(P)) if on(i)}; out, done = [], set()
    for i in [*(i for i in range(len(P)) if i not in fed), *range(len(P))]:                    # the last ones: rings
        if i in done: continue
        n, L = [], []
        while i not in done:
            done.add(i); n.append(P[i][0]); L.append(P[i][1] if not L else P[i][1][1:])
            if on(i): i = go[key(P[i][1][-1])]
        out.append((n, np.concatenate(L)))
    return out

def across(p: np.ndarray, bed: object, reach: float = 70.) -> np.ndarray:
    """how wide the river bed of the map is at each point of its line, 0 where the map has none"""
    t = np.gradient(p, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; out = np.zeros(len(p))
    for i, x in enumerate(shapely.intersection(shapely.linestrings(np.stack([p - n * reach, p + n * reach], 1)), bed)): m = shapely.Point(p[i]); out[i] = max((q.length for q in getattr(x, "geoms", [x]) if q.distance(m) < 1), default=0)
    return out

def rivers(g: Frame, raw: Path) -> list[dict]:
    """rivers, streams and canals, each running down as it is drawn on the map; small drains are left out. A river as wide as its bed on the map is cut where its width changes; `on` names the piece it goes on in"""
    kinds: dict = {}; main = g.city["main_rivers"]; bed = []; wild = g.city.get("beds", []); drawn = {n for b in wild for n in b["ways"]}
    for i, t, c, rec, sub in rows(raw / "water.parquet", "id, g, class, rec, subtype"):
        q = g.shapes([t])[0]
        if sub == "river" and "Polygon" in q.geom_type: bed.append(shapely.make_valid(q))
        if c in WET and (n := rec[1:].split("@")[0]) not in drawn: kinds.setdefault(c, []).extend((n, s) for s in getattr(q, "geoms", [q]) if s.geom_type == "LineString")
    out = []; bed = shapely.union_all(bed) if bed else None
    for c, parts in sorted(kinds.items()):
        for ways, p in join(parts):
            line = LineString(p).intersection(g.zone); w = max(main.get(n, 0) for n in ways) or WET[c]
            for q in getattr(line, "geoms", [line]):
                if q.geom_type != "LineString" or q.length <= 60: continue
                p = smooth(np.array(resample(np.array(q.coords)[:, :2], 6))); wide = across(p, bed) if bed is not None and c == "river" else np.zeros(1)
                if (wide > 0).mean() < .7: out.append(dict(w=w, p=p, way=ways[0], n=len(ways))); continue
                v = np.interp(np.arange(len(p)), np.flatnonzero(wide > 0), wide[wide > 0]); v = np.clip(gaussian_filter1d(median_filter(v, 9, mode="nearest"), 8, mode="nearest") - BANK, 5, 46); a = 0; pieces = []
                for k in range(1, len(p) + 1):           # a new piece where the width is 3 m off, 60 m long at least
                    if k == len(p) or abs(v[k] - v[a:k].mean()) > 3 and k - a >= 10 and len(p) - k >= 10: pieces.append((a, min(k, len(p) - 1))); a = k
                first = len(out)
                for n, (a, b) in enumerate(pieces): out.append(dict(w=round(float(v[a:b + 1].mean()), 1), p=p[a:b + 1], way=ways[0], n=len(ways)) | ({"on": first + n + 1} if n + 1 < len(pieces) else {}))
    for b in wild:                               # low water in a wide bed of gravel, both drawn after the satellite picture: the map has only a rough line
        q = shapely.transform(LineString(b["line"]), g.xz).intersection(g.zone); out.append(dict(w=b["w"], p=smooth(np.array(resample(np.array(q.coords), 6))), way=b["ways"][0], n=1, bed=shapely.transform(shapely.Polygon(b["bed"]), g.xz)))
    say("water", [(r["way"], r["w"], round(LineString(r["p"]).length)) for r in out if r["w"] > 4], "small", sum(r["w"] <= 4 for r in out), "km", round(sum(LineString(r["p"]).length for r in out if r["w"] <= 4) / 1000, 1), "joined of", sum(r["n"] for r in out if r["w"] <= 4), "ways"); return out

def lakes(g: Frame, raw: Path) -> list:
    """still water of more than 2000 m2 inside the city"""
    Q = [shapely.make_valid(q).intersection(g.zone) for _, t in rows(raw / "water.parquet", "id, g", "subtype IN ('lake', 'pond', 'reservoir', 'water') AND g LIKE '%POLYGON%'") for q in g.shapes([t])]; return [p for q in Q for p in shapely.get_parts(q) if p.geom_type == "Polygon" and p.area > 2000]

def bridges(R: list[dict], W: list[dict]) -> list[dict]:
    """where a road crosses water, lying along the road; as long as the map says, where the bridge is straight"""
    B = []; water = [(LineString(r["p"]), r["w"]) for r in W]; tree = STRtree([w for w, _ in water])
    nxt = onward(R, 0); G = [LineString(r["q"]) for r in R]; road = STRtree(G)
    for i in sorted(range(len(R)), key=lambda i: -R[i]["w"]):
        r, L = R[i], G[i]
        if r["cls"] == "track": continue
        for j in sorted(tree.query(L, predicate="intersects")):
            w, wide = water[j]; x = L.intersection(w)
            for q in getattr(x, "geoms", [x]):
                if q.geom_type != "Point" or any(math.dist((q.x, q.y), (b["x"], b["z"])) < max(b["len"], b["w"]) / 2 + 3 for b in B): continue
                s = L.project(q); a, b = L.interpolate(max(0, s - 3)), L.interpolate(min(L.length, s + 3)); d = w.project(q); c, e = w.interpolate(max(0, d - 4)), w.interpolate(d + 4); u, v = np.array([b.x - a.x, b.y - a.y]), np.array([e.x - c.x, e.y - c.y])
                sin = max(.45, abs(u[0] * v[1] - u[1] * v[0]) / max(math.hypot(*u) * math.hypot(*v), 1e-6)); B.append(dict(x=round(q.x, 1), z=round(q.y, 1), y=0., yaw=round(math.atan2(u[0], u[1]), 3), w=round(r["w"] + (1.4 if r["w"] >= 3 else .8), 1), len=round(min(70, wide / sin + (12 if wide > 7 else 4)), 1)))
                for lo, hi in r["deck"]:
                    e0, e1, m = (L.interpolate(v) for v in (lo, hi, (lo + hi) / 2))
                    if lo - 5 < s < hi + 5 and B[-1]["len"] < hi - lo < 320 and e0.distance(e1) > .985 * (hi - lo): B[-1] |= dict(x=round(m.x, 1), z=round(m.y, 1), yaw=round(math.atan2(e1.x - e0.x, e1.y - e0.y), 3), len=round(hi - lo, 1))
                b = B[-1]; own = {i} | {nxt[i, e][0] for e in (0, 1) if (i, e) in nxt}; by = [(G[k], R[k]["w"], k in own) for k in road.query(Point(b["x"], b["z"]).buffer(b["len"] / 2 + 20))]   # no railing across the road at its end
                clear(b, [(q, v / 2 + (1. if v >= 3 else .5)) for q, v, mine in by if not mine], [(q, v / 2 + .3) for q, v, mine in by if mine], w, wide, b["len"] > 70)
    say("bridges", len(B), "over 40 m", [(b["x"], b["z"], b["len"]) for b in B if b["len"] > 40]); return B

def walls(g: Frame, raw: Path) -> list[dict]:
    out = []
    for _, t, c in rows(raw / "infrastructure.parquet", "id, g, class", "class IN ('wall', 'fence', 'city_wall') AND g LIKE 'LINE%'"):
        q = g.shapes([t])[0].intersection(g.zone); out += [dict(k="fence" if c == "fence" else "wall", h=dict(fence=1.8, wall=2.4, city_wall=5.)[c], p=[round(v, 1) for p in s.coords for v in p]) for s in getattr(q, "geoms", [q]) if s.geom_type == "LineString" and s.length > 1]
    say("walls and fences", len(out)); return out
