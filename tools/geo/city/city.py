# Builds a city as tiles in the format of the valleys (docs/BIGGER_MAP.md) from open data only, on any computer:
# uv run --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba --with duckdb python -I tools/geo/city/city.py kabul <work> <public/data> [--bamyan]
# Downloads about 130 MB into <work>/raw once. Writes <public/data>/<name>/: valley.json, light.bin, far_height.bin, far_color.jpg and one file for each tile.
# --bamyan: the tiles get their place beside Bamyan's town (place_in_bamyan) and road nodes that go on after the town's, for a test inside today's game.
# Outlines, streets, rivers, ground, trees, fields and the colour of the ground are real; kinds and heights of houses follow rules by district and size (kinds.py), but for those that somebody looked up.
import argparse, json, sys
from multiprocessing import get_context
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree
import above, dry, fetch, gorge, ground, grounds, houses, kinds, lines, names, rails, sky
from frame import load
from valley import eyes, light, pack, put
from valley_base import mark_far
from valley_houses import raster
from valley_lib import C, F32, FH, FR, Far, Town, blur, dense, say, strips

SHARE: dict = {}                             # what the helpers share with the main program: they start as its copies
def run(name: str, x: object) -> object: return SHARE[name](x)
def tile(t: tuple[int, int]) -> tuple: return run("f", t)

