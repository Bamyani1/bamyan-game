# Everything the open map knows inside the square, except the houses: roads, bridges, walls, fences, areas, points, Dari names.
# Heights come from height.bin, water levels from height3_out.json beside the osm folder's parent when it is there.
# uv run --with numpy --with scipy --with shapely python -I tools/geo/roads3.py <osm folder: now.json old.json> <public/data>
# Safe to run again: the same input gives the same result.
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from scipy.ndimage import gaussian_filter1d
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from common import ll2xz, HALF

def osm(f):
    """nodes: id -> (x, z, tags), ways: id -> (node ids, tags, year of the last edit)"""
    N, W = {}, {}
    for e in json.load(open(f))["elements"]:
        if e["type"] == "node" and (e["id"] not in N or "tags" in e): N[e["id"]] = (*ll2xz(e["lat"], e["lon"]), e.get("tags", {}))
        elif e["type"] == "way" and (e["id"] not in W or "tags" in e): W[e["id"]] = (e["nodes"], e.get("tags", {}), (e.get("timestamp") or "")[:4])
    return N, W
def line(S, nd): return [S[0][i][:2] for i in nd if i in S[0]]
flat = lambda p, n=1: [round(float(v), n) for q in p for v in q]
SQ = box(-HALF + 2, -HALF + 2, HALF - 2, HALF - 2)
def clip_line(p):
    g = LineString(p).intersection(SQ); return [list(q.coords) for q in getattr(g, "geoms", [g]) if q.geom_type == "LineString" and q.length > 1]
def clip_area(p):
    g = Polygon(p).buffer(0).intersection(SQ); return [list(q.exterior.coords)[:-1] for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 20]

# ---- what stays out: the tanks, the officers' cemetery, armed forces, proposals, things newer than 2021
OUT = {791583532, 1530034016}
GONE = {"Education Department", "City Guest House", "Afgan Tour Bamian [2026]"}          # flagged as not there, or newer than the game
MORE = [("Roof of Bamyan Hotel", "هوتل بام بامیان", *ll2xz(34.82054, 67.82297), {"tourism": "hotel"}), ("Silk Road Hotel", "هوتل راه ابریشم", *ll2xz(34.822081, 67.823259), {"tourism": "hotel"}),    # positions named by Wikivoyage, about 50 m
        ("Negin Hotel and Restaurant", "نگین هوتل و رستورانت", 948, -280, {"tourism": "hotel"}), ("Communications Office", "مخابرات", -34, 257, {"office": "communication"})]    # named houses (ways 827886376, 894496253)
