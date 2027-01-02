# New ground beside a finished city: python -I tools/geo/city/join.py kabul public/data kabul_wide <folder of the new tiles>   (numpy, scipy, shapely, pillow); then grey.py, surface.py and again.sh
# cities/<city>.json holds the grown box ("at", "size", "tiles") beforehand; cities/<new>.json says which tiles are taken ("take"). Tiles that stand stay as they are, but for the 64 m they know of their new neighbours.
# The new ground bends to the old one over 120 m and to the far ground at its own edge; houses, streets and rivers go with it. Streets that ended at the old edge go on. What belongs to the city by number or place (ways, widths, quarters, roofs, hill houses, names) is added to its own lists.
import csv, gzip, json, math, struct, sys, zlib
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import numpy as np, shapely
from scipy.ndimage import distance_transform_edt, gaussian_filter
from shapely.geometry import LineString, Point, Polygon, box
import ground, valley
from frame import load
from valley_lib import ss, say

CITIES = Path(__file__).resolve().parents[1] / "cities"; M, T = 577, 1024; BEND, EDGE = 120., 150.; SEAM = 1.5
name, data, new, fresh = sys.argv[1], Path(sys.argv[2]), sys.argv[3], Path(sys.argv[4]); city, g = load(name, False); wide, w = load(new, False); take = {tuple(t) for t in wide["take"]}; D, E = data / name, fresh / new
old = [t for t in g.tiles if t not in take]; assert all((D / f"{i}_{k}.bin").exists() for i, k in old) and take <= set(g.tiles) and wide["of"] == name

