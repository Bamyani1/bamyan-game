# All houses of the square: open map (OpenStreetMap) and the outlines only Microsoft has, squared, off the roads and the water, without overlaps, with classes.
# uv run --with numpy --with scipy --with shapely --with pillow python -I tools/geo/buildings3.py <osm folder: now.json old.json ms.json [ov.json]> <public/data>
# Run after roads3.py. Only reads raw data, world.json and height.bin, so a second run gives the same result.
import json, math, os, sys, zlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from collections import Counter
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import split, unary_union
from shapely.validation import make_valid
from common import HALF, xz2ll
from roads3 import Ground, line, osm
src, D = sys.argv[1], sys.argv[2]; J = json.load(open(D + "/world.json")); G = Ground(D, J["height"]); now, old = osm(src + "/now.json"), osm(src + "/old.json"); stat = Counter()
pairs = lambda p, k=2: np.array(p, float).reshape(-1, k)
def parts(g): return [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 1]
def solid(p):
    g = Polygon(p)
    if not g.is_valid: g = max(parts(make_valid(g)) or [Polygon()], key=lambda q: q.area)
    return g

# ---- squares what is nearly square
def square(P):
    p = np.array(P.simplify(.25).exterior.coords)[:-1]
    if len(p) < 4 or len(p) > 24: return P.simplify(.3)
    e = np.roll(p, -1, 0) - p; l = np.hypot(*e.T); a = np.arctan2(e[:, 1], e[:, 0]); t = np.angle((l * l * np.exp(4j * a)).sum()) / 4
    off = (a - t + math.pi / 4) % (math.pi / 2) - math.pi / 4
    if (l * (np.abs(off) > math.radians(16))).sum() > .12 * l.sum(): return P.simplify(.3)
    R = np.array([[math.cos(t), math.sin(t)], [-math.sin(t), math.cos(t)]]); q = p @ R.T; m = np.roll(q, -1, 0); flat = np.abs(m - q)[:, 0] > np.abs(m - q)[:, 1]; runs = []
    for i in range(len(q)):                          # runs of edges along one axis share one line
        mid = (q[i] + m[i]) / 2; v = mid[1] if flat[i] else mid[0]
        if runs and runs[-1][0] == flat[i]: runs[-1][1].append((v, l[i]))
        else: runs.append([flat[i], [(v, l[i])]])
    if len(runs) > 2 and runs[0][0] == runs[-1][0]: runs[0][1] += runs.pop()[1]
    if len(runs) < 4: return P.simplify(.3)
    at = [(f, sum(v * w for v, w in r) / sum(w for _, w in r)) for f, r in runs]; o = [(at[i - 1][1], y) if f else (y, at[i - 1][1]) for i, (f, y) in enumerate(at)]
    S = Polygon(np.array(o) @ R)
    return S if S.is_valid and S.area > 1 and S.intersection(P).area > .88 * S.union(P).area else P.simplify(.3)

# ---- raw outlines: polygon, tags, seed, source
RAW = []; ring = {}
for f in ("now", "old"):
    for e in json.load(open(f"{src}/{f}.json"))["elements"]:
        if e["type"] == "relation" and e.get("tags", {}).get("building"):
            i = [m["ref"] for m in e["members"] if m["role"] == "inner"]; o = [m["ref"] for m in e["members"] if m["role"] == "outer"]
            if len(i) == 1 and len(o) == 1: ring.setdefault(o[0], (i[0], f))
S = {"now": now, "old": old}
for w, (nd, t, yr) in sorted(now[1].items()):
    if t.get("building") and nd[0] == nd[-1] and len(p := line(now, nd)) > 3: RAW.append((solid(p), t, zlib.crc32(str(w).encode()) / 2**32, "osm", yr))