MOVED = {"Shahr-i-Ghulghulah": (886, 560)}       # the map point lies 1.6 km north of the hill
DRY = [(-1070, 1088)]                             # mapped as a bridge, but on a steep slope without water: the road stays on the ground
def arabic(s): return any("\u0600" <= c <= "\u06ff" for c in s or "")
# plain Dari names for objects the map names in English or Pashto only
DARI = {
    "Azizi Bank": "عزیزی بانک", "Kabul Bank": "کابل بانک", "Car Repair": "ترمیم موتر", "Jewlery Store": "زرگری", "Solar Gear": "وسایل سولر", "kaka Baghcha Gul": "کاکا باغچه گل",
    "Shahr-i-Ghulghulah": "شهر غلغله", "bamyan University campe": "کمپ جدید پوهنتون بامیان", "Radio Bamyan": "رادیو بامیان", "Bamyan University": "پوهنتون بامیان", "Old Bamyan Hospital": "شفاخانه سابق بامیان",
    "Sayed Abad Girls High School (Shuhada.Org)": "لیسه نسوان سیدآباد", "Bamian": "بامیان", "Farhad Bakery": "نانوایی فرهاد", "Clothing Store": "لباس‌فروشی", "UNAMA Office": "دفتر یوناما",
    "Agha Khan Foundation": "بنیاد آغاخان", "Agha Khan Guest House": "مهمان‌خانه آغاخان", "Bamyan Provincial Assembly": "شورای ولایتی بامیان", "Dept of Culture and Information": "ریاست اطلاعات و فرهنگ",
    "Garzandoi Guest House": "مهمان‌خانه گرزندوی", "Governor's Guest House": "مهمان‌خانه ولایت", "Imam Hassan Mujtaba Library": "کتابخانه امام حسن مجتبی", "Immigration Office": "ریاست مهاجرین",
    "Folady Valley": "سرک دره فولادی", "Koh-e-Baba Guest House": "مهمان‌خانه کوه بابا", "Way to Ghughula City": "راه شهر غلغله", "Tax Office": "مستوفیت بامیان", "Government hotel": "هوتل بامیان",
    "City Guest House": "مهمان‌خانه شهر", "Ticket office": "تکت‌فروشی", "Kakrak Valley caves including the niche of the standing Buddha": "سموچ‌های دره ککرک", "Mir Sayed Ali Yakhsoz Shrine": "زیارت میر سید علی یخسوز",
    "Book Store": "کتاب‌فروشی", "Clothes and Cosmetics": "لباس و لوازم آرایش", "fruit": "میوه‌فروشی", "Education Department": "ریاست معارف", "Municipality of Bamyan": "شاروالی بامیان", "literacy Department": "ریاست سوادآموزی",
    "Bamica Institute": "موسسه تحصیلات عالی بامیکا", "Girls' High School": "لیسه نسوان مرکز بامیان", "Aayenda Learning Center": "مرکز آموزشی آینده", "Afghanistan Bank": "د افغانستان بانک", "Bamyan Royal Hotel": "هوتل شاهی بامیان", "Afghan united bank": "افغان یونایتد بانک", "Noorband Qala": "هوتل نوربند قلعه", "Cave monastery 6 AD": "سموچ‌های قدیمی", "Communications Office": "مخابرات",
}
def names(t):
    """English and Dari name of an object"""
    n, en, dr = t.get("name", ""), t.get("name:en", ""), t.get("name:dr") or t.get("name:fa", "")
    en = en or ("" if arabic(n) else n); ps = n == t.get("name:ps")
    return en, dr or DARI.get(en, "") or (n if arabic(n) and not ps else "")

def extras(now, old):
    """walls, areas, points and streams of the open map"""
    A, B = now, old; walls, areas, points = [], [], []
    ways = [(w, A, v) for w, v in sorted(A[1].items())] + [(w, B, v) for w, v in sorted(B[1].items()) if w not in A[1]]
    def area(k, n, d, p):
        for q in clip_area(p): areas.append(dict(k=k, n=n, d=d, p=flat(q)))
    for w, S, (nd, t, yr) in ways:
        if w in OUT: continue
        p = line(S, nd)
        if len(p) < 2 or not any(max(map(abs, q)) < HALF for q in p): continue
        en, dr = names(t); shut = nd[0] == nd[-1] and len(p) > 3
        if t.get("barrier") in ("wall", "fence"):
            for q in clip_line(p): walls.append(dict(k=t["barrier"], h=float(t.get("height") or (2.4 if t["barrier"] == "wall" else 1.8)), p=flat(q)))
        if t.get("aeroway") == "taxiway": area("airport", "Taxiway", "", list(LineString(p).buffer(7.5, cap_style="flat").exterior.coords)[:-1])
        if not shut: continue
        if t.get("building") == "roof": c = Polygon(p).centroid; points.append(dict(k="shelter", x=round(c.x, 1), z=round(c.y, 1), n=en))    # open roof on posts
        a, lu, le, na = t.get("amenity"), t.get("landuse"), t.get("leisure"), t.get("natural")
        k = ("airport" if t.get("aeroway") == "aerodrome" else "ruins" if t.get("historic") == "ruins" else a if a in ("school", "hospital", "university", "parking", "fuel") else "hospital" if a == "clinic"
             else "cemetery" if lu == "cemetery" or a == "grave_yard" else le if le in ("park", "pitch") else "grass" if lu == "grass" or na == "grassland" else "yard" if lu in ("retail",) else None)
        if w == 641949291: k, en, dr = "university", "Bamica Institute", DARI["Bamica Institute"]
        if k and not (t.get("religion") == "christian"): area(k, "Girls' High School" if w == 828041368 else en, dr or DARI.get(en, "") or (DARI["Girls' High School"] if w == 828041368 else ""), p)
    for S, keep in ((A, lambda i: True), (B, lambda i: i in (1469183121,))):
        for i, (x, z, t) in sorted(S[0].items()):
            if not t or not keep(i) or max(abs(x), abs(z)) >= HALF or t.get("historic") == "tank": continue
            en, dr = names(t); am, b, h = t.get("amenity"), t.get("barrier"), t.get("highway")
            k = (t["man_made"] if t.get("man_made") in ("tower", "mast") else "gate" if b in ("gate", "lift_gate") else "crossing" if h == "crossing" else "roundabout" if h == "mini_roundabout" else "tree" if t.get("natural") == "tree"
                 else "tomb" if t.get("historic") == "tomb" else "shrine" if t.get("historic") == "wayside_shrine" else "viewpoint" if t.get("tourism") == "viewpoint" else am if am in ("fuel", "parking", "bus_station") else "sign" if t.get("traffic_sign") else None)
            if k: points.append(dict(k=k, x=round(x, 1), z=round(z, 1), n=en))
    return walls, areas, points

