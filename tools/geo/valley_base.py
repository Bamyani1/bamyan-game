# The ground of the valleys before any road or river: Copernicus GLO-30, sharpened with the relief read from two Sentinel-2 pictures, bluffs and gullies.
# Same steps and numbers as height3.py, on the big grid of valley_lib.py.
import json, math
from pathlib import Path
import numpy as np, rasterio
from numba import njit
from rasterio.warp import transform
from scipy.ndimage import map_coordinates, maximum_filter, median_filter, minimum_filter
from valley_lib import C, F32, FHI, FH, FLO, FR, HALF, LAT0, LON0, MX, MZ, T, Y0, Grid, blur, curve, quiet, say, ss, stretch

class Copernicus:
    def __init__(self, d: Path) -> None:
        with rasterio.open(d / "N34E067.tif") as a, rasterio.open(d / "N34_00_E068.tif") as b:
            t, u = a.transform, b.transform; assert abs(t.a - u.a) < 1e-9 and abs(t.f - u.f) < 1e-9 and abs(t.c + a.width * t.a - u.c) < 1e-6
            self.a, self.t = np.concatenate([a.read(1), b.read(1)[:, :400]], 1).astype(np.float64), t
    def rc(self, x: np.ndarray, z: np.ndarray) -> tuple[np.ndarray, np.ndarray]: t = self.t; return ((LAT0 - z / MZ) - t.f) / t.e - .5, ((LON0 + x / MX) - t.c) / t.a - .5
    def grid(self, xs: np.ndarray, zs: np.ndarray, order: int = 3) -> np.ndarray:
        """heights above 2490 m on rows zs and columns xs, lowered by the curve of the earth"""
        r, c = self.rc(xs, zs); r0, c0 = int(r.min()) - 20, int(c.min()) - 20; w = self.a[r0:int(r.max()) + 20, c0:int(c.max()) + 20]
        h = stretch(w - Y0, r - r0, c - c0, order)
        for s in range(0, len(zs), 256): h[s:s + 256] -= curve(xs[None], zs[s:s + 256, None]).astype(F32)
        return h

