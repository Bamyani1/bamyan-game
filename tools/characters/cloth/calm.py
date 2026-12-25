"""the crumple beside the armpit that the simulation left in the folds of every man, faded out: calm.py <in> <out> <quality>"""
import sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
src, out, q = sys.argv[1:4]; a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); S = len(a); y, x = np.mgrid[:S, :S] / S; w = np.zeros((S, S), np.float32)
for u, v, r in ((.402, .612, .02), (.404, .596, .018), (.391, .625, .018), (.372, .633, .014)):
    for c in (u, 1 - u): w = np.maximum(w, np.clip(2 - 1.6 * np.hypot(x - c, y - v) / r, 0, 1))
b = np.dstack([G(a[..., k], S * .016) for k in range(3)]); a += (b - a) * G(w, S * .003)[..., None]; Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(out, quality=int(q), method=6)