def streams(J, now):
    """watercourses that are not yet among the rivers"""
    R = [LineString(np.array(r["p"]).reshape(-1, 2)) for r in J["rivers"]]; out = []
    for w, (nd, t, yr) in sorted(now[1].items()):
        if t.get("waterway") not in ("stream", "ditch", "canal", "drain"): continue
        p = line(now, nd)
        if len(p) < 2: continue
        for q in clip_line(p):
            L = LineString(q)
            if min(L.hausdorff_distance(L.intersection(r.buffer(6))) if not L.intersection(r.buffer(6)).is_empty else 99 for r in R) > 12: out.append(dict(w=dict(stream=2.4).get(t["waterway"], 1.4), p=flat(q)))
    return out

def places(J, now):
    """the places as before, with the Dari name, without things newer than the game"""
    by = {}
    for x, z, t in now[0].values():
        if t.get("name") or t.get("name:en"): by[(t.get("name:en") or t["name"], round(x), round(z))] = t
    old = {(p["n"], p["x"], p["z"]) for p in J["places"]}; out = []
    for (n, x, z), t in by.items():
        if max(abs(x), abs(z)) >= HALF or n in GONE or t.get("historic") == "tank" or t.get("natural") == "cliff": continue
        out.append(dict(n=n, d=names(t)[1] or DARI.get(n, "") or (n if arabic(n) else ""), **dict(zip("xz", MOVED.get(n, (x, z)))), t={k: v for k, v in t.items() if k in ("amenity", "shop", "tourism", "historic", "place")}))
    for n, d, x, z, t in MORE: out.append(dict(n=n, d=d, x=round(x), z=round(z), t=t))
    out.sort(key=lambda p: (p["n"], p["x"])); return out

# ---- roads
WID = dict(primary=9, secondary=8, tertiary=7, unclassified=5.5, residential=4.6, service=4.5, track=3.2, path=1.8, footway=1.8)
LEAST = dict(unclassified=4.6, residential=3.2, service=3.4)          # lanes between walls get narrower, down to this
BASE = 699                                                             # the first nodes keep their numbers: the town and the missions know some of them
ROADS = {  # way name on the map -> name, English, Dari
    "Construction of 2.052 Km Asphalt Road in Tibooti, Bamyan Province.": ("سرک بازار بامیان", "Bamyan Bazaar Road", "سرک بازار بامیان"), "خیابان بازار": ("خیابان بازار", "Bazaar Street", "خیابان بازار"),
    "خیابان فرودگاه": ("خیابان فرودگاه", "Airport Avenue", "خیابان فرودگاه"), "میدان شهدا": ("میدان شهدا", "Shuhada Square", "میدان شهدا"), "میدان قرآن کریم": ("میدان قرآن کریم", "Holy Quran Square", "میدان قرآن کریم"),
    "فرودگاه بامیان": ("فرودگاه بامیان", "Bamyan Airport", "فرودگاه بامیان"), "خیابان شهید مزاری": ("", "", ""), "SayedAbad Street": ("SayedAbad Street", "SayedAbad Street", "سرک سیدآباد"),
    "Airport Street": ("Airport Street", "Airport Street", "سرک میدان هوایی"), "Solidarity Street": ("Solidarity Street", "Solidarity Street", "سرک همبستگی"), "UNAMA Street": ("UNAMA Street", "UNAMA Street", "سرک یوناما"), "Chawni": ("Chawni", "Chawni", "چونی"),
    "Bazar To Kart-e-Sulh Village": ("Bazar To Kart-e-Sulh Village", "Bazaar to Kart-e-Sulh", "سرک بازار – کارته صلح"),
    "Bamyan Road from Sar Kotal Shibar to Bazar Wales Wali Yakawlang": ("Bamyan Road", "Shibar - Bamyan - Yakawlang Road", "سرک شیبر – بامیان – یکاولنگ")}
