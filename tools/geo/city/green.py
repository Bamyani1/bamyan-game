#!/usr/bin/env python3
"""What of a city is really green, and which trees stand where. The tiles call green what was green in any spring; here the picture of a dry October decides: what has water then is lawn, all else is bare ground with a few dry weeds.
Usage (numpy, scipy, pillow, rasterio, shapely; one minute): python -I tools/geo/city/green.py kabul public/data <folder of the open data> [--look <folder>]
Reads <folder>/imagery (NDVI of October, 1 m pictures as tiles) and <folder>/height (canopy map), cities/<name>_green.json (outlines, by hand) and the finished tiles. Writes:
public/assets/nature/<name>_green.webp: a point every 4 m from the corner of the first tile, grey: 64 x what trees grow there (0 gardens with fruit trees, 1 streets, squares and parks, 2 the same with every third a pine, 3 pines) + 12 x how green the ground is (0 bare, 5 lawn)
src/city/<name>/pines.json: trees of the planted hills and parks as World.trees takes them (x, y, z, kind, scale), one list for each outline. They replace the map's own trees in it.
Run it again after new houses or roads have moved; then look at it with --look."""
import argparse, json, struct, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np, shapely
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter as blur, maximum_filter
from shapely.geometry import Polygon
from frame import load

N, PAD, TILE, C = 577, 64, 1024, 4
GARDEN, PARK, MIXED, PINE = range(4)
MULBERRY, CONIFER = 5, 6                                # kinds of world/trees.ts beside the map's own
CITIES = Path(__file__).resolve().parents[1] / "cities"

