# Fields, crops, wet and built-up ground and the summer colour of the valleys from Sentinel-2, with the plots of the town going on over its edge.
# Same rules and numbers as cover3.py and findPlots in terrain.ts.
import math, warnings
from collections.abc import Callable
from pathlib import Path
import numpy as np, rasterio
from numba import njit
from PIL import Image
from scipy.ndimage import distance_transform_edt, label, find_objects, maximum_filter, minimum_filter
from cover3 import GAIN, PERIODS, SAT
from plots4 import cut_plots
from valley_base import Sentinel
from valley_ground import dense, rims, spread
from valley_houses import raster
from valley_lib import C, F32, HALF, LAT0, LON0, MX, MZ, T, Grid, Keep, Town, blur, each, quiet, say, ss, stretch, strips, tilt

BAND = 260.0          # this much of the town is worked out again, so that plots and colours run over the edge
SKIP = {"2020-08-19", "2020-05-06"}


# ---- plots of the town: findPlots of terrain.ts
@njit(cache=False)
def flood(A, B0, B1, B2, limit):
    n, m = A.shape; N = n * m; a = A.ravel(); b0 = B0.ravel(); b1 = B1.ravel(); b2 = B2.ravel(); ids = np.zeros(N, np.int32); q = np.zeros(N, np.int32); tail = 0; S = []; me = 0; D = (-1, 1, -m, m)
    for s in range(N):
        if ids[s] or a[s] < 90 or b1[s] < 45 or me > limit: continue
        c = b0[s]; me += 1; frm = tail; head = tail; ids[s] = me; q[tail] = s; tail += 1; X = Z = XX = XZ = ZZ = town = 0.
        while head < tail:
            o = q[head]; head += 1; x = o % m; z = o // m; X += x; Z += z; XX += x * x; XZ += x * z; ZZ += z * z; town += b2[o]
            if x and x < m - 1 and z and z < n - 1:
                for d in D:
                    t = o + d
                    if not ids[t] and a[t] >= 90 and b1[t] >= 45 and b0[t] == c: ids[t] = me; q[tail] = t; tail += 1
        S.append((float(c), float(tail - frm), X, Z, XX, XZ, ZZ, town))
    head = 0
    while head < tail:                               # grow the plots over their banks
        o = q[head]; head += 1; x = o % m; z = o // m
        if not x or x == m - 1 or not z or z == n - 1: continue
        for d in D:
            t = o + d
            if not ids[t] and a[t] > 12: ids[t] = ids[o]; q[tail] = t; tail += 1
    return ids.reshape(n, m), S

def _hash(a: float) -> float: s = math.sin(a * 12.9898 + 4.1) * 43758.5453; return s - math.floor(s)
def _round(v: float) -> int: return math.floor(v + .5)
def plot_look(S: list[tuple], ox: float, oz: float) -> np.ndarray:
    """kind, direction and random number of every plot; ox, oz: cell numbers of the array's corner in the grid of the town"""
    out = np.zeros((len(S) + 1, 3), np.uint8)
    for i, (c, m, X, Z, XX, XZ, ZZ, town) in enumerate(S, 1):
        x, z = X / m, Z / m; area = m * 4; a, b, d = XX / m - x * x, XZ / m - x * z, ZZ / m - z * z; th = .5 * math.atan2(2 * b, a - d); th += math.pi if th < 0 else 0; r = _hash(x + ox + (z + oz) * 1.7); k0 = _round(c / 40); near = town / m > 60; k = k0
        if k0 == 1: k = 7 if area < 1500 and (r < .16 or near and r < .4) else 9 if area < 900 and r > .97 else k0
        elif k0 == 2: k = 8 if r < .36 else k0
        elif k0 == 3: k = 6 if r < .45 else k0
        elif k0 == 4: k = 10 if r < .34 else k0
        out[i] = k, _round(th / math.pi * 255) % 255, math.floor(_hash(r * 91.7 + 3) * 255)
    return out
def town_plots(town: Town) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """plot number of every cell, look of every plot, and the three pictures of kind, direction and random number"""
    A, B = town.A, town.B; ids, S = flood(A[..., 0], B[..., 0], B[..., 1], B[..., 2], 65000); look = plot_look(list(S), 0, 0); P = look[ids]; P[..., 0] = np.where(ids > 0, P[..., 0], np.floor(B[..., 0] / 40 + .5)); return ids, look, P

# ---- the Sentinel-2 seasons
def _median(q: list[np.ndarray]) -> np.ndarray:
    """middle value of the clear pictures, nan where there is none"""
    with warnings.catch_warnings(): warnings.simplefilter("ignore", RuntimeWarning); return np.nanmedian(np.stack(q), 0).astype(F32)
