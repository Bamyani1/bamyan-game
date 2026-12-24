# Lines of the valleys from the open map: roads and their nodes, rivers, bridges, walls, points and places. Heights come later (valley_ground.py).
# Works like roads3.py; what the town already has at its edge (nodes, rivers) goes on from there.
import json, math, re
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter1d
from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge
from common import ll2xz
from roads3 import DARI, LEAST, OUT, ROADS, WID, arabic, crossings, line, names, osm, resample
from valley_lib import HALF, Grid, Town, dense, say, ss

Osm = tuple[dict, dict]
EDGE = HALF - 2                             # the roads of the town end here
STUB = 30                                   # shorter road ends at the outer edge are left out
MAIN = {565058362, 444716537, 337593838, 337592901, 337590889}       # the Bamyan river and the Surkhab below Shahr-e Zohak
SIDE = {388321434, 553071492, 765205999, 390329950, 390329955, 388591607}   # Foladi, Kakrak, Ahangaran, Somara, its mouth, Kalu
DRAWN_UP = {390329937}                      # drawn against the stream
BROOK = {390329937: 3.0, 339072112: 2.4}   # not 1057488424: a small canal along the slope at Qoul-i Akram, the 30 m heights would put it on a dam 13 m high
NAMES = {  # way name on the map -> name, English, Dari
    "Kabul-Hajigak-Bamyan Highway": ("Kabul-Hajigak-Bamyan Highway", "Kabul - Hajigak - Bamyan Highway", "سرک کابل – حاجی‌گک – بامیان"),
    "از شش پل الی زیر کوتل": ("از شش پل الی زیر کوتل", "Shash Pul - Zir-e Kotal Road", "سرک شش پل – زیر کوتل"),
    "14.59 km Road Bamyan-Kabul Highway to Amirdad": ("Amirdad Road", "Amirdad Road", "سرک امیرداد"), "15 km Road from Do Rahi to Dara-e-Sadat": ("Dara-e-Sadat Road", "Do Rahi - Dara-e Sadat Road", "سرک دوراهی – دره سادات"),
    "Sarqal road Gunners": ("", "", "")}

