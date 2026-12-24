# The ground of the valleys before any road or river: Copernicus GLO-30, sharpened with the relief read from two Sentinel-2 pictures, bluffs and gullies.
# The floor and the bluffs are made as in height3.py; the hills get real gullies, and the red rock its walls. On the big grid of valley_lib.py.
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

TOE = .16, 1.15, 14.                          # floor(): steepest green ground, steepest foot of a hill, deepest change m
STEPS, A0, KF, WIDE, SC = 6, 500., .15, 14., (.9, 1.35)   # gullies(): rounds of water, m2 of slope that make a gully, how hard it cuts, widest shape kept (4 m cells), steepest sides
R0, R1, R2 = .3, .8, 2.                       # rough start, m, at three sizes
CAVES = [(-2777., -91.), (-3808., 299.)]      # the cave monasteries of the Foladi valley (SITES in src/world/valley/caves.ts): dug into steep banks, which the 30 m heights smear
BED, LEDGE, FLAT = 42., .34, .66              # crags(): height of one bed of rock, part of it that lies in the ledge, part of the slope the ledge takes
def slope(a: np.ndarray, s: float, c: float = C) -> np.ndarray:
    q = blur(a, s) if s else a; gz, gx = np.gradient(q, c); return np.hypot(gx, gz, out=gz)
def grow(a: np.ndarray, k: int, g: Grid, order: int = 1) -> np.ndarray:
    """an array with one value every k cells, back on the full grid"""
    return stretch(a, np.arange(g.h) / k, np.arange(g.w) / k, order)

@njit(cache=False)
def downhill(f, px, pz, m, order, to, dist):
    n = f.size // m
    for o in order:
        i, j = o // m, o % m; to[o] = -1; best = 0.
        if i < 1 or j < 1 or i >= n - 1 or j >= m - 1: continue
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if not di and not dj: continue
                w = o + di * m + dj; d = math.sqrt((px[w] - px[o])**2 + (pz[w] - pz[o])**2); s = (f[o] - f[w]) / d
                if s > best: best = s; to[o] = w; dist[o] = d
@njit(cache=False)
def dig(f, px, pz, m, order, to, dist, k, steep, area, cell, a0, kf):
    """one long step of water cutting into the slopes, solved from the foot upwards; then no side of a gully is steeper than `steep`"""
    area[:] = cell * cell
    for o in order:
        if to[o] >= 0: area[to[o]] += area[o]
    for q in range(order.size - 1, -1, -1):
        o = order[q]; r = to[o]
        if r < 0 or k[o] <= 0: continue
        a = area[o] - a0
        if a > 0 and f[r] < f[o]: c = kf * k[o] * a**.45 / dist[o]; f[o] = (f[o] + c * f[r]) / (1 + c)
        top = f[o]
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if di or dj: w = o + di * m + dj; top = min(top, f[w] + steep[o] * math.sqrt((px[w] - px[o])**2 + (pz[w] - pz[o])**2))
        f[o] += (top - f[o]) * k[o]
@njit(cache=False)
def rest(f, m, order, lim, cell):
    """lowers every point until it is no steeper than lim above its lowest neighbours, from the bottom upwards"""
    n = f.size // m
    for q in range(order.size - 1, -1, -1):
        o = order[q]; i, j = o // m, o % m
        if i < 1 or j < 1 or i >= n - 1 or j >= m - 1: continue
        top = f[o]
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if di or dj: top = min(top, f[o + di * m + dj] + lim[o] * cell * (1.41421356 if di and dj else 1.))
        f[o] = top
def floor(H: np.ndarray, green: np.ndarray, bare: np.ndarray, g: Grid) -> np.ndarray:
    """fields and groves lie on the flat floor right up to the foot of the hills: the 30 m radar heights smear that edge, the pictures show it. Lowers green ground that climbs, the bare slope above it gets steeper. Wooded banks between two terraces, away from the hills, stay"""
    b = blur(H[::2, ::2], 1); hill = blur((blur(bare[::2, ::2], 6) > .6).astype(F32), 14); w = ss((blur(green[::2, ::2], 1.5) - .3) / .25) * ss((hill - .06) / .14); live = np.flatnonzero(g.near(300)[::2, ::2]); f = b.astype(np.float64).ravel(); lim = np.exp(np.log(np.maximum(TOE[1], slope(b, 1, 4.) * 1.15)) * (1 - w) + np.log(TOE[0]) * w).ravel().astype(np.float64)
    for _ in range(3): rest(f, b.shape[1], live[np.argsort(-f[live], kind="stable")], lim, 4.)
    d = f.reshape(b.shape).astype(F32) - b; d = blur(-TOE[2] * np.tanh(-d / TOE[2]), .8); say("floor lowered under green ground, m", np.percentile(-d[(w > .5) & (d < -.3)], [5, 50, 95]).round(1), "share", (d < -1).mean().round(3)); return grow(d, 2, g, 3)
