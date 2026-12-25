# Houses of the valleys: open map and the outlines only Microsoft has (from Overture), squared, off roads and water, without overlaps, with classes.
# Same rules and numbers as buildings3.py.
import json, math, zlib
from collections import Counter
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import split, unary_union
from shapely.validation import make_valid
from common import ll2xz
from roads3 import line
from valley_lib import C, HALF, T, Grid, Town, say

Raw = tuple[Polygon, dict, float, str]
pairs = lambda p, k=2: np.array(p, float).reshape(-1, k)
def parts(g: object) -> list[Polygon]: return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 1]
def solid(p: object) -> Polygon:
    g = Polygon(p)
    if not g.is_valid: g = max(parts(make_valid(g)) or [Polygon()], key=lambda q: q.area)
    return g

def square(P: Polygon) -> Polygon:
    """squares what is nearly square"""
    p = np.array(P.simplify(.25).exterior.coords)[:-1]
    if len(p) < 4 or len(p) > 24: return P.simplify(.3)
    e = np.roll(p, -1, 0) - p; l = np.hypot(*e.T); a = np.arctan2(e[:, 1], e[:, 0]); t = np.angle((l * l * np.exp(4j * a)).sum()) / 4; off = (a - t + math.pi / 4) % (math.pi / 2) - math.pi / 4
    if (l * (np.abs(off) > math.radians(16))).sum() > .12 * l.sum(): return P.simplify(.3)
    R = np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]]); q = p @ R.T; m = np.roll(q, -1, 0); flat = np.abs(m - q)[:, 0] > np.abs(m - q)[:, 1]; runs = []
    for i in range(len(q)):
        mid = (q[i] + m[i]) / 2; v = mid[1] if flat[i] else mid[0]
        if runs and runs[-1][0] == flat[i]: runs[-1][1].append((v, l[i]))
        else: runs.append([flat[i], [(v, l[i])]])
    if len(runs) > 2 and runs[0][0] == runs[-1][0]: runs[0][1] += runs.pop()[1]
    if len(runs) < 4: return P.simplify(.3)
    at = [(f, sum(v * w for v, w in r) / sum(w for _, w in r)) for f, r in runs]; o = [(at[i - 1][1], y) if f else (y, at[i - 1][1]) for i, (f, y) in enumerate(at)]; S = Polygon(np.array(o) @ R)
    return S if S.is_valid and S.area > 1 and S.intersection(P).area > .88 * S.union(P).area else P.simplify(.3)

def outlines(g: Grid, now: tuple[dict, dict], work: Path) -> list[Raw]:
    """raw outlines near the tiles: polygon, tags, seed, source"""
    zone = g.area.buffer(60); RAW = []; ring = {}; nd_ = now[0]; stat = Counter()
    for e in json.loads((work / "osm/now.json").read_text())["elements"]:
        if e["type"] == "relation" and e.get("tags", {}).get("building"):
            i = [m["ref"] for m in e["members"] if m["role"] == "inner"]; o = [m["ref"] for m in e["members"] if m["role"] == "outer"]
            if len(i) == 1 and len(o) == 1: ring.setdefault(o[0], i[0])
    for w, (nd, t, yr) in sorted(now[1].items()):
        if not t.get("building") or nd[0] != nd[-1] or nd[0] not in nd_ or not zone.contains(Point(nd_[nd[0]][:2])) or len(p := line(now, nd)) < 4 or t.get("military") or w in ring: continue
        if t["building"] == "roof" or yr >= "2023": stat["roofs or newer than the game"] += 1; continue
        RAW.append((solid(p), t, zlib.crc32(str(w).encode()) / 2**32, "osm"))
    for w, i in sorted(ring.items()):            # houses around a yard: four wings
        if w not in now[1] or i not in now[1] or not zone.contains(Point(line(now, now[1][w][0])[0])): continue
        O, I = solid(line(now, now[1][w][0])), solid(line(now, now[1][i][0]))
        if O.area < 40: continue
        r = np.array(I.minimum_rotated_rectangle.exterior.coords)[:4]; q = [O.difference(I)]; c = r.mean(0)
        for a, b in ((0, 1), (2, 3)): d = r[b] - r[a]; q = [z for v in q for z in parts(split(v, LineString([r[a] - d * 9, r[b] + d * 9])))]
        for n, v in enumerate(q):
            if v.area > 12: RAW.append((v, {"building": "yes", "wing": 1}, zlib.crc32(f"{w}/{n}".encode()) / 2**32, "osm"))
    have = STRtree(U := [r[0] for r in RAW]); more = []
    for f in json.loads((work / "overture/building.geojson").read_text())["features"]:
        if f["properties"]["sources"][0]["dataset"] == "OpenStreetMap" or f["geometry"]["type"] != "Polygon": continue
        p = [ll2xz(b, a) for a, b in f["geometry"]["coordinates"][0]]
        if not zone.contains(Point(p[0])): continue
        v = solid(p)
        if sum(U[i].intersection(v).area for i in have.query(v)) / max(v.area, 1) < .05: c = v.centroid; more.append((v, {"building": "yes"}, zlib.crc32(f"{c.x:.0f},{c.y:.0f}".encode()) / 2**32, "ms"))
    more.sort(key=lambda r: r[2]); say("outlines", len(RAW), "from Microsoft", len(more), dict(stat)); return RAW + more

