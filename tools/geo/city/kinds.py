# Which of the sixteen kinds of house (T01 to T16; T16: a house of burnt brick and cement in an old city) an outline is, and how high: by district, size, distance to a wide road and the tags of the open map.
# The rules and their numbers are the judgement of sangar/kabul/classify.py, not a measurement. cities/<name>_zones.json holds the districts, cities/<name>_heights.csv the houses that somebody looked up, if need be with their kind; a city without districts follows tall() in houses.py.
import csv, json, math, zlib
from pathlib import Path
import numpy as np, shapely
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString
from frame import Frame
from valley_lib import say

HERE = Path(__file__).resolve().parents[1] / "cities"
FRONT = dict(trunk=25, primary=23, secondary=20, tertiary=18)               # metres from the middle of the road that still face it
# as the game knows them: k and c of a house
GAME = dict(T01=("mud", "compound"), T02=("modern", "house"), T03=("modern", "house"), T04=("mud", "house"), T05=("mud", "house"), T06=("modern", "office"), T07=("modern", "office"), T08=("shop", "market"), T09=("modern", "office"), T10=("shop", "market"), T11=("shop", "shop"), T12=("civic", "school"), T13=("mosque", "mosque"), T14=("modern", "storage"), T15=("construction", "construction"), T16=("modern", "house"))
# floors with their weights, and the height of a floor from floor to floor; house.ts sets half a metre of roof edge on top. The nine houses whose floors and height both stand in the open map have 3.75 m a floor with plinth and edge (half of them 3 to 4): 3.2 to 3.5 without is a guess from that
FLOORS = dict(T01=([(1, 60), (2, 40)], 3.2), T02=([(1, 25), (2, 65), (3, 10)], 3.4), T03=([(3, 45), (4, 45), (5, 10)], 3.4), T04=([(1, 60), (2, 40)], 3.), T05=([(2, 75), (3, 25)], 3.2), T06=([(4, 20), (5, 80)], 3.), T07=([(6, 35), (7, 25), (8, 20), (11, 20)], 3.2), T08=([(5, 40), (6, 25), (8, 25), (10, 10)], 3.5), T09=([(4, 30), (5, 50), (6, 20)], 3.8), T10=([(3, 50), (4, 35), (5, 15)], 3.5), T11=([(1, 55), (2, 45)], 3.5), T12=([(2, 55), (3, 35), (4, 10)], 3.65), T13=([(1, 70), (2, 30)], 5.), T14=([(1, 100)], 3.9), T15=([(2, 30), (3, 40), (4, 20), (5, 10)], 3.3), T16=([(1, 15), (2, 57), (3, 22), (4, 6)], 3.35))
# Walls of the INFORMAL and HILL districts after the survey of Kabul's informal areas (CLUIP, in UN-Habitat's Afghanistan Housing Profile 2017, table 16): 43 of 100 houses of sun-dried brick or stone with mud, 57 of burnt brick, concrete or dressed stone. That the slopes have more mud (65) than the flat (25) is a guess. Which house it is follows the roof: the browner, the sooner mud
# (district or "", least area): kinds with their weights, for houses at a wide road and for all others; the first line that fits counts
ROAD = [("NAW", 400, "T08 35 T07 25 T10 40"), ("BAZAAR", 400, "T10 75 T08 25"), ("DIPLO", 400, "T02 70 T07 15 T12 15"), ("", 400, "T10 55 T08 15 T14 20 T15 10"), ("BAZAAR", 150, "T10 60 T11 40"), ("NAW", 150, "T10 40 T07 15 T11 45"), ("OLD", 150, "T10 30 T05 15 T11 55"), ("DIPLO", 150, "T02 80 T11 20"), ("", 150, "T11 70 T10 15 T02 15")]
REST = [("OLD", 300, "T10 1"), ("OLD", 60, "T05 25 T01 75"), ("OLD", 0, "T01 1"), ("BAZAAR", 150, "T10 1"), ("BAZAAR", 0, "T11 50 T01 50"), ("NAW", 200, "T02 45 T03 25 T07 20 T10 10"), ("NAW", 0, "T02 75 T16 25"), ("DIPLO", 150, "T02 80 T03 20"), ("DIPLO", 0, "T02 1"), ("PLANNED", 600, "T12 30 T14 30 T07 25 T15 15"), ("PLANNED", 150, "T02 80 T03 12 T07 3 T15 5"), ("PLANNED", 0, "T02 65 T16 35"), ("", 600, "T14 50 T12 25 T10 25"), ("", 200, "T01 22 T16 36 T02 39 T15 3"), ("", 0, "T01 27 T16 50 T02 20 T15 3")]
def deep(k: str, area: float) -> float: return min(FLOORS[k][1], 3.4) if area < 130 and k != "T13" else FLOORS[k][1]      # a shed or a gatekeeper's house has no high halls
CIVIC = {"education", "medical", "civic", "military"}

def dice(key: str, salt: str = "") -> float: return zlib.crc32(f"{key}{salt}".encode()) / 2**32
def pick(table: list, u: float) -> object:
    u *= sum(w for _, w in table)
    for v, w in table:
        if (u := u - w) < 0: return v
    return table[-1][0]
