# Kabul University and Kabul Polytechnic for src/city/kabul/landmarks/campus/site.json: outlines of their buildings from the open map, the ground they stand on, roofs over them, the pines of their groves.
# python3 -I tools/geo/city/campus.py <folder with places/*.json, wide/outlines.json and data/imagery> [--list] [--group name]   (numpy, pillow, shapely 2.1)
# --group: the same for schools, hospitals and offices all over the city: reads cities/kabul_blocks/<name>.json, writes src/city/kabul/landmarks/<name>/site.json. See cities/kabul_blocks/README.md.
# Table: id of the outline, part of it (x0, z0, x1, z1) or None, floors, metres a floor, walls, roof (flat, hip: sloping sheets, saw: rows of skylights), front, doors (points near them). Heights: shadows on the picture of 16 December 2022 and floors in the open map.
import json, struct, sys, zlib
from pathlib import Path
import numpy as np, shapely, shapely.affinity
from PIL import Image, ImageFilter
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
ROOT = Path(__file__).resolve().parents[3]; SRC = Path(sys.argv[1]); DATA = ROOT / "public/data/kabul"
UNI = [
    ("w199999780", None, 4, 3.3, "render", "hip", "dorm", [(-392, 1120)]),
    ("w199999760", None, 4, 3.3, "render", "hip", "dorm", [(-325, 690)]),
    ("w43843918", None, 1, 4, "cream", "hip", "class", [(160, 604), (103, 640), (190, 672)]),
    ("w612965546", None, 4, 3.5, "white", "flat", "class", [(24, 1150), (40, 1120)]),
    ("w932520382", (700, 800, 742, 960), 2, 3.7, "rubble", "flat", "class", [(735, 830)]),
    ("w932520382", (742, 800, 790, 960), 1, 5.6, "rubble", "saw", "hall", []),
    ("w1337059817", None, 2, 3.7, "rubble", "hip", "class", [(690, 972)]),
    ("w43393719", None, 3, 3.7, "white", "flat", "class", [(222, 950), (165, 965), (280, 950)]),
    ("w43843919", (330, 560, 392, 690), 2, 3.6, "rubble", "flat", "library", [(372, 655)]),
    ("w43843919", (392, 598, 450, 690), 1, 6, "rubble", "saw", "hall", []),
    ("w926056892", None, 5, 4.1, "marble", "flat", "modern", [(-50, 1010), (-95, 1020)]),
    ("w926056890", None, 2, 3.6, "marble", "flat", "modern", [(-150, 1052)]),
    ("at:-71,1002,-19,991,-12,1030,-62,1044", None, 1, 6, "marble", "saw", "modern", [(-38, 1038)]),
    ("w43393726", None, 2, 3.7, "white", "flat", "class", [(514, 874)]),
    ("w417266544", (560, 500, 680, 575), 2, 3.5, "cream", "saw", "class", [(618, 572)]),
    ("w417266544", (540, 575, 582, 640), 2, 3.5, "cream", "saw", "class", [(560, 600)]),
    ("w932520392", None, 3, 3.3, "cream", "hip", "class", [(618, 636)]),
    ("w915474477", None, 3, 3.5, "white", "flat", "class", [(505, 925)]),
    ("w927735994", None, 2, 3.4, "cream", "hip", "class", [(410, 815), (455, 800)]),
    ("w870838806", None, 5, 3.3, "cream", "hip", "class", [(-165, 752)]),
    ("w870838804", None, 1, 6.6, "white", "hip", "hall", [(-148, 921)]),
    ("w346319619", None, 1, 4, "cream", "hip", "hall", [(-10, 868)]),
    ("w763084512", None, 2, 3.5, "render", "hip", "class", [(-155, 800)]),
    ("w43393718", None, 3, 3.5, "cream", "hip", "class", [(128, 820)]),
    ("w927735973", None, 2, 3.5, "cream", "hip", "class", []),
    ("w43393717", None, 2, 3.7, "rubble", "hip", "class", [(5, 785), (20, 752)]),
    ("w870838802", None, 4, 3.5, "white", "flat", "class", [(160, 1126)]),
    ("w927735970", None, 2, 3.4, "cream", "hip", "class", [(108, 890)]),
    ("w913224354", None, 2, 3.4, "marble", "hip", "class", [(108, 1000)]),
    ("ring:5,962", None, 2, 3.5, "rubble", "hip", "class", [(5, 997), (36, 960)]),
    ("w870841578", None, 1, 5.4, "rubble", "saw", "hall", [(133, 704)]),
    ("w870841577", None, 3, 3.5, "cream", "flat", "class", [(240, 598)]),
    ("w43843875", None, 1, 4.6, "cream", "hip", "hall", [(-60, 645)]),
    ("w928009361", None, 4, 3.3, "marble", "flat", "modern", [(-54, 1318)]),
]
POLY = [
    ("ring:-945,-1172", None, 4, 3.5, "yard", "flat", "grid", [(-985, -1172)]),
    ("w297724946", None, 3, 4, "yard", "flat", "ribbon", [(-1140, -1228), (-1000, -1228)]),
    ("w110645800", None, 4, 3.3, "render", "flat", "dorm", [(-1237, -1262)]),
    ("w110645807", None, 4, 3.3, "render", "flat", "dorm", [(-1240, -1130)]),
    ("w110645816", None, 4, 3.3, "render", "flat", "dorm", [(-1240, -1195)]),
    ("w111246295", None, 4, 3.3, "render", "flat", "dorm", [(-1237, -1330)]),
    ("w297725283", None, 2, 5, "yard", "flat", "curtain", [(-1184, -1229)]),
    ("w1210687114", None, 2, 3.6, "yard", "flat", "curtain", [(-1219, -1035), (-1241, -1022)]),
    *[(i, None, 3, 3.3, "cream", "flat", "dorm", []) for i in ("w297725605", "w297725606", "w297725608", "w297361954", "w297725607", "w297725604")],
    ("w428890603", None, 1, 4.2, "render", "flat", "class", [(-1180, -1295)]),
    ("w297724947", None, 2, 3.6, "cream", "flat", "class", [(-1031, -1055)]),
    ("w297724948", None, 2, 3.6, "cream", "flat", "class", [(-1026, -1036)]),
    ("w297726692", None, 1, 7.6, "white", "hip", "hall", [(-1163, -1470)]),
    ("w297726690", None, 1, 4.2, "cream", "hip", "class", [(-1073, -1470)]),
]
# groves that stay green in December: pines
GROVES = dict(uni=[[105, 690, 190, 692, 345, 664, 392, 690, 400, 742, 300, 748, 108, 765], [72, 770, 124, 770, 122, 850, 78, 850]], poly=[[-1182, -1200, -1050, -1194, -1046, -1122, -1182, -1099]])