def tile(f: Path) -> tuple:
    """number, heights every 2 m, houses, trees (x, z, kind, scale)"""
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); q = np.frombuffer(b, np.uint8, 2 * N * N, 8 + n).astype(np.int64); v = (q[:N * N] + (q[N * N:] << 8)).reshape(N, N); h = j["base"] + (np.cumsum(np.cumsum(v, 0), 1) & 0xffff) / 100
    t = j["trees"]; a = np.frombuffer(b, np.uint8, 6 * t, 8 + n + 11 * N * N).astype(int); at = lambda o: (a[o:o + 2 * t:2] + 256 * a[o + 1:o + 2 * t:2]) / 32 - 2048
    return j["i"], j["k"], h, j["own"], np.c_[at(0) + TILE * j["i"], at(2 * t) + TILE * j["k"], a[4 * t:5 * t], a[5 * t:] / 100]

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("data", type=Path); a.add_argument("open", type=Path); a.add_argument("--look", type=Path); a = a.parse_args()
    city, g = load(a.name, False); D = a.data / a.name; W, H = int(g.wide), int(g.deep); T = [tile(f) for f in sorted(D.glob("*_*.bin")) if f.stem.translate({45: "", 95: ""}).isdigit()]; V = json.loads((D / "valley.json").read_text()); hand = json.loads((CITIES / f"{a.name}_green.json").read_text())["pines"]
    x, z = np.arange(W // 2) * 2. + g.wx, np.arange(H // 2) * 2. + g.wz; S = (H // 2, W // 2)
    nd = g.picture(a.open / "imagery/kabul_leaves_ndvi_halfsize.tif", x, z) / 100 - 1; crown = g.picture(a.open / "height/canopy_meta_1m.tif", x, z)
    def paint(shapes: list, wide: list | None = None) -> np.ndarray:
        im = Image.new("L", S[::-1]); e = ImageDraw.Draw(im)
        for n, p in enumerate(shapes):
            q = [((u - g.wx) / 2, (v - g.wz) / 2) for u, v in np.asarray(p).reshape(-1, 2)]
            if wide: e.line(q, fill=1, width=max(1, round(wide[n] / 2)))
            elif len(q) > 2: e.polygon(q, fill=1)
        return np.asarray(im) > 0
    house = paint([b["p"] for t in T for b in t[3]]); R = [r for r in V["roads"] if "dk" not in r]; road = paint([np.array(r["p"]).reshape(-1, 3)[:, ::2] for r in R], [r["w"] + 1 for r in R])
    # the ground between the crowns speaks for the ground under them; in a yard that is all crowns and roofs, the crowns have to
    free = ~house & ~road; w = (free & (crown < 1.5)) * 1. + (free & (crown >= 1.5)) * .06 + 1e-6; ground = blur(nd * w, 2.2) / blur(w, 2.2)
    green = np.clip((ground - .19) / .13, 0, 1); near = distance_transform_edt(~house) * 2; way = distance_transform_edt(~road) * 2
    kind = np.where((blur(house * 1., 12) > .1) & (way > 4.5), GARDEN, PARK).astype(np.uint8); kind[near > 30] = PARK
    for o in hand: m = paint([o["p"]]); kind[m & ((kind == PARK) | (o["share"] > .5))] = PINE if o["share"] > .5 else MIXED; green[m] *= not o.get("dry")
    im = (kind * 64 + np.rint(green * 5) * 12).astype(np.uint8)[::C // 2, ::C // 2]; root = Path(__file__).resolve().parents[3]
    out = root / "src/city" / a.name; pic = root / f"public/assets/nature/{a.name}_green.webp"; Image.fromarray(im).convert("RGB").save(pic, lossless=True, quality=100, method=6)
    print("lawn", round(float((green > .5)[free].mean()), 3), "of the free ground;", pic.stat().st_size // 1000, "kB")
    HT = {t[:2]: t[2] for t in T}; own = np.concatenate([t[4] for t in T]); own = own[own[:, 2] != 3]; done = []
    def y(p: np.ndarray) -> np.ndarray:
        o = np.empty(len(p))
        for n, (u, v) in enumerate(p): i, k = int((u + 2048) // TILE), int((v + 2048) // TILE); c, d = (u + 2048 - TILE * i + PAD) / 2, (v + 2048 - TILE * k + PAD) / 2; q = HT[i, k][int(d):int(d) + 2, int(c):int(c) + 2]; c, d = c % 1, d % 1; o[n] = (q[0, 0] * (1 - c) + q[0, 1] * c) * (1 - d) + (q[1, 0] * (1 - c) + q[1, 1] * c) * d
        return o
    for o in (o for o in hand if o.get("plant")):
        P = Polygon(np.array(o["p"]).reshape(-1, 2)); x0, z0, x1, z1 = (int(v) for v in P.bounds); z0 = max(z0, -2048); px = Image.new("RGB", (x1 - x0, z1 - z0))
        for i in range((x0 + 2048) // TILE, (x1 + 2047) // TILE + 1):
            for k in range((z0 + 2048) // TILE, (z1 + 2047) // TILE + 1): px.paste(Image.open(a.open / f"imagery/tiles_{o['pics']}/{i}_{k}.jpg"), (i * TILE - 2048 - x0, k * TILE - 2048 - z0))
        c = np.asarray(px).astype(float); r, gr, b = (blur(c[..., q], .9) for q in range(3)); lum = (r + gr + b) / 3; leaf = np.clip((o["dark"] - lum) / 30, 0, 1) * np.clip((gr - .5 * (r + b)) / 8 + .6, 0, 1) + .25 * np.clip((blur(lum, 5) - lum) / 14, 0, 1); q = blur(leaf, 1.1)
        v, u = np.nonzero((q > .2) & (q == maximum_filter(q, 3))); best = np.argsort(-q[v, u]); s = np.c_[u + x0 + .5, v + z0 + .5][best]; at = lambda m, p: m[np.clip(((p[:, 1] - g.wz) / 2).astype(int), 0, S[0] - 1), np.clip(((p[:, 0] - g.wx) / 2).astype(int), 0, S[1] - 1)]
        s = s[shapely.contains(P, shapely.points(s)) & (at(near, s) > 3) & (at(way, s) > 1.5) & ~shapely.contains(shapely.union_all([Polygon(np.array(f).reshape(-1, 2)) for f in o.get("open", [])]), shapely.points(s))]; cell: dict = {}; keep = []
        for p in s:
            e, f = int(p[0] // 6), int(p[1] // 6)
            if all(np.hypot(*(p - t)) >= o["gap"] for d in (-1, 0, 1) for m in (-1, 0, 1) for t in cell.get((e + d, f + m), [])): cell.setdefault((e, f), []).append(p); keep.append(p)
        s = np.array(keep); tall = at(maximum_filter(crown, 3), s); d = np.abs(np.sin(s[:, 0] * 12.9898 + s[:, 1] * 78.233) * 43758.5453) % 1; h = np.where(tall > 3, tall, 3.6 + 2.6 * d); pine = d * 7.13 % 1 < o["share"]
        L = np.c_[s[:, 0], y(s), s[:, 1], np.where(pine, CONIFER, MULBERRY), np.where(pine, h / 10, h / 6.2)]; done.append(dict(id=o["id"], p=o["p"], trees=[round(float(v), 2) for t in L for v in t])); print(o["id"], "trees", len(s), "the map had", int(shapely.contains(P, shapely.points(own[:, :2])).sum()), "height", np.percentile(h, [10, 50, 90]).round(1))
        if a.look:
            px = px.resize((px.width * 3, px.height * 3)); e = ImageDraw.Draw(px)
            for t, k in zip(s, pine): e.ellipse([(t[0] - x0) * 3 - 3, (t[1] - z0) * 3 - 3, (t[0] - x0) * 3 + 3, (t[1] - z0) * 3 + 3], outline=(255, 60, 60) if k else (80, 200, 255))
            px.save(a.look / f"{o['id']}.jpg", quality=85)
    (out / "pines.json").write_text(json.dumps(done, separators=(",", ":"))); print("pines.json", (out / "pines.json").stat().st_size // 1000, "kB")
    if a.look: Image.fromarray(im).save(a.look / "green.png")

if __name__ == "__main__": main()