def out_of(rules: list, zone: str, area: float, u: float) -> str: w = next(t for z, a, t in rules if z in ("", zone) and area >= a).split(); return pick(list(zip(w[::2], map(int, w[1::2]))), u)

def kind(zone: str, area: float, long: float, road: bool, tag: dict, key: str, own: dict, u: float | None = None) -> str:
    u = dice(key) if u is None else u; n = tag["n"] or 0; first = lambda name, all_: [r for r in own.get(name, []) if r[0] == zone] + all_      # what the city says of a district goes before the common rules
    if tag["sub"] == "religious": return "T13"
    if tag["sub"] in CIVIC and area > 60: return "T12"
    if n >= 6: return "T08" if zone in ("NAW", "BAZAAR", "OLD") and (area > 1500 or road and zone != "OLD" and u < .5) else "T07"
    if zone in ("MIL", "GOV", "CAMPUS"): return "T12" if area >= 130 else "T14"
    if zone in ("GREEN", "OPEN"): return "T14" if area < 200 else "T12" if zone == "GREEN" else "T01"
    if zone == "PANEL": return "T06" if area >= 350 and long >= 30 else "T11" if road else "T14"
    if zone == "HILL": return "T11" if road and area < 250 and u < .5 else "T04"
    if road and area >= 150: return out_of(first("road", ROAD), zone, area, u)
    if road and zone != "DIPLO" and dice(key, "f") < .85: return "T11"
    return out_of(first("rest", REST), zone, area, u)

def seen(name: str, tag: list[dict]) -> None:
    """what roofs.py read from the open pictures: roof (its colour, five bits each of red, green and blue) and m (metres, where the shadow shows them)"""
    if not (f := HERE / f"{name}_roofs.npz").exists(): return
    d = np.load(f); at = {int(i): n for n, i in enumerate(d["id"])}; rgb = d["rgb"].astype(int); dm = d["dm"]
    for t in tag:
        if (n := at.get(round(t.get("whole", t["s"]) * 2**32))) is None: continue
        r, v, b = np.clip(rgb[n] + 4 >> 3, 0, 31); t["m"] = 0. if "whole" in t else float(dm[n]) / 10
        if rgb[n].any(): t["roof"] = int(r << 10 | v << 5 | b)

def storeys(m: np.ndarray, each: np.ndarray, edge: np.ndarray, most: np.ndarray) -> np.ndarray:
    """floors from a measured height. A third of a floor is added: shadows end early on walls and in lanes (82 houses whose floors stand in the open map: 2 floors throw 6.1 m, 3 floors 9.4, 4 floors 11.7)"""
    return np.where(m > 0, np.clip(np.rint((m - edge) / each + .3), 1, most), 0).astype(int)
def alike(mid: np.ndarray, size: np.ndarray, road: np.ndarray, sure: np.ndarray) -> np.ndarray:
    """for each house the nine measured ones most like it: near by, of like size, at a wide road or not"""
    like = np.c_[mid, 200 * np.log(size), 60 * road]; return sure[cKDTree(like[sure]).query(like, k=9)[1]]
def brown(tag: list[dict], zone: np.ndarray) -> np.ndarray:
    """rank of a roof among those of its district, 0 the brownest (mud and straw) to 1 the greyest (concrete)"""
    c = np.array([t.get("roof", -1) for t in tag]); r, v, b = c >> 10 & 31, c >> 5 & 31, c & 31; q = np.where(c < 0, 0., (b - r) / np.maximum(r + v + b, 1)) + np.array([t["s"] for t in tag]) * 1e-3; out = np.zeros(len(tag))
    for z in set(zone): at = np.flatnonzero(zone == z); out[at[np.argsort(q[at])]] = (np.arange(len(at)) + .5) / len(at)
    return out

def fits(k: str, n: int, zone: str, area: float, long: float, road: bool, u: float) -> str:
    """the kind of a house whose floors were seen or follow its neighbours: the rule may have guessed a business block where a low house stands"""
    if k in ("T12", "T13", "T15"): return k
    if n >= 6: return "T08" if zone in ("NAW", "BAZAAR", "OLD") and (area > 1500 or road and zone != "OLD" and u < .6) else "T07"
    if k == "T06": return k if n >= 3 and long >= 30 else "T14" if n < 3 and area > 350 else "T10" if road else "T03" if n > 2 else "T02"
    if k == "T14": return k if n < 3 or area > 600 else "T10" if road else "T03"
    if zone == "OLD" and (k in ("T02", "T03", "T16") or k in ("T01", "T04") and n > 2 or k == "T05" and n > 3 or k == "T10" and n < 3 and not road): return "T16" if n < 5 else "T03"
    if k in ("T07", "T09"): k = "T10" if road else "T03"
    if k in ("T08", "T10") and n < 3: return "T11" if road or zone == "BAZAAR" else "T02"
    if k == "T11" and n > 2: return "T10"
    if k in ("T01", "T04") and n > 2 or k == "T05" and n > 3: k = "T02"
    return "T03" if k == "T02" and n > 3 else "T02" if k == "T03" and n < 3 else k

