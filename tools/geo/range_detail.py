"""Rock and snow of the ranges round the valley, for the far ground (public/data/range.avif): above the range behind the cliff, below the Koh-e Baba in the south.
Red: how much brighter or darker each spot is than the land round it (Sentinel-2, October 2020, low sun, no snow). Green: how long snow lies there, from clear pictures of 31 May, 15 June and 5 July 2020: 255 still there in July.
python -I tools/geo/range_detail.py <public/data>   (numpy, scipy, rasterio, pillow; reads about 250 MB from the open archive on AWS)"""
import math, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, rasterio
from PIL import Image
from rasterio.warp import transform
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, map_coordinates
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pack"))
import closest
LAT0, LON0 = 34.8230, 67.8290; MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940
W, H = 2048, 1024; BOXES = ((-16384., 16384., -17920., -3072.), (-22528., 26624., 5632., 23552.))   # the same boxes as RANGE in src/world/terrain.ts
URL = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/42/S/{0}/2020/{1}/{2}_42S{0}_2020{3}_1_L2A/{4}.tif"
AUTUMN, THAW = ("10", "S2B", "1018"), (("5", "S2B", "0531"), ("6", "S2A", "0615"), ("7", "S2A", "0705"))
def read(box, day, band):
    X0, X1, Z0, Z1 = box; x, z = np.meshgrid(X0 + (np.arange(W * 2) + .5) * (X1 - X0) / W / 2, Z0 + (np.arange(H * 2) + .5) * (Z1 - Z0) / H / 2)
    e, n = (np.array(v).reshape(x.shape) for v in transform("EPSG:4326", "EPSG:32642", (LON0 + x / MX).ravel().tolist(), (LAT0 - z / MZ).ravel().tolist())); out = np.zeros(x.shape, np.float32)
    for tile in ("UD", "VD", "UC", "VC"):
        try:
            with rasterio.open(URL.format(tile, *day, band)) as d:
                t = d.transform; c, r = (e - t.c) / t.a, (n - t.f) / t.e; a, b = max(0, int(c.min()) - 2), max(0, int(r.min()) - 2); w, h = min(d.width, int(c.max()) + 3) - a, min(d.height, int(r.max()) + 3) - b
                if w <= 0 or h <= 0: continue
                q = d.read(1, window=Window(a, b, w, h)).astype(np.float32)
        except rasterio.errors.RasterioIOError as x_: print("missing", tile, day, band, str(x_)[:80]); continue
        at = [r - b - .5, c - a - .5]; m = (map_coordinates(q, at, order=0, cval=0) > 0) & (out == 0); out[m] = map_coordinates(q, at, order=1, cval=0)[m]
    return out
def half(a): return a.reshape(H, 2, W, 2).mean((1, 3))
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def make(box):
    with ThreadPoolExecutor(8) as p:
        jobs = {(day, band): p.submit(read, box, day, band) for day, band in [(AUTUMN, "B04"), (AUTUMN, "B03")] + [(d, b) for d in THAW for b in ("B03", "B11")]}; got = {k: v.result() for k, v in jobs.items()}
    s = got[AUTUMN, "B04"] + got[AUTUMN, "B03"]; print("covered", (s > 0).mean().round(4)); s[s <= 0] = np.median(s[s > 0]); lum = np.log(s); mark = half(lum - gaussian_filter(lum, 22)); snow = 0
    for day in THAW: g, i = got[day, "B03"], got[day, "B11"]; f = half(step(.25, .55, (g - i) / np.maximum(g + i, 1)) * step(1200, 2600, g)); print(day[2], "snow", f.mean().round(4)); snow = snow + f / len(THAW)
    return np.stack([(128 * np.exp(np.clip(mark, -.9, .65))).clip(1, 255), snow * 255, np.zeros((H, W))], -1).astype(np.uint8)
if __name__ == "__main__": (Path(sys.argv[1]) / "range.avif").write_bytes(closest.pack(Image.fromarray(np.concatenate([make(b) for b in BOXES])), "iq", 88))
