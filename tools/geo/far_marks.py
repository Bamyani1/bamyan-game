"""Marks in far_height.bin (lowest bit) the mountains that can be seen once the game has made them taller (src/world/range.ts). The heights stay as measured, marks are only added.
Run it after height3.py and valley.py: python -I tools/geo/far_marks.py <public/data>   (numpy, numba)"""
import json, sys
from pathlib import Path
import numpy as np
from numba import njit
RISE, FOOT, FROM, FULL, STEP = .32, 200., 400., 4200., 8   # as in src/world/range.ts
N, HALF, LO, HI, T, EYE = 2049, 40960., -1100., 2600., 1024., 12.
D = Path(sys.argv[1]); q = np.fromfile(D / "far_height.bin", "<u2").reshape(N, N); f = LO + (HI - LO) / 65535 * q.astype(np.float64)
V = json.loads((D / "valley/valley.json").read_text()); boxes = [(-2 * T, -2 * T, 2 * T, 2 * T)] + [((i - 2) * T, (k - 2) * T, (i - 1) * T, (k - 1) * T) for i, k, *_ in V["tiles"]]
@njit
def rise(f, boxes):
    c = 2 * HALF / (N - 1); m = (N - 1) // STEP + 1; s = np.zeros((m, m))
    for b in range(m):
        for a in range(m):
            x, z = a * STEP * c - HALF, b * STEP * c - HALF; d = 1e18
            for x0, z0, x1, z1 in boxes: d = min(d, max(x0 - x, x - x1, 0.)**2 + max(z0 - z, z - z1, 0.)**2)
            t = min(1., max(0., (d**.5 - FROM) / (FULL - FROM))); s[b, a] = RISE * t * t * (3 - 2 * t)
    o = f.copy()
    for k in range(N):
        b = min(m - 2, k // STEP); v = k / STEP - b
        for i in range(N):
            if f[k, i] > FOOT: a = min(m - 2, i // STEP); u = i / STEP - a; o[k, i] += (f[k, i] - FOOT) * ((s[b, a] * (1 - u) + s[b, a + 1] * u) * (1 - v) + (s[b + 1, a] * (1 - u) + s[b + 1, a + 1] * u) * v)
    return o
@njit
def view(f, eyes, seen):
    c = 2 * HALF / (N - 1)
    for e in range(len(eyes)):
        x0, z0 = eyes[e]; y0 = f[int((z0 + HALF) / c + .5), int((x0 + HALF) / c + .5)] + EYE
        for a in range(2400):
            sx, sz = np.sin(a * np.pi / 1200), -np.cos(a * np.pi / 1200); best = -9.; d = 400.
            while True:
                i, j = int((x0 + sx * d + HALF) / c + .5), int((z0 + sz * d + HALF) / c + .5)
                if i < 1 or j < 1 or i >= N - 1 or j >= N - 1: break
                g = (f[j, i] - y0) / d
                if g > best - .0015: seen[j, i] = 1
                if g > best: best = g
                d += max(30., d * .0032)
B = np.array(boxes); up = rise(f, B); eyes = [(x, z) for x in np.linspace(-1990, 1990, 9) for z in np.linspace(-1990, 1990, 9)] + [(x0 + T * u, z0 + T * v) for x0, z0, *_ in boxes[1:] for u in (.2, .8) for v in (.2, .8)]
seen = np.zeros((N, N), np.uint8); view(up, np.array(eyes), seen); new = q | seen.astype("<u2"); new.astype("<u2").tofile(D / "far_height.bin")
print("highest", f.max().round(), "->", up.max().round(), "| seen", (q & 1).mean().round(4), "->", (new & 1).mean().round(4))
