# Houses of a city: outlines squared, off the roads and the water, with a kind and a height.
# The open data has next to no heights: where it has floors they are used (a height of more than 7 m a floor is a typing error: one house of one floor says 450 m), all else follows the district (kinds.py) or tall() below, and is a guess.
import json, math, zlib
from collections import Counter
from multiprocessing import get_context
from pathlib import Path
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon
from valley_houses import parts, square
from valley_lib import say
import added
import kinds
import slopes
from frame import Frame
from lines import rows

CIVIC = {"education": "school", "medical": "hospital", "civic": "office", "entertainment": "office", "military": "office"}

def outlines(g: Frame, raw: Path, name: str) -> tuple[np.ndarray, list[dict]]:
    R = rows(raw / "building.parquet", "id, g, height, num_floors, subtype, class, rec, src"); G = shapely.make_valid(g.shapes([r[1] for r in R])); keep = shapely.contains(g.zone.buffer(-3), G) & (shapely.area(G) > 7); out, tag = [], []
    for ok, (i, _, h, n, sub, cls, rec, src), P in zip(keep, R, G):
        if not ok or cls in ("roof", "bunker"): continue
        P = max(parts(P), key=lambda q: q.area, default=None)
        if P is not None: out.append(Polygon(P.exterior)); tag.append(dict(id=rec.split("@")[0] if src == "OpenStreetMap" and rec else i, h=h if h and h < 7 * (n or 30) else None, n=n, sub=sub, cls=cls, s=zlib.crc32(i.encode()) / 2**32))
    with get_context("fork").Pool() as pool: out = pool.map(square, out, 500)
    added.outlines(name, out, tag); public(g, raw, out, tag); say("outlines", len(out)); return np.array(out, object), tag

def split(name: str, P: np.ndarray, tag: list[dict]) -> np.ndarray:
    """cities/<name>_parts.json: one outline of the map that is a tall and a low house becomes both; cities/<name>_traced.json: houses that the map lacks, traced from the satellite picture (trace.py), and cities/<name>_slopes.json on the hillsides (slopes.py)"""
    new = []; no = dict(h=None, n=None, sub=None, cls=None)
    def add(q: list[float], key: str, t: dict) -> None: new.append(Polygon(list(zip(q[::2], q[1::2])))); tag.append(t | dict(id=key, s=zlib.crc32(key.encode()) / 2**32))
    if (f := kinds.HERE / f"{name}_parts.json").exists():
        J = json.loads(f.read_text())
        for i, t in enumerate(tag[:]):
            if not isinstance(j := J.get(t["id"]), dict) or P[i] is None: continue
            P[i] = None
            for e, q in enumerate(j.get("parts", [])): add(q["p"], f"{t['id']}/{q.get('as', e + 1)}", t | dict(whole=t["s"], part=(q["n"], q["h"], q["t"])))
    if (f := kinds.HERE / f"{name}_traced.json").exists():
        for q in json.loads(f.read_text())["houses"]: add(q, f"sat/{q[0]:.0f}/{q[1]:.0f}", no)
    for q, roof in slopes.listed(name): add(q, f"sat/{q[0]:.0f}/{q[1]:.0f}", no | dict(roof=roof))
    say("houses added to the map's", len(new)); return np.array([*P, *new], object)

def public(g: Frame, raw: Path, P: list[Polygon], tag: list[dict]) -> None:
    """what stands in the grounds of a school, university or hospital belongs to it, though the map says so only of the grounds; big outlines in the grounds of a factory are halls, 9 m high (a guess)"""
    A = [(shapely.make_valid(q), c) for (_, t, c) in rows(raw / "land_use.parquet", "id, g, class", "class IN ('school', 'university', 'college', 'hospital', 'clinic', 'industrial') AND g LIKE '%POLYGON%'") for q in g.shapes([t])]
    if not A: return
    n = dict(civic=0, halls=0)
    for i, j in STRtree([p.centroid for p in P]).query([q for q, _ in A], predicate="contains").T:
        if A[i][1] == "industrial":
            if P[j].area > 500 and not tag[j]["h"] and not tag[j]["n"]: tag[j].update(n=2, h=9., guess=True); n["halls"] += 1
        elif P[j].area > 90 and not tag[j]["sub"]: tag[j]["sub"] = "medical" if A[i][1] in ("hospital", "clinic") else "education"; n["civic"] += 1
    say("houses in the grounds of schools, hospitals and factories", n)