def tile(f: Path) -> tuple[dict, np.ndarray]:
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); S = 577 * 577; o = 8 + n
    d = np.frombuffer(b, np.uint8, 2 * S, o).astype(np.int64); d = (d[:S] + (d[S:] << 8)).reshape(577, 577); return j, j["base"] + (d.cumsum(0).cumsum(1) & 0xffff) / 100
class Tiles(dict):
    def __missing__(self, k): self[k] = tile(DATA / f"{k[0]}_{k[1]}.bin"); return self[k]
T = Tiles()
cells = lambda P, r=0: [(i, k) for i in range(int((P.bounds[0] - r + 2048) // 1024), int((P.bounds[2] + r + 2048) // 1024) + 1) for k in range(int((P.bounds[1] - r + 2048) // 1024), int((P.bounds[3] + r + 2048) // 1024) + 1)]
def ground(x: float, z: float) -> float:
    i, k = int((x + 2048) // 1024), int((z + 2048) // 1024); h = T[i, k][1]; u, v = (x + 2048 - 1024 * i + 64) / 2, (z + 2048 - 1024 * k + 64) / 2; a, b = int(u), int(v); u, v = u - a, v - b
    return float((h[b, a] * (1 - u) + h[b, a + 1] * u) * (1 - v) + (h[b + 1, a] * (1 - u) + h[b + 1, a + 1] * u) * v)
poly = lambda p: Polygon(list(zip(p[::2], p[1::2]))).buffer(0)
flat = lambda r: [round(c, 2) for q in list(r.coords)[:-1] for c in q]
big = lambda g: max(g.geoms, key=lambda q: q.area) if hasattr(g, "geoms") else g
def clean(P: Polygon) -> Polygon:
    """notches and teeth under a metre go, corners stay"""
    return big(big(P.buffer(.5, join_style=2).buffer(-1, join_style=2).buffer(.5, join_style=2)).simplify(.35))
def wide(P: Polygon) -> float:
    """half of the widest arm"""
    a, b = 0, 60
    while b - a > .05: a, b = ((a + b) / 2, b) if not P.buffer(-(a + b) / 2, join_style=2).is_empty else (a, (a + b) / 2)
    return a
def hip(P: Polygon) -> dict:
    """a roof of sheets: triangles between the eaves and lines drawn in from them, as high as they lie inside"""
    E = P.buffer(.55, join_style=2); w = wide(E); lines = [E]
    for t in (.5, .97): q = E.buffer(-w * t, join_style=2).simplify(.12); lines.append(q)
    out, V, at = [], [], {}
    def v(x: float, z: float) -> int:
        k = (round(x, 2), round(z, 2))
        if k not in at: at[k] = len(at); V.extend([*k, round(min(E.exterior.distance(Point(k)), *(Polygon(r).distance(Point(k)) for r in E.interiors), 1e9), 2)])
        return at[k]
    for a, b in zip(lines, [*lines[1:], None]):
        for r in getattr(a if b is None or b.is_empty else a.difference(b), "geoms", [a if b is None or b.is_empty else a.difference(b)]):
            if r.area < .05 or not hasattr(r, "exterior"): continue
            for t in shapely.constrained_delaunay_triangles(r).geoms:
                c = list(t.exterior.coords)[:3]; s = (c[1][0] - c[0][0]) * (c[2][1] - c[0][1]) - (c[2][0] - c[0][0]) * (c[1][1] - c[0][1])
                if abs(s) > .02: out += [v(*q) for q in (c if s < 0 else c[::-1])]
    return dict(v=V, i=out, e=[flat(r) for r in (E.exterior, *E.interiors)])

def place(J: dict, rows: list) -> list[dict]:
    out = []
    for id, cut, n, f, skin, roof, look, doors, *more in rows:
        if id.startswith("ring:"):
            x, z = map(float, id[5:].split(",")); near = [poly(h["p"]) for t in (T[c] for c in cells(Point(x, z), 90)) for h in t[0]["own"] if np.hypot(h["p"][0] - x, h["p"][1] - z) < 90]
            P = max((q for q in getattr(unary_union([q.buffer(.3, join_style=2) for q in near]), "geoms", []) if q.interiors and max(Polygon(r).area for r in q.interiors) > 200), key=lambda q: -q.centroid.distance(Point(x, z))).buffer(-.3, join_style=2)
            P = Polygon(P.exterior, [r for r in P.interiors if Polygon(r).area > 100])
        elif id[0] == "a": P = poly([float(c) for c in id[3:].split(",")])
        else: P = Polygon(poly(J[id]["p"]).exterior, [list(zip(c[::2], c[1::2])) for c in J[id].get("c", [])])
        if more and "courts" in more[0]: P = Polygon(P.exterior, [list(zip(c[::2], c[1::2])) for c in more[0].pop("courts")])
        if id == "w1210687114": P = P.centroid.buffer(float(np.sqrt(P.area / np.pi)), quad_segs=5)
        if cut: P = big(P.intersection(box(*cut)))
        if roof == "saw": P = P.minimum_rotated_rectangle
        elif look != "curtain" or id[0] == "r" or P.area < 1500: P = Polygon(clean(Polygon(P.exterior)).exterior, [clean(Polygon(r)).exterior for r in P.interiors])
        g = [ground(x, z) for r in [P.buffer(3, join_style=2).exterior] for x, z in (r.interpolate(s).coords[0] for s in np.arange(0, r.length, 4))]; y = round(float(np.percentile(g, 80)) + .35, 2)
        P = shapely.geometry.polygon.orient(P, -1); c = shapely.maximum_inscribed_circle(P); E = max(zip(P.exterior.coords, P.exterior.coords[1:]), key=lambda e: np.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]))
        b = dict(id=id, n=n, f=f, skin=skin, roof=roof, look=look, y=y, lo=round(min(g) - .8, 2), p=flat(P.exterior), c=[flat(r) for r in P.interiors], d=[c for d in doors for c in d], t=[round(c.coords[0][0], 1), round(c.coords[0][1], 1), round(float(np.arctan2(E[1][1] - E[0][1], E[1][0] - E[0][0])), 3)])
        if roof == "hip": b["hip"] = hip(P)
        elif P.interiors: b["flat"] = [round(c, 2) for t in shapely.constrained_delaunay_triangles(P).geoms for q in list(shapely.geometry.polygon.orient(t, -1).exterior.coords)[:3] for c in q]
        out.append(b)
        if more: b.update(more[0])
        if "--list" in sys.argv: c = P.centroid; print(id, round(c.x), round(c.y), "area", round(P.area), "corners", len(b["p"]) // 2, "arm", round(2 * wide(P), 1), "y", y, "spread", round(max(g) - min(g), 1), "roof", len(b.get("hip", dict(i=[]))["i"]) // 3)
    return out

def pines(outline: list[float], blocks: list[dict]) -> list[float]:
    """the dark crowns of December: the darkest places at least 5 m apart"""
    P = poly(outline); x0, z0, x1, z1 = map(int, P.bounds); w, h = x1 - x0 + 2, z1 - z0 + 2; im = Image.new("RGB", (w, h))
    for i, k in cells(P, 4): im.paste(Image.open(SRC / f"data/imagery/tiles_bare/{i}_{k}.jpg"), (1024 * i - 2048 - x0, 1024 * k - 2048 - z0))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(float); lum = a.sum(2) / 3; green = a[..., 1] - a[..., 0]; houses = unary_union([poly(b["p"]) for b in blocks]).buffer(3.5); got = []
    for q in np.argsort(lum - 2 * green, axis=None):
        v, u = divmod(int(q), w); x, z = x0 + u + .5, z0 + v + .5
        if lum[v, u] > 62 or green[v, u] < 1 or not P.contains(Point(x, z)) or houses.contains(Point(x, z)) or any((x - s) ** 2 + (z - t) ** 2 < 42 for s, t in got): continue
        got.append((x, z))
    return [c for x, z in got for c in (round(x, 1), round(ground(x, z) - .05, 2), round(z, 1), round(.85 + .5 * ((x * 7.13 + z * 3.7) % 1), 2))]

KINDS = dict(poplar=0, willow=1, fruit=2, bush=3, mulberry=5, pine=6)
def spot(x: float, z: float, kind: str, size: float) -> list: return [round(x, 1), round(ground(x, z) - .05, 2), round(z, 1), KINDS[kind], round(size * (.85 + .3 * ((x * 7.13 + z * 3.7) % 1)), 2)]
def plants(o: dict, yard: Polygon, blocks: list[dict]) -> list[dict]:
    """trees of a yard: rows by hand [kind, metres apart, size, x, z, x, z...], and with "crowns" [darker than round it, metres apart] the dark spots of December outside houses and their shadows"""
    got = []; here = []
    for kind, step, size, *p in o.get("rows", []):
        l = LineString(list(zip(p[::2], p[1::2]))); got += [(c.x, c.y, kind, size) for c in (l.interpolate(s) for s in np.arange(0, l.length + .1, step))]
    if o.get("crowns"):
        least, apart = o["crowns"]; x0, z0, x1, z1 = map(int, yard.bounds); w, h = x1 - x0 + 2, z1 - z0 + 2; im = Image.new("RGB", (w, h))
        for i, k in cells(yard, 4): im.paste(Image.open(SRC / f"data/imagery/tiles_bare/{i}_{k}.jpg"), (1024 * i - 2048 - x0, 1024 * k - 2048 - z0))
        g = im.convert("L"); d = np.asarray(g.filter(ImageFilter.GaussianBlur(9))).astype(float) - np.asarray(g.filter(ImageFilter.GaussianBlur(1.3))).astype(float)
        shade = [Polygon(poly(b["p"]).exterior).union(shapely.affinity.translate(poly(b["p"]), 0, -t)) for b in blocks for t in np.arange(0, 1.9 * b["n"] * b["f"] + 4, 5)]
        shut = unary_union([*shade, *(poly(h["p"]) for t in (T[c] for c in cells(yard, 4)) for h in t[0]["own"] if o.get("keep") and yard.distance(Point(h["p"][0], h["p"][1])) < 30), *(poly(b["p"]) for b in blocks), *(poly(p) for p in o.get("slabs", []) + o.get("tars", [])), *(Point(f[0], f[1]).buffer(f[3] * .8) for f in o.get("fields", []))]).buffer(2.5); inner = yard.buffer(-3); shapely.prepare(shut); shapely.prepare(inner)
        for q in np.argsort(-d, axis=None):
            v, u = divmod(int(q), w); x, z = x0 + u + .5, z0 + v + .5
            if d[v, u] < least or len(got) > o.get("most", 260): break
            if not inner.contains(Point(x, z)) or shut.contains(Point(x, z)) or any((x - s[0]) ** 2 + (z - s[1]) ** 2 < apart ** 2 for s in got): continue
            got.append((x, z, "fruit" if (x * 3.1 + z * 1.7) % 1 < .45 else "mulberry", .8))
    ways = unary_union([l.buffer(max(r["w"], 2) / 2 + .4) for l, r in WAYS if l.distance(yard) < 5]); gates = unary_union([Point(g[0], g[1]).buffer(g[2] * .6 + 1) for w in o.get("walls", []) for g in w.get("gates", [])])
    got = [q for q in got if not ways.contains(Point(q[0], q[1])) and not gates.contains(Point(q[0], q[1]))]; print("  ", len(got), "plants")
    return [dict(p=flat(yard.exterior), trees=[c for q in got for c in spot(*q)])] if got else []

V = json.loads((DATA / "valley.json").read_text())["roads"]
WAYS = [(LineString(list(zip(r["p"][::3], r["p"][2::3]))), r) for r in V if len(r["p"]) > 5 and len({*zip(r["p"][::3], r["p"][2::3])}) > 1]
# a point on each way that is tarred on the picture though the map calls it unpaved; ways of earth of the map that stay so; footways worn into the grass
TAR = dict(uni=[(0, 790), (-144, 760), (-310, 766), (-394, 772), (-439, 700), (341, 748), (403, 743), (464, 740), (500, 752), (580, 791), (669, 812), (709, 809), (742, 806), (829, 797), (686, 730), (776, 889), (444, 1071), (428, 939), (422, 888), (416, 843), (-134, 1085), (-72, 1071), (25, 1051), (-237, 1110), (353, 983), (496, 953), (643, 912), (174, 919), (285, 915), (728, 1259), (693, 1299), (157, 765), (259, 756), (90, 770), (369, 917), (189, 1017)],
    poly=[(-1195, -1015), (-1149, -1104), (-1078, -1117), (-1024, -1126), (-923, -1137), (-1207, -1208), (-1169, -1206), (-1131, -1204), (-1080, -1201), (-1049, -1200), (-1013, -1199), (-966, -1222), (-900, -1219), (-861, -1180), (-1230, -1138), (-1225, -1246), (-1220, -1323), (-1157, -1275), (-855, -1307), (-905, -1320), (-956, -1325), (-887, -1424), (-957, -1429)])
WORN = dict(uni=[(-91, 597), (-323, 619), (478, 624), (429, 709), (495, 701), (-229, 671), (-408, 701), (269, 725), (302, 748), (226, 754), (93, 764), (78, 650), (168, 732), (91, 648), (353, 704), (673, 852), (-527, 1100), (-514, 1263), (-548, 1238), (523, 849), (277, 932), (-484, 1181), (521, 1205)], poly=[])
def corridor(L: list) -> list[float]:
    """the strips of many ways as one line: the way from ring to ring is gone twice, so nothing lies in it"""
    U = unary_union([l.buffer(1.2, cap_style=3, join_style=2) for l in L]).simplify(.2); o = []
    for g in getattr(U, "geoms", [U]):
        for r in (g.exterior, *g.interiors): c = [*r.coords]; o += c if not o else [*c, o[0]]
    return [round(c, 1) for q in o for c in q]
def area(key: str, blocks: list[dict], zone: Polygon, tars: list | str, worn: list, dark: LineString | None) -> dict:
    """ways to tar and to pave, forecourts of the doors with a path to the next way, benches, lamps, places to sit on the grass"""
    houses = unary_union([Polygon(poly(b["p"]).exterior) for b in blocks]); at = lambda l, x, z: l.distance(Point(x, z)) < 3
    ways = [(l, r) for l, r in WAYS if zone.contains(l.centroid)]; tar = [l for l, r in ways if r["cls"] != "footway" and (tars == "all" or any(at(l, *q) for q in tars))]; foot = [l for l, r in ways if r["cls"] == "footway" and not any(at(l, *q) for q in worn)]
    for q in [] if tars == "all" else tars:
        if not any(at(l, *q) for l in tar): print("no way to tar at", q)
    lay, sit, roads, near = [], [], unary_union([l.buffer(max(r["w"], 2) / 2) for l, r in ways]), [(l, r) for l, r in ways] or [(LineString([(9e4, 9e4), (9e4, 9e4 + 1)]), dict(w=2))]
    for b in blocks:
        for d in zip(b["d"][::2], b["d"][1::2]):
            R = [b["p"], *b["c"]]; E = [(r[i:i + 2], [r[(i + 2) % len(r)], r[(i + 3) % len(r)]]) for r in R for i in range(0, len(r), 2)]; E = [(p, q) for p, q in E if np.hypot(q[0] - p[0], q[1] - p[1]) > 4.6]
            p, q = min(E, key=lambda e: LineString(e).distance(Point(d))); L = np.hypot(q[0] - p[0], q[1] - p[1]); u = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); n = (-u[1], u[0]); s = min(L - 2.2, max(2.2, (d[0] - p[0]) * u[0] + (d[1] - p[1]) * u[1]))
            w = lambda a, o: (p[0] + u[0] * (s + a) + n[0] * o, p[1] + u[1] * (s + a) + n[1] * o)
            out = next((o for o in np.arange(9, 2, -.5) if Polygon([w(-7, 0), w(7, 0), w(7, o), w(-7, o)]).distance(roads) > .4), 3); lay.append([w(-7, -.2), w(7, -.2), w(7, out), w(-7, out)]); m = w(0, out - .5); l, r = min(near, key=lambda q: q[0].distance(Point(m))); e = l.interpolate(l.project(Point(m))); far = e.distance(Point(m)); e = LineString([e, m]).interpolate(min(far, r["w"] / 2 - .2)) if far else e; path = LineString([m, e])
            if 1 < path.length < 60 and path.intersection(houses).length < .5: k = np.array([e.y - m[1], m[0] - e.x]) / path.length * 1.3; lay.append([(m[0] + k[0], m[1] + k[1]), (e.x + k[0], e.y + k[1]), (e.x - k[0], e.y - k[1]), (m[0] - k[0], m[1] - k[1])])
            for a, o in ((-11, 13), (12, 15), (-3, 21)):
                x, z = w(a, o)
                if houses.distance(Point(x, z)) > 4 and roads.distance(Point(x, z)) > 2.5 and all(np.hypot(x - g[0], z - g[1]) > 12 for g in sit): sit.append((x, z))
    paved = unary_union([Polygon(q) for q in lay])
    def beside(L: list, every: float, out: float, least: float, have: list) -> list:
        got = []
        for l, w in L:
            for i, s in enumerate(np.arange(every * .4, l.length - 1, every)):
                a, b = l.interpolate(s), l.interpolate(min(l.length, s + .5)); t = np.hypot(b.x - a.x, b.y - a.y) or 1; h = 1 if (i + int(abs(a.x))) % 2 else -1; nx, nz = -(b.y - a.y) / t * h, (b.x - a.x) / t * h; x, z = a.x + nx * (w / 2 + out), a.y + nz * (w / 2 + out)
                if houses.distance(Point(x, z)) < 2 or roads.distance(Point(x, z)) < out - .15 or paved.distance(Point(x, z)) < .6 or any(np.hypot(x - g[0], z - g[1]) < least for g in [*got, *have]): continue
                got.append([round(x, 2), round(z, 2), round(float(np.arctan2(-nx, -nz)), 3), round(ground(x, z), 2)])
        return got
    bench = beside([(l, 1.8) for l in foot], 26, .8, 20, []); lamp = beside([(l, r["w"]) for l, r in ways if r["cls"] != "footway" and (r["paved"] or l in tar) and not (dark and l.distance(dark) < 20)], 33, .9, 26, bench) + beside([(l, 1.8) for l in foot], 40, .6, 30, bench)
    print(key, len(tar), "ways tarred", len(foot), "paved", len(lay), "forecourts and paths", len(bench), "benches", len(lamp), "lamps", len(sit), "places on the grass")
    return dict(tar=corridor(tar), foot=corridor(foot), lay=[[round(c, 1) for p in q for c in p] for q in lay], bench=bench, lamp=lamp, sit=[[round(x, 1), round(z, 1), round(ground(x, z), 2)] for x, z in sit])
def flatten(x: float, z: float, a: float, hx: float, hz: float) -> float:
    return round(float(np.median([ground(x + np.cos(a) * u - np.sin(a) * v, z + np.sin(a) * u + np.cos(a) * v) for u in np.linspace(-hx, hx, 7) for v in np.linspace(-hz, hz, 5)])), 2)
# x, z, turn, half length and half breadth; kind: goals of football, hoops, or hoops on a painted floor
FIELDS = dict(uni=[(-277, 968, 1.353, 52, 31, "football"), (827, 889, 1.436, 35, 22, "football"), (-279, 854, -.19, 14, 7.5, "hoops")], poly=[(-1154, -1379, 1.57, 14, 7.5, "floor"), (-1174, -1381, 1.57, 14, 7.5, "hoops")])
def walls(L: list, J: dict, blocks: list[dict]) -> dict:
    """the wall or fence round a place, drawn in to the edge of the streets: pieces of 8 m at most on their ground, left out at gates and at houses that close the yard themselves; gates with the way through them"""
    houses = unary_union([Polygon(poly(b["p"]).exterior) for b in blocks]).buffer(.4) if blocks else Polygon(); wall, gate = [], []
    for w in L:
        p = J[w["along"]]["p"] if isinstance(w["along"], str) else w["along"]; c = list(zip(p[::2], p[1::2])); c = c + [c[0]] if w.get("closed", True) else c; line = LineString(c)
        street = unary_union([l.buffer(max(r["w"], 3) / 2 + (2.8 if r["w"] > 6.5 else .8), cap_style=2) for l, r in WAYS if r["cls"] not in ("footway", "steps", "path", "service") and l.distance(line) < 30])
        if w.get("closed", True): Q = big(big(Polygon(c).buffer(0).buffer(-w.get("in", 0), join_style=2).difference(street)).buffer(w.get("fill", 0), join_style=2).buffer(-w.get("fill", 0), join_style=2).buffer(-2, join_style=2).buffer(2, join_style=2)).simplify(.3); line = Q.exterior; free = line
        else: free = line.difference(street)
        free = free.difference(houses)
        for x, z, wide, *o in w.get("gates", []):
            at = line.project(Point(x, z)); q, e = line.interpolate(at), line.interpolate(min(line.length, at + .4)); turn = float(np.arctan2(e.y - q.y, e.x - q.x)); free = free.difference(q.buffer(wide / 2, quad_segs=1).union(LineString([(q.x - np.cos(turn) * wide / 2, q.y - np.sin(turn) * wide / 2), (q.x + np.cos(turn) * wide / 2, q.y + np.sin(turn) * wide / 2)]).buffer(.3)))
            if q.distance(Point(x, z)) > 6: print("  gate", x, z, "is", round(q.distance(Point(x, z))), "m from its wall")
            gate.append(dict(x=round(q.x, 2), z=round(q.y, 2), y=round(ground(q.x, q.y), 2), a=round(turn, 3), w=wide, h=w.get("h", 2.6), kind=w.get("kind", "wall"), skin=w.get("skin", "cream"), **({} if free.is_empty or not w.get("closed", True) or Q.contains(Point(q.x - 2 * np.sin(turn), q.y + 2 * np.cos(turn))) else {"in": -1}), **(o[0] if o else {})))
        s = []
        for g in getattr(free, "geoms", [free]):
            c = list(g.coords)
            for a, b in zip(c, c[1:]):
                n = max(1, int(np.ceil(np.hypot(b[0] - a[0], b[1] - a[1]) / 8))); q = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
                s += [round(v, 2) for d, e in zip(q, q[1:]) if np.hypot(d[0] - e[0], d[1] - e[1]) > .3 for v in (d[0], ground(*d), d[1], e[0], ground(*e), e[1])]
        wall.append(dict(kind=w.get("kind", "wall"), h=w.get("h", 2.6), skin=w.get("skin", "cream"), s=s))
    return dict(walls=wall, gates=gate)
def stay(o: dict, made: dict, yard: Polygon | None, cars: int, people: int) -> dict:
    """ambulances that wait near the gate, and where people wait or pupils stand: free ground near the first gate, or the first door where no gate is known"""
    G = made.get("gates") or []; at = o.get("wait") or ([G[0]["x"], G[0]["z"]] if G else made["blocks"][0]["d"][:2]); A = Point(at); near = A.buffer(55)
    solid = unary_union([*(poly(b["p"]) for b in made["blocks"]), *(poly(h["p"]) for t in (T[c] for c in cells(near, 4)) for h in t[0]["own"] if (o.get("keep") or not yard or not yard.contains(Point(h["p"][0], h["p"][1]))) and A.distance(Point(h["p"][0], h["p"][1])) < 90), *(LineString([(w["s"][i], w["s"][i + 2]), (w["s"][i + 3], w["s"][i + 5])]).buffer(.3) for w in made.get("walls", []) for i in range(0, len(w["s"]), 6)), *(Point(q["trees"][i], q["trees"][i + 2]).buffer(.7) for q in made.get("plants", []) for i in range(0, len(q["trees"]), 5))])
    ways = unary_union([l.buffer(max(r["w"], 2) / 2 + (.4 if r["w"] < 6.5 else 2)) for l, r in WAYS if l.distance(A) < 60]); gate = unary_union([Point(g["x"], g["z"]).buffer(g["w"] / 2 + 1.5) for g in G]); shut = unary_union([solid, ways, gate]); home = (big(yard) if yard else unary_union([poly(b["p"]) for b in made["blocks"]]).buffer(16)).buffer(-1); shapely.prepare(home)
    spots = sorted(((float(np.hypot(u, v)), at[0] + u, at[1] + v) for u in np.arange(-50, 51, 1.5) for v in np.arange(-50, 51, 1.5))); got, wait = [], []
    edges = [(a, b) for b_ in made["blocks"] for a, b in zip([*poly(b_["p"]).exterior.coords], [*poly(b_["p"]).exterior.coords][1:]) if np.hypot(a[0] - b[0], a[1] - b[1]) > 6]
    for d, x, z in spots:
        if len(got) >= cars: break
        if d < 9 or d > 50 or not home.contains(Point(x, z)): continue
        a, b = min(edges, key=lambda e: LineString(e).distance(Point(x, z))); turn = float(np.arctan2(b[0] - a[0], b[1] - a[1])) + (np.pi / 2 if o.get("across") else 0)
        R = shapely.affinity.translate(shapely.affinity.rotate(box(-1.35, -2.9, 1.35, 2.9), -np.degrees(turn), origin=(0, 0)), x, z)
        if not home.contains(R) or R.distance(shut) < .5: continue
        got.append([round(x, 1), round(z, 1), round(turn, 2), "ambulance"]); shut = unary_union([shut, R.buffer(.8)])
    for d, x, z in spots:
        if len(wait) >= people: break
        if d < 3 or d > 26 or Point(x, z).distance(shut) < .6 or any(np.hypot(x - g[0], z - g[1]) < 3.2 for g in wait): continue
        wait.append([round(x, 1), round(z, 1), round(float(np.arctan2(at[0] - x, at[1] - z)) + ((x * 3.7 + z * 1.3) % 2 - 1), 2)])
    print("  ", len(got), "ambulances", len(wait), "places to wait"); return dict(cars=got, wait=wait)
def site(key: str, J: dict, rows: list, groves=(), fields=(), zone=None, tar=(), worn=(), dark=None, wall=None) -> dict:
    B = place(J, rows); zone = zone or unary_union([poly(b["p"]) for b in B]).envelope.buffer(25)
    o = dict(blocks=B, pines=[pines(p, B) for p in groves], groves=list(groves), fields=[dict(x=x, z=z, a=a, l=l, b=b, kind=k, y=flatten(x, z, a, l, b)) for x, z, a, l, b, k in fields], aprons=[flat(Polygon(poly(b["p"]).exterior).buffer(2, join_style=2).simplify(.3).exterior) for b in B], **area(key, B, zone, tar, list(worn), dark), **(walls(wall, J, B) if wall is not None else {}))
    print(key, len(B), "buildings", [len(p) // 4 for p in o["pines"]], "pines"); return o
def write(name: str, out: dict) -> None:
    f = ROOT / f"src/city/kabul/landmarks/{name}/site.json"; f.parent.mkdir(exist_ok=True); f.write_text(json.dumps(out, separators=(",", ":"))); print(f, f.stat().st_size)
if "--group" in sys.argv:
    name = sys.argv[sys.argv.index("--group") + 1]; J = json.loads((SRC / "wide/outlines.json").read_text()); out = {}
    for key, o in json.loads((ROOT / f"tools/geo/cities/kabul_blocks/{name}.json").read_text()).items():
        g = o.get("grounds"); g = J[g]["p"] if isinstance(g, str) else g; W = [dict(w, along=w.get("along", g)) for w in o.get("walls", [])]
        made = site(key, J, o["houses"], o.get("groves", []), o.get("fields", []), poly(g) if g else None, o.get("tar", []), o.get("worn", []), None, W); yard = poly(g) if g else None
        out[key] = dict(made, **({"grounds": [round(c, 1) for c in g]} if g else {}), **({"plants": plants(o, big(yard), made["blocks"])} if o.get("rows") or o.get("crowns") else {}), **{k: o[k] for k in ("lawns", "slabs", "tars", "keep", "gone", "who") if k in o})
        if o.get("who"): out[key].update(stay(o, out[key], yard, 2 if o["who"] == "sick" else 0, 12))
    write(name, out); sys.exit()
places = {n: {f["id"]: f for f in json.loads((SRC / f"places/{n}.json").read_text())["features"]} for n in ("kabul_university", "polytechnic")}
out = dict(uni=site("uni", places["kabul_university"], UNI, GROVES["uni"], FIELDS["uni"], box(-560, 580, 885, 1332), TAR["uni"], WORN["uni"], LineString([(119, 1334), (58, 700)])), poly=site("poly", places["polytechnic"], POLY, GROVES["poly"], FIELDS["poly"], box(-1325, -1500, -845, -1010), TAR["poly"], WORN["poly"]))
track = poly(places["kabul_university"]["w43393714"]["p"]).convex_hull; out["uni"]["track"] = [flat(track.simplify(.4).exterior), flat(track.buffer(-7).simplify(.4).exterior)]
write("campus", out)
