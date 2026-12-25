# Trees of the valleys from the Meta/WRI 1 m canopy height map. Same rules and numbers as trees3.py; all chance comes from the place, so tiles fit together.
from collections.abc import Callable
import numpy as np
from numba import njit
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree
from shapely import contains_xy
from valley_cover import Canopy
from valley_lib import C, F32, HALF, T, Grid, Town, blur, quiet, say
from valley_rock import slope

DIST = 4.27          # planting distance that trees3.py found for the town
STEEP = .85          # 40 degrees: no tree stands on steeper ground

def chance(x: np.ndarray, z: np.ndarray, k: float) -> np.ndarray:
    """a number from 0 to 1 that belongs to a place"""
    a = np.floor(np.asarray(x) * 8).astype(np.int64).astype(np.uint64); b = np.floor(np.asarray(z) * 8).astype(np.int64).astype(np.uint64); h = a * np.uint64(0x9E3779B97F4A7C15) ^ (b * np.uint64(0xC2B2AE3D27D4EB4F) + np.uint64(int(k * 7919)))
    h ^= h >> np.uint64(29); h *= np.uint64(0xBF58476D1CE4E5B9); h ^= h >> np.uint64(32); h *= np.uint64(0x94D049BB133111EB); h ^= h >> np.uint64(29); return (h >> np.uint64(11)).astype(np.float64) / 2**53

