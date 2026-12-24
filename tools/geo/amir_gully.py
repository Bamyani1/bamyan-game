"""Gullies of the lakes: water runs down the ground and cuts it. The valleys have a newer way of their own (valley_base.py); the lakes keep this one, so that their hills stay as they are."""
import numpy as np
from numba import njit

@njit(cache=False)
def seed(n): np.random.seed(n)
@njit(cache=False)
def erode(h, k, live, steps, kf, diff, cell):
    n, m = h.shape; dx = (-1, -1, -1, 0, 0, 1, 1, 1); dz = (-1, 0, 1, -1, 1, -1, 0, 1)
    f = h.ravel(); area = np.empty(n * m, np.float32); cut = np.zeros(n * m, np.float32); kk = k.ravel()
    for s in range(steps):
        order = live[np.argsort(-f[live])]; area[:] = cell * cell; cut[:] = 0
        for o in order:
            i, j = o // m, o % m
            if i == 0 or j == 0 or i == n - 1 or j == m - 1: continue
            best, b = 0., -1
            for e in range(8):
                w = (i + dx[e]) * m + j + dz[e]; sl = (f[o] - f[w]) / (cell * (1.4142 if dx[e] and dz[e] else 1.)) * (.75 + .5 * np.random.random())
                if sl > best: best, b = sl, w
            if b >= 0: area[b] += area[o]; cut[o] = min(kf * kk[o] * min(area[o], 6000.)**.5 * best, best * cell * .3)
        g = f.copy()
        for o in live:
            i, j = o // m, o % m
            if i == 0 or j == 0 or i == n - 1 or j == m - 1: continue
            f[o] = g[o] - cut[o] + diff * kk[o] * (g[o - m] + g[o + m] + g[o - 1] + g[o + 1] - 4 * g[o]) * .25
    return h
