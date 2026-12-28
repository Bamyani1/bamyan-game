"""Fine marks of the rock on the range behind the cliff, for the far ground (public/data/range.jpg): how much brighter or darker each spot is than the land round it, from a Sentinel-2 picture of October 2020, when the sun stood low and no snow lay.
python -I tools/geo/range_detail.py <public/data>   (numpy, scipy, rasterio, pillow; reads about 60 MB from the open archive on AWS)"""
import math, sys
from pathlib import Path
import numpy as np, rasterio
from PIL import Image
from rasterio.warp import transform
from rasterio.windows import Window
from scipy.ndimage import gaussian_filter, map_coordinates
LAT0, LON0 = 34.8230, 67.8290; MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940
X0, X1, Z0, Z1, W, H = -16384., 16384., -17920., -3072., 2048, 1024   # the same box as RANGE in src/world/terrain.ts
URL = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/42/S/{0}/2020/10/S2B_42S{0}_20201018_1_L2A/{1}.tif"
x, z = np.meshgrid(X0 + (np.arange(W * 2) + .5) * (X1 - X0) / W / 2, Z0 + (np.arange(H * 2) + .5) * (Z1 - Z0) / H / 2)
e, n = (np.array(v).reshape(x.shape) for v in transform("EPSG:4326", "EPSG:32642", (LON0 + x / MX).ravel().tolist(), (LAT0 - z / MZ).ravel().tolist()))
out = np.zeros(x.shape)
for tile in ("UD", "VD"):
    s = np.zeros(x.shape); ok = np.zeros(x.shape, bool)
    for band in ("B04", "B03"):
        with rasterio.open(URL.format(tile, band)) as d:
            t = d.transform; c, r = (e - t.c) / t.a, (n - t.f) / t.e; a, b = max(0, int(c.min()) - 2), max(0, int(r.min()) - 2); w, h = min(d.width, int(c.max()) + 3) - a, min(d.height, int(r.max()) + 3) - b
            if w <= 0 or h <= 0: break
            q = d.read(1, window=Window(a, b, w, h)).astype(np.float32); s += map_coordinates(q, [r - b - .5, c - a - .5], order=1, cval=0); ok = map_coordinates(q, [r - b - .5, c - a - .5], order=0, cval=0) > 0
    m = ok & (out == 0); out[m] = s[m]
print("covered", (out > 0).mean().round(4)); out[out <= 0] = np.median(out[out > 0])
lum = np.log(out); d = lum - gaussian_filter(lum, 22); d = d.reshape(H, 2, W, 2).mean((1, 3)); print("spread", d.std().round(3))
Image.fromarray((128 * np.exp(np.clip(d * 1.0, -.9, .65))).clip(1, 255).astype(np.uint8)).save(Path(sys.argv[1]) / "range.jpg", quality=88)
