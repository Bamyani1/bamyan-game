#!/usr/bin/env python3
"""Trees where the canopy map saw none, read off the open pictures: dark crowns that are greener than a shadow. Usage: crowns.py kabul public/data <tiles_bare> [--look file.jpg]
The areas lie in cities/<name>_crowns.json (id, outline x, z; open: no house there throws a shadow, so all that is dark is a crown; rows: beside a road). Writes src/city/<name>/crowns.json, for each area its trees as World.trees takes them: x, y, z, kind, scale; the map's own trees in there are in it too, for a yard's trees replace them."""
import argparse, json, struct, sys, zlib
from pathlib import Path
import numpy as np, shapely
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, maximum_filter
from shapely.geometry import LineString, Polygon, box
import roadform
from roadform import CITIES, N, PAD, TILE

SPACE = 9                                             # metres in which the darkest crown stands for all, about the distance of planted rows

def mapped(D: Path, i: int, k: int) -> np.ndarray:
    """the trees of a tile: x, z, kind, scale"""
    b = zlib.decompress((D / f"{i}_{k}.bin").read_bytes()); n = struct.unpack("<I", b[4:8])[0]; t = json.loads(b[8:8 + n])["trees"]; a = np.frombuffer(b, np.uint8, 6 * t, 8 + n + 11 * N * N).astype(int); at = lambda o: (a[o:o + 2 * t:2] + 256 * a[o + 1:o + 2 * t:2]) / 32 - 2048
    return np.c_[at(0) + TILE * i, at(2 * t) + TILE * k, a[4 * t:5 * t], a[5 * t:] / 100]

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("data", type=Path); a.add_argument("pics", type=Path); a.add_argument("--look", type=Path); a = a.parse_args(); D = a.data / a.name
    T = roadform.Tiles(D, a.name); V = json.loads((D / "valley.json").read_text()); [T.fill(np.array(p).reshape(-1, 2)) for p in V.get("dry", [])]; roads = [LineString(np.array(r["p"]).reshape(-1, 3)[:, ::2]).buffer(r["w"] / 2 + .8) for r in V["roads"] if r["w"] >= 3 and "dk" not in r]; full = np.concatenate([np.array(roads, object), T.houses]); tree = shapely.STRtree(full); out, seen = [], []
    for area in json.loads((CITIES / f"{a.name}_crowns.json").read_text()):
        P = Polygon(np.array(area["p"]).reshape(-1, 2)); x0, z0, x1, z1 = (int(v) for v in P.buffer(12).bounds); im = Image.new("RGB", (x1 - x0, z1 - z0))
        for i in range((x0 + 2048) // TILE, (x1 + 2048) // TILE + 1):
            for k in range((z0 + 2048) // TILE, (z1 + 2048) // TILE + 1): im.paste(Image.open(a.pics / f"{i}_{k}.jpg"), (i * TILE - 2048 - x0, k * TILE - 2048 - z0))
        c = np.asarray(im).astype(float); r, g, b = (blur(c[..., q], 1.1) for q in range(3)); y = (r + g + b) / 3; leaf = np.clip((area.get("dark", 78) - y) / 40, 0, 1) * (1 if area.get("open") else np.clip((g - .5 * (r + b)) / 5 + .35 + (g - b) / 12, 0, 1)); q = blur(leaf, 1.2); z, x = np.nonzero((q > .16) & (q == maximum_filter(q, size=area.get("space", SPACE))))
        s = np.c_[x + x0 + .5, z + z0 + .5]; own = np.concatenate([mapped(D, i, k) for i in range((x0 + 2048) // TILE, (x1 + 2048) // TILE + 1) for k in range((z0 + 2048) // TILE, (z1 + 2048) // TILE + 1)]); own = own[own[:, 2] != 3]
        ok = lambda p, gap: shapely.contains(P, shapely.points(p)) & ~np.isin(np.arange(len(p)), tree.query(shapely.points(p).tolist(), predicate="dwithin", distance=gap)[0]); pave = shapely.union_all([o for o in roads if o.intersects(P)]) if area.get("rows") else None
        for t in range(len(s) if pave else 0):        # crowns hide the edge of the tar, which reaches under them in the game: those of a row stand beside it
            c = shapely.Point(s[t]); e = pave.exterior if pave.geom_type == "Polygon" else pave.boundary
            if pave.dwithin(c, .9) and (d := e.distance(c)) < 5.5: f = np.array(e.interpolate(e.project(c)).coords[0]); u = (f - s[t] if pave.contains(c) else s[t] - f) / max(d, 1e-6); s[t] = f + u * 1.0
        s = s[ok(s, .9)]; own = own[ok(own[:, :2], .3)]; pale = lambda p: y[np.clip((p[:, 1] - z0).astype(int), 0, y.shape[0] - 1), np.clip((p[:, 0] - x0).astype(int), 0, y.shape[1] - 1)] > 135; own = own[~pale(own)]
        keep = []; [keep.append(t) for t in range(len(s)) if all(np.hypot(*(s[t] - s[o])) > 3.4 for o in keep)]; s = s[keep]
        if len(own) and len(s): s = s[np.hypot(*(s[:, None] - own[None, :, :2]).transpose(2, 0, 1)).min(1) > 4]
        d = np.abs(np.sin(s[:, 0] * 12.9898 + s[:, 1] * 78.233) * 43758.5453) % 1; new = np.c_[s, np.where(d < .55, 0, 1), np.where(d < .55, .55 + .3 * d, .7 + .3 * d)]; L = np.concatenate([new, own]); out.append(dict(id=area["id"], p=area["p"], trees=[round(float(v), 2) for (x, z, kind, size), y in zip(L, T.y(L[:, :2])) for v in (x, y, z, int(kind), size)]))
        print(area["id"], "read", len(new), "mapped", len(own)); im = im.resize((im.width * 5, im.height * 5)); e = ImageDraw.Draw(im); [e.ellipse([(x - x0) * 5 - 6, (z - z0) * 5 - 6, (x - x0) * 5 + 6, (z - z0) * 5 + 6], outline=c, width=2) for w, c in ((new, (255, 60, 60)), (own, (80, 160, 255))) for x, z in w[:, :2]]; e.line([((x - x0) * 5, (z - z0) * 5) for x, z in P.exterior.coords], fill=(255, 255, 0)); seen.append(im)
    Path(f"src/city/{a.name}/crowns.json").write_text(json.dumps(out, separators=(",", ":")))
    if a.look: o = Image.new("RGB", (sum(i.width for i in seen), max(i.height for i in seen))); [o.paste(i, (sum(j.width for j in seen[:n]), 0)) for n, i in enumerate(seen)]; o.save(a.look, quality=85)

if __name__ == "__main__": main()