have = STRtree(U := [r[0] for r in RAW]); cover = lambda g: sum(U[i].intersection(g).area for i in have.query(g)) / max(g.area, 1)
for w, (i, f) in sorted(ring.items()):               # houses around a yard: four wings
    if w not in S[f][1] or i not in S[f][1]: continue
    O, I = solid(line(S[f], S[f][1][w][0])), solid(line(S[f], S[f][1][i][0]))
    if O.area < 40 or cover(O) > .3: continue
    r = np.array(I.minimum_rotated_rectangle.exterior.coords)[:4]; g = [O.difference(I)]; c = r.mean(0)
    for a, b in ((0, 1), (2, 3)): d = r[b] - r[a]; g = [z for q in g for z in parts(split(q, LineString([r[a] - d * 9, r[b] + d * 9])))]
    for n, q in enumerate(g):
        if q.area > 12: RAW.append((q, {"building": "yes", "wing": 1}, zlib.crc32(f"{w}/{n}".encode()) / 2**32, "osm", "2021"))
have = STRtree(U := [r[0] for r in RAW])
for w, (nd, t, _) in sorted(old[1].items()):         # stood in 2021, taken off the map since
    if w in now[1] or not t.get("building") or len(p := line(old, nd)) < 4: continue
    g = solid(p)
    if g.area > 9 and cover(g) < .05: RAW.append((g, t, zlib.crc32(str(w).encode()) / 2**32, "old", "2021")); stat["kept from 2021"] += 1
for f, k in (("ms.json", "ms"), ("ov.json", "ov")):
    if not os.path.exists(f"{src}/{f}"): continue
    have = STRtree(U := [r[0] for r in RAW])
    for p in json.load(open(f"{src}/{f}")):
        g = solid(pairs(p))
        if cover(g) < .05: c = g.centroid; RAW.append((g, {"building": "yes"}, zlib.crc32(f"{c.x:.0f},{c.y:.0f}".encode()) / 2**32, k, "2021"))
msft = STRtree(M := [solid(pairs(p)) for p in json.load(open(f"{src}/ms.json"))])

def bands(day, names):
    """reads 10 m Sentinel-2 bands at x, z; None without the pictures"""
    f = src + "/../../s2/near_42SUD_%s_1_L2A_%s.npz"
    if not os.path.exists(f % (day, names[0])): return None
    B = [np.load(f % (day, b)) for b in names]; dx, x0, dy, y0 = B[0]["t"][:4]; B = [np.squeeze(b["a"]).astype(float) for b in B]
    a, fl = 6378137., 1 / 298.257223563; n = fl / (2 - fl); A = a / (1 + n) * (1 + n * n / 4); al = (n / 2 - 2 * n * n / 3, 13 * n * n / 48)
    def f_(x, z):
        la, lo = xz2ll(np.asarray(x), np.asarray(z)); p, l = np.radians(la), np.radians(lo - 69); e = 2 * math.sqrt(n) / (1 + n); t = np.sinh(np.arctanh(np.sin(p)) - e * np.arctanh(e * np.sin(p))); u, v = np.arctan2(t, np.cos(l)), np.arctanh(np.sin(l) / np.sqrt(1 + t * t))
        E = 5e5 + .9996 * A * (v + sum(q * np.cos(2 * (j + 1) * u) * np.sinh(2 * (j + 1) * v) for j, q in enumerate(al))); Nn = .9996 * A * (u + sum(q * np.sin(2 * (j + 1) * u) * np.cosh(2 * (j + 1) * v) for j, q in enumerate(al)))
        c, r = ((E - x0) / dx).astype(int), ((Nn - y0) / dy).astype(int); return [q[r, c] for q in B]
    return f_
GREEN = [q for q in (bands(d, ("B04", "B08")) for d in ("20200705", "20200814")) if q]
def crops(P):
    """a large outline only Microsoft has, on ground that was green on both summer days of 2020, is a field"""
    if P.area < 200 or len(GREEN) < 2: return False
    a, b, c, d = P.bounds; g = [(x, z) for x in np.arange(a + 1, c, 2) for z in np.arange(b + 1, d, 2) if P.contains(Point(x, z))]
    if not g: return False
    v = []
    for q in GREEN: r, i = q(*np.array(g).T); v.append(float(((i - r) / np.maximum(i + r, 1)).mean()))
    if min(v) > .45: print("on a green field: %.0f m2 at (%.0f, %.0f), NDVI %.2f %.2f" % (P.area, P.centroid.x, P.centroid.y, *v))
    return min(v) > .45

