# The rules of kinds.py (kind of house, floors, height) once more over the finished tiles, where the raw outlines are not at hand:
# uv run --with numpy --with scipy --with shapely --with rasterio --with osmium python -I tools/geo/city/rekind.py kabul public/data <kabul.osm.pbf>     then roadform.py and shops.mjs
# Floors of houses come from cities/<name>_heights.csv, the open map (building:levels), the shadows (cities/<name>_roofs.npz) and, for all others, the houses most like them. Houses set by hand, mosques and building sites stay.
import csv, json, math, struct, sys, zlib
from collections import Counter
from pathlib import Path
import numpy as np, osmium, shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
from kinds import FRONT, GAME, HERE, alike, brown, deep, dice, fits, kind, storeys
from frame import Frame
from rehouse import light, read

def number(v: str | None) -> float:
    try: return float(v or 0)
    except ValueError: return 0.

def main(name: str, D: Path, pbf: Path) -> None:
    city = json.loads((HERE / f"{name}.json").read_text()); own = city.get("houses", {}); g = Frame(city, (0, 0)); files = [f for f in sorted(D.glob("*_*.bin")) if f.stem.replace("_", "").isdigit()]; T = {f: read(f) for f in files}
    H = [h for f in files for h in T[f][1]["own"]]; Q = shapely.make_valid(np.array([Polygon(np.reshape(h["p"], (-1, 2))) for h in H], object)); mid = shapely.get_coordinates(shapely.centroid(Q)); size = shapely.area(Q); s = np.array([h["s"] for h in H]); old = np.array([h.get("t", "") for h in H])
    shape = shapely.get_coordinates(shapely.minimum_rotated_rectangle(Q)).reshape(-1, 5, 2); long = np.hypot(*np.diff(shape[:, :3], axis=1).transpose(2, 0, 1)).max(1)
    Z = json.loads((HERE / f"{name}_zones.json").read_text()); zone = np.full(len(H), "OPEN", object)
    for a, b in zip(*STRtree(shapely.point_on_surface(Q)).query(g.shapes([z["wkt"] for z in Z]), predicate="contains")): zone[b] = Z[a]["id"]
    with (HERE / f"{name}_heights.csv").open(newline="") as o: csv_ = {r["osm_id"].replace("way/", "w").replace("relation/", "r"): (int(r["floors"]), float(r["height_m"]), r.get("kind")) for r in csv.DictReader(o)}
    way, houses, outline = [], [], []      # of the open map
    for o in osmium.FileProcessor(str(pbf)).with_locations():
        if not o.is_way(): continue
        q = lambda: g.xz(np.array([(n.lon, n.lat) for n in o.nodes if n.location.valid()]))
        if (c := o.tags.get("highway")) in FRONT: way.append((FRONT[c], LineString(q())))
        elif "building" in o.tags and len(p := q()) > 3 and (f"w{o.id}" in csv_ or number(o.tags.get("building:levels"))): houses.append((f"w{o.id}", round(number(o.tags.get("building:levels"))))); outline.append(Polygon(p))
    at = np.zeros(len(H), bool); L = np.array([w for _, w in way], object); a, b = STRtree(L).query(Q, predicate="dwithin", distance=25.); at[a[shapely.distance(Q[a], L[b]) < np.array([w for w, _ in way])[b]]] = True
    ids, floors = {}, np.zeros(len(H), int); tree = STRtree(Q)
    for (i, n), p in zip(houses, shapely.make_valid(np.array(outline, object))):
        for j in tree.query(p): 
            if shapely.area(shapely.intersection(Q[j], p)) > .7 * shapely.area(shapely.union(Q[j], p)): ids[int(j)] = i; floors[j] = n
    d = np.load(HERE / f"{name}_roofs.npz"); c = np.clip(d["rgb"].astype(int) + 4 >> 3, 0, 31); roof = np.where(d["rgb"].any(1), c[:, 0] << 10 | c[:, 1] << 5 | c[:, 2], -1); seen: dict = {}
    for i, r, m in zip(d["id"], roof, d["dm"]): seen.setdefault((round(int(i) / 2**32, 4), int(r)), []).append(m / 10)
    def shade(h: dict) -> float: v = seen.get((h["s"], h.get("r", -1)), []); return v[0] if len(v) == 1 else next((m for m in v if abs(m - .6 - h["h"]) < .6), 0.)      # two houses may share a number: then only a height that the tile has already counts (tall.py)
    m = np.array([shade(h) for h in H])
    stay = np.array([bool(h.get("hand")) or h.get("t") in (None, "T13", "T15") or csv_.get(ids.get(j, ""), (0, 0, None))[0] > 0 for j, h in enumerate(H)]); mud = brown([dict(roof=h.get("r", -1), s=h["s"]) for h in H], zone); K = old.copy()
    for j in np.flatnonzero(~stay):
        if old[j] == "T01" and zone[j] not in ("OPEN", *own.get("floors", {})) or zone[j] == "INFORMAL" and old[j] in ("T02", "T16") and not at[j]: K[j] = kind(zone[j], size[j], long[j], False, dict(n=0, sub=None), f"{s[j]}", own, mud[j] if zone[j] == "INFORMAL" else s[j])
    K = np.where(K == "T15", np.where(old == "T15", K, "T16"), K); each = np.array([deep(k, a) if k else 3.2 for k, a in zip(K, size)]); most = np.where(size < 60, 2, np.where(size < 130, 3, 30)); n_ = storeys(m, each, np.where(K == "T06", 0, .9), np.where(zone == "HILL", np.minimum(most, 3), most)); sure = np.flatnonzero(m); near = alike(mid, size, at, sure); stat: Counter = Counter(); new = {}
    for j, h in enumerate(H):
        key = (h["s"], *h["p"][:2])
        if stay[j]: new[key] = h; stat["as before"] += 1; continue
        k, z, i = K[j], zone[j], f"{s[j]} {round(mid[j][0])}"; was = h.get("f") or max(1, round(h["h"] / 3.2)); survey = k in ("T01", "T05", "T16") and z in own.get("floors", {})
        n = int(floors[j] or n_[j] or (was if survey else min(n_[near[j][int(dice(i, "near") * 9)]], most[j], 5)))
        if z == "HILL" and not (floors[j] or n_[j]) and h["y"] - h["lo"] > 2.2: n = max(1, n - 1)      # the floor in the slope below it counts too
        if not floors[j]: k = fits(k, n, z, size[j], long[j], bool(at[j]), s[j])
        e = deep(k, size[j]); tall = float(np.clip(m[j] - .6, n * e * .92, n * e * 1.1)) if n_[j] and not floors[j] else n * e * (.96 + .08 * dice(i, "tall")); q = {v: w for v, w in h.items() if v not in ("f", "dome")}; q["k"], q["c"] = GAME[k]; q["t"] = k; q["h"] = round(tall, 1)
        if tall > 7.4 and round(tall / 3.2) != n: q["f"] = n
        if h.get("dome") and k in ("T01", "T05") and n < 3: q["dome"] = 1
        new[key] = q; stat[f"{z} {old[j]}>{k}"] += old[j] != k; stat["floors " + ("written" if floors[j] else "seen" if n_[j] else "alike")] += 1
    for f in files:
        magic, j, rest = T[f]
        for k in ("own", "near"): j[k] = [new[h["s"], *h["p"][:2]] for h in j[k]]
        t = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); f.write_bytes(zlib.compress(magic + struct.pack("<I", len(t)) + t + rest, 9))
    head, body = light(D / "light.bin"); at_ = {(T[f][1]["i"], T[f][1]["k"]): T[f][1]["own"] for f in files}
    for t, p in zip(head, body): A = np.frombuffer(p[1], "<i2").reshape(-1, 8 if t.get("roof") else 7).copy(); A[:, 6] = np.rint([h["h"] * 16 for h in at_[t["i"], t["k"]]]); p[1] = A.tobytes()
    t = json.dumps(dict(tiles=head), separators=(",", ":")).encode(); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(t)) + t + b"".join(sum(body, [])), 9)); print({k: v for k, v in stat.most_common() if v})
    hh = np.array([new[h["s"], *h["p"][:2]]["h"] for h in H]); was = np.array([h["h"] for h in H])
    for z in sorted(set(zone)):
        for lo, hi in ((25, 60), (60, 150), (150, 400), (400, 1e9)):
            b = (zone == z) & (size >= lo) & (size < hi)
            if b.sum() > 20: print(f"{z:9}{lo:4} m2 {b.sum():6} houses, under 4.7 m {np.mean(was[b] < 4.7):.2f} -> {np.mean(hh[b] < 4.7):.2f}, 4.7 to 7.8 {np.mean((hh[b] >= 4.7) & (hh[b] < 7.8)):.2f}, higher {np.mean(hh[b] >= 7.8):.2f}; median {np.median(was[b]):.1f} -> {np.median(hh[b]):.1f}")

if __name__ == "__main__": main(sys.argv[1], Path(sys.argv[2]) / sys.argv[1], Path(sys.argv[3]))