@njit(cache=False)
def thin(x, z, d, order, x0, z0, nx, nz, fixed):
    """keeps the first in order; d: free distance per tree; the first `fixed` trees stay in any case"""
    head = np.full(nx * nz, -1, np.int32); nxt = np.full(len(x), -1, np.int32); keep = np.zeros(len(x), np.bool_)
    for a in order:
        i, k = int((x[a] - x0) // 6), int((z[a] - z0) // 6); ok = True
        if a >= fixed:
            for p in range(max(0, k - 1), min(nz, k + 2)):
                for q in range(max(0, i - 1), min(nx, i + 2)):
                    o = head[p * nx + q]
                    while o >= 0 and ok:
                        if (x[a] - x[o])**2 + (z[a] - z[o])**2 < d[a]**2: ok = False
                        o = nxt[o]
        if ok: keep[a] = True; c = k * nx + i; nxt[a] = head[c]; head[c] = a
    return keep

def trees(g: Grid, town: Town, can: Canopy, W: dict, H: np.ndarray) -> np.ndarray:
    """rows x, z, kind (0 poplar, 1 willow, 2 fruit), scale, turn 0-1, height"""
    P = []; dens = np.zeros(g.shape, F32)
    for i, k in g.tiles:
        quiet(); x0, z0 = -HALF + T * i, -HALF + T * k; r = 24; c = can.read(x0 - r, z0 - r, x0 + T + r, z0 + T + r); v = np.arange(len(c)) - r; X, Z = np.meshgrid(x0 + v, z0 + v); q = c + (chance(X, Z, 1) * .02).astype(F32); got = []; s = g.tile(i, k, 0); dens[s] = blur((c > 2.5).astype(F32), 7)[r:-r:2, r:-r:2]
        for lo, hi, rad in ((1.8, 5, 1.6), (5, 9, 2.1), (9, 40, 2.6)):
            n = int(np.ceil(rad)); o = np.hypot(*np.mgrid[-n:n + 1, -n:n + 1]) <= rad; m = (maximum_filter(q, footprint=o) == q) & (c >= lo) & (c < hi); a, b = np.nonzero(m); got.append(np.c_[X[a, b], Z[a, b], c[a, b]])
        got = np.concatenate(got); a, b = np.nonzero((c > 2.6) & (chance(X, Z, 2) < .16)); fill = np.c_[X[a, b] + chance(X[a, b], Z[a, b], 3) - .5, Z[a, b] + chance(X[a, b], Z[a, b], 4) - .5, c[a, b]]
        n = lambda j: (chance(got[:, 0], got[:, 1], j) + chance(got[:, 0], got[:, 1], j + .5) - 1) * .73
        if len(got) and len(fill): fill = fill[cKDTree(got[:, :2]).query(fill[:, :2], workers=4)[0] > 2.6]
        if len(got): got[:, :2] += np.c_[n(5), n(6)]
        q = np.concatenate([got, fill]); P.append(q[(q[:, 0] >= x0) & (q[:, 0] < x0 + T) & (q[:, 1] >= z0) & (q[:, 1] < z0 + T)])
    P = np.concatenate(P); say("crowns", len(P)); at = lambda M, p=P, o=1: g.at(M.astype(F32), p[:, 0], p[:, 1], o); steep = slope(H, 2.)
    ok = (at(W["top"]) > .2) & (at(W["rd"]) > 1.4) & (at(W["rv"]) > .6) & (at(W["hd"]) * 1. > .8 + .8) & (np.abs(P[:, :2]).max(1) > HALF + 1.5) & contains_xy(g.area.union(g.town).buffer(-6), P[:, 0], P[:, 1]); ok &= ~((np.abs(P[:, 0] - 14050) < 170) & (np.abs(P[:, 1] + 425) < 235) & (g.at(H, P[:, 0], P[:, 1]) > -115)); ok &= at(steep) < STEEP; P = P[ok]; dn = at(dens, P)   # none on the bare rock of Shahr-e Zuhak, none on a wall of earth: there the height map takes a shadow for a crown
    old = np.fromfile(town.d / "trees.bin", "<f4").reshape(-1, 6); old = old[np.abs(old[:, [0, 2]]).max(1) > HALF - 12][:, [0, 2]].astype(float); Q = np.vstack([np.c_[old, np.full(len(old), 99.)], P]); d = np.r_[np.zeros(len(old)), np.where(P[:, 2] > 5, DIST, DIST * .92) * (1 + .22 * np.clip(dn / .8, 0, 1))]
    o = np.lexsort((chance(Q[:, 0], Q[:, 1], 9), -Q[:, 2])); keep = thin(Q[:, 0], Q[:, 1], d, o, g.x0, g.z0, g.w // 3 + 2, g.h // 3 + 2, len(old))[len(old):]; P, dn = P[keep], dn[keep]
    rng = np.random.default_rng(21); patch = blur(rng.standard_normal((g.h // 8 + 2, g.w // 8 + 2)), 1.3); from scipy.ndimage import map_coordinates
    pt = map_coordinates(patch, [(P[:, 1] - g.z0) / 16, (P[:, 0] - g.x0) / 16], order=1, mode="nearest") * 6; h, wet, orch = P[:, 2], at(W["rv"], P), at(W["orch"], P, 0) > .5; yard = at(blur((W["hd"] < 1).astype(F32), 5), P)
    k = np.zeros(len(P)); k[(h < 11) & (wet < 9) & (pt > -.3)] = 1; k[(h < 9) & (dn < .12) & (pt > .5)] = 1; k[(h < 6) & (dn > .1) & (dn < .45) & orch & (wet > 12) & (pt > -.2)] = 2; k[(h < 4.5) & (yard > .1) & (pt > 0)] = 2
    t = h * 1.12 + .6; sc = np.where(k == 0, np.clip(t / 15.3, .42, 1.45), np.where(k == 1, np.clip(t / 7.4, .5, 1.5), np.clip(t / 4.4, .6, 1.35))); say("trees", len(P), "poplar %d willow %d fruit %d" % tuple((k == a).sum() for a in range(3))); 
    free = lambda p: (at(W["rd"], p) > 2) & (at(W["rv"], p) > 1.6) & (at(W["hd"], p) > 1.2) & (np.abs(p).max(1) > HALF + 1.5) & contains_xy(g.area.union(g.town).buffer(-6), p[:, 0], p[:, 1]); q = low(P[:, :2], k, free); say("low growth", len(q))
    return np.vstack([np.c_[P[:, :2], k, sc, chance(P[:, 0], P[:, 1], 11), t], np.c_[q[:, :2], np.full(len(q), 3), q[:, 2], chance(q[:, 0], q[:, 1], 11), np.full(len(q), 2.)]])

def low(P: np.ndarray, k: np.ndarray, free: Callable[[np.ndarray], np.ndarray]) -> np.ndarray:
    """young stems and suckers under and along the stands, by the rules of undergrowth() in src/world/trees.ts; rows x, z, scale. No new wood, only what grows round the mapped trees"""
    T_ = cKDTree(P); src = np.flatnonzero((k < 2) & (T_.query_ball_point(P, 8, return_length=True, workers=4) > 4)); out = []
    for q, share in ((0, .85), (1, .3)):
        p = P[src]; c = lambda j: chance(p[:, 0], p[:, 1], 40 + j + 10 * q); m = c(0) < share; a, d = c(1) * 2 * np.pi, 1.3 + c(2) * 2.1; out.append(np.c_[p + np.c_[np.cos(a), np.sin(a)] * d[:, None], .62 + c(3) * .7][m])
    q = np.concatenate(out); q = q[free(q[:, :2])]; cell = np.floor(q[:, :2] / 2.8).astype(np.int64); return q[np.unique(cell[:, 0] * 100000 + cell[:, 1], return_index=True)[1]]

def rows(t: np.ndarray) -> np.ndarray:
    """order of the trees of one tile: trees.ts draws a poplar by its row number, so rows that give a young one (7 m) get the lowest poplars"""
    n = len(t)
    if not n: return t
    r = np.sin(np.arange(n) * 127.1 + 7 * 311.7) * 43758.5453; r -= np.floor(r); o = np.argsort(chance(t[:, 0], t[:, 1], 13), kind="stable"); t = t[o].copy(); pop = np.flatnonzero(t[:, 2] == 0); pop = pop[np.argsort(t[pop, 5], kind="stable")]; young = np.flatnonzero(r >= .9); m = min(len(young), int((t[pop, 5] < 8.4).sum())); low = pop[:m]
    t[low, 3] = np.clip(t[low, 5] / 7.2, .5, 1.25); slot = np.full(n, -1); slot[young[:m]] = low; rest = np.setdiff1d(np.arange(n), low); slot[slot < 0] = rest; return t[slot]
