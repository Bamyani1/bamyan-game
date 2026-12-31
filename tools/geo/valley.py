# Builds the valleys around the town as tiles that load while you drive (docs/BIGGER_MAP.md): public/data/valley/ and the marks in far_height.bin.
# uv run --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba python -I tools/geo/valley.py <raw geo dir> <work/geo2 dir> <public/data> [--tiles i,k;i,k] [--trust base,ground]
# One mosaic of all tiles is worked out and then cut, so nothing has a seam; the same input gives the same files. Slow parts are kept in <work>/cache:
# lines -> base -> far -> ground -> houses -> cover -> trees; a part is worked out again when its code or what it reads has changed. --trust: take these kept parts although their code has changed (after an edit that changes no number).
# --tiles writes only these tiles again; the files of the others stay as they are.
import argparse, functools, io, json, math, struct, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from shapely.geometry import Point, Polygon
import valley_base as base, valley_cover as cover, valley_ground as ground, valley_houses as houses, valley_roads as roads, valley_trees as trees
from roads3 import osm
from valley_lib import C, F32, FH, FR, HALF, M, STAY, T, Cache, Far, Grid, Keep, Tiles, Town, code, dense, each, pausable, quiet, ring, room, say, ss, strips

MAGIC = 0x31545642
def put(f: Path, b: bytes) -> None: t = f.with_name(f.name + ".new"); t.write_bytes(b); t.replace(f)
def text(j: object) -> bytes: b = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); return b + b" " * (-len(b) % 4)

def eyes(g: Grid, L: dict, H: np.ndarray, far: np.ndarray) -> np.ndarray:
    """x, z, height of points to look from, where players can be: 6 m above the roads and rivers of the valleys, one for each 350 m or so, and 5 x 5 in every tile 30 m above the ground"""
    q = np.concatenate([np.array(r["q"]) for r in L["roads"]] + [np.array(r["p"]).reshape(-1, 2) for r in L["rivers"]]); k = np.floor(q / 350).astype(int); _, i = np.unique(k, axis=0, return_index=True); q = q[np.sort(i)]; v = (np.arange(5) + .5) * T / 5 - HALF
    p = np.array([(x + T * i, z + T * k) for i, k in g.tiles for z in v for x in v]); a = np.vstack([np.c_[q, np.full(len(q), 6.)], np.c_[p, np.full(len(p), 30.)]]); a = a[room(g.tiles, a[:, 0], a[:, 1]) >= STAY - 5]; c = 2 * FH / (FR - 1); y = map_coordinates(far, [(a[:, 1] + FH) / c, (a[:, 0] + FH) / c], order=1); return np.c_[a[:, :2], np.maximum(y, g.at(H, a[:, 0], a[:, 1])) + a[:, 2]]

def low(h: np.ndarray, q: list[bytes], b: int) -> bytes:
    """ground under each tree of a tile, for light.bin"""
    x, z = (np.frombuffer(v, "<u2") / 32 / C + 32 for v in q[:2]); return np.rint((map_coordinates(h / 100., [z, x], order=1, mode="nearest") - b) * 16).astype("<i2").tobytes()

def pack(g: Grid, t: tuple[int, int], cm: np.ndarray, W: dict, tr: np.ndarray, B: list[dict], where: np.ndarray, reach: np.ndarray) -> tuple[bytes, list[int], list[bytes]]:
    i, k = t; s = g.tile(i, k); h = cm[s].astype(np.int64); b = math.floor(h.min() / 100); u = (h - b * 100).astype(np.int64); x0, z0 = -HALF + T * i, -HALF + T * k; p = np.zeros((M + 1, M + 1), np.int64); p[1:, 1:] = u; r = ((p[1:, 1:] - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) % 65536).astype("<u2")
    mine = tr[(tr[:, 0] >= x0) & (tr[:, 0] < x0 + T) & (tr[:, 1] >= z0) & (tr[:, 1] < z0 + T)]; mine = trees.rows(mine); im = io.BytesIO(); Image.fromarray(W["color"][s]).save(im, "WEBP", quality=88, method=6); im = im.getvalue()
    own = [B[n] for n in np.flatnonzero((where[:, 0] == i) & (where[:, 1] == k))]; x1, z1 = x0 + T, z0 + T; m = (reach[:, 2] > x0 - 64) & (reach[:, 0] < x1 + 64) & (reach[:, 3] > z0 - 64) & (reach[:, 1] < z1 + 64) & ~((where[:, 0] == i) & (where[:, 1] == k)); near = [B[n] for n in np.flatnonzero(m)]
    j = text(dict(i=i, k=k, base=b, trees=len(mine), webp=len(im), own=own, near=near)); planes = [W[n][s].tobytes() for n in ("field", "road", "wet", "crop", "edge", "urban", "kind", "dir", "rnd")]
    q = [np.floor((mine[:, 0] - x0) * 32).astype("<u2").tobytes(), np.floor((mine[:, 1] - z0) * 32).astype("<u2").tobytes(), mine[:, 2].astype(np.uint8).tobytes(), np.rint(mine[:, 3] * 100).astype(np.uint8).tobytes(), np.floor(mine[:, 4] * 256).astype(np.uint8).tobytes()]
    raw = b"".join([struct.pack("<II", MAGIC, len(j)), j, (r & 255).astype(np.uint8).tobytes(), (r >> 8).astype(np.uint8).tobytes(), *planes, *q, im]); return zlib.compress(raw, 9), [i, k, b, math.floor(h.min() / 100), math.ceil(h.max() / 100)], [*q[:2], low(h, q, b), *q[2:]]