def season(work: Path, g: Grid, town_c: np.ndarray, town_xz: np.ndarray) -> tuple[list[int], list[np.ndarray], np.ndarray, tuple]:
    """numbers of the periods (0-9 in 2019, 10-19 in 2020), greenness for each, July colour, all on the 10 m grid, and where the 2 m cells lie in it. town_c: July colour the town was made with"""
    S = Sentinel(work / "s2"); bad = lambda d: np.isin(S.band(d, "scl"), [3, 8, 9, 10]) | (S.band(d, "red") <= 0); F, no = [], []
    for y in ("2019", "2020"):
        for j, (a, b) in enumerate(PERIODS):
            days = [d for d in S.days if d[:4] == y and a <= d[5:] <= b and d not in SKIP]
            if not days: continue
            q = []
            for d in days: r, n = S.band(d, "red"), S.band(d, "nir"); v = (n - r) / np.maximum(n + r, 1); v[bad(d)] = np.nan; q.append(v)
            F.append(_median(q)); no.append(j + (10 if y == "2020" else 0))
    alone = {n: F[no.index(n)] for n in no}
    for n, v in zip(no, F):                          # a cell without a clear picture takes the periods beside it
        m = ~np.isfinite(v)
        if m.any(): o = [alone[x] for x in (n - 1, n + 1) if x in alone]; v[m] = np.nan_to_num(_median([q[m] for q in o]))
    lp = S.where(np.unique(town_xz[:, 0]), np.unique(town_xz[:, 1])); C_ = []
    for k, b in enumerate(("red", "green", "blue")):
        q = []
        for d in ("2020-07-05", "2020-07-25", "2020-07-30"): a = S.band(d, b); f = float(np.median(town_c[k] / np.maximum(S.read(a, lp), 1))); q.append(np.where(bad(d), np.nan, a * f)); say("July", d, b, "x", round(f, 3))
        C_.append(_median(q))
    return no, F, np.nan_to_num(np.stack(C_), nan=2000), S.where(g.xs, g.zs)

# ---- canopy heights
class Canopy:
    def __init__(self, f: Path) -> None: self.f = f
    def read(self, x0: float, z0: float, x1: float, z1: float, step: float = 1.) -> np.ndarray:
        """metres above the ground, rows z0..z1 and columns x0..x1"""
        from scipy.ndimage import map_coordinates
        x, z = np.arange(x0, x1 + step / 2, step), np.arange(z0, z1 + step / 2, step)
        with rasterio.open(self.f) as s:
            t = s.transform; c = (np.radians(LON0 + x / MX) * 6378137 - t.c) / t.a - .5; r = (6378137 * np.arcsinh(np.tan(np.radians(LAT0 - z / MZ))) - t.f) / t.e - .5; r0, c0 = int(r.min()) - 3, int(c.min()) - 3
            a = s.read(1, window=((r0, int(r.max()) + 4), (c0, int(c.max()) + 4)), boundless=True, fill_value=0).astype(F32)
        return map_coordinates(a, np.meshgrid(r - r0, c - c0, indexing="ij"), order=1).astype(F32)

def crowns(g: Grid, can: Canopy) -> dict[str, np.ndarray]:
    """on the 2 m grid: share of low (1.8-6.5 m) and tall trees around, and where wood stands"""
    low, tall, mx = (np.zeros(g.shape, np.float16) for _ in range(3))
    for i, k in g.tiles:
        quiet(); x, z = -HALF + T * i - 64, -HALF + T * k - 64; a = can.read(x - 30, z - 30, x + 1152 + 31, z + 1152 + 31); s = g.tile(i, k); c = lambda q: q[30:-30:2, 30:-30:2][:577, :577]
        low[s], tall[s] = c(blur(((a > 1.8) & (a < 6.5)).astype(F32), 5)), c(blur((a > 6.5).astype(F32), 5)); m = np.maximum(np.maximum(a[:-1, :-1], a[1:, :-1]), np.maximum(a[:-1, 1:], a[1:, 1:])); mx[s] = m[30::2, 30::2][:577, :577]
    return dict(low=low, tall=tall, mx=mx)

# ---- distances
def chunks(n: int, step: int, rim: int) -> list[tuple[slice, slice, slice]]:
    return [(slice(max(0, a - rim), min(n, a + step + rim)), slice(min(a, rim), min(a, rim) + min(step, n - a)), slice(a, min(n, a + step))) for a in range(0, n, step)]