# ---- what must stay free
roads = [(LineString(pairs(r["p"], 3)[:, [0, 2]]), r) for r in J["roads"]]
RB = [g.buffer(r["w"] / 2 + (.85 if r["w"] >= 3 else .5), join_style="round") for g, r in roads]; RT = STRtree(RB)
WB = [LineString(pairs(r["p"])).buffer(r["w"] / 2 + 3.3) for r in J["rivers"]] + [LineString([(b["x"] - math.sin(b["yaw"]) * s, b["z"] - math.cos(b["yaw"]) * s) for s in (-b["len"] / 2 - 9, b["len"] / 2 + 9)]).buffer(b["w"] / 2 + .8, cap_style="flat") for b in J["bridges"]]; WT = STRtree(WB)
C, N = pairs(J["cliff"]["pts"]), pairs(J["cliff"]["normal"]); ck = cKDTree(C); ghol = Polygon(pairs(J["gholghola"]))
KEEP = [(-470, -612, 9), (-476, -622, 6), (60, -224, 6), (-985, -655, 14), (-1004, -700, 14), (-985, -620, 20), (-990, -630, 20), (-978, -676, 9), (-217, -925, 12), (736, 745, 10), (752, 716, 9), (800, 655, 12), (886, 560, 12),
        (765, 700, 4), (786, 668, 4), (815, 640, 4), (838, 610, 4), (860, 588, 4), (874, 578, 4)]                     # mission spots (src/game/kit.ts). Depot, garage, police post and potato field stand elsewhere since the town places them (layout.ts)
SITES = unary_union([Polygon(p) for p in ([(759.1, -270.1), (748.1, -268.9), (746.5, -282.8), (757.5, -284)], [(656, -259.1), (643, -257.6), (641.6, -269.5), (654.6, -271)])])    # the garage and the second tea house of the town (sites in layout.ts): a mapped block gets a bay there
KB = [Point(x, z).buffer(r) for x, z, r in KEEP]
BLOCK = [(-981, -672), (-983, -660)]                 # would wall off the walk up to the great niche

def off(P, T, L):
    """moves or trims a house that reaches into a strip; None when nothing useful is left"""
    hit = [L[i] for i in T.query(P, predicate="intersects") if L[i].intersection(P).area > .02]
    if not hit: return P
    Z = unary_union(hit); a = Z.intersection(P).area / P.area
    if a < .4:                                       # a small push keeps the shape of the house
        c = P.centroid; q = P.difference(Z).centroid; d = np.array([q.x - c.x, q.y - c.y]); d /= np.hypot(*d) or 1
        from shapely.affinity import translate
        for s in np.arange(.25, 2.6, .25):
            if (m := translate(P, *(d * s))).intersection(Z).area < .01 and not any(L[i].intersection(m).area > .02 for i in T.query(m)): stat["moved"] += 1; return m
    g = parts(P.difference(Z))
    if not g: return None
    g = max(g, key=lambda q: q.area); g = parts(g.buffer(-.7, join_style="mitre").buffer(.7, join_style="mitre"))
    g = max(g, key=lambda q: q.area) if g else None
    if g is None or g.area < max(10, .3 * P.area): return None
    stat["trimmed"] += 1; return g.simplify(.15)