def unpack(f: Path, t: tuple[int, int]) -> tuple[list[int], list[bytes]]:
    """what pack gives besides the file, read back from a finished tile"""
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<II", b[:8])[1]; j = json.loads(b[8:8 + n]); o = 8 + n; lo, hi = (np.frombuffer(b, np.uint8, M * M, o + e * M * M).reshape(M, M).astype(np.int64) for e in (0, 1)); o += 11 * M * M; m = j["trees"]
    if (j["i"], j["k"]) != t: raise ValueError(f"{f} is not tile {t}")
    h = (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 + j["base"] * 100; q = [b[o + a * m:o + e * m] for a, e in ((0, 2), (2, 4), (4, 5), (5, 6), (6, 7))]; return [*t, j["base"], math.floor(h.min() / 100), math.ceil(h.max() / 100)], [*q[:2], low(h, q, j["base"]), *q[2:]]

def light(g: Grid, done: dict[tuple[int, int], tuple[list[int], list[bytes]]], cm: np.ndarray, B: list[dict], where: np.ndarray) -> bytes:
    """the whole valley far away: a height every 32 m, houses as boxes (with "roof": the colour of the roof too), all trees in the order of the tile files"""
    head, body, look = [], [], any("r" in q for q in B)
    for (i, k), (v, tr) in sorted(done.items()):
        b = v[2]; x, z = -HALF + T * (i + .5), -HALF + T * (k + .5); h = cm[g.tile(i, k, 0)][::16, ::16].astype(np.int64) - b * 100; hs = []
        for n in np.flatnonzero((where[:, 0] == i) & (where[:, 1] == k)):
            q = B[n]; r = np.array(Polygon(np.array(q["p"]).reshape(-1, 2)).minimum_rotated_rectangle.exterior.coords)[:4]; a, c = r[1] - r[0], r[2] - r[1]; a, c = (c, a) if np.hypot(*a) < np.hypot(*c) else (a, c); m = r.mean(0); turn = math.atan2(a[1], a[0]) / (2 * math.pi) % .5
            hs.append([(m[0] - x) * 16, (m[1] - z) * 16, np.hypot(*a) * 8, np.hypot(*c) * 8, turn * 10000, (q["y"] - b) * 16, q["h"] * 16] + ([q.get("r", 0)] if look else []))
        ht = np.rint(np.array(hs).reshape(-1, 8 if look else 7)).astype("<i2"); head.append(dict(i=i, k=k, houses=len(ht), trees=len(tr[-1])) | ({"roof": 1} if look else {})); body += [h.astype("<u2").tobytes(), ht.tobytes(), *tr]
    j = text(dict(tiles=head)); return zlib.compress(b"".join([struct.pack("<I", len(j)), j, *body]), 9)

def names(d: Path, P: list[dict], tiles: Tiles) -> list[dict]:
    """names collected by hand go before the ones of the data at the same spot; places that nobody can reach have no name on the map"""
    f = d / "valley_names.json"
    can = lambda l: [p for p in l if room(tiles, p["x"], p["z"])[0] > STAY + 30]
    if not f.exists(): return can(P)
    new = json.loads(f.read_text()); new = new["places"] if isinstance(new, dict) else new; same = lambda a, b: math.dist((a["x"], a["z"]), (b["x"], b["z"])) < 150 or a["n"] == b["n"] and math.dist((a["x"], a["z"]), (b["x"], b["z"])) < 900
    say("names from valley_names.json", len(new)); return can([p for p in P if not any(same(p, q) for q in new)] + new)

def main() -> None:
    pausable(); a = argparse.ArgumentParser(); a.add_argument("raw", type=Path); a.add_argument("work", type=Path); a.add_argument("out", type=Path); a.add_argument("--tiles", default=""); a.add_argument("--trust", default=""); a = a.parse_args()
    g = Grid(ring(json.loads((a.work / "tiles.json").read_text()))); town = Town(a.out); K = Cache(a.work / "cache", filter(None, a.trust.split(","))); D = a.out / "valley"; D.mkdir(exist_ok=True); want = [tuple(map(int, v.split(","))) for v in a.tiles.split(";")] if a.tiles else g.tiles
    if set(want) - set(g.tiles): sys.exit(f"neither in tiles.json nor beside it: {sorted(set(want) - set(g.tiles))}")
    stamp = lambda *f: "".join(f"{p.name}{p.stat().st_size}{zlib.crc32(p.read_bytes())}" for p in f); tj = stamp(a.work / "tiles.json"); ct = code("valley_lib") + tj + stamp(*(a.out / n for n in ("world.json", "height.bin", "splat_a.png", "splat_b.png", "buildings.json"))); now_ = stamp(a.work / "osm/now.json", a.work / "overture/building.geojson")
    L = K.get("lines", ct + code("valley_roads", "roads3") + now_, lambda keep: dict(j_all=roads.lines(g, a.work, town)))["j_all"];
    @functools.cache
    def raw() -> list: return houses.outlines(g, osm(str(a.work / "osm/now.json")), a.work)
    @functools.cache
    def urban() -> np.ndarray: near = [np.array(p.exterior.coords) for p, *_ in raw()] + [np.array(b["p"]).reshape(-1, 2) for b in town.houses]; return each(lambda v: np.clip(v * 3.2, 0, 1), ground.blur(houses.raster(g, near).astype(F32), 5))
    def calm() -> np.ndarray:
        """where the hills may be carved: not beside roads, brooks and houses, and not where the fortress of Shahr-e Zuhak brings its own rock (AREA in heritage/zohak.plan.ts)"""
        on = g.near(300); far = lambda l, a, b: ss((g.reach(np.concatenate(l), b + 2, on, False)[0] - a) / (b - a)); c = far([dense(np.array(q["q"], float), 3)[0] for q in L["roads"]], 8, 34) * far([dense(np.array(q["p"], float).reshape(-1, 2), 3)[0] for q in L["rivers"]], 14, 44)
        x, z = g.xs[None], g.zs[:, None]; c *= ss(np.hypot(np.maximum(np.abs(x - 14090) - 235, 0), np.maximum(np.abs(z + 402) - 275, 0)) / 50); return (c * (1 - ss((urban() - .03) / .25))).astype(F32)
    kb = code("valley_lib", "valley_base", "valley_rock") + tj + now_ + K.sum["lines"]; S = K.get("base", kb, lambda keep: base.ground(a.raw, a.work, g, urban(), calm()))
    # marks first: the outer edge of the tiles lies on the far ground with its marks
    far0 = np.fromfile(a.out / "far_height.bin", "<u2"); fk = ct + code("valley_base") + K.sum["lines"] + K.sum["base"] + str(zlib.crc32((far0 & 0xFFFE).tobytes())); f2 = (K.get("far", fk, lambda keep: dict(q=base.mark_far(far0, eyes(g, L, S["H"], base.heights_far(far0)), g.tiles)))["q"].ravel() | far0).astype("<u2"); say("far ground seen from the play area", (far0 & 1).mean().round(4), "->", (f2 & 1).mean().round(4), "triangles", *(base.far_triangles(v, g.tiles, Far(v, town).lines) for v in (far0, f2)))
    kg = ct + code("valley_ground") + K.sum["lines"] + K.sum["base"] + str(zlib.crc32(f2.tobytes()))
    def carve(keep: Keep) -> dict: far = Far(f2, town); return ground.carve(S, L, ground.Shape(g, town, far), town, far, urban(), keep)
    Gd = K.get("ground", kg, carve); urban.cache_clear(); H = np.empty(g.shape, F32); core, part = g.core_part(); cm_ = lambda s: np.rint(Gd["H"][s].astype(np.float64) * 100).astype(np.int64)
    for s in strips(g.h): H[s] = cm_(s) / 100
    ground.heights(L, Gd, g, town, H)
    def house(keep: Keep) -> dict:
        s = base.Sentinel(a.work / "s2"); rc = s.where(g.xs[::5], g.zs[::5]); b, r = (s.read(s.band("2020-07-05", n), rc) for n in ("blue", "red")); nd = []
        for d in ("2020-07-05", "2020-08-24"): x, y = (s.read(s.band(d, n), rc) for n in ("red", "nir")); nd.append((y - x) / np.maximum(y + x, 1))
        up = lambda n, v: keep(n, base.grow(v, 5, g)); return dict(j_all=houses.houses(g, town, L, H, raw(), (up("_b", b), up("_r", b / np.maximum(r, 1))), up("_n", np.minimum(*nd))))
    level = K.sum["lines"] + K.sum["ground"]; B = K.get("houses", ct + now_ + level + code("valley_houses"), house)["j_all"]; raw.cache_clear(); can = cover.Canopy(a.raw / "chm/chm.tif"); R = K.get("crowns", code("valley_lib") + tj, lambda keep: cover.crowns(g, can))
    kc = ct + level + K.sum["houses"] + K.sum["crowns"] + code("valley_cover", "valley_houses", "cover3", "plots4") + stamp(a.out / "macro.jpg"); W = K.get("cover", kc, lambda keep: cover.cover(a.raw, a.work, g, town, L, dict(H=H, ter=Gd["ter"]), B, R, keep)); del H
    tr = K.get("trees", ct + K.sum["cover"] + code("valley_trees") + stamp(a.out / "trees.bin"), lambda keep: dict(t=trees.trees(g, town, can, W, Gd["H"])))["t"]; cm = np.empty(g.shape, np.int32)
    for s in strips(g.h): cm[s] = cm_(s)
    cm[core] = np.rint(town.h[part] * 100)
    # ---- cut into tiles
    old = [b for b in town.houses if max(map(abs, b["p"])) > HALF - 66]; A = B + old; P = [np.array(b["p"]).reshape(-1, 2) for b in A]; mid = np.array([Polygon(p).centroid.coords[0] for p in P]); where = np.floor((mid + HALF) / T).astype(int); where[len(B):] = 99; reach = np.array([[*p.min(0), *p.max(0)] for p in P]); S_ = set(g.tiles)
    for n in range(len(B)):                      # a middle just over a border without a tile belongs to the tile beside it
        if tuple(where[n]) not in S_: q = Point(mid[n]); where[n] = min(g.tiles, key=lambda t: q.distance(Polygon([(x, z) for x, z in ((-HALF + T * t[0], -HALF + T * t[1]), (-HALF + T * t[0] + T, -HALF + T * t[1]), (-HALF + T * t[0] + T, -HALF + T * t[1] + T), (-HALF + T * t[0], -HALF + T * t[1] + T))])))
    done = {}; size = []
    for t in want: quiet(); b, v, mine = pack(g, t, cm, W, tr, A, where, reach); put(D / f"{t[0]}_{t[1]}.bin", b); done[t] = (v, mine); size.append(len(b))
    for t in g.tiles:                            # the other tiles stay as they are
        if t not in done and (f := D / f"{t[0]}_{t[1]}.bin").exists(): done[t] = unpack(f, t)
    say("tiles written", len(size), "MB", round(sum(size) / 1e6, 2), "largest kB", max(size) // 1000)
    say("trees in all", sum(len(v[1][-1]) for v in done.values()), {f"{i},{k}": len(v[1][-1]) for (i, k), v in done.items()})
    J = dict(tiles=[done[t][0] for t in sorted(done)], nodes=L["nodes"], roads=[{k: v for k, v in r.items() if k not in ("q", "bridge", "out")} for r in L["roads"]], rivers=[dict(w=r["w"], p=r["p"], y=r["y"]) for r in L["rivers"]], bridges=L["bridges"], points=L["points"], walls=L["walls"], places=names(Path(__file__).resolve().parent, L["places"], g.tiles))
    put(D / "light.bin", light(g, done, cm, A, where)); put(D / "valley.json", json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode())
    for f in D.glob("*_*.bin"):                  # tiles of an older run that valley.json does not list
        if tuple(map(int, f.stem.split("_"))) not in done: f.unlink()
    if not np.array_equal(f2, far0): put(a.out / "far_height.bin", f2.tobytes())
    say("light.bin kB", (D / "light.bin").stat().st_size // 1000, "valley.json kB", (D / "valley.json").stat().st_size // 1000)

if __name__ == "__main__": main()