def kinds(g: Frame, name: str, P: list, tag: list[dict], roads: list[dict]) -> None:
    """writes into the tags: road (it faces a wide road), and for a city with districts t (kind), n (floors), h (height) and dome (mud rooms under domes)
    "houses" in cities/<name>.json: road and rest as above, floors by district and kind, domes: share of the mud houses by district, "" for all others, sites: the same for circles"""
    live = [i for i, q in enumerate(P) if q is not None and q.area >= 7]; Q = np.array([P[i] for i in live], object); way = [r for r in roads if r["map"] in FRONT]; at = np.zeros(len(live), bool)
    if way: a, b = STRtree([LineString(r["q"]) for r in way]).query(Q, predicate="dwithin", distance=25.); L = np.array([LineString(r["q"]) for r in way], object); at[a[shapely.distance(Q[a], L[b]) < np.array([FRONT[r["map"]] for r in way])[b]]] = True
    for i, road in zip(live, at): tag[i]["road"] = bool(road)
    f = HERE / f"{name}_zones.json"
    if not f.exists(): return
    Z = json.loads(f.read_text()); area = g.shapes([z["wkt"] for z in Z]); zone = np.full(len(live), "OPEN", object)
    for a, b in zip(*STRtree(shapely.point_on_surface(Q)).query(area, predicate="contains")): zone[b] = Z[a]["id"]
    known = {}
    if (h := HERE / f"{name}_heights.csv").exists():
        with h.open(newline="") as o: known = {r["osm_id"].replace("way/", "w").replace("relation/", "r"): (int(r["floors"]), float(r["height_m"]), r.get("kind")) for r in csv.DictReader(o)}
    known |= {tag[i]["id"]: tag[i]["part"] for i in live if "part" in tag[i]}
    own = json.loads((HERE / f"{name}.json").read_text()).get("houses", {}); share = own.get("domes", {}); sites = [(*g.xz(np.array([[c["at"][1], c["at"][0]]]))[0], c["r"], c["share"]) for c in own.get("sites", [])]; met = set()
    seen(name, tag); mid = shapely.get_coordinates(shapely.centroid(Q)); size = shapely.area(Q); shape = shapely.minimum_rotated_rectangle(Q); long = np.array([max(math.dist(c[e], c[e + 1]) for e in (0, 1)) for c in (shapely.get_coordinates(r) for r in shape)])
    most = np.where(size < 60, 2, np.where(size < 130, 3, 30)); mud = brown([tag[i] for i in live], zone); K = [known.get(tag[i]["id"], (0, 0, None))[2] or kind(z, a, l, bool(r), tag[i], tag[i]["id"], own, u if z == "INFORMAL" else None) for i, z, a, l, r, u in zip(live, zone, size, long, at, mud)]; block = np.array([k == "T06" for k in K]); each = np.array([2.8 if k == "T06" else deep(k, a) for k, a in zip(K, size)]); m = np.array([tag[i].get("m", 0.) for i in live])
    n_ = storeys(m, each, np.where(block, 0, .9), np.where(zone == "HILL", np.minimum(most, 3), most)); sure = np.flatnonzero(m); near = alike(mid, size, at, sure) if len(sure) > 9 else None
    for j, (q, i, z, road, k) in enumerate(zip(Q, live, zone, at, K)):
        t = tag[i]; key = t["id"]; fixed = key in known or bool(t["n"] or t["h"]) and not (t.get("guess") and n_[j]); floors, each_ = FLOORS[k][0], deep(k, q.area); floors = own.get("floors", {}).get(z, {}).get(k, floors)
        n = t["n"] or (1 if k == "T01" and q.area < 40 or k == "T02" and q.area < 70 or k == "T16" and q.area < 30 else pick(floors, dice(key, "n")))
        if near is not None and not fixed and (n_[j] or k not in ("T13", "T15") and not (k in ("T01", "T05", "T16") and z in own.get("floors", {}))): n = int(n_[j] or min(n_[near[j][int(dice(key, "near") * 9)]], most[j], 5)); k = fits(k, n, z, q.area, long[j], bool(road), dice(key)); each_ = deep(k, q.area)
        if t.get("guess") and not fixed: t["h"] = None
        t.update(t=k, zone=z, n=n)
        if key in known: met.add(key); n, t["h"], _ = known[key]; t["n"] = n; t["known"] = True
        t["h"] = t["h"] or (float(np.clip(m[j] - .6, n * each_ * .92, n * each_ * 1.1)) if n_[j] and not fixed else n * each_ * (.96 + .08 * dice(key, "tall")))
        if share and k in ("T01", "T05") and key not in known and n < 3 and q.area >= 12: c = q.centroid; t["dome"] = dice(key, "dome") < next((v for x, y, r, v in sites if (c.x - x) ** 2 + (c.y - y) ** 2 < r * r), share.get(z, share.get("", 0)))
    say("districts", {z: int((zone == z).sum()) for z in sorted(set(zone))}, "at a wide road", int(at.sum()), "heights seen", int((n_ > 0).sum()), "heights looked up", len(met), "of", len(known), "domed", sum(bool(t.get("dome")) for t in tag))