EDGE = HALF - 2

def resample(p, step):
    p = np.asarray(p, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; u = np.linspace(0, s[-1], max(2, int(s[-1] / step) + 1))
    return np.c_[np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])]

class Ground:
    def __init__(self, D, W): n = self.n = W["res"]; self.h = W["min"] + (W["max"] - W["min"]) / 65535 * np.fromfile(D + "/height.bin", "<u2").reshape(n, n).astype(float)
    def __call__(self, x, z):
        n, h, c = self.n, self.h, 2 * HALF / (self.n - 1); u, v = np.clip((np.asarray(x, float) + HALF) / c, 0, n - 1.001), np.clip((np.asarray(z, float) + HALF) / c, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
        return (h[j, i] * (1 - f) + h[j, i + 1] * f) * (1 - g) + (h[j + 1, i] * (1 - f) + h[j + 1, i + 1] * f) * g

def ways(now, old):
    """all roads as [tags, points, node keys]; loose ends and unmarked crossings are joined"""
    L = [[t, [q for q in line(now, nd)], [i for i in nd if i in now[0]]] for w, (nd, t, _) in sorted(now[1].items()) if t.get("highway") in WID]
    L = [w for w in L if len(w[1]) > 1 and any(max(map(abs, q)) < EDGE + 400 for q in w[1])]
    tree = STRtree(G := [LineString(w[1]) for w in L])
    for w, (nd, t, _) in sorted(old[1].items()):    # was there in 2021, taken off the map since, and nothing new in its place
        p = line(old, nd)
        if w in now[1] or t.get("highway") not in WID or len(p) < 2 or not any(max(map(abs, q)) < EDGE for q in p): continue
        g = LineString(p); q = [g.interpolate(k, normalized=True) for k in np.linspace(.05, .95, 15)]
        if sum(a.distance(G[tree.nearest(a)]) > 12 for a in q) >= 10: L.append([t, p, [-i for i in nd if i in old[0]]]); print("kept from 2021:", w, t["highway"], [round(v) for v in p[0]])
    G = [LineString(w[1]) for w in L]; tree = STRtree(G); use = {}; key = [10**15]; add = {i: [] for i in range(len(L))}
    for _, _, k in L:
        for i in k: use[i] = use.get(i, 0) + 1
    def new(): key[0] += 1; return key[0]
    joined = crossed = 0
    for i, (t, p, k) in enumerate(L):
        if t.get("bridge"): continue
        for e in (0, -1):                            # a loose end that stops just short of another road
            if use[k[e]] > 1 or max(map(abs, p[e])) > EDGE - 5: continue
            P = Point(p[e]); c = [(G[j].distance(P), int(j)) for j in tree.query(P.buffer(8)) if j != i and not L[j][0].get("bridge")]
            if not c or min(c)[0] > 7: continue
            d, j = min(c); s = G[j].project(P); q = G[j].interpolate(s)
            if G[i].length < 15 and G[i].distance(q) < .1: continue
            n = new(); m = next((a for a, b in zip(L[j][2], L[j][1]) if math.dist(b, (q.x, q.y)) < 1.5), None)
            if m is None: add[j].append((s, (q.x, q.y), n)); m = n; xy = (q.x, q.y)
            else: xy = L[j][1][L[j][2].index(m)]
            use[m] = use.get(m, 1) + 1; add[i].append((-1 if e == 0 else 1e9, xy, m)); joined += 1
        for j in tree.query(G[i], predicate="crosses"):   # two roads that cross without a common point
            if j <= i or L[j][0].get("bridge"): continue
            x = G[i].intersection(G[j])
            for q in getattr(x, "geoms", [x]):
                if q.geom_type != "Point" or any(math.dist(b, (q.x, q.y)) < 1 for b in p + L[j][1]): continue
                n = new(); use[n] = 2; crossed += 1; add[i].append((G[i].project(q), (q.x, q.y), n)); add[j].append((G[j].project(q), (q.x, q.y), n))
    for i, A in add.items():
        if not A: continue
        t, p, k = L[i]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(np.array(p), axis=0).T))]; a = sorted([(float(u), q, n) for u, q, n in zip(s, p, k)] + A, key=lambda v: v[0]); L[i] = [t, [v[1] for v in a], [v[2] for v in a]]
    print("loose ends joined", joined, "| crossings joined", crossed); return L

