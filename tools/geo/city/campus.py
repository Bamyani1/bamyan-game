# Kabul University and Kabul Polytechnic for src/city/kabul/landmarks/campus/site.json: outlines of their buildings from the open map, the ground they stand on, roofs over them, the pines of their groves.
# python3 -I tools/geo/city/campus.py <folder with places/*.json and data/imagery> [--list]   (numpy, pillow, shapely 2.1)
# Table: id of the outline, part of it (x0, z0, x1, z1) or None, floors, metres a floor, walls, roof (flat, hip: sloping sheets, saw: rows of skylights), front, doors (points near them). Heights: shadows on the picture of 16 December 2022 and floors in the open map.
import json, struct, sys, zlib
from pathlib import Path
import numpy as np, shapely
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
    ("w43393726", None, 2, 3.7, "white", "flat", "class", [(514, 874)]),
    ("w417266544", (560, 500, 680, 575), 2, 3.5, "cream", "saw", "class", [(618, 572)]),
    ("w417266544", (540, 575, 582, 640), 2, 3.5, "cream", "saw", "class", [(560, 600)]),
    ("w932520392", None, 3, 3.3, "cream", "hip", "class", [(618, 636)]),
    ("w915474477", None, 3, 3.5, "white", "flat", "class", [(505, 925)]),
    ("w927735994", None, 2, 3.4, "cream", "hip", "class", [(410, 815), (455, 800)]),
    ("w870838806", None, 5, 3.3, "cream", "hip", "class", [(-165, 752)]),
    ("w870838804", None, 1, 6.6, "white", "hip", "hall", []),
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
T = {(i, k): tile(DATA / f"{i}_{k}.bin") for i in range(4) for k in range(4)}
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

def place(name: str, rows: list) -> list[dict]:
    J = {f["id"]: f for f in json.loads((SRC / f"places/{name}.json").read_text())["features"]}; out = []
    for id, cut, n, f, skin, roof, look, doors in rows:
        if id[0] == "r":
            x, z = map(float, id[5:].split(",")); near = [poly(h["p"]) for t in T.values() for h in t[0]["own"] if np.hypot(h["p"][0] - x, h["p"][1] - z) < 90]
            P = max((q for q in getattr(unary_union([q.buffer(.3, join_style=2) for q in near]), "geoms", []) if q.interiors and max(Polygon(r).area for r in q.interiors) > 200), key=lambda q: -q.centroid.distance(Point(x, z))).buffer(-.3, join_style=2)
            P = Polygon(P.exterior, [r for r in P.interiors if Polygon(r).area > 100])
        else: P = poly(J[id]["p"])
        if cut: P = big(P.intersection(box(*cut)))
        if roof == "saw": P = P.minimum_rotated_rectangle
        elif look != "curtain" or id[0] == "r" or P.area < 1500: P = Polygon(clean(Polygon(P.exterior)).exterior, [clean(Polygon(r)).exterior for r in P.interiors])
        g = [ground(x, z) for r in [P.buffer(3, join_style=2).exterior] for x, z in (r.interpolate(s).coords[0] for s in np.arange(0, r.length, 4))]; y = round(float(np.percentile(g, 80)) + .35, 2)
        P = shapely.geometry.polygon.orient(P, -1); c = shapely.maximum_inscribed_circle(P); E = max(zip(P.exterior.coords, P.exterior.coords[1:]), key=lambda e: np.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1]))
        b = dict(id=id, n=n, f=f, skin=skin, roof=roof, look=look, y=y, lo=round(min(g) - .8, 2), p=flat(P.exterior), c=[flat(r) for r in P.interiors], d=[c for d in doors for c in d], t=[round(c.coords[0][0], 1), round(c.coords[0][1], 1), round(float(np.arctan2(E[1][1] - E[0][1], E[1][0] - E[0][0])), 3)])
        if roof == "hip": b["hip"] = hip(P)
        elif P.interiors: b["flat"] = [round(c, 2) for t in shapely.constrained_delaunay_triangles(P).geoms for q in list(shapely.geometry.polygon.orient(t, -1).exterior.coords)[:3] for c in q]
        out.append(b)
        if "--list" in sys.argv: c = P.centroid; print(id, round(c.x), round(c.y), "area", round(P.area), "corners", len(b["p"]) // 2, "arm", round(2 * wide(P), 1), "y", y, "spread", round(max(g) - min(g), 1), "roof", len(b.get("hip", dict(i=[]))["i"]) // 3)
    return out

def pines(outline: list[float], blocks: list[dict]) -> list[float]:
    """the dark crowns of December: the darkest places at least 5 m apart"""
    P = poly(outline); x0, z0, x1, z1 = map(int, P.bounds); w, h = x1 - x0 + 2, z1 - z0 + 2; im = Image.new("RGB", (w, h))
    for i, k in T: im.paste(Image.open(SRC / f"data/imagery/tiles_bare/{i}_{k}.jpg"), (1024 * i - 2048 - x0, 1024 * k - 2048 - z0))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))).astype(float); lum = a.sum(2) / 3; green = a[..., 1] - a[..., 0]; houses = unary_union([poly(b["p"]) for b in blocks]).buffer(3.5); got = []
    for q in np.argsort(lum - 2 * green, axis=None):
        v, u = divmod(int(q), w); x, z = x0 + u + .5, z0 + v + .5
        if lum[v, u] > 62 or green[v, u] < 1 or not P.contains(Point(x, z)) or houses.contains(Point(x, z)) or any((x - s) ** 2 + (z - t) ** 2 < 42 for s, t in got): continue
        got.append((x, z))
    return [c for x, z in got for c in (round(x, 1), round(ground(x, z) - .05, 2), round(z, 1), round(.85 + .5 * ((x * 7.13 + z * 3.7) % 1), 2))]

out = {}
for key, name, rows in (("uni", "kabul_university", UNI), ("poly", "polytechnic", POLY)):
    B = place(name, rows); out[key] = dict(blocks=B, pines=[pines(p, B) for p in GROVES[key]], groves=GROVES[key])
    print(key, len(B), "buildings", [len(p) // 4 for p in out[key]["pines"]], "pines")
f = ROOT / "src/city/kabul/landmarks/campus/site.json"; f.parent.mkdir(exist_ok=True); f.write_text(json.dumps(out, separators=(",", ":"))); print(f, f.stat().st_size)