def segs(g: object) -> list[LineString]: return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "LineString" and q.length > 0]
def along(L: LineString, g: object) -> list[np.ndarray]:
    """the parts of g (cut out of L), in the direction of L and in their order"""
    m = linemerge(MultiLineString(segs(g))) if len(segs(g)) > 1 else g; out = []
    for q in segs(m):
        p = np.array(q.coords)[:, :2]; k = min(len(p) - 1, max(1, len(p) // 2)); a, b = L.project(Point(p[k - 1])), L.project(Point(p[k])); out.append((min(a, b), p if a <= b else p[::-1]))
    return [p for _, p in sorted(out, key=lambda v: v[0])]

# ---- rivers
def rivers(g: Grid, now: Osm, town: Town) -> list[dict]:
    """w, p (points every 6 m, running down), y0/y1: level at an end that joins the town, core: 1 where the line is the town's own"""
    lines = []; ways = now[1]
    main = linemerge([LineString(line(now, ways[w][0])) for w in sorted(MAIN) if w in ways]); mains = segs(main)
    for q in mains:
        p = np.array(q.coords); lines.append((11.0, p if p[0, 0] < p[-1, 0] else p[::-1]))
    som = linemerge([LineString(line(now, ways[w][0])) for w in (390329950, 390329955)])
    for w in sorted(SIDE - {390329950, 390329955}): lines.append((5.0, np.array(line(now, ways[w][0]))))
    for q in segs(som): p = np.array(q.coords); lines.append((5.0, p if p[0, 1] > p[-1, 1] else p[::-1]))
    for w, wd in sorted(BROOK.items()):
        if w in ways: p = np.array(line(now, ways[w][0])); lines.append((wd, p[::-1] if w in DRAWN_UP else p))
    have = [np.c_[np.array(r["p"]).reshape(-1, 2), r["y"]] for r in town.J["rivers"]]; out = []; inside = box(-HALF, -HALF, HALF, HALF)
    for wd, p in lines:
        L = LineString(p)
        for q in along(L, L.intersection(g.area)):
            if LineString(q).length < 40: continue
            r = dict(w=wd, y0=None, y1=None); tail0 = tail1 = None
            for e in (0, -1):                    # an end at the edge of the town goes on where the town's river stops
                if abs(max(abs(q[e])) - HALF) > 1.5 or not inside.buffer(1.5).contains(Point(q[e])): continue
                best = None
                for c in have:
                    o = np.abs(c[:, :2]).max(1) > HALF; near = np.hypot(*(c[:, :2] - q[e]).T)
                    if near.min() > 90: continue
                    for s in range(len(c) - 1):
                        if o[s] != o[s + 1]:
                            a, b = c[s], c[s + 1]; i = int(np.argmax(np.maximum(np.abs(a[:2]), np.abs(b[:2])))); t = (math.copysign(HALF, (a if o[s] else b)[i]) - a[i]) / (b[i] - a[i]); x = a + (b - a) * t; d = math.dist(x[:2], q[e])
                            if best is None or d < best[0]: best = (d, np.vstack([x, c[s + 1:] if o[s + 1] else c[s::-1]]))
                    for s in (0, len(c) - 1):       # or ends just inside
                        d = math.dist(c[s, :2], q[e])
                        if HALF - np.abs(c[s, :2]).max() < 12 and not o[s] and d < 30 and (best is None or d < best[0]): best = (d, c[s:s + 1])
                if best is None: say("river without a partner in the town", wd, q[e].round()); continue
                say("river joins the town", wd, q[e].round(), "off", round(best[0], 1), "level", round(float(best[1][0, 2]), 2)); t = best[1]
                k = int(np.abs(t[:, :2]).max(1).argmax()) if len(t) > 1 else 0; t = t[:k + 1]        # as far as it runs outside
                if e == 0: tail0 = t; r["y0"] = float(t[0, 2])
                else: tail1 = t; r["y1"] = float(t[0, 2])
            q = resample(q, 6)
            if len(q) > 6: m = np.c_[gaussian_filter1d(q[:, 0], 1.0, mode="nearest"), gaussian_filter1d(q[:, 1], 1.0, mode="nearest")]; m[0], m[-1] = q[0], q[-1]; q = m
            def join(q: np.ndarray, t: np.ndarray) -> np.ndarray:
                end = t[-1, :2]; d = np.hypot(*(q - end).T); k = int(d[:60].argmin()); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q[k:], axis=0).T))]; f = 1 - ss(s / max(60., 5 * d[k]))
                return np.vstack([t[:-1, :2], q[k:] + (end - q[k]) * f[:, None]])
            if tail0 is not None: q = join(q, tail0)
            if tail1 is not None: q = join(q[::-1], tail1)[::-1]
            r["n0"], r["n1"] = 0 if tail0 is None else len(tail0), 0 if tail1 is None else len(tail1)
            r["t0"], r["t1"] = (None if t is None else t[:, 2].tolist() for t in (tail0, tail1)); r["p"] = q.round(2).ravel().tolist(); out.append(r)
    return out

# ---- roads
def ways(g: Grid, now: Osm) -> list[list]:
    """all roads near the tiles as [tags, points, node keys]; loose ends and unmarked crossings are joined"""
    zone = g.area.buffer(200); L = [[t, line(now, nd), [i for i in nd if i in now[0]]] for w, (nd, t, _) in sorted(now[1].items()) if t.get("highway") in WID]
    L = [w for w in L if len(w[1]) > 1 and LineString(w[1]).intersects(zone)]; G = [LineString(w[1]) for w in L]; tree = STRtree(G); use = {}; key = [10**15]; add = {i: [] for i in range(len(L))}; free = g.area.buffer(-5); joined = crossed = 0
    for _, _, k in L:
        for i in k: use[i] = use.get(i, 0) + 1
    def new() -> int: key[0] += 1; return key[0]
    for i, (t, p, k) in enumerate(L):
        if t.get("bridge"): continue
        for e in (0, -1):
            P = Point(p[e])
            if use[k[e]] > 1 or not free.contains(P): continue
            c = [(G[j].distance(P), int(j)) for j in tree.query(P.buffer(8)) if j != i and not L[j][0].get("bridge")]
            if not c or min(c)[0] > 7: continue
            d, j = min(c); s = G[j].project(P); q = G[j].interpolate(s)
            if G[i].length < 15 and G[i].distance(q) < .1: continue
            m = next((a for a, b in zip(L[j][2], L[j][1]) if math.dist(b, (q.x, q.y)) < 1.5), None)
            if m is None: m = new(); add[j].append((s, (q.x, q.y), m)); xy = (q.x, q.y)
            else: xy = L[j][1][L[j][2].index(m)]
            use[m] = use.get(m, 1) + 1; add[i].append((-1 if e == 0 else 1e9, xy, m)); joined += 1
        for j in tree.query(G[i], predicate="crosses"):
            if j <= i or L[j][0].get("bridge"): continue
            x = G[i].intersection(G[j])
            for q in getattr(x, "geoms", [x]):
                if q.geom_type != "Point" or not free.contains(q) or any(math.dist(b, (q.x, q.y)) < 1 for b in p + L[j][1]): continue
                n = new(); crossed += 1; add[i].append((G[i].project(q), (q.x, q.y), n)); add[j].append((G[j].project(q), (q.x, q.y), n))
    for i, A in add.items():
        if not A: continue
        t, p, k = L[i]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(p), axis=0).T))]; a = sorted([(float(u), q, n) for u, q, n in zip(s, p, k)] + A, key=lambda v: v[0]); L[i] = [t, [v[1] for v in a], [v[2] for v in a]]
    say("loose ends joined", joined, "| crossings joined", crossed); return L