def border(a, b):
    """the point where a-b leaves the square; a is inside"""
    f = min([1.] + [(math.copysign(EDGE, b[i]) - a[i]) / (b[i] - a[i]) for i in (0, 1) if abs(b[i]) > EDGE]); return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)

def network(J, now, old):
    L = ways(now, old); use = {}; edges = []; inn = lambda q: max(abs(q[0]), abs(q[1])) <= EDGE
    for t, p, k in L:
        for j, i in enumerate(k): use[i] = use.get(i, 0) + (2 if j in (0, len(k) - 1) else 1)
    for t, p, k in L:
        seg = [p[0]] if inn(p[0]) else []
        for a, b, kb in zip(p, p[1:], k[1:]):
            if not seg and not inn(b):
                x = LineString([a, b]).intersection(box(-EDGE, -EDGE, EDGE, EDGE))
                if x.geom_type == "LineString" and x.length > 8: edges.append((t, list(x.coords)))
                continue
            if not seg: seg = [border(b, a)]
            seg.append(b if inn(b) else border(seg[-1], b))
            if not inn(b) or use[kb] > 1: edges.append((t, seg)); seg = [b] if inn(b) else []
        if len(seg) > 1: edges.append((t, seg))
    house = [Polygon(line(now, nd)).buffer(0) for nd, t, _ in now[1].values() if t.get("building") and t["building"] != "roof" and len(line(now, nd)) > 3 and nd[0] == nd[-1]]; ht = STRtree(house)
    nodes = [[a, c] for a, _, c in J["nodes"][:BASE]]; near = {(round(a), round(c)): [] for a, c in nodes}
    for i, (a, c) in enumerate(nodes): near[round(a), round(c)].append(i)
    def gid(x, z):
        for a in (-1, 0, 1):
            for c in (-1, 0, 1):
                for i in near.get((round(x) + a, round(z) + c), []):
                    if math.dist(nodes[i], (x, z)) < .3: return i
        nodes.append([round(x, 1), round(z, 1)]); near.setdefault((round(x), round(z)), []).append(len(nodes) - 1); return len(nodes) - 1
    rings = {}
    for t, p, k in L:
        if k[0] == k[-1] and t.get("oneway") == "yes": q = np.array(p[:-1]); c = q.mean(0); rings[id(t)] = (c, np.hypot(*(q - c).T).mean())
    out = []
    for t, p in edges:
        c = t["highway"]; one = t.get("oneway") == "yes"; q = resample(p, 5)
        if LineString(p).length < .5: continue
        if id(t) in rings:                           # roundabouts are drawn on their circle
            m, r = rings[id(t)]; v = np.array(p) - m; a = np.unwrap(np.arctan2(v[:, 1], v[:, 0])); rr = np.hypot(*v.T); n = max(2, int(abs(a[-1] - a[0]) * r / 2.5) + 1); u = np.linspace(0, 1, n); an = a[0] + (a[-1] - a[0]) * u; ra = r + (rr[0] - r) * (1 - u) ** 6 + (rr[-1] - r) * u ** 6
            q = m + np.c_[np.cos(an), np.sin(an)] * ra[:, None]; q[0], q[-1] = p[0], p[-1]
        elif len(q) > 6: m = np.c_[gaussian_filter1d(q[:, 0], 1.3, mode="nearest"), gaussian_filter1d(q[:, 1], 1.3, mode="nearest")]; m[0], m[-1] = q[0], q[-1]; q = m
        w = float(t["width"]) if t.get("width", "").replace(".", "").isdigit() else 7 if one and c in ("primary", "secondary") else WID[c]; g = LineString(q)
        if c in LEAST and g.length > 24:
            d = [house[ht.nearest(P)].distance(P) for P in (g.interpolate(s) for s in np.arange(8, g.length - 8, 4))]; w = min(w, max(LEAST[c], round(2 * float(np.percentile(d, 15)) - .6, 1)))
        s = t.get("surface", ""); paved = s in ("asphalt", "paved", "concrete") or (not s and c in ("primary", "secondary")); n = t.get("name:en") or t.get("name") or ""
        n, en, dr = ROADS.get(n) or (n, *names(t)); r = dict(cls=c, w=int(w) if w == int(w) else w, paved=paved, oneway=one, name=n, a=gid(*q[0]), b=gid(*q[-1]), q=q)
        if en: r["en"] = en
        if dr: r["d"] = dr
        if s: r["s"] = {"ground": "dirt", "unpaved": "dirt", "paved": "asphalt"}.get(s, s)
        if t.get("bridge"): r["bridge"] = 1
        out.append(r)
    return out, nodes