WALLED = box(2 - HALF, 2 - HALF, HALF - 2, HALF - 2)
STOOD = STRtree([solid(line(old, nd)) for nd, q, _ in old[1].values() if q.get("building") and len(line(old, nd)) > 3] + [Point(x, z).buffer(.5) for x, z, t in old[0].values() if t and t.get("building")])    # outlines and points of 2021
H = []
for P, t, s, k, yr in RAW:
    if P.is_empty or P.area < (7 if k == "osm" else 9): continue
    c = P.centroid; v = np.array(P.exterior.coords)
    if P.intersection(WALLED).area < max(40, .25 * P.area) and not WALLED.contains(P): continue
    if t.get("building") == "roof" or yr >= "2023" and not (msft.query(P, predicate="intersects").size or STOOD.query(P, predicate="intersects").size) and k == "osm": stat["roofs or newer than the game"] += 1; continue
    if min(math.hypot(v[0][0] - a, v[0][1] - b) for a, b in BLOCK) < 1.5: continue
    d, i = ck.query([c.x, c.y])
    if d < (50 if k == "osm" else 60) and ((np.array([c.x, c.y]) - C[i]) * N[i]).sum() < (14 if k == "osm" else 60): stat["in the cliff"] += 1; continue
    if k != "osm" and (ghol.contains(c) or np.ptp(G(v[:, 0], v[:, 1])) > 2.4): stat["steep or ruins"] += 1; continue
    if any(q.intersects(P) for q in KB): stat["mission place"] += 1; continue
    if k != "osm" and k != "old" and crops(P): stat["on a green field"] += 1; continue
    Q = square(P)
    if Q.intersects(SITES): Q = max(parts(Q.difference(SITES).buffer(-1.5, join_style="mitre").buffer(1.5, join_style="mitre")) or [Polygon()], key=lambda q: q.area); stat["bay for a site"] += 1
    if Q.is_empty: continue
    if not WALLED.contains(Q): Q = max(parts(Q.intersection(WALLED)), key=lambda q: q.area); stat["cut at the edge"] += 1
    stat["squared"] += len(Q.exterior.coords) > 4 and Q is not P; H.append([Q, t, s, k])
def aside(P, i):
    """a house that would be lost moves up to 5.5 m to free ground, square away from the strip"""
    from shapely.affinity import translate
    for s in np.arange(2, 5.6, .5):
        for a in range(16):
            m = translate(P, s * math.cos(a * math.pi / 8), s * math.sin(a * math.pi / 8))
            if WALLED.contains(m) and not RT.query(m, predicate="intersects").size and not WT.query(m, predicate="intersects").size and all(j == i for j in tr.query(m, predicate="intersects")): stat["moved further"] += 1; return m
# overlaps: the larger house stays, the smaller one gives way
H.sort(key=lambda h: (not (h[1].get("name") or h[1].get("amenity")), -h[0].area, h[2])); tr = STRtree([h[0] for h in H]); done = {}
for i, h in enumerate(H):
    P = h[0]
    for j in sorted(tr.query(P)):
        if j < i and j in done and (a := done[j].intersection(P).area) > .05:
            if a > .6 * P.area: P = None; stat["doubles"] += 1; break
            g = parts(P.difference(done[j].buffer(.04, join_style="mitre")).buffer(-.4, join_style="mitre").buffer(.4, join_style="mitre")); P = max(g, key=lambda q: q.area) if g else None; stat["overlap cut"] += 1
            if P is None or P.area < 7: P = None; break
    for T, L in ((RT, RB), (WT, WB)):
        if P is not None: P = off(P, T, L) or aside(P, i); stat["lost to road or water"] += P is None
    if P is not None and any(done[j].intersection(P).area > .3 for j in tr.query(P.buffer(3)) if j in done):
        g = parts(P.difference(unary_union([done[j] for j in tr.query(P.buffer(3)) if j in done])).buffer(-.4, join_style="mitre").buffer(.4, join_style="mitre")); P = max(g, key=lambda q: q.area) if g else None
    if P is not None and P.area >= 7: done[i] = P.simplify(.08)

# ---- classes
area = {k: [(Polygon(pairs(a["p"])), a) for a in J["areas"] if a["k"] == k] for k in ("school", "university", "hospital", "airport", "fuel", "ruins")}
PL = {"shop": ("shop",), "bank": ("bank",), "hotel": ("hotel", "guest_house"), "restaurant": ("restaurant",)}
def spot(p):
    t, n = p["t"], p["n"].lower(); a = t.get("amenity")
    if t.get("shop") == "car_repair": return "workshop"
    if t.get("tourism") in PL["hotel"]: return "hotel"
    if a in ("bank", "school", "restaurant", "library", "townhall", "fire_station", "police"): return dict(library="office", townhall="office", fire_station="station", police="station").get(a, a)
    if t.get("shop") and t["shop"] != "ticket": return "shop"
    return "office" if any(w in n for w in ("office", "department", "dept", "foundation", "municipality", "radio")) else None
