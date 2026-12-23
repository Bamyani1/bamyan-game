import math, glob, json
import numpy as np
from PIL import Image
LAT0, LON0 = 34.8230, 67.8290          # local origin: x east, z south, metres
MX, MZ = 111320 * math.cos(math.radians(LAT0)), 110940
HALF = 2048.0                           # playable block is 4096 m square
def ll2xz(lat, lon): return (lon - LON0) * MX, -(lat - LAT0) * MZ
def xz2ll(x, z): return LAT0 - z / MZ, LON0 + x / MX
def merc(lat, lon, z):
    n = 2**z * 256
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
def mosaic(src, kind, z):
    fs = glob.glob(f"{src}/tiles/{kind}_{z}_*"); T = [tuple(map(int, f.rsplit(".", 1)[0].split("_")[-2:])) for f in fs]
    x0, y0 = min(t[0] for t in T), min(t[1] for t in T)
    w, h = max(t[0] for t in T) - x0 + 1, max(t[1] for t in T) - y0 + 1
    a = np.zeros((h * 256, w * 256, 3), np.float32)
    for f, (x, y) in zip(fs, T): a[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = np.asarray(Image.open(f).convert("RGB"))
    return a, x0 * 256, y0 * 256
def sample(src, kind, z, X, Z, order=1, pre=None):
    from scipy.ndimage import map_coordinates
    a, ox, oy = mosaic(src, kind, z)
    if kind == "dem": a = (a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768)[..., None]
    if pre: a = pre(a)
    la, lo = xz2ll(X, Z); px, py = merc(la, lo, z)
    c = [py - oy - .5, px - ox - .5]
    r = np.stack([map_coordinates(a[..., i], c, order=order, mode="nearest") for i in range(a.shape[2])], -1)
    return r[..., 0] if kind == "dem" else r