def crossings(J, roads):
    """bridges: the ones the game had, then every mapped bridge and every street over water"""
    B = [b for b in J["bridges"] if not b.get("v3")]; R = [(LineString(np.array(r["p"]).reshape(-1, 2)), r["w"]) for r in J["rivers"]]
    for r in sorted(roads, key=lambda r: -r["w"]):
        if r["cls"] in ("track", "path", "footway") and not r.get("bridge") or r["cls"] == "track": continue
        g = LineString(r["q"]); foot = r["w"] < 3
        for L, w in R:
            x = g.intersection(L)
            if x.is_empty and r.get("bridge") and g.distance(L) < 9 and not any(b.get("way") == id(r) for b in B): x = g.interpolate(.5, normalized=True)
            for q in getattr(x, "geoms", [x]):
                if q.is_empty or q.geom_type != "Point": continue
                if any(math.dist((q.x, q.y), (b["x"], b["z"])) < max(b["len"], b["w"]) / 2 + 4 for b in B): continue
                s = g.project(q); a, b = g.interpolate(max(0, s - 3)), g.interpolate(min(g.length, s + 3)); yaw = math.atan2(b.x - a.x, b.y - a.y); s = L.project(q); c, d = L.interpolate(max(0, s - 4)), L.interpolate(s + 4)
                l = math.hypot(d.x - c.x, d.y - c.y) or 1; sin = max(.45, abs((b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)) / (l * (math.hypot(b.x - a.x, b.y - a.y) or 1)))
                B.append(dict(x=round(q.x, 1), z=round(q.y, 1), y=0, yaw=round(yaw, 3), w=round(r["w"] + (.8 if foot else 1.4), 1), len=round(min(30, w / sin + (10 if w > 8 else 5)), 1), v3=1))
        if r.get("bridge") and not any(math.dist(g.interpolate(.5, normalized=True).coords[0], (b["x"], b["z"])) < 14 for b in B):    # over a dry gully the map does not show
            q = g.interpolate(.5, normalized=True); a, b = g.coords[0], g.coords[-1]; B.append(dict(x=round(q.x, 1), z=round(q.y, 1), y=0, yaw=round(math.atan2(b[0] - a[0], b[1] - a[1]), 3), w=round(r["w"] + 1.4, 1), len=round(max(8, g.length), 1), v3=1))
    return B