idx = sorted(done); KT = STRtree([done[i] for i in idx]); named = {}
for p in J["places"]:
    if c := spot(p):
        i = idx[int(KT.nearest(Point(p["x"], p["z"])))]
        if done[i].distance(Point(p["x"], p["z"])) < 14 and i not in named: named[i] = (c, p["n"])
for x in J["points"]:
    if x["k"] == "fuel": i = idx[int(KT.nearest(Point(x["x"], x["z"])))]; done[i].distance(Point(x["x"], x["z"])) < 25 and named.setdefault(i, ("fuel", ""))
bazaar = unary_union([g for g, r in roads if r["name"] == "خیابان بازار"]); wide = STRtree(WL := [g for g, r in roads if r["cls"] in ("primary", "secondary", "tertiary")])
CITY, street = box(-700, 1340, 290, 2048), STRtree([g for g, r in roads if r["w"] >= 4.5])    # the new town: planned blocks of trade houses and offices
def metal():
    """bright bluish roofs on a July 2020 satellite picture (10 m): tin roofs, so newer houses. None without the picture"""
    q = bands("20200705", ("B02", "B04"))
    return q and (lambda x, z: (lambda b, d: (b, b / np.maximum(d, 1)))(*q(x, z)))
sat = metal(); cen = np.array([done[i].representative_point().coords[0] for i in idx]); br, bl = sat(cen[:, 0], cen[:, 1]) if sat else (np.zeros(len(idx)), np.zeros(len(idx))); tin = dict(zip(idx, (br > np.percentile(br, 90)) & (bl > np.percentile(bl, 60)))) if sat else {}
near = cKDTree(cen); big = {i: done[i].area for i in idx}
def classify(i, P, t, s):
    """(k the town knows, finer c)"""
    c = P.centroid; a = P.area; b, am = t.get("building", "yes"), t.get("amenity"); r = np.array(P.minimum_rotated_rectangle.exterior.coords)[:3]; l, w = sorted(np.hypot(*np.diff(r, axis=0).T))[::-1]; db = bazaar.distance(P); dw = WL[int(wide.nearest(P))].distance(P); far = c.y > 1100
    inn = lambda k: next((q for g, q in area[k] if g.contains(c)), None); mod = bool(tin.get(i)) and a > 45
    if b == "mosque" or am == "place_of_worship": return "mosque", "mosque"
    if b == "construction": return "construction", "construction"
    if b == "hospital" or am == "hospital": return "civic", "hospital"
    if am == "clinic": return "civic", "clinic"
    if b == "hotel" or t.get("tourism") in ("hotel", "guest_house"): return "civic", "hotel"
    if b in ("office", "public") or t.get("office"): return "civic", "office"
    if b == "school" or am == "school" or (inn("school") and a > 60): return "civic", "school"
    for k in ("university", "hospital"):
        if inn(k) and a > 60: return "civic", k
    if i in named:
        n = named[i][0]
        if n == "workshop" or n == "shop" or n == "restaurant": return "shop" if db < 60 or dw < 25 else "mud", n
        return "modern" if n != "hotel" or mod else "mud", n
    if inn("airport") and a > 40: return "modern", "terminal" if a > 400 else "office"
    if inn("ruins"): return "mud", "ruin"
    if db < 34 and a < 420: return "shop", "shop"
    if dw < 22 and l > 18 and l > 2.6 * w and w < 13: return "shop", "shop"      # long low rows along the big roads, as in the new town
    if t.get("wing"): return "mud", "compound"
    if a < 20 and any(big[idx[j]] > 45 and done[idx[j]].distance(P) < 5 for j in near.query_ball_point([c.x, c.y], 18) if idx[j] != i): return "mud", "shed"
    if CITY.contains(c) and a > 170: return ("shop", "shop") if l > 1.25 * w and w < 26 and street.query(P.buffer(14), predicate="intersects").size and a < 900 else ("modern", "office")
    if db < 130 and a > 300: return "modern", "market"
    if a > 380 or l > 34 and l > 2.4 * w: return "modern", "storage"
    if dw < 38 and 60 < a < 260 and s * 7.3 % 1 < .22: return "modern" if mod else "mud", "workshop"
    if a > 170 or len(P.exterior.coords) > 7 and a > 110: return "modern" if mod else "mud", "compound"
    return ("modern" if mod or not sat and far and s < .55 else "mud"), "house"