def raster(g: Grid, polys: list[np.ndarray], up: int = 1) -> np.ndarray:
    """cells covered by the outlines, `up` cells for each 2 m cell"""
    from PIL import Image, ImageDraw
    im = Image.new("L", ((g.w - 1) * up + 1, (g.h - 1) * up + 1)); d = ImageDraw.Draw(im); k = up / C
    for p in polys: d.polygon([((x - g.x0) * k, (z - g.z0) * k) for x, z in p], fill=1)
    return np.asarray(im)

def houses(g: Grid, town: Town, L: dict, H: np.ndarray, raw: list[Raw], sun: tuple[np.ndarray, np.ndarray], green: np.ndarray) -> list[dict]:
    """sun: blue of July and blue / red on the 2 m grid (tin roofs); green: least greenness of two summer days"""
    stat = Counter(); G = lambda x, z: g.at(H, x, z); near = box(-HALF - 40, -HALF - 40, HALF + 40, HALF + 40); clear = box(-HALF, -HALF, HALF, HALF).buffer(1.2, join_style="mitre"); wall = g.area.union(g.town).buffer(-2, join_style="mitre")
    roads = [(LineString(np.array(r["q"])), r) for r in L["roads"]] + [(LineString(p[:, ::2]), r) for r in town.J["roads"] if np.abs((p := pairs(r["p"], 3))[:, ::2]).max() > HALF - 80]
    RB = [q.buffer(r["w"] / 2 + (.85 if r["w"] >= 3 else .5), join_style="round") for q, r in roads]; RT = STRtree(RB)
    WB = [LineString(pairs(r["p"])).buffer(r["w"] / 2 + 3.3) for r in L["rivers"] + town.J["rivers"]] + [LineString([(b["x"] - math.sin(b["yaw"]) * s, b["z"] - math.cos(b["yaw"]) * s) for s in (-b["len"] / 2 - 9, b["len"] / 2 + 9)]).buffer(b["w"] / 2 + .8, cap_style="flat") for b in L["bridges"]]; WT = STRtree(WB)
    old = [solid(pairs(b["p"])) for b in town.houses if max(map(abs, b["p"])) > HALF - 30]; OT = STRtree(old)
    def off(P: Polygon, T_: STRtree, S: list) -> Polygon | None:
        hit = [S[i] for i in T_.query(P, predicate="intersects") if S[i].intersection(P).area > .02]
        if not hit: return P
        Z = unary_union(hit); a = Z.intersection(P).area / P.area
        if a < .4:
            c = P.centroid; q = P.difference(Z).centroid; d = np.array([q.x - c.x, q.y - c.y]); d /= np.hypot(*d) or 1
            for s in np.arange(.25, 2.6, .25):
                if (m := translate(P, *(d * s))).intersection(Z).area < .01 and not any(S[i].intersection(m).area > .02 for i in T_.query(m)): stat["moved"] += 1; return m
        q = parts(P.difference(Z))
        if not q: return None
        q = parts(max(q, key=lambda v: v.area).buffer(-.7, join_style="mitre").buffer(.7, join_style="mitre")); q = max(q, key=lambda v: v.area) if q else None
        if q is None or q.area < max(10, .3 * P.area): return None
        stat["trimmed"] += 1; return q.simplify(.15)
    kept = []
    for P, t, s, k in raw:
        if P.is_empty or P.area < (7 if k == "osm" else 9): continue
        c = P.centroid; v = np.array(P.exterior.coords)
        if near.contains(c) or near.intersects(P):   # at the edge of the town: what the town has stays there, the rest comes here
            if P.intersects(clear):
                in_ = P.intersection(clear).area
                if in_ > .5 * P.area and any(old[i].intersection(P).area > 1 for i in OT.query(P)) or in_ > .75 * P.area: stat["stands in the town"] += 1; continue
                q = parts(P.difference(clear)); P = max(q, key=lambda v: v.area) if q else Polygon(); stat["cut at the town"] += 1
                if P.area < 14: continue
        if not wall.contains(P):
            q = parts(P.intersection(wall))
            if not q or max(v.area for v in q) < max(40, .5 * P.area): continue
            P = max(q, key=lambda v: v.area); stat["cut at the outer edge"] += 1
        if k != "osm" and np.ptp(G(v[:, 0], v[:, 1])) > 2.4: stat["steep"] += 1; continue
        if k != "osm" and P.area > 200 and G is not None and float(g.at(green, c.x, c.y)[0]) > .45: stat["on a green field"] += 1; continue
        Q = square(P)
        if Q.is_empty: continue
        if Q.intersects(clear): Q = max(parts(Q.difference(clear)) or [Polygon()], key=lambda v: v.area)
        if Q.area < 7: continue
        kept.append([Q, t, s, k])
    kept.sort(key=lambda h: (not (h[1].get("name") or h[1].get("amenity")), -h[0].area, h[2])); tr = STRtree([h[0] for h in kept]); done = {}
    def aside(P: Polygon, i: int) -> Polygon | None:
        for s in np.arange(2, 5.6, .5):
            for a in range(16):
                m = translate(P, s * math.cos(a * math.pi / 8), s * math.sin(a * math.pi / 8))
                if wall.contains(m) and not m.intersects(clear) and not RT.query(m, predicate="intersects").size and not WT.query(m, predicate="intersects").size and not OT.query(m, predicate="intersects").size and all(j == i for j in tr.query(m, predicate="intersects")): stat["moved further"] += 1; return m
        return None
    for i, h in enumerate(kept):
        P = h[0]
        for j in sorted(tr.query(P)):
            if j < i and j in done and (a := done[j].intersection(P).area) > .05:
                if a > .6 * P.area: P = None; stat["doubles"] += 1; break
                q = parts(P.difference(done[j].buffer(.04, join_style="mitre")).buffer(-.4, join_style="mitre").buffer(.4, join_style="mitre")); P = max(q, key=lambda v: v.area) if q else None; stat["overlap cut"] += 1
                if P is None or P.area < 7: P = None; break
        for T_, S in ((RT, RB), (WT, WB)):
            if P is not None: P = off(P, T_, S) or aside(P, i); stat["lost to road or water"] += P is None
        if P is not None and (P.intersects(clear) or any(old[j].intersection(P).area > .1 for j in OT.query(P))): P = aside(P, i); stat["too close to a town house"] += 1
        if P is not None and any(done[j].intersection(P).area > .3 for j in tr.query(P.buffer(3)) if j in done):
            q = parts(P.difference(unary_union([done[j] for j in tr.query(P.buffer(3)) if j in done])).buffer(-.4, join_style="mitre").buffer(.4, join_style="mitre")); P = max(q, key=lambda v: v.area) if q else None
        if P is not None and P.area >= 7: done[i] = P.simplify(.08)
    say("houses placed", len(done), dict(stat))
    # ---- classes
    area = {k: [Polygon(p).buffer(0) for n, p in L["areas"] if n == k] for k in ("school", "university", "hospital", "ruins")}; idx = sorted(done); bazaar = unary_union([LineString(pairs(r["p"], 3)[:, ::2]) for r in town.J["roads"] if r["name"] == "خیابان بازار"])
    WL = [q for q, r in roads if r["cls"] in ("primary", "secondary", "tertiary")]; wide = STRtree(WL); cen = np.array([done[i].representative_point().coords[0] for i in idx]); br, bl = (g.at(a, cen[:, 0], cen[:, 1], 0) for a in sun)
    tin = dict(zip(idx, (br > np.percentile(br, 90)) & (bl > np.percentile(bl, 60)))); kd = cKDTree(cen); big = {i: done[i].area for i in idx}
    def classify(i: int, P: Polygon, t: dict, s: float) -> tuple[str, str]:
        c = P.centroid; a = P.area; b, am = t.get("building", "yes"), t.get("amenity"); r = np.array(P.minimum_rotated_rectangle.exterior.coords)[:3]; l, w = sorted(np.hypot(*np.diff(r, axis=0).T))[::-1]; db = bazaar.distance(P); dw = WL[int(wide.nearest(P))].distance(P)
        inn = lambda k: any(q.contains(c) for q in area[k]); mod = bool(tin.get(i)) and a > 45
        if b == "mosque" or am == "place_of_worship": return "mosque", "mosque"
        if b == "construction": return "construction", "construction"
        if b == "hospital" or am == "hospital": return "civic", "hospital"
        if am == "clinic": return "civic", "clinic"
        if b == "hotel" or t.get("tourism") in ("hotel", "guest_house"): return "civic", "hotel"
        if b in ("office", "public") or t.get("office"): return "civic", "office"
        if b == "school" or am == "school" or inn("school") and a > 60: return "civic", "school"
        for k in ("university", "hospital"):
            if inn(k) and a > 60: return "civic", k
        if inn("ruins"): return "mud", "ruin"
        if dw < 22 and l > 18 and l > 2.6 * w and w < 13: return "shop", "shop"
        if t.get("wing"): return "mud", "compound"
        if a < 20 and any(big[idx[j]] > 45 and done[idx[j]].distance(P) < 5 for j in kd.query_ball_point([c.x, c.y], 18) if idx[j] != i): return "mud", "shed"
        if db < 130 and a > 300: return "modern", "market"
        if a > 380 or l > 34 and l > 2.4 * w: return "modern", "storage"
        if dw < 38 and 60 < a < 260 and s * 7.3 % 1 < .22: return "modern" if mod else "mud", "workshop"
        if a > 170 or len(P.exterior.coords) > 7 and a > 110: return "modern" if mod else "mud", "compound"
        return "modern" if mod else "mud", "house"
    def height(k: str, c: str, a: float, t: dict, u: float) -> float:
        lv = t.get("building:levels", "")
        if t.get("height", "").replace(".", "").isdigit(): return float(t["height"])
        if lv[:1].isdigit(): return float(lv.split(";")[0]) * 3.2
        if c in ("hospital", "university"): return 6.8 if a > 250 else 3.8
        if c == "hotel": return 6.4 if a > 110 else 3.8
        if c == "office": return 6.4 if a > 140 and u < .6 else 3.7
        if c == "market": return 6.4 if u < .5 else 4.2
        if c == "storage": return 4.2 + u * 1.2
        if c == "workshop": return 3.8 + u * .6
        if c == "shed": return 2.2 + u * .5
        if c == "ruin": return 1.6 + u * 1.4
        if k == "mud" and c == "compound": return 5.8 if u > .86 else 3.2 + u * .8
        return dict(mosque=6.5, construction=4, civic=3.8, shop=6.4 if u < .22 else 3.7, modern=6.4 if u < .3 else 3.4, mud=3.1 + u * .9 if u < .92 or a < 40 else 5.8)[k]
    def edge(p: np.ndarray) -> np.ndarray: return np.concatenate([G(*(p + (np.roll(p, -1, 0) - p) * t).T) for t in np.arange(0, 1, .125)])
    def cut(P: Polygon) -> list[Polygon]:
        p = np.array(P.exterior.coords)[:-1]; y = edge(p); r = np.array(P.minimum_rotated_rectangle.exterior.coords)[:4]; a, b = r[1] - r[0], r[2] - r[1]
        if np.hypot(*a) < np.hypot(*b): a, b = b, a
        if np.ptp(y) < 3 or np.hypot(*a) < 13: return [P]
        c = r.mean(0); o = parts(split(P, LineString([c - b, c + b]))); return [P] if len(o) < 2 or min(q.area for q in o) < 9 else [z for q in o for z in cut(q)]
    out = []
    for i in idx:
        P, (_, t, s, src) = done[i], kept[i]; k, c = classify(i, P, t, s); n = t.get("name:en") or t.get("name") or ""; h = height(k, c, P.area, t, s * 3.7 % 1 if k == "mud" else s)
        for j, q in enumerate(cut(P) if k in ("mud", "modern") and not n else [P]):
            q = q.simplify(.05); p = np.round(np.array(q.exterior.coords if not q.exterior.is_ccw else q.exterior.coords[::-1])[:-1], 2); y = edge(p); m = max(float(G(*p.T).mean()), float(y.max()) - h * .5)
            b = dict(k=k, h=round(h, 1), y=round(m, 2), lo=round(float(y.min()), 2), p=[float(v) for v in p.ravel()], s=round((s + j * .381966) % 1, 4), n=n, c=c)
            if src == "ms": b["m"] = 1
            out.append(b); stat["parts on slopes"] += j > 0
    out.sort(key=lambda b: (round(b["p"][0] / 64), b["p"][0], b["p"][1])); say(len(out), "buildings", dict(Counter(b["k"] for b in out)), dict(Counter(b["c"] for b in out)), "parts on slopes", stat["parts on slopes"]); return out