def edt_near(im: np.ndarray, rim: int = 40, step: int = 400) -> np.ndarray:
    """cells to the nearest one that is not 0, for every second row and column, in strips; right up to `rim` cells"""
    out = np.empty(((im.shape[0] + 1) // 2, (im.shape[1] + 1) // 2), F32)
    for a, b, c in chunks(im.shape[0], step, rim): q = im[a] == 0; out[c.start // 2:(c.stop + 1) // 2] = np.minimum(distance_transform_edt(q)[b][::2, ::2], rim) if not q.all() else rim
    return out
def line_distance(g: Grid, L: list[tuple[float, np.ndarray]], far: float, only: np.ndarray) -> np.ndarray:
    """metres to the edge of the nearest line, negative on it; 99 beyond far"""
    out = np.full(g.shape, 99., F32); by: dict[float, list[np.ndarray]] = {}
    for h, p in L: by.setdefault(h, []).append(dense(p, 1.)[0])
    for h in sorted(by): d, _ = g.reach(np.concatenate(by[h]), far + h, only, False); np.minimum(out, np.where(d < 8e3, d - h, 99), out=out)
    return out

# ---- plots
@njit(cache=False)
def watershed(q, mk, n0):
    """floods the marked regions over q (0-250, 255 = closed), low cells first"""
    n, m = q.shape; f = q.ravel(); lab = mk.copy().ravel(); N = n * m; nxt = np.full(N, -1, np.int32); head = np.full(256, -1, np.int64); tail = np.full(256, -1, np.int64)
    for o in range(N):
        if lab[o] > 0:
            v = f[o] if lab[o] > n0 else 0
            if head[v] < 0: head[v] = o
            else: nxt[tail[v]] = o
            tail[v] = o
    v = 0
    while v < 255:
        o = head[v]
        if o < 0: v += 1; continue
        head[v] = nxt[o]
        if head[v] < 0: tail[v] = -1
        x = o % m; z = o // m
        for d in (-1, 1, -m, m):
            if (d == -1 and x == 0) or (d == 1 and x == m - 1) or (d == -m and z == 0) or (d == m and z == n - 1): continue
            t = o + d
            if lab[t] or f[t] == 255: continue
            lab[t] = lab[o]; w = max(v, f[t]); nxt[t] = -1
            if head[w] < 0: head[w] = t
            else: nxt[tail[w]] = t
            tail[w] = t
    return lab.reshape(n, m)

def merge(lab: np.ndarray, S: np.ndarray, gr: np.ndarray, n0: int, small: int = 300, t: float = .055) -> np.ndarray:
    """joins neighbours that look the same all season, and tiny ones with their most alike neighbour; the plots 1..n0 of the town never join each other"""
    n = int(lab.max()) + 1; size = np.bincount(lab.ravel(), minlength=n).astype(float); root = list(range(n)); pa, pb, pg = [], [], []
    for a, b, h in ((lab[:, :-1], lab[:, 1:], gr[:, 1:]), (lab[:-1], lab[1:], gr[1:])): m = (a != b) & (a > 0) & (b > 0); pa.append(a[m]); pb.append(b[m]); pg.append(h[m])
    a, b, h = map(np.concatenate, (pa, pb, pg)); key = np.minimum(a, b).astype(np.int64) * n + np.maximum(a, b); u, ix = np.unique(key, return_inverse=True); bg = np.bincount(ix, h) / np.bincount(ix); a, b = u // n, u % n
    def find(i: int) -> int:
        while root[i] != i: root[i] = root[root[i]]; i = root[i]
        return i
    for _ in range(14):
        r = np.array([find(i) for i in range(n)]); ra, rb = r[a], r[b]; m = S / np.maximum(size, 1)[:, None]; d = np.sqrt(((m[ra] - m[rb])**2).mean(1)); tiny = np.minimum(size[ra], size[rb]) * 4 < small; cost = d + .25 * bg - .12 * tiny; go = np.flatnonzero((ra != rb) & ((cost < t) | tiny) & (cost <= .3) & ((size[ra] + size[rb]) * 4 <= 9000) & ~((ra <= n0) & (rb <= n0))); used = set(); joined = 0
        for i in go[np.argsort(cost[go], kind="stable")]:
            p, q = int(ra[i]), int(rb[i]); p, q = (q, p) if q <= n0 else (p, q)
            if p in used or q in used or (size[p] + size[q]) * 4 > 9000: continue
            used.update((p, q)); root[q] = p; S[p] += S[q]; size[p] += size[q]; joined += 1
        if not joined: break
    r = np.array([find(i) for i in range(n)]); r[0] = 0; return r.astype(np.int32)[lab]

def split(lab: np.ndarray, g: Grid, n0: int) -> np.ndarray:
    """cuts regions too large for one plot across their long side, with slightly bent lines; cut and bend depend on the place only"""
    out = lab.copy(); nxt = int(lab.max()) + 1; rng = np.random.default_rng(3); sm = blur(rng.standard_normal((g.h // 4 + 2, g.w // 4 + 2)), 3.5); sm *= 3 / sm.std()
    for i, s in enumerate(find_objects(lab)):
        if s is None or i + 1 <= n0: continue
        m = lab[s] == i + 1; area = m.sum() * 4
        if area < 3600: continue
        r, c = np.nonzero(m); r += s[0].start; c += s[1].start; x, z = g.xs[c], g.zs[r]; o = np.array([x.mean(), z.mean()]); d = np.c_[x, z] - o; ax = np.linalg.eigh(d.T @ d)[1][:, 1]; w = sm[r // 4, c // 4] * .75 + sm[(r + 2) // 4, (c + 2) // 4] * .25; a, b = d @ ax + w, d @ [-ax[1], ax[0]] + w; L, W = np.ptp(np.percentile(a, [3, 97])), np.ptp(np.percentile(b, [3, 97]))
        R = np.random.default_rng([int(o[0]) + 100000, int(o[1]) + 100000]); na, nb = max(1, round(L / R.uniform(48, 68))), max(1, round(W / R.uniform(38, 52)))
        if na * nb < 2: continue
        ia = np.clip(((a - a.min()) / max(np.ptp(a), 1) * na).astype(int), 0, na - 1); ib = np.clip(((b - b.min()) / max(np.ptp(b), 1) * nb).astype(int), 0, nb - 1); k = ia * nb + ib; q = out[s]; q[m] = np.where(k == 0, i + 1, nxt + k); nxt += na * nb
    return out

def straighten(lab: np.ndarray, g: Grid, fixed: np.ndarray, near: int = 9) -> np.ndarray:
    """gives every cell to the plot it fits best, each plot seen as an even oblong"""
    from scipy.spatial import cKDTree
    i = np.flatnonzero(lab > 0); f = lab.ravel()[i]; n = int(lab.max()) + 1; x, z = g.xs[i % g.w], g.zs[i // g.w]; cnt = np.bincount(f, minlength=n); c = np.maximum(cnt, 1); mx, mz = np.bincount(f, x, n) / c, np.bincount(f, z, n) / c
    dx, dz = x - mx[f], z - mz[f]; a, b, d = np.bincount(f, dx * dx, n) / c + 3, np.bincount(f, dx * dz, n) / c, np.bincount(f, dz * dz, n) / c + 3; det = np.maximum(a * d - b * b, 1); ok = np.nonzero(cnt > 20)[0]; ok = ok[ok > 0]; kd = cKDTree(np.c_[mx[ok], mz[ok]]); out = f.copy(); todo = np.flatnonzero(~fixed.ravel()[i])
    for s in range(0, len(todo), 400000):
        t = todo[s:s + 400000]; j = ok[kd.query(np.c_[x[t], z[t]], k=near, workers=4)[1]]; u, v = x[t][:, None] - mx[j], z[t][:, None] - mz[j]; out[t] = j[np.arange(len(j)), ((d[j] * u * u - 2 * b[j] * u * v + a[j] * v * v) / det[j] + np.log(det[j])).argmin(1)]
    r = np.zeros_like(lab); r.ravel()[i] = out; return r

def recut(lab: np.ndarray, crop: np.ndarray, red: np.ndarray, own: np.ndarray, H: np.ndarray, g: Grid) -> tuple[np.ndarray, np.ndarray]:
    """the seasons tell which crop grows where; the borders become the nearly straight lines of real plots (cut_plots in plots4.py). own: cells that may be cut again.
    Worked out in squares of about 2 km with bent sides, so no straight line runs through the fields"""
    rng = np.random.default_rng(8); bend = lambda: stretch((lambda a: a / a.std() * 14)(blur(rng.standard_normal((g.h // 16 + 2, g.w // 16 + 2)), 3)), np.arange(g.h) / 16, np.arange(g.w) / 16)
    N = 1024; sq = np.clip((np.arange(g.h)[:, None] + bend()) // N, 0, g.h // N).astype(np.int32) * 64 + np.clip((np.arange(g.w)[None] + bend()) // N, 0, g.w // N).astype(np.int32); out = lab.copy(); reds = [red]; n = len(red); sq[~own] = -1; made = []
    for q, s in enumerate(find_objects(sq + 1)):
        if s is None: continue
        quiet(); me = sq[s] == q; a, b = me.shape; m = max(a, b) + 48
        if me.sum() < 60: continue
        pad = lambda v, fill: np.pad(v, ((24, m - a - 24), (24, m - b - 24)), constant_values=fill); l, k, t = cut_plots(pad(me, False), pad(lab[s] == 0, True), pad(crop[lab[s]], 0).astype(int), pad(red[lab[s]], 0).astype(int), pad(H[s], float(H[s].mean())), seed=5 + q); l = l[24:24 + a, 24:24 + b]; hit = me & (l > 0)
        o = out[s]; o[hit] = l[hit] + n - 1; reds.append(np.clip(k * 40 + np.clip(np.nan_to_num(t), -12, 12), 0, 255).round().astype(np.uint8)[1:]); n += len(k) - 1; made.append(np.bincount(l[hit])[1:])
    made = np.concatenate(made) * 4; say("straight plots", len(made), "m2 p10 p50 p90", np.percentile(made[made > 0], [10, 50, 90]).round()); return out, np.concatenate(reds)

class Soft:
    """wide blur, done on a small copy; f(rows) gives the picture, call it with rows to read the blurred one"""
    def __init__(self, f: Callable[[slice], np.ndarray], shape: tuple[int, int], s: float) -> None:
        k = self.k = max(1, int(s // 5)); h, w = self.shape = shape; nw = -(-w // k); q = []
        for r in strips(h, 256 // k * k or k): a = f(r); n = -(-len(a) // k); q.append(np.pad(a, ((0, n * k - len(a)), (0, nw * k - w)), mode="edge").reshape(n, k, nw, k).mean((1, 3)).astype(F32))
        self.a = blur(np.concatenate(q), s / k)
    def __call__(self, r: slice) -> np.ndarray: k = self.k; return stretch(self.a, (np.arange(r.start, r.stop) + .5) / k - .5, (np.arange(self.shape[1]) + .5) / k - .5)

def whole(green: np.ndarray, slope: np.ndarray) -> None:
    """takes away green that is no field: strips narrower than about 10 m on a slope, and crumbs of less than 200 m2. They would be all border, with water standing on the slope. On level ground a strip stays: a ditch with its trees"""
    a = green & (maximum_filter(blur(green.astype(F32), 2.2) > .75, 9) | (slope < .09)); ids, n = label(a); size = np.bincount(ids.ravel(), minlength=n + 1); size[0] = 0; a = size[ids] >= 50; del ids
    say("green that is no field, share of all green", round(float((green & ~a).sum() / max(1, green.sum())), 3)); green &= a

def cover(raw: Path, work: Path, g: Grid, town: Town, L: dict, G: dict, houses: list[dict], K: dict[str, np.ndarray], keep: Keep) -> dict:
    """field, road, wet, crop, edge, urban, kind, dir, rnd, colour, and what the trees need"""
    act = g.near(70); core, part = g.core_part(); H = G["H"]; inside = np.zeros(g.shape, bool); inside[core] = True; deep = np.zeros(g.shape, bool); deep[g.box(-HALF + BAND, -HALF + BAND, HALF - BAND, HALF - BAND)] = True; band = inside & ~deep & g.near(BAND); act |= band
    ids, look, TP = town_plots(town); assert TP[..., 0].max() <= 10; say("plots of the town", len(look) - 1)
    q = np.load(raw / "s2/season2m.npz")["C"][:, ::10, ::10].astype(F32); v = np.linspace(-HALF, HALF, 2049)[::10]; no, F, Cj, rc = season(work, g, q, np.c_[v, v]); rc = tuple(keep(n, a) for n, a in zip(("_r", "_c"), rc)); F = [keep(f"_f{j}", a) for j, a in enumerate(F)]; Cj = keep("_july", Cj)
    zone = maximum_filter(act.view(np.uint8), 33) > 0        # the tiles and what the filters below read around them
    up = lambda a, o=3, only=None: up_rows(a, rc, o, only)
    edge_town = lambda p: np.abs(p).max() > HALF - BAND - 20
    rl = [(r["w"] / 2, np.array(r["p"]).reshape(-1, 3)[:, ::2]) for r in L["roads"]] + [(r["w"] / 2, p) for r in town.J["roads"] if edge_town(p := np.array(r["p"]).reshape(-1, 3)[:, ::2])]; vl = [(r["w"] / 2, np.array(r["p"]).reshape(-1, 2)) for r in L["rivers"] + town.J["rivers"]]
    rd = keep("_rd", line_distance(g, rl, 14, act)); rv = keep("_rv", line_distance(g, vl, 14, act)); P = [np.array(b["p"]).reshape(-1, 2) for b in houses] + [np.array(b["p"]).reshape(-1, 2) for b in town.houses]
    im = raster(g, P, 2); hd = keep("_hd", edt_near(im)); pad = im[::2, ::2].astype(F32); del im; u8 = lambda k: np.clip(k * 255, 0, 255).astype(np.uint8); urban = each(lambda a: u8(np.clip(a * 3.2, 0, 1)), blur(pad, 5), kind=np.uint8); pad = pad > 0; say("lines and houses")
    wood = blur(K["mx"].astype(F32), .7) > 2.6; W = {n: v for n, v in zip(no, F)}; third = np.concatenate([np.sort(np.stack([np.maximum(W[p][r], W[p + 10][r]) if p in W else W[p + 10][r] for p in range(10)]), 0)[-3] for r in strips(len(F[0]))]); top = keep("_top", up(third, 3, zone)); del third, W
    Hb = blur(H, 2.5); slope = np.empty(g.shape, F32)
    for r in strips(g.h): slope[r] = np.hypot(*tilt(Hb, r, C))
    del Hb; can = (blur(top, 1) > .36) & act & (rd > .4) & (rv > .8) & ~pad & (slope < .385); del pad; whole(can, slope); slope = keep("_slope", slope)
    tid = np.zeros(g.shape, np.int32); tid[core] = ids[part]; tid[~band] = 0; land = can & ~wood; whole(land, slope); land = np.where(inside, tid > 0, land); gr = np.zeros(g.shape, F32)
    for f in F:
        quiet(); a = up(f, 3, zone)
        for r in strips(g.h): gz, gx = tilt(a, r); gr[r] += gz * gz + gx * gx
    del a
    gr = blur(np.sqrt(gr / len(F)) * 5, .8); ter = G["ter"]; st = np.zeros(g.shape, F32); st[1:] = ter[1:] != ter[:-1]; st[:, 1:] = np.maximum(st[:, 1:], ter[:, 1:] != ter[:, :-1]); gr += .035 * blur(st, .8); del st; say("change of greenness")
    n0 = len(look) - 1; q = each(lambda a, b: np.where(a, np.clip(b * 400, 0, 250), 255).astype(np.uint8), land, gr, kind=np.uint8); low = blur(gr, 1.2); mk, n = label((minimum_filter(low, 7) == low) & land & ~inside); mk[mk > 0] += n0; mk = np.where(inside, tid, mk); lab = watershed(q, mk, n0); lab = np.where(land, lab, 0); del low, mk, q; say("first regions", n)
    def sums(lab: np.ndarray) -> np.ndarray:
        n = int(lab.max()) + 1; i = np.flatnonzero(lab); f = lab.ravel()[i]; return np.stack([np.bincount(f, up_at(k, rc, i, 3), n) for k in F], 1)
    lab = merge(lab, sums(lab), gr, n0); say("joined"); lab = split(lab, g, n0); lab = np.where(inside, tid, straighten(lab, g, inside)); say("straight"); lab = np.where(land, lab, 0)
    u = np.flatnonzero(count(lab, int(lab.max()) + 1)); u = np.r_[np.arange(n0 + 1), u[u > n0]]; new = np.zeros(int(u[-1]) + 1, np.int32); new[u] = np.arange(len(u)); lab = new[lab]; n = len(u); size = count(lab, n); del gr; M_ = sums(lab); M_ = np.pad(M_, ((0, n - len(M_)), (0, 0))) / np.maximum(size, 1)[:, None]; col = {p: M_[:, j] for j, p in enumerate(no)}; say("plots", int((size[n0 + 1:] > 0).sum()), "median m2", np.median(size[n0 + 1:]) * 4)
    a, ju, c, d, e = col[11], np.maximum(col[12], col[13]), col[14], col[15], col[16]; hi = np.max([col[p] for p in range(11, 18)], 0); crop = np.full(n, 3, np.uint8); crop[(a < .5) & (d > .5) & (d > a + .2)] = 1; crop[(ju > .4) & (e < ju - .22) & (e < .55)] = 2; crop[hi < .36] = 4
    i = np.flatnonzero(lab); f = lab.ravel()[i]; mean = lambda k: np.bincount(f, k, n) / np.maximum(size, 1); crop[(mean(K["low"].ravel()[i].astype(F32)) > .16) & (mean(K["tall"].ravel()[i].astype(F32)) < .08) & (size * 4 > 500)] = 5; crop[0] = 5
    july = mean(up_at(Cj.mean(0), rc, i, 1)); del i, f; tone = np.zeros(n); own = np.arange(n) > n0
    for k in range(1, 6): j = np.nonzero((crop == k) & (size > 60) & own)[0]; tone[j] = np.clip((july[j] - np.median(july[j])) / max(july[j].std(), 1), -1.5, 1.5) * 8 if len(j) > 3 else 0
    red = np.round(crop * 40. + tone).astype(np.uint8); first = np.zeros(n0 + 1, np.uint8); o = ids > 0; first[ids[o]] = 0; o = (ids > 0) & (town.A[..., 0] >= 90) & (town.B[..., 1] >= 45); first[ids[o]] = town.B[..., 0][o]; red[1:n0 + 1] = first[1:]
    share = np.bincount(crop[lab[land & ~inside]], minlength=6) / max(1, (land & ~inside).sum()); say("share of plots: potato %.2f wheat %.2f clover %.2f fallow %.2f orchard %.2f" % tuple(share[1:]))
    lab, red = recut(lab, crop, red, land & ~inside & (lab > n0) & (crop[lab] != 5), H, g); n = len(red); cr = red[lab]; cr[can & wood & ~inside] = 200; allf = can | inside & (tid > 0)
    # metres to the plot edge
    edge = np.empty(g.shape, np.uint8)
    for a_, b_, c_ in chunks(g.h, 200, 24):
        full = np.where(allf[a_], np.where(wood[a_] & (inside[a_] | (lab[a_] == 0)), n + 5, lab[a_]), -1).astype(np.int32); up2 = np.repeat(np.repeat(full, 2, 0), 2, 1)[:-1, :-1]; bd = np.zeros(up2.shape, bool); bd[:, 1:] |= up2[:, 1:] != up2[:, :-1]; bd[1:] |= up2[1:] != up2[:-1]; edge[c_] = u8(np.clip(blur(np.minimum(distance_transform_edt(~bd), 40).astype(F32), 1.)[::2, ::2] - .45, 0, 6)[b_] / 6)
    del lab, wood, can, land, up2, bd, full; put = lambda f, *a: each(lambda *q: u8(f(*q)), *a, kind=np.uint8)
    field = each(lambda a, rd, rv, hd, slope: np.clip(a * 2 - .5, 0, 1) * (np.clip(rd / 1.8, 0, 1) * np.clip((rv - .5) / 3, 0, 1) * np.clip((hd - 1.2) / 1.5, 0, 1) * (1 - ss((slope - .33) / .07))), blur(allf.astype(F32), .8), rd, rv, hd, slope); say("field share", float((field > .5)[act & ~inside].mean()))
    out = dict(field=put(lambda a: a, field), road=put(lambda a: np.clip(1 - (a - .3) / 2.2, 0, 1), rd), wet=put(lambda a: np.clip(1 - a / 5, 0, 1), rv), crop=cr.astype(np.uint8), edge=edge, urban=urban); del field, edge, urban, allf
    orch = cr // 40 == 5; del cr
    for j, k in enumerate(("field", "road", "wet")): out[k][core] = town.A[..., j][part]
    for j, k in enumerate(("crop", "edge", "urban")): out[k][core] = town.B[..., j][part]
    # look of the plots: worked out over all tiles at once, a plot that comes out of the town keeps its look
    Af = np.where(inside | ~act, 0, out["field"]).astype(np.uint8); pid, S_ = flood(Af, out["crop"], out["edge"], out["urban"], 2**30); S_ = list(S_); lk = plot_look(S_, (g.x0 + HALF) / C, (g.z0 + HALF) / C); del Af; w_ = tuple(slice(max(0, v.start - 2), v.stop + 2) for v in core); tall = np.zeros(g.shape, np.int32); tall[core] = ids[part]; tall, pw, cw, iw, fw, ew = (np.pad(v[w_], 1) for v in (tall, pid, out["crop"], inside, out["field"], out["edge"])); strong = (fw >= 90) & (ew >= 45); votes: dict[int, dict[int, int]] = {}
    for dz, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        a = np.roll(tall, (dz, dx), (0, 1)); m = (pw > 0) & (a > 0) & strong & np.roll(strong & iw, (dz, dx), (0, 1)) & (np.roll(cw, (dz, dx), (0, 1)) == cw)
        for p, t in zip(pw[m].tolist(), a[m].tolist()): votes.setdefault(p, {}); votes[p][t] = votes[p].get(t, 0) + 1
    for p, v in votes.items(): lk[p] = look[max(sorted(v), key=lambda t: v[t])]
    say("plots on the map", len(S_), "that come out of the town", len(votes)); 
    for j, k in enumerate(("kind", "dir", "rnd")): out[k] = lk[:, j][pid] if j else each(lambda p, c: np.where(p > 0, lk[:, 0][p], np.floor(c / 40 + .5)), pid, out["crop"], kind=np.uint8); out[k][core] = TP[part][..., j]
    del pid, pw, cw, iw, fw, ew, tall, strong, m, a; out = {k: keep(k, out.pop(k)) for k in list(out)}
    for k, a in (("top", top), ("rd", rd), ("rv", rv), ("hd", hd)): out[k] = keep(k, a.astype(np.float16))
    out["orch"] = keep("orch", orch); del orch; out["color"] = colour(g, town, H, lambda j: up(Cj[j], 1), top, rd, hd, rv, act, keep); return out

def count(a: np.ndarray, n: int) -> np.ndarray: return sum(np.bincount(a[r].ravel(), minlength=n) for r in strips(len(a)))
def up_rows(a: np.ndarray, rc: tuple[np.ndarray, np.ndarray], order: int, only: np.ndarray | None = None) -> np.ndarray:
    """a 10 m picture on the 2 m grid, in strips; 0 where `only` is false"""
    from scipy.ndimage import map_coordinates, spline_filter
    f = spline_filter(a.astype(np.float64), order=order, mode="nearest") if order > 1 else a; out = np.zeros(rc[0].shape, F32)
    for s in strips(len(out)):
        if only is None: map_coordinates(f, (rc[0][s], rc[1][s]), order=order, mode="nearest", prefilter=False, output=out[s])
        elif (m := only[s]).any(): out[s][m] = map_coordinates(f, (rc[0][s][m], rc[1][s][m]), order=order, mode="nearest", prefilter=False, output=F32)
    return out
def up_at(a: np.ndarray, rc: tuple[np.ndarray, np.ndarray], i: np.ndarray, order: int) -> np.ndarray:
    """the same for the cells with the flat numbers i"""
    from scipy.ndimage import map_coordinates
    return map_coordinates(a.astype(np.float64) if order > 1 else a, [v.ravel()[i] for v in rc], order=order, mode="nearest", output=F32)

def colour(g: Grid, town: Town, H: np.ndarray, July: Callable[[int], np.ndarray], top: np.ndarray, rd: np.ndarray, hd: np.ndarray, rv: np.ndarray, act: np.ndarray, keep: Keep) -> np.ndarray:
    """macro.jpg for the valleys: July light of open ground without the light on the slopes; plants, roads and roofs filled from around; matched to the town at its edge"""
    sun = np.radians([66., 118.]); Hb = keep("_Hb", blur(H, 4)); all_ = strips(g.h)
    def lit(r: slice) -> tuple[np.ndarray, np.ndarray]: gz, gx = tilt(Hb, r, 2.); k = 1 / np.sqrt(1 + gx**2 + gz**2); cosi = k * (np.sin(sun[0]) + np.cos(sun[0]) * (-gx * np.sin(sun[1]) + gz * np.cos(sun[1]))); return k, cosi / np.sin(sun[0]) - 1
    open_ = (maximum_filter(top, 9) < .2) & (rd > 5) & (hd > 7) & (rv > 9) & act; Cc = [keep(f"_c{j}", July(j)) for j in range(3)]; mean = np.empty(g.shape, F32); sel = np.empty(g.shape, bool)
    for r in all_: mean[r] = (Cc[0][r] + Cc[1][r] + Cc[2][r]) / F32(3); sel[r] = open_[r] & (lit(r)[0] > .75)
    s1, s2 = Soft(lambda r: mean[r] * sel[r], g.shape, 90), Soft(lambda r: sel[r].astype(F32), g.shape, 90); ys, rs = [], []
    core = g.core(); old = g.near(70); old[core] |= g.near(BAND)[core]; old &= act
    for r in all_: q = sel[r] & old[r]; ys.append(lit(r)[1][q]); rs.append((mean[r] / np.maximum(s1(r) / np.maximum(s2(r), 1e-3), 1))[q])
    ys, rs = np.concatenate(ys), np.concatenate(rs); b = max(0., float((ys * (rs - 1)).sum() / (ys**2).sum())); say("light slope", round(b, 2)); del ys, rs, mean, sel; light = lambda r: np.clip(1 + b * lit(r)[1], .55, 1.4)
    wt = keep("_wt", blur(open_.astype(F32), 1.5) * open_ + 1e-5); m = keep("_m", each(lambda a: np.clip(a * 2 - 1, 0, 1), blur(open_.astype(F32), 2))); del open_; out = np.empty((*g.shape, 3), F32); RR = (4, 14, 50, 160); den = [Soft(lambda r: wt[r], g.shape, q) for q in RR]
    for j in range(3):
        quiet(); v_ = [Soft(lambda r: Cc[j][r] / light(r) * wt[r], g.shape, q) for q in RR]
        for r in all_:
            ch = Cc[j][r] / light(r); acc, got = np.zeros(ch.shape, F32), np.zeros(ch.shape, F32)
            for e, w in zip(den, v_): d = e(r); v = w(r) / np.maximum(d, 1e-9); a = np.clip(d * 5, 0, 1) * (1 - got); acc += v * a; got += a
            acc += v * (1 - got); out[r, :, j] = ch * m[r] + acc * (1 - m[r])
    for r in all_: o = out[r]; lum = o.mean(-1, keepdims=True); o = lum + (o - lum) * SAT; o = np.clip(o / 10000 * GAIN, 0, 1); out[r] = np.where(o < .0031, o * 12.92, 1.055 * np.maximum(o, 1e-6)**(1 / 2.4) - .055).astype(F32)
    core, part = g.core_part(); im = np.asarray(Image.open(town.d / "macro.jpg").convert("RGB")).astype(F32) / 255; s = im.shape[0]; t = lambda q: np.clip((q + HALF) / (2 * HALF) * s - .5, 0, s - 1); cc = np.stack([stretch(im[..., j], t(g.zs[core[0]]), t(g.xs[core[1]])) for j in range(3)], -1)
    # the difference beside the edge of the town, smooth along it, fades out over 400 m
    _, rim = rims(g); rim = rim[::4]; wide_ = tuple(slice(max(0, v.start - 16), v.stop + 16) for v in core); in_ = tuple(slice(v.start - w.start, v.stop - w.start) for v, w in zip(core, wide_)); dif = np.stack([blur(cc[..., j], 3) - blur(out[wide_][..., j], 3)[in_] for j in range(3)], -1); cx, cz = core[1].start, core[0].start; n = np.clip(rim, -HALF, HALF); val = []
    for deep in (10, 20, 34, 50): q = np.clip(n, -HALF + deep, HALF - deep); val.append(dif[np.rint((q[:, 1] - g.z0) / C).astype(int) - cz, np.rint((q[:, 0] - g.x0) / C).astype(int) - cx])
    val = np.median(np.stack(val), 0); say("colour beside the town, town minus valley in 0-255", (val.mean(0) * 255).round(1), "spread", (val.std(0) * 255).round(1)); D, _ = g.reach(rim, 400, act, False); f, p = g.points(D < 400); w = 1 - ss(D.ravel()[f] / 400)
    flat = out.reshape(-1, 3)
    for j in range(3): flat[f, j] += (spread(p, np.maximum(D.ravel()[f].astype(float), 24), rim, val[:, j]) * w).astype(F32)
    out[core] = cc; return each(lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8), out, kind=np.uint8)