class Sentinel:
    """10 m bands of one day, read on local rows and columns"""
    def __init__(self, d: Path) -> None: self.d = d; self.m = json.loads((d / "meta.json").read_text()); self.days = self.m["days"]
    def where(self, xs: np.ndarray, zs: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """row and column in the pictures; the map projection is worked out every 200 m and read in between"""
        a, b = np.arange(xs[0] - 200, xs[-1] + 401, 200.), np.arange(zs[0] - 200, zs[-1] + 401, 200.); A, B = np.meshgrid(a, b)
        e, n = (np.array(v).reshape(A.shape) for v in transform("EPSG:4326", "EPSG:32642", (LON0 + A / MX).ravel().tolist(), (LAT0 - B / MZ).ravel().tolist())); w = self.m["bounds"]
        r, c = (zs - b[0]) / 200, (xs - a[0]) / 200; return stretch((w[3] - n) / 10 - .5, r, c), stretch((e - w[0]) / 10 - .5, r, c)
    def band(self, day: str, b: str) -> np.ndarray: return np.load(self.d / f"{day}_{b}.npy", mmap_mode="r").astype(F32)
    def read(self, a: np.ndarray, rc: tuple[np.ndarray, np.ndarray], order: int = 1) -> np.ndarray: return map_coordinates(a, rc, order=order, mode="nearest", output=F32)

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

def slope(a: np.ndarray, s: float, c: float = C) -> np.ndarray:
    q = blur(a, s) if s else a; gz, gx = np.gradient(q, c); return np.hypot(gx, gz, out=gz)
def grow(a: np.ndarray, k: int, g: Grid, order: int = 1) -> np.ndarray:
    """an array with one value every k cells, back on the full grid"""
    return stretch(a, np.arange(g.h) / k, np.arange(g.w) / k, order)

def ground(raw: Path, work: Path, g: Grid, urban: np.ndarray) -> dict[str, np.ndarray]:
    cop = Copernicus(raw / "cop"); H = cop.grid(g.xs, g.zs); say("Copernicus", H.min().round(1), H.max().round(1)); S = Sentinel(work / "s2")
    xs, zs = np.arange(g.xs[0], g.xs[-1] + 9, 10.), np.arange(g.zs[0], g.zs[-1] + 9, 10.); rc = S.where(xs, zs); s2 = lambda d, b: S.read(S.band(d, b), rc); up = lambda a, o=3: stretch(a, (g.zs - zs[0]) / 10, (g.xs - xs[0]) / 10, o)
    jul = sum(s2("2020-07-05", b) for b in ("blue", "green", "red")); nov = sum(s2(d, b) for d in ("2020-11-02", "2020-11-07") for b in ("blue", "green", "red")) / 2; red, nir = s2("2020-07-05", "red"), s2("2020-07-05", "nir")
    green = np.clip(up(ss(((nir - red) / np.maximum(nir + red, 1) - .16) / .14)), 0, 1); say("pictures")
    # the flat floor: take trees and roofs off, keep the plateau edges
    c4 = median_filter(H[::8, ::8], 17); Hm = grow(blur(c4, 1.2), 8, g, 3); flat = 1 - ss((slope(H, 6) - .10) / .10)
    lump = (1 - ss((slope(Hm, 8) - .055) / .035)) * ss(H - Hm - .3) * np.clip(green + .25, 0, 1); lump = np.clip(blur(lump, 5) * 1.8, 0, 1)
    H = H * (1 - lump) + Hm * lump; k = flat * ss((3.5 - np.abs(Hm - H)) / 2); H = H * (1 - k) + Hm * k; H = (H * (1 - flat) + blur(H, 5) * flat).astype(F32); del Hm, lump, k, flat; say("floor cleaned")
    # bluffs
    town = ss((urban - .1) / .3); h2 = H[::2, ::2]; mx, mn = (grow(blur(f(h2, 19), 5), 2, g) for f in (maximum_filter, minimum_filter)); rel = mx - mn
    top = ss(blur(((slope(H, 4) < .07) & (H > mx - 5) & (rel > 9)).astype(F32), 11) * 7); bluff = (top * ss((rel - 9) / 6) * (1 - ss((rel - 48) / 15)) * (1 - town * .8)).astype(F32); f = np.clip((H - mn) / np.maximum(rel, 1), 0, 1); H += (ss((f - .56) / .60 + .5) - f) * rel * bluff * .7
    say("bluffs", (bluff > .5).mean().round(4)); del mx, mn, rel, top, f
    # relief between 20 and 90 m on the bare hills
    bare = (np.maximum(1 - green, bluff * .8) * ss((slope(H, 5) - .10) / .12) * (1 - town)).astype(F32); HS = cop.grid(xs, zs).astype(np.float64); hp = lambda a: a - blur(a, 5)
    sun = lambda el, az: np.array([math.sin(math.radians(az)), -math.cos(math.radians(az))]) / math.tan(math.radians(el)); u = sun(37.9, 163.4) - sun(69.7, 121.2)
    r = hp(np.log(np.maximum(nov, 1) / np.maximum(jul, 1))); gz, gx = np.gradient(HS, 10.); p = hp(-(gx * u[0] + gz * u[1])); m = (np.hypot(gx, gz) > .15) & (nir < red * 1.4); gain = (r[m] * p[m]).sum() / (p[m]**2).sum(); cc = np.corrcoef(r[m], p[m])[0, 1]
    r = np.clip(r, *np.percentile(r[m], [1, 99])) * m; kx, kz = np.meshgrid(np.fft.fftfreq(len(xs), 10.) * 2 * np.pi, np.fft.fftfreq(len(zs), 10.) * 2 * np.pi); D = -1j * (kx * u[0] + kz * u[1]); K = np.hypot(kx, kz)
    band = 1 - np.exp(-(K / (2 * np.pi / 75))**4); det = np.clip(np.real(np.fft.ifft2(np.fft.fft2(r / max(gain, .25)) * np.conj(D) / (np.abs(D)**2 + (.35 * K)**2 + .02**2) * band)), -5, 5)
    H += up(det) * bare * .8; say("relief, agreement with the radar", round(float(cc), 2), "gain", round(float(gain), 2), "size m", np.std(det[m]).round(2))
    # gullies on a 4 m grid
    h4 = H[::2, ::2].astype(np.float64); k4 = blur(bare, 3)[::2, ::2]; rng = np.random.default_rng(34); b4 = h4.copy(); h4 += (blur(rng.standard_normal(h4.shape), 1.2) * 1.6 + blur(rng.standard_normal(h4.shape), 4) * 5) * k4
    n1 = g.near(300, g.first)[::2, ::2]; seed(5)
    for part in (n1, g.near(300)[::2, ::2] & ~n1):
        live = np.flatnonzero(part)
        for _ in range(26 if len(live) else 0): quiet(); h4 = erode(h4, k4, live, 1, .016, .24, 4.)
    dd = (h4 - b4).astype(F32); dd -= blur(dd, 7); dd = np.clip(dd, -3.5, 2.5)
    H += grow(dd, 2, g, 3) * ss(bare * 1.5); say("gullies, std on the hills", dd[k4 > .5].std().round(2), "deepest", dd.min().round(1))
    return dict(H=H.astype(F32), green=green.astype(np.float16), bare=bare.astype(np.float16))

@njit(cache=False)
def viewshed(f, seen, far, vx, vz, vy, half, cell, rays, slack):
    """marks in seen what the points see over the heights f; far: smallest distance from which each cell was seen"""
    n = f.shape[0]
    for v in range(len(vx)):
        for a in range(rays):
            s, c = np.sin(a * 2 * np.pi / rays), -np.cos(a * 2 * np.pi / rays); best = -9.; d = 60.
            while True:
                x = vx[v] + s * d; z = vz[v] + c * d; i = int((x + half) / cell + .5); j = int((z + half) / cell + .5)
                if i < 1 or j < 1 or i >= n - 1 or j >= n - 1: break
                e = (f[j, i] - vy[v]) / d
                if e > best - slack: seen[j, i] = 1; far[j, i] = min(far[j, i], d)
                if e > best: best = e
                d += max(30., d * .0032)

def heights_far(q: np.ndarray) -> np.ndarray: return FLO + (FHI - FLO) / 65535 * (q.reshape(FR, FR) & 0xFFFE).astype(np.float64)
def mark_far(old: np.ndarray, eyes: np.ndarray, tiles: list[tuple[int, int]]) -> np.ndarray:
    """far_height.bin with the ground marked that can be seen from the points eyes (x, z, y), and all of it within 900 m of a tile or the town; marks are only added"""
    q = old.reshape(FR, FR); c = 2 * FH / (FR - 1); seen = np.zeros((FR, FR), np.uint8); v = np.arange(FR) * c - FH
    viewshed(heights_far(q), seen, np.full((FR, FR), 1e9), *eyes.T, FH, c, 2000, .0005)
    for i, k in [*tiles, *((i, k) for i in range(4) for k in range(4))]:
        dx, dz = (np.maximum(np.maximum(-HALF + T * n - v, v - (-HALF + T * n + T)), 0) for n in (i, k)); seen |= (np.hypot(dx[None], dz[:, None]) <= 900 + c).astype(np.uint8)
    return (q | seen.astype("<u2")).astype("<u2")
def far_cells(q: np.ndarray, lines: np.ndarray) -> np.ndarray:
    """cells between the lines of the far mesh that the game draws: the opposite of farHidden in world.ts"""
    s = np.pad((q.reshape(FR, FR) & 1).astype(np.int64).cumsum(0).cumsum(1), ((1, 0), (1, 0))); c = 2 * FH / (FR - 1); a, b = lines[:-1], lines[1:]; m, h = (a + b) / 2, (b - a) / 2; lo, hi = np.maximum(0, np.floor((m - h + FH) / c).astype(int) - 1), np.minimum(FR - 1, np.ceil((m + h + FH) / c).astype(int) + 1) + 1
    return s[hi[:, None], hi] - s[lo[:, None], hi] - s[hi[:, None], lo] + s[lo[:, None], lo] > 0
def far_triangles(q: np.ndarray, tiles: list[tuple[int, int]], lines: np.ndarray) -> int:
    """triangles that farMesh in terrain.ts makes of the far ground (without the ring around the town)"""
    see = far_cells(q, lines); a, b = lines[:-1], lines[1:]; m = (a + b) / 2; ins = (a >= -HALF) & (a < HALF); edge = (a == HALF) | (b == -HALF); t = np.floor((m + HALF) / T).astype(int); own = np.zeros(see.shape, bool)
    for i, k in tiles: own |= (t[:, None] == k) & (t == i)
    return 2 * int((see & ~own & ~(ins[:, None] & ins) & ~(ins & edge[:, None]) & ~(ins[:, None] & edge)).sum())
