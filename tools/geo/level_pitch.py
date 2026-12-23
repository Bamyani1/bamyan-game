# Levels the football pitch and takes fields off it. Does nothing if the pitch is already flat.
# uv run --with pillow --with numpy python -I tools/geo/level_pitch.py <public/data>
import json, sys
import numpy as np
from PIL import Image
D = sys.argv[1]; X0, X1, Z0, Z1, Y, SOFT = 11, 59, -361, -329, 9.0, 10
W = json.load(open(D + "/world.json"))["height"]; n, lo, hi = W["res"], W["min"], W["max"]
H = np.fromfile(D + "/height.bin", "<u2").reshape(n, n); m = lo + (hi - lo) / 65535 * H.astype(np.float64)
def outside(size):
    c = np.arange(size) * 4096 / (size - 1) - 2048; x, z = np.meshgrid(c, c)
    return np.hypot(np.maximum(np.maximum(X0 - x, x - X1), 0), np.maximum(np.maximum(Z0 - z, z - Z1), 0))
d = outside(n); flat = d <= 2.9  # one cell past the edge, so the edge itself is level
if np.ptp(m[flat]) < .02: sys.exit("already level")
print("before", m[flat].min().round(2), m[flat].max().round(2))
t = np.clip((d - 2.9) / SOFT, 0, 1); t = t * t * (3 - 2 * t); new = Y * (1 - t) + m * t; ch = t < 1
H = H.copy(); H[ch] = np.round((new[ch] - lo) / (hi - lo) * 65535).astype(np.uint16); H.tofile(D + "/height.bin")
g = np.hypot(*np.gradient(new, 4096 / (n - 1)))[ch]; print("steepest slope around it", g.max().round(2), "cells changed", ch.sum())
A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).copy(); k = np.clip((outside(A.shape[0]) - 3) / 4, 0, 1)
A[..., 0] = np.minimum(A[..., 0], (k * 255).astype(np.uint8)); Image.fromarray(A).save(D + "/splat_a.png")