def largest(P: object, thin: float) -> Polygon | None: q = parts(P.buffer(-thin, join_style="mitre").buffer(thin, join_style="mitre")); return max(q, key=lambda v: v.area) if q else None
def clear(P: np.ndarray, roads: list[dict], rivers: list[dict]) -> list[Polygon | None]:
    """what is left of each outline beside roads, water and the larger houses"""
    B = [LineString(r["q"]).buffer(r["w"] / 2 + (.6 if r["w"] >= 3 else .3)) for r in roads] + [LineString(r["p"]).buffer(r["w"] / 2 + (6 if r["w"] > 7 else 1.5)) for r in rivers]; B = np.array(B, object); stat: Counter = Counter(); out = list(P); area = shapely.area(P)
    def cut(i: int, Z: object, name: str) -> None:
        q = largest(out[i].difference(Z), .6); stat[name] += 1
        if q is None or q.area < max(9, .3 * area[i]): out[i] = None; stat["lost: " + name] += 1
        else: out[i] = q.simplify(.2)
    hit: dict = {}
    for i, j in STRtree(B).query(P, predicate="intersects").T: hit.setdefault(i, []).append(j)
    for i, j in hit.items():
        if (Z := shapely.union_all(B[j])).intersection(out[i]).area > .3: cut(i, Z, "road or water")
    q = np.array([p if p is not None else Polygon() for p in out], object); a, b = STRtree(q).query(q, predicate="overlaps"); m = a < b; a, b = a[m], b[m]; big = shapely.area(shapely.intersection(q[a], q[b])) > .4
    for i, j in zip(a[big], b[big]):
        if out[i] is None or out[j] is None: continue
        s, l = (i, j) if area[i] <= area[j] else (j, i); cut(s, out[l].buffer(.05, join_style="mitre"), "neighbour")
    say("beside roads and neighbours", dict(stat)); return out

def tall(a: float, s: float, road: bool) -> int:
    """floors in a city without districts: low, but for the houses at a wide road (Mazar's satellite heights: half are under 3.4 m, one in twenty is over 8.3 m)"""
    if not road: return 1 if s < .67 or a < 45 else 2
    return 1 if a < 45 else 2 if s < .55 or a < 100 else 3 if s < .85 or a < 300 else 4 if s < .95 else 5

def houses(g: Frame, P: list[Polygon | None], tag: list[dict], H: np.ndarray, slope: np.ndarray) -> list[dict]:
    out = []; c = np.array([(q.centroid.x, q.centroid.y) if q is not None else (g.wx, g.wz) for q in P]); lean = g.at(slope, c[:, 0], c[:, 1]); ring = []; own = []
    for i, q in enumerate(P):
        if q is None or q.area < 7: continue
        p = np.round(np.array(q.exterior.coords if not q.exterior.is_ccw else q.exterior.coords[::-1])[:-1], 2)
        if len(p) > 2: ring.append(p); own.append(i)
    edge = [np.concatenate([p + (np.roll(p, -1, 0) - p) * t for t in np.arange(0, 1, .25)]) for p in ring]; y = np.split(g.at(H, *np.concatenate(edge).T), np.cumsum([len(e) for e in edge])[:-1])
    for i, p, v in zip(own, ring, y):
        t = tag[i]; a = P[i].area; hill = lean[i] > .15; n = t["n"] or tall(a, t["s"], t["road"] and not hill); h = t["h"] or n * 3.2 + (.3 if n < 3 else .6); k, kind = "modern", "house"
        if "t" in t: k, kind = kinds.GAME[t["t"]]
        elif t["sub"] == "religious": k, kind, h = "mosque", "mosque", t["h"] or 6.5
        elif t["sub"] in CIVIC and a > 60: k, kind = "civic", CIVIC[t["sub"]]
        elif (hill and t["s"] < .75 or n == 1 and t["s"] < .6) and n < 3: k = "mud"
        elif a > 170: kind = "compound"
        out.append(dict(k=k, h=round(float(h), 1), y=round(max(float(v[:len(p)].mean()), float(v.max()) - h * .5), 2), lo=round(float(v.min()), 2), p=[float(w) for w in p.ravel()], s=round(t["s"], 4), n="", c=kind) | ({"t": t["t"]} if "t" in t else {}) | ({"f": t["n"]} if "t" in t and h > 7.4 and round(h / 3.2) != t["n"] else {}) | ({"dome": 1} if t.get("dome") else {}) | ({"r": t["roof"]} if "roof" in t else {}))
    out.sort(key=lambda b: (round(b["p"][0] / 64), b["p"][0], b["p"][1])); say("houses", len(out), dict(Counter(b.get("t", b["k"]) for b in out)), "over 7.4 m", sum(b["h"] > 7.4 for b in out), "mean height", round(float(np.mean([b["h"] for b in out])), 1)); return out