def height(k, c, a, t, u, s):
    lv = t.get("building:levels", "")
    if t.get("height", "").replace(".", "").isdigit(): return float(t["height"])
    if lv[:1].isdigit(): return float(lv.split(";")[0]) * 3.2
    if c in ("hospital", "university"): return 6.8 if a > 250 else 3.8
    if c == "hotel": return 6.4 if a > 110 else 3.8
    if c in ("office", "bank", "station"): return 6.4 if a > 140 and u < .6 else 3.7
    if c == "terminal": return 5.6
    if c == "market": return 6.4 if u < .5 else 4.2
    if c == "storage": return 4.2 + u * 1.2
    if c == "workshop": return 3.8 + u * .6
    if c == "shed": return 2.2 + u * .5
    if c == "ruin": return 1.6 + u * 1.4
    if k == "mud" and c == "compound": return 5.8 if u > .86 else 3.2 + u * .8
    return dict(mosque=6.5, construction=4, civic=3.8, shop=6.4 if u < .22 else 3.7, modern=6.4 if u < .3 else 3.4, mud=3.1 + u * .9 if u < .92 or a < 40 else 5.8)[k]

# ---- slopes: long houses on steep ground step down in parts (from step_houses.py)
def edge(p): return np.concatenate([G(*(p + (np.roll(p, -1, 0) - p) * t).T) for t in np.arange(0, 1, .125)])
def cut(P):
    p = np.array(P.exterior.coords)[:-1]; y = edge(p); r = np.array(P.minimum_rotated_rectangle.exterior.coords)[:4]; a, b = r[1] - r[0], r[2] - r[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    if np.ptp(y) < 3 or np.hypot(*a) < 13: return [P]
    c = r.mean(0); o = parts(split(P, LineString([c - b, c + b])))
    return [P] if len(o) < 2 or min(q.area for q in o) < 9 else [z for q in o for z in cut(q)]
OUT = []
for i in idx:
    P, (_, t, s, src_) = done[i], H[i]; k, c = classify(i, P, t, s); n = t.get("name:en") or t.get("name") or ""; h = height(k, c, P.area, t, s * 3.7 % 1 if k == "mud" else s, s)
    for j, q in enumerate(cut(P) if k in ("mud", "modern") and not n else [P]):
        q = q.simplify(.05); p = np.round(np.array(q.exterior.coords if not q.exterior.is_ccw else q.exterior.coords[::-1])[:-1], 2); y = edge(p); m = float(G(*p.T).mean()); m = max(m, float(y.max()) - h * .5)
        b = dict(k=k, h=round(h, 1), y=round(m, 2), lo=round(float(y.min()), 2), p=[float(v) for v in p.ravel()], s=round((s + j * .381966) % 1, 4), n=n, c=c)
        if src_ in ("ms", "ov"): b["m"] = 1
        OUT.append(b); stat["parts on slopes"] += j > 0
OUT.sort(key=lambda b: (round(b["p"][0] / 64), b["p"][0], b["p"][1]))
json.dump(OUT, open(D + "/buildings.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(OUT), "buildings\nk", dict(Counter(b["k"] for b in OUT)), "\nc", dict(Counter(b["c"] for b in OUT)), "\n", dict(stat))