def trees(g: object, raw: Path, H: np.ndarray, R: list[dict], P: np.ndarray) -> np.ndarray:
    """one tree on each crown of the canopy map that is 3 m or higher, along the streets looked up in the city's file 2 m: x, z, kind, scale, turn, height"""
    x, z = np.arange(g.wx + 1, g.wx + g.wide), np.arange(g.wz + 1, g.wz + g.deep); a = np.concatenate([g.picture(raw / "canopy.tif", x, z[s], 0) for s in strips(len(z), 512)]); top = blur(a, 1.); k, i = np.nonzero((a >= 2) & (top == maximum_filter(top, 7))); q = np.c_[x[i], z[k]]; h = a[k, i]
    far = cKDTree(np.concatenate([dense(r["q"], 2.)[0] for r in R])).query(q, workers=-1)[0]; on = raster(g, P)[np.rint((q[:, 1] - g.z0) / C).astype(int), np.rint((q[:, 0] - g.x0) / C).astype(int)]; main = [dense(r["q"], 2.)[0] for r in R if r["name"] in g.city.get("widths", {})]; side = cKDTree(np.concatenate(main)).query(q, workers=-1)[0] if main else np.full(len(q), 99.); ok = (far > 3) & (on == 0) & (side > 7) & ((h >= 3) | (side < 22)); q, h = q[ok], h[ok]
    rnd = np.abs(np.sin(q[:, 0] * 12.9898 + q[:, 1] * 78.233) * 43758.5453) % 1; kind = np.where(h > 9, 0, np.where(rnd < .35, 1, 2)); size = np.choose(kind, [12., 8., 5.]); say("trees", len(q), "of", len(ok), "crowns"); return np.c_[q, kind, np.clip(h / size, .5, 1.4), rnd * 7.3 % 1, h]

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("work", type=Path); a.add_argument("out", type=Path); a.add_argument("--bamyan", action="store_true"); a = a.parse_args()
    city, g = load(a.name, a.bamyan); raw = a.work / "raw"; fetch.fetch(raw, city, g.degrees(700)); year = city["above"]["year"]; sky.seasons(raw, year, g.degrees(700)); (w, e), (n, s) = g.lonlat(np.array([-FH, FH]), np.array([-FH, FH])); sky.wide(raw, year, (float(w), float(s), float(e), float(n)), FR - 1, *([city["above"]["wide"]] if "wide" in city["above"] else [])); town = Town(a.out) if a.bamyan else None; first = len(town.J["nodes"]) if town else 0; D = a.out / a.name; D.mkdir(parents=True, exist_ok=True)
    by_hand = grounds.places(a.name, g); P, tag = houses.outlines(g, raw); grounds.houses(by_hand, P, tag); R, N = grounds.ways(by_hand, *lines.roads(g, raw, P, first, names.ways(a.name)), first); [r.update(w=city["widths"][r["name"]]) for r in R if r["name"] in city.get("widths", {})]; W = lines.rivers(g, raw); B = lines.bridges(R, W); wall = grounds.walls(by_hand, lines.walls(g, raw)); P = houses.clear(P, R, W); kinds.kinds(g, a.name, P, tag, R); say("outlines clear")
    ring = [np.array(q.exterior.coords) for q in P if q is not None]; built = blur(raster(g, ring).astype(F32), 5); dem = ground.Dem(g, raw); f0 = ground.far_ground(g, dem); far = Far(f0, town) if town else ground.Lone(f0); H = ground.bare(g, dem, blur(built, 12))
    low = gorge.carve(g, H, city["gorge"], R, W, P) if "gorge" in city else None; H = ground.shape(g, H, far, R, N, first, W + (dry.beds(g, H, R, W, B) if city.get("dry_beds") else []), B, low); grounds.even(by_hand, g, H, R); track = rails.rails(g, raw, H, R, city.get("embankment", 0.)); W += ground.lakes(g, H, lines.lakes(g, raw)); gz, gx = np.gradient(blur(H, 6), C); A = houses.houses(g, P, tag, H, np.hypot(gx, gz)); L = above.cover(g, raw, H, R, W, ring, built, by_hand); T_ = trees(g, raw, H, R, ring); T_ = grounds.trees(by_hand, g, T_)
    see = eyes(g, dict(roads=R, rivers=[dict(p=r["p"].ravel()) for r in W]), H, far.f)
    cm = np.rint(H.astype(np.float64) * 100).astype(np.int64); q = [np.array(b["p"]).reshape(-1, 2) for b in A]; mid = np.array([p.mean(0) for p in q]); where = np.floor((mid - [g.wx, g.wz]) / 1024).astype(int) + [g.i0, g.k0]; reach = np.array([[*p.min(0), *p.max(0)] for p in q]); SHARE.update(f=lambda t: pack(g, t, cm, L, T_, A, where, reach), far=lambda _: mark_far(f0, see, g.tiles)); done, size = {}, []
    with get_context("fork").Pool() as pool:
        f1 = pool.apply_async(run, ("far", None))
        for t, (b, v, mine) in zip(g.tiles, pool.imap(tile, g.tiles)): put(D / f"{t[0]}_{t[1]}.bin", b); done[t] = (v, mine); size.append(len(b))
        f1 = f1.get()
    say("far ground that can be seen", (f1 & 1).mean().round(3)); put(D / "far_height.bin", f1.astype("<u2").tobytes())
    J = dict(city=a.name, frame=dict(lat=g.la, lon=g.lo, base=city["base"]), tiles=[done[t][0] for t in sorted(done)], nodes=N, roads=[{k: r[k] for k in ("cls", "w", "paved", "oneway", "name", "en", "a", "b", "p") if k != "en" or r[k]} for r in R], rivers=[dict(w=r["w"], p=r["p"].round(2).ravel().tolist(), y=r["y"]) | ({"jui": 1} if "jui" in r else {}) for r in W], bridges=B, points=[], walls=wall, places=names.places(a.name, g)) | {k: v for k, v in (("rails", track), ("power", rails.power(g, raw, H))) if v}
    above.far_picture(raw).save(D / "far_color.jpg", quality=88); put(D / "light.bin", light(g, done, cm, A, where)); put(D / "valley.json", json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode()); say("tiles", len(size), "MB", round(sum(size) / 1e6, 1), "largest kB", max(size) // 1000, "light kB", (D / "light.bin").stat().st_size // 1000, "json kB", (D / "valley.json").stat().st_size // 1000)
    n = np.array([(where == t).all(1).sum() for t in g.tiles]); say("houses in a tile: mean", n.mean().round(), "most", n.max(), "at", g.tiles[int(n.argmax())])

if __name__ == "__main__": main()