def read(f: Path) -> tuple[bytes, dict, np.ndarray, bytes]:
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; o = 8 + n; return b[:4], json.loads(b[8:o]), np.frombuffer(b, np.uint8, 11 * M * M, o).reshape(11, M, M), b[o + 11 * M * M:]
def high(j: dict, L: np.ndarray) -> np.ndarray: return (L[0].astype(np.int64) + (L[1].astype(np.int64) << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"]
with ThreadPoolExecutor(4) as pool: A = dict(zip(old, pool.map(lambda t: read(D / f"{t[0]}_{t[1]}.bin"), old))); N = dict(zip(w.tiles, pool.map(lambda t: read(E / f"{t[0]}_{t[1]}.bin"), w.tiles)))
core = (slice(32, 545), slice(32, 545)); at = lambda t: g.tile(*t, 0)

# ---- heights
H0 = np.full(g.shape, np.nan, np.float32); stand, mine = np.zeros(g.shape, bool), np.zeros(g.shape, bool)
for t in w.tiles:
    s, o = g.tile(*t), w.tile(*t); h = high(*N[t][1:3]); H0[s] = np.where(np.isnan(H0[s]), h[:s[0].stop - s[0].start, :s[1].stop - s[1].start], H0[s]); H0[at(t)] = h[core]
H = H0.copy(); was = np.full(g.shape, np.nan, np.float32)
for t in old: was[at(t)] = high(*A[t][1:3])[core]; stand[at(t)] = True
for t in take: mine[at(t)] = True
d, (a, b) = distance_transform_edt(~stand, return_indices=True); d = d * 2; near = (d < BEND) & ~np.isnan(H0); gap = np.where(stand & ~np.isnan(H0), was - H0, 0).astype(np.float32); pull = np.where(near, gap[a, b], 0); know = near.astype(np.float32); soft = gaussian_filter(pull, 6) / np.maximum(gaussian_filter(know, 6), 1e-3); k = ss(d / 24); H[near] += ((pull * (1 - k) + soft * k) * (1 - ss(d / BEND)))[near]
say("at the seam the new ground lay off by", np.percentile(np.abs(gap[stand & (d == 0) & (distance_transform_edt(stand) < 1.5) & ~np.isnan(H0)]), (50, 90, 100)).round(2), "m"); H[stand] = was[stand]
inner = np.zeros(g.shape, bool); inner[1:-1, 1:-1] = True; every = stand | mine; inner &= distance_transform_edt(every) > 1.5; e, (a, b) = distance_transform_edt(inner, return_indices=True); far = ground.Lone(np.fromfile(D / "far_height.bin", "<u2").reshape(2049, 2049)) if hasattr(ground, "Lone") else None
near = mine & ~stand & (e * 2 < EDGE); X, Z = g.xs[b[near]], g.zs[a[near]]; lift = far.mesh(X, Z) - H[a[near], b[near]]; H[near] += lift * (1 - ss(e[near] * 2 / EDGE)); rim = ~every & (distance_transform_edt(~mine) < 34); q, p = np.nonzero(rim); H[rim] = far.mesh(g.xs[p], g.zs[q]); say("at the outer edge", np.percentile(np.abs(lift), (50, 90, 100)).round(2), "m"); moved = np.nan_to_num(H - H0)
shift = lambda x, z: g.at(moved, x, z); beside = [t for t in old if any((t[0] + i, t[1] + k) in take for i in (-1, 0, 1) for k in (-1, 0, 1))]

# ---- houses
U = shapely.union_all([box(-2048 + T * i, -2048 + T * k, -1024 + T * i, -1024 + T * k) for i, k in take]); ring = lambda h: Polygon(np.reshape(h["p"], (-1, 2))).buffer(0); O = [h for t in beside for h in A[t][1]["own"]]; tree = shapely.STRtree([ring(h) for h in O]); own, lost = {t: A[t][1]["own"] for t in old}, 0
for t in take:
    L = []
    for h in N[t][1]["own"]:
        q = np.reshape(h["p"], (-1, 2)); m = q.mean(0)
        if min(abs(m[0] + 2048 - T * t[0]), abs(T - (m[0] + 2048 - T * t[0])), abs(m[1] + 2048 - T * t[1]), abs(T - (m[1] + 2048 - T * t[1]))) < 60 and len(c := tree.query(P := ring(h), predicate="intersects")) and sum(P.intersection(tree.geometries[j]).area for j in c) > 1: lost += 1; continue
        s = float(shift(m[:1], m[1:])[0]); L.append(h | dict(y=round(h["y"] + s, 2), lo=round(h["lo"] + s, 2)) if abs(s) > .004 else h)
    own[t] = L
say("new houses", sum(len(own[t]) for t in take), "left out, as an old one stands there", lost); reach = {t: np.array([[min(h["p"][::2]), min(h["p"][1::2]), max(h["p"][::2]), max(h["p"][1::2])] for h in L]).reshape(-1, 4) for t, L in own.items()}
def around(t: tuple) -> list[dict]:
    x, z = -2048 + T * t[0], -2048 + T * t[1]; out = []
    for i in (-1, 0, 1):
        for k in (-1, 0, 1):
            if (i or k) and (n := (t[0] + i, t[1] + k)) in own: r = reach[n]; out += [own[n][j] for j in np.flatnonzero((r[:, 2] > x - 64) & (r[:, 0] < x + T + 64) & (r[:, 3] > z - 64) & (r[:, 1] < z + T + 64))]
    return out

# ---- tiles
V = np.zeros((9, *g.shape), np.uint8)
for t in take: V[(slice(None), *at(t))] = N[t][2][2:, 32:545, 32:545]
for t in old: V[(slice(None), *at(t))] = A[t][2][2:, 32:545, 32:545]
cm = np.rint(H.astype(np.float64) * 100)
def write(t: tuple) -> None:
    magic, j, L, rest = (N if t in take else A)[t]; s = g.tile(*t); own_h = np.rint(high(j, L) * 100); c = cm[s]; known = every[s] | rim[s]; c = np.where(known, c, own_h).astype(np.int64); base = math.floor(c.min() / 100); u = np.zeros((M + 1, M + 1), np.int64); u[1:, 1:] = c - base * 100; r = ((u[1:, 1:] - u[1:, :-1] - u[:-1, 1:] + u[:-1, :-1]) % 65536).astype("<u2")
    v = np.where(every[s][None], V[(slice(None), *s)], L[2:]); n = valley.text(j | dict(base=base, own=own[t], near=around(t))); valley.put(D / f"{t[0]}_{t[1]}.bin", zlib.compress(b"".join([magic, struct.pack("<I", len(n)), n, (r & 255).astype(np.uint8).tobytes(), (r >> 8).astype(np.uint8).tobytes(), v.tobytes(), rest]), 9))
with ThreadPoolExecutor(4) as pool: list(pool.map(write, [*take, *beside])); done = dict(zip(g.tiles, pool.map(lambda t: valley.unpack(D / f"{t[0]}_{t[1]}.bin", t), g.tiles)))
for t in g.tiles: s = at(t); cm[s] = np.where(np.isnan(cm[s]), 0, cm[s])

# ---- streets: the map as it was before roadform.py, and the new one cut at the seam
J, K = json.loads((D / "valley.json").read_text()), json.loads((E / "valley.json").read_text()); G = json.loads(gzip.decompress((CITIES / f"{name}_graph.json.gz").read_bytes()))
for r, q in zip(G["roads"], J["roads"]): [r.pop(v, None) for v in ("name", "en")]; r |= {v: q[v] for v in ("name", "en") if v in q}
J |= G; J.pop("form", None); R, P = J["roads"], J["nodes"]; stub = defaultdict(list); use = {v for r in R for v in (r["a"], r["b"])}; [stub[round(P[v][0] / 4), round(P[v][-1] / 4)].append(v) for v in use]; met, fresh_, number = set(), 0, {}
def node(x: float, y: float, z: float, n: int | None = None) -> int:
    """the street's end at the old edge, if there is one here"""
    if n is not None and n in number: return number[n]
    c = [v for i in (-1, 0, 1) for k in (-1, 0, 1) for v in stub.get((round(x / 4) + i, round(z / 4) + k), []) if math.dist((P[v][0], P[v][-1]), (x, z)) < SEAM] if U.boundary.distance(Point(x, z)) < 1 else []
    if c: v = min(c, key=lambda v: math.dist((P[v][0], P[v][-1]), (x, z))); met.add(v)
    else: P.append([round(x, 1), round(y, 2), round(z, 1)]); v = len(P) - 1
    if n is not None: number[n] = v
    return v
inside = shapely.prepared.prep(U); cut = 0
for r in K["roads"]:
    p = np.reshape(r["p"], (-1, 3)).astype(float); l = LineString(p[:, [0, 2]])
    if not inside.intersects(l): continue
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, [0, 2]], axis=0).T))]; whole = inside.contains_properly(l); parts = [l] if whole else [q for q in shapely.get_parts(shapely.line_merge(l.intersection(U)) if l.intersection(U).geom_type != "LineString" else l.intersection(U)) if q.geom_type == "LineString" and q.length > .5]
    for q in parts:
        u, v = (0., s[-1]) if whole else sorted(l.project(Point(q.coords[e])) for e in (0, -1)); at_ = [u, *s[(s > u + .2) & (s < v - .2)], v]; o = np.c_[[np.interp(at_, s, p[:, e]) for e in range(3)]].T; o[:, 1] += shift(o[:, 0], o[:, 2]); a = node(*o[0], r["a"] if u < .05 else None); b = node(*o[-1], r["b"] if v > s[-1] - .05 else None); cut += not whole
        for e, n in ((0, a), (-1, b)): o[e] = [P[n][0], P[n][1], P[n][-1]]
        if a == b and len(o) < 3: continue
        R.append({k: v for k, v in r.items() if k not in ("a", "b", "p")} | dict(a=a, b=b, p=[round(float(x), 2) for x in o.ravel()])); fresh_ += 1