def label(t: dict) -> tuple[str, str, str]:
    n = t.get("name:en") or t.get("name") or ""
    return NAMES.get(n) or ROADS.get(n) or (n, *names(t))

def network(g: Grid, now: Osm, town: Town) -> tuple[list[dict], list[list[float]]]:
    """roads with points q, and the new nodes; a, b count on after the nodes of the town"""
    J = town.J; L = ways(g, now); use = {}; edges = []; n0 = len(J["nodes"])
    for t, p, k in L:
        for j, i in enumerate(k): use[i] = use.get(i, 0) + (2 if j in (0, len(k) - 1) else 1)
    zone = g.area.union(g.area.buffer(2, join_style="mitre").intersection(g.town.difference(box(-EDGE, -EDGE, EDGE, EDGE))))
    for t, p, k in L:
        seg = [p[0]]
        for b, kb in zip(p[1:], k[1:]):
            seg.append(b)
            if use[kb] > 1: edges.append((t, seg)); seg = [b]
    old_ends = {}; border = [(i, n) for i, n in enumerate(J["nodes"]) if max(abs(n[0]), abs(n[2])) > EDGE - 7]
    for r in J["roads"]: old_ends.setdefault(r["a"], []).append(r); old_ends.setdefault(r["b"], []).append(r)
    house = [Polygon(line(now, nd)).buffer(0) for nd, t, _ in now[1].values() if t.get("building") and t["building"] != "roof" and len(line(now, nd)) > 3 and nd[0] == nd[-1]]; ht = STRtree(house)
    nodes: list[list[float]] = []; near: dict[tuple[int, int], list[int]] = {}; used = set()
    def gid(x: float, z: float) -> int:
        for a in (-1, 0, 1):
            for c in (-1, 0, 1):
                for i in near.get((round(x) + a, round(z) + c), []):
                    if math.dist(nodes[i], (x, z)) < .3: return n0 + i
        nodes.append([round(x, 1), round(z, 1)]); near.setdefault((round(x), round(z)), []).append(len(nodes) - 1); return n0 + len(nodes) - 1
    def town_node(q: np.ndarray) -> int | None:
        if max(abs(q)) > HALF + .5: return None
        c = [(math.dist((n[0], n[2]), q), i) for i, n in border]; d, i = min(c); return i if d < 4 else None
    rim = g.area.union(g.town).boundary; out = []; lost = []
    for t, p in edges:
        S = LineString(p)
        if not S.intersects(zone): continue
        for q in along(S, S.intersection(zone)):
            G = LineString(q)
            if G.intersection(g.area).length < 1: continue
            ends = [town_node(q[0]), town_node(q[-1])]; cut = [rim.distance(Point(v)) < .01 for v in (q[0], q[-1])]
            for e in (0, 1):
                if ends[e] is not None: used.add(ends[e]); n = J["nodes"][ends[e]]; q = q.copy(); q[-e] = (n[0], n[2])
                elif max(abs(q[-e])) < HALF - .5: lost.append(q[-e].round(1).tolist())
            if ends[0] is not None and ends[0] == ends[1] and G.length < 12: continue
            if any(cut) and G.length < STUB: continue
            c = t["highway"]; one = t.get("oneway") == "yes"; v = resample(q, 5)
            if len(v) > 6: m = np.c_[gaussian_filter1d(v[:, 0], 1.3, mode="nearest"), gaussian_filter1d(v[:, 1], 1.3, mode="nearest")]; m[0], m[-1] = v[0], v[-1]; v = m
            G = LineString(v); w = float(t["width"]) if t.get("width", "").replace(".", "").isdigit() else 7 if one and c in ("primary", "secondary") else WID[c]
            if c in LEAST and G.length > 24:
                d = [house[ht.nearest(P)].distance(P) for P in (G.interpolate(s) for s in np.arange(8, G.length - 8, 4))]; w = min(w, max(LEAST[c], round(2 * float(np.percentile(d, 15)) - .6, 1)))
            for i in ends:                           # goes on as wide as it comes out of the town
                if i is not None and (f := [r for r in old_ends.get(i, []) if r["cls"] == c]): w = f[0]["w"]
            s = t.get("surface", ""); paved = s in ("asphalt", "paved", "concrete") or (not s and c in ("primary", "secondary")); n, en, dr = label(t)
            r = dict(cls=c, w=int(w) if w == int(w) else w, paved=paved, oneway=one, name=n, a=ends[0] if ends[0] is not None else gid(*v[0]), b=ends[1] if ends[1] is not None else gid(*v[-1]), q=v)
            if en: r["en"] = en
            if dr: r["d"] = dr
            if s: r["s"] = {"ground": "dirt", "unpaved": "dirt", "paved": "asphalt"}.get(s, s)
            if t.get("bridge"): r["bridge"] = 1
            r["out"] = [int(ends[e] is None and cut[e]) for e in (0, 1)]; out.append(r)
    left = [n for i, n in border if i not in used and g.area.distance(Point(n[0], n[2])) < 3 and i in old_ends and max(abs(n[0]), abs(n[2])) > EDGE - .2]
    say("roads", len(out), "new nodes", len(nodes), "| nodes of the town in use", len(used), "| town roads that end at a tile", [(n[0], n[2]) for n in left], "| starts without a node", lost); return out, nodes