def crags(H: np.ndarray, bare: np.ndarray, hard: np.ndarray, g: Grid) -> np.ndarray:
    """the red rock south of the river stands in walls with ledges between them; height moves by a few metres only"""
    b = blur(H[::2, ::2], 2); rng = np.random.default_rng(35); N = lambda s: (lambda a: a / a.std())(blur(rng.standard_normal(b.shape), s)); sl = slope(b, 4, 4.)
    k = blur(bare * hard, 4)[::2, ::2] * ss((sl - .32) / .25) * ss(.75 + N(28) * .5); step = lambda t, le, fl: (lambda f: le * np.clip(f / fl, 0, 1) + (1 - le) * np.clip((f - fl) / (1 - fl), 0, 1) - f)(t - np.floor(t)); d = step(b / BED + N(40) * .9 + N(10) * .16, LEDGE, FLAT) * BED * k
    at = ss((160 - np.min([np.hypot(g.xs[None, ::2] - x, g.zs[::2, None] - z) for x, z in CAVES], 0)) / 70) * ss((sl - .1) / .12) * np.clip(blur(bare, 4)[::2, ::2] * 1.5, 0, 1); d = d * (1 - at) + step(b / 26 + N(30) * .35 + N(8) * .06, .12, .7) * 26 * at; say('banks at the caves, steepest', slope(b + d.astype(F32), 0, 4.)[at > .5].max(initial=0).round(2))
    say("crags, std", d[k > .5].std().round(2) if (k > .5).any() else 0, "largest", np.abs(d).max().round(1)); return grow(d.astype(F32), 2, g, 3)
def gullies(H: np.ndarray, bare: np.ndarray, hard: np.ndarray, g: Grid) -> np.ndarray:
    """gullies from the crest to the foot of the bare hills, with sharp ribs between them; only what is finer than about 60 m is added, the hills keep their measured height.
    The points of the 4 m grid are pushed aside by chance, otherwise the water would run along rows and columns"""
    b = H[::2, ::2]; k = ss(blur(bare, 3)[::2, ::2] * 1.4); live = np.flatnonzero(g.near(300)[::2, ::2].ravel() & (blur((k > .01).astype(F32), 3) > 0).ravel()); n, m = b.shape; rng = np.random.default_rng(34); N = lambda s: (lambda a: a / a.std())(blur(rng.standard_normal(b.shape), s))
    jz, jx = (rng.uniform(-.42, .42, b.shape) for _ in range(2)); R, Q = np.mgrid[0:n, 0:m]; at = lambda a: map_coordinates(a, (R + jz, Q + jx), order=1, mode="nearest"); px, pz = ((Q + jx) * 4.).ravel(), ((R + jz) * 4.).ravel(); start = at(b + (N(2) * R0 + N(5) * R1 + N(12) * R2) * k).astype(np.float64).ravel()
    f = start.copy(); steep = np.maximum((SC[0] + (SC[1] - SC[0]) * ss(.5 + N(14) * .3)) * (1 + .9 * hard[::2, ::2]), slope(b, 1, 4.) * 1.1).ravel().astype(np.float64); kk = k.ravel().astype(np.float64)
    to = np.full(f.size, -1, np.int64); dist = np.full(f.size, 4.); area = np.empty(f.size)
    for _ in range(STEPS): quiet(); order = live[np.argsort(-f[live], kind="stable")]; downhill(f, px, pz, m, order, to, dist); dig(f, px, pz, m, order, to, dist, kk, steep, area, 4., A0, KF)
    d = blur((f - at(b).ravel()).reshape(b.shape).astype(F32), .7); d -= blur(d * k, WIDE) / np.maximum(blur(k, WIDE), .05); d = np.where(d < 0, -14 * np.tanh(-d / 14), 6 * np.tanh(d / 6)).astype(F32) * k
    say("gullies, std on the hills", d[k > .5].std().round(2), "p1 p5 p95 p99", np.percentile(d[k > .5], [1, 5, 95, 99]).round(1)); return grow(d, 2, g, 3)

# calm: 0 beside roads, rivers, houses and at places whose ground must stay as measured, 1 where the hills may be carved
def ground(raw: Path, work: Path, g: Grid, urban: np.ndarray, calm: np.ndarray) -> dict[str, np.ndarray]:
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
    # the two suns differ only from north to south, so the pictures tell nothing of ribs that run north to south: their relief counts where water runs east or west
    gz, gx = np.gradient(blur(HS.astype(F32), 6), 10.); along = ss((np.abs(gx) / np.maximum(np.hypot(gx, gz), 1e-3) - .35) / .4).astype(F32)
    H += up(blur(det.astype(F32), .7) * along) * bare * .7; say("relief, agreement with the radar", round(float(cc), 2), "gain", round(float(gain), 2), "size m", np.std(det[m]).round(2))
    gn = s2("2020-07-05", "green"); hard = up(blur((ss((red / np.maximum(gn, 1) - 1.27) / .12) * (nir < red * 1.4)).astype(F32), 2), 1); say("red rock", (hard > .5).mean().round(3))
    H += floor(H, green, bare, g)
    b2 = bare * calm; H += crags(H, b2, hard, g); H += gullies(H, b2, hard, g); del b2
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