edge = [v for v in use if U.boundary.distance(Point(P[v][0], P[v][-1])) < .6]; say("streets", fresh_, "cut", cut, "| ends at the old edge", len(edge), "go on", len(met), "| nowhere:", [[P[v][0], P[v][-1]] for v in edge if v not in met][:12])
for b in K["bridges"]:
    if inside.contains(Point(b["x"], b["z"])): J["bridges"].append(b | dict(y=round(b["y"] + float(shift([b["x"]], [b["z"]])[0]), 2)))
for r in K["rivers"]:
    p = np.reshape(r["p"], (-1, 2)); on = shapely.contains_xy(U.buffer(.01), *p.T); y = np.array(r["y"], float) + shift(*p.T)
    for q in np.split(np.arange(len(p)), np.flatnonzero(np.diff(on)) + 1):
        if on[q[0]] and len(q) > 2: q = np.arange(max(0, q[0] - 1), min(len(p), q[-1] + 2)); J["rivers"].append(r | dict(p=p[q].round(2).ravel().tolist(), y=y[q].round(2).tolist()))
J["walls"] += [v for v in K["walls"] if inside.contains(Point(np.reshape(v["p"], (-1, 2)).mean(0)))]; J["tiles"] = [done[t][0] for t in sorted(done)]; B, where = [h for t in g.tiles for h in own[t]], np.array([t for t in g.tiles for _ in own[t]])
valley.put(D / "light.bin", valley.light(g, done, cm.astype(np.int64), B, where)); valley.put(D / "valley.json", json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode()); f, n = (np.fromfile(v / "far_height.bin", "<u2") for v in (D, E)); say("far ground alike", round(float((np.abs((f >> 1).astype(int) - (n >> 1)) < 2).mean()), 3)); valley.put(D / "far_height.bin", (f | n & 1).astype("<u2").tobytes())