def bridges(roads: list[dict], riv: list[dict]) -> list[dict]:
    """bridges as roads3.py finds them, over the new rivers"""
    B = crossings(dict(bridges=[], rivers=[dict(w=r["w"], p=r["p"]) for r in riv]), roads)
    for b in B: b.pop("v3")
    return B

# ---- walls, points, places
PLACES = {  # what the map names in one script only
    "قریبه سوماره": ("Somara", "قریه سوماره"), "حیدر آباد": ("Haidar Abad", "حیدر آباد"), "خوال": ("Khwal", "خوال"), "تاجیک ده": ("Tajik Deh", "تاجیک ده"), "دانشگاه بامیان": ("Bamyan University", "پوهنتون بامیان"), "Kakrak": ("Kakrak", "ککرک"),
    "Shahr-e Zuhak": ("Shahr-e Zuhak", "شهر ضحاک"), "Jarastooghi": ("Jarastooghi", "قریه جرستوقی"), "قریه ملایان": ("Mollayan", "قریه ملایان")}
OVERTURE = {"Qush Qōl": ("Qush Qol", "قوش قول", "locality"), "Darah-ye Āhangarān (vattendrag i Bamiyan, lat 34,81, long 67,92)": ("Ahangaran Valley", "دره آهنگران", "valley"), "Darah-ye Kakrak (vattendrag i Bamiyan, lat 34,82, long 67,86)": ("Kakrak Valley", "دره ککرک", "valley"), "Jar-e Zuhāk": ("Jar-e Zuhak", "جر ضحاک", "valley")}
def more_places(g: Grid, work: Path) -> list[dict]:
    """names of land and valleys that only Overture has"""
    out = []
    for f in json.loads((work / "overture/place.geojson").read_text())["features"]:
        lon, lat = f["geometry"]["coordinates"]; x, z = ll2xz(lat, lon)
        if (n := OVERTURE.get(f["properties"]["names"]["primary"])) and g.area.contains(Point(x, z)): out.append(dict(n=n[0], d=n[1], x=round(x), z=round(z), t={"place": n[2]}, src="overture:" + f["id"]))
    return out

