# One 1 m picture of a city out of the passes that roofs.py fetched, twice (bare: December first, leaves: October first), and how green October was: python -I tools/geo/city/imagery.py kabul_wide <work> <out>   (numpy, rasterio, pillow, scipy; run roofs.py first)
# Writes <out>/imagery/<name>_bare_1m.tif, _leaves_1m.tif (red, green, blue), <name>_leaves_ndvi_halfsize.tif (100 x (1 + NDVI), 2 m) and tiles_bare, tiles_leaves: a picture for each tile of the city. Moves of the passes: "roofs" in cities/<name>.json; brightness of each pass: fitted to the first October pass where both see the ground.
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, rasterio
from PIL import Image
from rasterio.transform import from_origin
from frame import load
import roofs

LOW, HIGH = np.array([622., 717., 888.]), np.array([3090., 2767., 2450.])      # the same stretch as Kabul's first pictures, gamma 1.25
ORDER = dict(bare=("2022-12-16", "2022-11-30", "2022-12-04", "2022-10-29"), leaves=("2022-10-29", "2022-11-30", "2022-12-04", "2022-12-16"))
name, work, out = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]); city, g = load(name, False); set_ = city["roofs"]; (out / "imagery").mkdir(parents=True, exist_ok=True)
sat, (x0, y0, w, h) = roofs.pieces(work / "sat", g.degrees(200), set_["utm"]); A = {}
for k, (files, _) in sorted(sat.items()): m = np.rint(set_["move"].get(k) or set_["move"][k.split("_")[1]]).astype(int); A[k] = np.roll(roofs.paste(files, (x0, y0, w, h)), (m[1], m[0]), (0, 1))
ref = max((k for k in A if k.startswith("2022-10-29")), key=lambda k: (A[k][::16, ::16, 0] > 0).sum()); R = A[ref][::8, ::8].astype(float); gain = {}
for k, a in A.items(): v = a[::8, ::8].astype(float); both = (v[..., 0] > 0) & (R[..., 0] > 0); gain[k] = np.median(R[both], 0) / np.median(v[both], 0) if both.sum() > 5000 else np.ones(4); print(k, "gain", gain[k].round(2), "seen", round(float((v[..., 0] > 0).mean()), 2))
tif = lambda f, a, s: rasterio.open(out / "imagery" / f, "w", driver="GTiff", dtype="uint8", count=a.shape[0], width=a.shape[2], height=a.shape[1], crs=f"EPSG:{32600 + int(set_['utm'][:2])}", transform=from_origin(x0, y0, s, s), compress="deflate", tiled=True)
for kind, order in ORDER.items():
    M = np.zeros((h, w, 4), np.float32); got = np.zeros((h, w), bool)
    for d in order:
        for k in sorted((k for k in A if k.startswith(d)), key=lambda k: k != ref): on = (A[k][..., 0] > 0) & ~got; M[on] = A[k][on] * gain[k].astype(np.float32); got |= on
    rgb = (255 * np.clip((M[..., :3] - LOW) / (HIGH - LOW), 0, 1) ** (1 / 1.25)).astype(np.uint8); rgb[~got] = 0; print(kind, "seen", round(float(got.mean()), 3))
    with tif(f"{name}_{kind}_1m.tif", np.moveaxis(rgb, -1, 0), 1) as o: o.write(np.moveaxis(rgb, -1, 0))
    if kind == "leaves":
        q = M[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3)); nd = np.where(q[..., 3] > 0, (q[..., 3] - q[..., 0]) / np.maximum(q[..., 3] + q[..., 0], 1), 0); nd = np.rint(100 * (1 + nd)).astype(np.uint8)[None]
        with tif(f"{name}_leaves_ndvi_halfsize.tif", nd, 2) as o: o.write(nd)
    to = rasterio.warp if hasattr(rasterio, "warp") else __import__("rasterio.warp", fromlist=["x"]); d = out / "imagery" / f"tiles_{kind}"; d.mkdir(exist_ok=True)
    for i, k in g.tiles:
        n = np.linspace(.5, 1023.5, 33); X, Z = np.meshgrid(1024 * i - 2048 + n, 1024 * k - 2048 + n); e, no = to.transform("EPSG:4326", f"EPSG:{32600 + int(set_['utm'][:2])}", *(q.ravel() for q in g.lonlat(X, Z)))
        L = np.c_[X.ravel(), Z.ravel(), np.ones(X.size)]; ce, cn = (np.linalg.lstsq(L, np.array(v), rcond=None)[0] for v in (e, no)); u, v = np.meshgrid(1024 * i - 2048 + np.arange(1024) + .5, 1024 * k - 2048 + np.arange(1024) + .5)      # over one tile the two grids differ by a turn
        px, py = ((ce[0] * u + ce[1] * v + ce[2]) - x0).astype(int), (y0 - (cn[0] * u + cn[1] * v + cn[2])).astype(int); ok = (px >= 0) & (py >= 0) & (px < w) & (py < h); p = rgb[py.clip(0, h - 1), px.clip(0, w - 1)]; p[~ok] = 0; Image.fromarray(p).save(d / f"{i}_{k}.jpg", quality=92)
