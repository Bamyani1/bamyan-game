"""Road edges from the picture: the colour across the road, medianed along the stretch, and where it stops looking like the road."""
import json
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, median_filter
from kab import *

Image.MAX_IMAGE_PIXELS = None
OFF = np.arange(-30, 30.01, 0.5)

def load(name):
    a = np.asarray(Image.open(D / f"{name}.tif", formats=["TIFF"]).convert("RGB"), np.float32)
    lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
    return np.stack([lum, (a[..., 0] - a[..., 2]) * 1.6, (a[..., 1] - (a[..., 0] + a[..., 2]) / 2) * 2.0], axis=-1)

def profile(img, q, left):
    """features x offsets: the median over the cross-sections; minus offsets are on the left, as in the pictures Neon sees"""
    pts = q[:, None, :] - left[:, None, :] * OFF[None, :, None]
    px, py = pixel(pts[..., 0].ravel(), pts[..., 1].ravel())
    v = np.stack([map_coordinates(img[..., c], [py - 0.5, px - 0.5], order=1, mode="nearest") for c in range(3)], axis=-1)
    v = v.reshape(len(q), len(OFF), 3)
    med = np.median(v, axis=0)
    spread = np.percentile(v[..., 0], 75, axis=0) - np.percentile(v[..., 0], 25, axis=0)
    return med, spread

def edges(med, spread, thr, gapfill=2):
    m = median_filter(med, size=(3, 1))
    best = None
    for c in range(-12, 13, 2):                                   # middle offset in half metres, up to 6 m off the map line
        k = len(OFF) // 2 + c
        win = m[k - 6:k + 7]
        cost = win.std(axis=0).sum() + 0.3 * spread[k - 6:k + 7].mean() + 0.35 * abs(c) + 0.2 * max(0, win[:, 2].mean()) + 0.1 * max(0, win[:, 1].mean())
        if best is None or cost < best[0]: best = (cost, k, np.median(win, axis=0))
    _, k, ref = best
    far = np.sqrt((((m - ref) * np.array([1.0, 1.0, 1.0])) ** 2).sum(axis=1)) > thr
    out = []
    for step in (-1, 1):
        j, miss = k, 0
        last = k
        while 0 <= j + step < len(OFF):
            j += step
            if far[j]:
                miss += 1
                if miss > gapfill: break
            else:
                miss = 0; last = j
        out.append(float(OFF[last]) + step * 0.25)
    return out[0], out[1]