def extras(g: Grid, now: Osm) -> tuple[list[dict], list[dict], list[dict], list[tuple]]:
    """walls, points, places and areas (areas only help to tell what a house is)"""
    walls, points, places, areas = [], [], [], []; inn = lambda x, z: g.area.contains(Point(x, z)); flat = lambda p: [round(float(v), 1) for q in p for v in q]
    for w, (nd, t, _) in sorted(now[1].items()):
        if w in OUT or t.get("landuse") == "military" or t.get("military"): continue
        p = line(now, nd)
        if len(p) < 2: continue
        if t.get("barrier") in ("wall", "fence"):
            L = LineString(p)
            for q in along(L, L.intersection(g.area)):
                if len(q) > 1 and LineString(q).length > 1: walls.append(dict(k=t["barrier"], h=float(t.get("height") or (2.4 if t["barrier"] == "wall" else 1.8)), p=flat(q)))
        if nd[0] != nd[-1] or len(p) < 4: continue
        c = Polygon(p).buffer(0).representative_point(); a = t.get("amenity")
        if a in ("school", "university", "hospital", "clinic") and g.area.contains(c): areas.append(("hospital" if a == "clinic" else a, p))
        if t.get("historic") == "ruins": areas.append(("ruins", p))
        if t.get("building") == "roof" and g.area.contains(c): points.append(dict(k="shelter", x=round(c.x, 1), z=round(c.y, 1), n=""))
        if g.area.contains(c) and (t.get("name") or t.get("name:en")) and (t.get("place") or t.get("historic") or a in ("school", "university", "hospital")): places.append(place(t, c.x, c.y, f"osm:way/{w}"))
    for i, (x, z, t) in sorted(now[0].items()):
        if not t or not inn(x, z) or t.get("historic") == "tank" or t.get("military") or t.get("police"): continue
        mm, b, h, am = t.get("man_made"), t.get("barrier"), t.get("highway"), t.get("amenity")
        k = (mm if mm in ("tower", "mast") else "gate" if b in ("gate", "lift_gate") else "crossing" if h == "crossing" else "roundabout" if h == "mini_roundabout" else "tree" if t.get("natural") == "tree" else "tomb" if t.get("historic") == "tomb"
             else "shrine" if t.get("historic") == "wayside_shrine" else "viewpoint" if t.get("tourism") == "viewpoint" else am if am in ("fuel", "parking", "bus_station") else "sign" if t.get("traffic_sign") else "shelter" if am == "shelter" else None)
        if k: q = dict(k=k, x=round(x, 1), z=round(z, 1), n=""); points.append(q | ({"t": t["tower:type"]} if t.get("tower:type") else {}))
        n = t.get("name:en") or t.get("name") or ""
        if n and not re.search(r"(?i)abandoned|tank|btr|gun|police|army|military", n) and (t.get("place") or t.get("historic") or t.get("tourism") or am in ("university", "school", "hospital", "place_of_worship")): places.append(place(t, x, z, f"osm:node/{i}"))
    return walls, points, places, areas

def place(t: dict, x: float, z: float, src: str) -> dict:
    n, d = t.get("name:en") or t.get("name") or "", names(t)[1]
    if n in PLACES: n, d = PLACES[n]
    return dict(n=n, d=d or (n if arabic(n) else ""), x=round(x), z=round(z), t={k: v for k, v in t.items() if k in ("amenity", "shop", "tourism", "historic", "place")}, src=src)

def lines(g: Grid, work: Path, town: Town) -> dict:
    now = osm(str(work / "osm/now.json")); riv = rivers(g, now, town); R, nodes = network(g, now, town); B = bridges(R, riv); walls, points, places, areas = extras(g, now)
    seen = {}; places = [seen.setdefault(p["n"], p) for p in places + more_places(g, work) if p["n"] not in seen]
    for r in R: r["q"] = r["q"].round(3).tolist()
    say("rivers", [(r["w"], round(LineString(np.array(r["p"]).reshape(-1, 2)).length)) for r in riv]); say("bridges", len(B), "walls", len(walls), "points", len(points), "places", [(p["n"], p["d"]) for p in places])
    return dict(rivers=riv, roads=R, nodes=nodes, bridges=B, walls=walls, points=points, places=places, areas=areas)