# ---- the city's own lists
def zipped(v: str) -> dict: return json.loads(gzip.decompress((CITIES / f"{v}_ways.json.gz").read_bytes()))
a, b = zipped(name), zipped(new); a["ways"] = b["ways"] | a["ways"]
for k in ("areas", "points"): had = {json.dumps(v) for v in a[k]}; a[k] += [v for v in b[k] if json.dumps(v) not in had]
(CITIES / f"{name}_ways.json.gz").write_bytes(gzip.compress(json.dumps(a, separators=(",", ":")).encode(), 9, mtime=0))
def rows(f: Path, mark: str) -> tuple[str, list[str]]: q = f.read_text().split(f'"{mark}": [\n'); return q[0] + f'"{mark}": [\n', [v.rstrip(",") for v in q[1].split("\n]")[0].split("\n")]
def add(what: str, mark: str, keep) -> None: f = CITIES / f"{name}_{what}.json"; head, L = rows(f, mark); more = [v for v in rows(CITIES / f"{new}_{what}.json", mark)[1] if keep(json.loads(v)) and v not in set(L)]; f.write_text(head + ",\n".join(L + more) + "\n]}\n"); say(what, len(L), "+", len(more))
have = defaultdict(list); [have[s["way"]].append((s["a"], s["b"])) for s in json.loads((CITIES / f"{name}_roads.json").read_text())["stretches"]]; add("roads", "stretches", lambda s: not any(a - 1 < (s["a"] + s["b"]) / 2 < b + 1 for a, b in have[s["way"]]))
add("slopes", "houses", lambda h: inside.contains(Point(np.mean(h[:8:2]), np.mean(h[1:8:2]))))
Z = json.loads((CITIES / f"{name}_zones.json").read_text()); deg = lambda q: shapely.transform(q, lambda c: np.c_[g.lonlat(c[:, 0], c[:, 1])]); Z += [dict(z, wkt=shapely.to_wkt(deg(q), rounding_precision=6)) for z in json.loads((CITIES / f"{new}_zones.json").read_text()) if (q := shapely.make_valid(w.shapes([z["wkt"]])[0]).intersection(U)).area > 100]; (CITIES / f"{name}_zones.json").write_text(json.dumps(Z, ensure_ascii=False, indent=1) + "\n")
a, b = (np.load(CITIES / f"{v}_roofs.npz") for v in (name, new)); m = ~np.isin(b["id"], a["id"]); q = {k: np.concatenate([a[k], b[k][m]]) for k in a}; o = np.argsort(q["id"], kind="stable"); np.savez_compressed(CITIES / f"{name}_roofs.npz", **{k: v[o] for k, v in q.items()}); say("roofs +", int(m.sum()))
L = (CITIES / f"{name}_names.csv").read_text(); ids = {v for r in csv.DictReader(L.splitlines()) for v in r["ids"].split()}
with (CITIES / f"{name}_names.csv").open("a", newline="") as o:
    c = csv.writer(o, lineterminator="\r\n" if "\r\n" in L else "\n")
    for r in csv.DictReader((CITIES / f"{new}_names.csv").open(newline="")):
        if left := [v for v in r["ids"].split() if v not in ids]: c.writerow([r["layer"], " ".join(left), *[r[k] for k in ("name", "name_en", "name_fa", "action", "category", "suggested_en", "suggested_fa")]])
say("joined", len(g.tiles), "tiles")