def heights(J, roads, nodes, B, G, deck):
    """y of roads, nodes and decks from the ground; a road carries the deck height on a bridge"""
    R = [(np.array(r["p"]).reshape(-1, 2), np.array(r["y"])) for r in J["rivers"]]
    for b in B:
        s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); e = b["len"] / 2 + 1; ends = [float(np.median(G([b["x"] + s * k * v for v in (e, e + 1.5, e + 3)], [b["z"] + c * k * v for v in (e, e + 1.5, e + 3)]))) for k in (-1, 1)]
        d, wy = min((float(np.hypot(*(p - [b["x"], b["z"]]).T).min()), float(y[np.hypot(*(p - [b["x"], b["z"]]).T).argmin()])) for p, y in R); b["y"] = round(max(sum(ends) / 2, max(ends) - (.5 if b.get("v3") else .2), wy + (1.5 if b["len"] > 16 else .9) if d < 15 else -99), 2)
    if deck and len(deck) == len(B):
        for b, v in zip(B, deck): b["y"] = round(float(v), 2)
    B[:] = [b for b in B if not any(math.dist((b["x"], b["z"]), q) < 4 for q in DRY)]
    def y(x, z):
        x, z = np.asarray(x, float), np.asarray(z, float); h = G(x, z)
        for b in B:
            dx, dz = x - b["x"], z - b["z"]; s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); l, q = np.abs(dx * s + dz * c) - b["len"] / 2, np.abs(dx * c - dz * s); k = np.clip(1 - np.maximum(l, 0) / 6, 0, 1); k = k * k * (3 - 2 * k) * (q < b["w"] / 2 + 1); h = h * (1 - k) + np.maximum(h, b["y"]) * k
        return h
    J["nodes"] = [[a, round(float(v), 2), c] for (a, c), v in zip(nodes, y(*np.array(nodes).T))]
    J["roads"] = [{**{k: v for k, v in r.items() if k not in ("q", "bridge")}, "p": flat(np.c_[r["q"][:, 0], y(r["q"][:, 0], r["q"][:, 1]), r["q"][:, 1]], 2)} for r in roads]

def water(J, G, f):
    """water levels, and the deck heights height3.py ramped the roads to"""
    if os.path.exists(f):
        F = json.load(open(f)); o = F["rivers"]
        fit = [np.mean([.1 < v - g < 2 for v, g in zip(q, G(r["p"][::2], r["p"][1::2]))]) for r, q in zip(J["rivers"], o)]
        if np.mean(fit) < .7: return print("water levels are not from this height.bin, kept as they were", np.round(fit, 2))
        for r, y in zip(J["rivers"], o):
            if len(y) == len(r["y"]): r["y"] = [round(float(v), 2) for v in y]
            else: print("river with other points in height3_out.json, kept as it was")
        return F["bridges"]

if __name__ == "__main__":
    src, D = sys.argv[1], sys.argv[2]; J = json.load(open(D + "/world.json")); now, old = osm(src + "/now.json"), osm(src + "/old.json")
    G = Ground(D, J["height"]); deck = water(J, G, src + "/../../height3_out.json"); R, nodes = network(J, now, old); B = crossings(J, R); heights(J, R, nodes, B, G, deck); J["bridges"] = B
    J["walls"], J["areas"], J["points"] = extras(now, old); J["streams"] = streams(J, now); J["places"] = places(J, now)
    json.dump(J, open(D + "/world.json", "w"), ensure_ascii=False, separators=(",", ":"))
    if len(sys.argv) > 3: json.dump({k: J[k] for k in ("rivers", "bridges", "roads")}, open(sys.argv[3], "w"), ensure_ascii=False)
    from collections import Counter
    km = Counter()
    for r in R: km[r["cls"]] += LineString(r["q"]).length / 1000
    print("roads", len(R), "nodes", len(nodes), {k: round(v, 1) for k, v in km.items()}, "\nbridges", len(B), [(b["x"], b["z"], b["y"], b["w"], b["len"]) for b in B])
    print("walls", Counter(w["k"] for w in J["walls"]), "\nareas", Counter(a["k"] for a in J["areas"]), "\npoints", Counter(p["k"] for p in J["points"]), "\nstreams", [(s["w"], len(s["p"]) // 2) for s in J["streams"]], "| places", len(J["places"]), "without Dari", [p["n"] for p in J["places"] if not p["d"]])
