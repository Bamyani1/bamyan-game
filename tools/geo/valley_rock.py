# Rock and running water on the bare hills of the valleys: walls, ledges, gullies, flutes and outcrops, which the 30 m heights smear.
# Heights move by a few metres only; every hill keeps its measured shape. crags() and gullies() work on a 4 m grid, grain() on all of the 2 m grid.
import math
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter, map_coordinates
from valley_lib import C, F32, Grid, blur, quiet, say, ss, stretch, strips, tilt

STEPS, A0, KF, WIDE, SC = 6, 500., .15, 14., (.9, 1.35)   # gullies(): rounds of water, m2 of slope that make a gully, how hard it cuts, widest shape kept (4 m cells), steepest sides
R0, R1, R2 = .3, .8, 2.                       # rough start, m, at three sizes
CAVES = [(-2777., -91.), (-3808., 299.)]      # the cave monasteries of the Foladi valley (SITES in src/world/valley/caves.ts): dug into steep banks
RED, PALE = (42., .28, .68), (26., .2, .7)    # crags(): height of one bed of rock, part of it that lies in the ledge, part of the slope the ledge takes
OUT, HALF_WAY = (6., .2, .6), 9               # grain(): the same for the small outcrops; cells a flute is followed up and down

def slope(a: np.ndarray, s: float, c: float = C) -> np.ndarray:
    q = blur(a, s) if s else a; gz, gx = np.gradient(q, c); return np.hypot(gx, gz, out=gz)
def grow(a: np.ndarray, k: int, g: Grid, order: int = 1) -> np.ndarray:
    """an array with one value every k cells, back on the full grid"""
    return stretch(a, np.arange(g.h) / k, np.arange(g.w) / k, order)
def ease(H: np.ndarray, top: float) -> None:
    """no wall rises more than top metres from one cell to the next: what is too much moves half up, half down, a few times over"""
    most = 0.
    for n in range(40):
        big = 0.
        for a, w in ((0, H.shape[1]), (1, 1)):
            f, e = [], []
            for s in strips(len(H) - (a == 0)):
                d = H[s.start + 1:s.stop + 1] - H[s] if a == 0 else np.diff(H[s], axis=1); r, c = np.nonzero(np.abs(d) > top); v = d[r, c]; f.append((r + s.start) * H.shape[1] + c); e.append((v - np.copysign(top * .98, v)) / 2); big = max(big, float(np.abs(v).max(initial=0)))
            i, v = np.concatenate(f), np.concatenate(e); np.add.at(H.reshape(-1), i, v); np.add.at(H.reshape(-1), i + w, -v)
        most = max(most, big)
        if not big: break
    say("steepest wall, m over one cell", round(most, 1), "eased to", top, "rounds", n)
def at_caves(g: Grid) -> np.ndarray:
    """1 at the cave monasteries, 0 from 160 m on (4 m grid): their banks have to stay steep and whole, or the mouths have no wall to open in"""
    return ss((160 - np.min([np.hypot(g.xs[None, ::2] - x, g.zs[::2, None] - z) for x, z in CAVES], 0)) / 70).astype(F32)
def step(t: np.ndarray, bed: tuple[float, float, float]) -> np.ndarray:
    """how far a slope whose height is t beds moves up or down when every bed is a ledge with a wall over it"""
    h, le, fl = bed; f = t - np.floor(t); return (le * np.clip(f / fl, 0, 1) + (1 - le) * np.clip((f - fl) / (1 - fl), 0, 1) - f) * h
def uneven(rng: np.random.Generator, y: np.ndarray, size: float, much: float) -> np.ndarray:
    """beds are not all of one height: how far (in beds) the rock at height y is off an even count; size: metres over which it changes"""
    a = gaussian_filter(rng.standard_normal(6000), size); return np.interp(y, np.arange(6000) - 1000., a * much / a.std()).astype(F32)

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
        a = area[o] - a0[o]
        if a > 0 and f[r] < f[o]: c = kf[o] * k[o] * a**.45 / dist[o]; f[o] = (f[o] + c * f[r]) / (1 + c)
        top = f[o]
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if di or dj: w = o + di * m + dj; top = min(top, f[w] + steep[o] * math.sqrt((px[w] - px[o])**2 + (pz[w] - pz[o])**2))
        f[o] += (top - f[o]) * k[o]

def crags(H: np.ndarray, bare: np.ndarray, hard: np.ndarray, g: Grid) -> np.ndarray:
    """the red rock south of the river stands in walls with ledges between them; the pale rock does where its banks are steep, in patches"""
    b = blur(H[::2, ::2], 2); rng = np.random.default_rng(35); N = lambda s: (lambda a: a / a.std())(blur(rng.standard_normal(b.shape), s)); sl = slope(b, 4, 4.)
    k = blur(bare * hard, 4)[::2, ::2] * ss((sl - .32) / .25) * ss(.75 + N(28) * .5); d = step(b / RED[0] + N(40) * .9 + N(10) * .16, RED) * k; dug = step(b / 26 + N(30) * .35 + N(8) * .06, (26., .12, .7))
    p = blur(bare * (1 - hard), 4)[::2, ::2] * ss((sl - .5) / .2) * ss(N(24) * .7); d += step(b / PALE[0] + uneven(rng, b, 9, .45) + N(36) * 1.1 + N(12) * .32, PALE) * p * ss(.7 + N(11) * .7)
    at = at_caves(g) * ss((sl - .1) / .12) * np.clip(blur(bare, 4)[::2, ::2] * 1.5, 0, 1); d = d * (1 - at) + dug * at; say("banks at the caves, steepest", slope(b + d.astype(F32), 0, 4.)[at > .5].max(initial=0).round(2))
    for n, w in (("red", k), ("pale", p)): say(f"walls of {n} rock, share", (w > .5).mean().round(3), "std", d[w > .5].std().round(2) if (w > .5).any() else 0, "largest", np.abs(d[w > .5]).max(initial=0).round(1))
    return grow(d.astype(F32), 2, g, 3)

def gullies(H: np.ndarray, bare: np.ndarray, hard: np.ndarray, g: Grid) -> np.ndarray:
    """gullies from the crest to the foot of the bare hills, with sharp ribs between them; only what is finer than about 60 m is added.
    The points of the 4 m grid are pushed aside by chance, otherwise the water would run along rows and columns. How close the gullies lie and how deep they cut changes from slope to slope"""
    b = H[::2, ::2]; k = ss(blur(bare, 3)[::2, ::2] * 1.4); live = np.flatnonzero(g.near(300)[::2, ::2].ravel() & (blur((k > .01).astype(F32), 3) > 0).ravel()); n, m = b.shape; rng = np.random.default_rng(34); N = lambda s: (lambda a: a / a.std())(blur(rng.standard_normal(b.shape), s))
    jz, jx = (rng.uniform(-.42, .42, b.shape) for _ in range(2)); R, Q = np.mgrid[0:n, 0:m]; at = lambda a: map_coordinates(a, (R + jz, Q + jx), order=1, mode="nearest"); px, pz = ((Q + jx) * 4.).ravel(), ((R + jz) * 4.).ravel(); start = at(b + (N(2) * R0 + N(5) * R1 + N(12) * R2) * k).astype(np.float64).ravel()
    f = start.copy(); steep = np.maximum((SC[0] + (SC[1] - SC[0]) * ss(.5 + N(14) * .3)) * (1 + .9 * hard[::2, ::2]), slope(b, 1, 4.) * 1.1).ravel().astype(np.float64); kk = k.ravel().astype(np.float64)
    at_ = at_caves(g); a0 = (np.clip(A0 * np.exp(N(22) * 1.1), 90, 1800) * (1 - at_) + A0 * at_).ravel().astype(np.float64); kf = (np.clip(KF * np.exp(N(30) * .5), .12, .45) * (1 - at_) + KF * at_).ravel().astype(np.float64)
    to = np.full(f.size, -1, np.int64); dist = np.full(f.size, 4.); area = np.empty(f.size)
    for _ in range(STEPS): quiet(); order = live[np.argsort(-f[live], kind="stable")]; downhill(f, px, pz, m, order, to, dist); dig(f, px, pz, m, order, to, dist, kk, steep, area, 4., a0, kf)
    d = blur((f - at(b).ravel()).reshape(b.shape).astype(F32), .7); d -= blur(d * k, WIDE) / np.maximum(blur(k, WIDE), .05); d = np.where(d < 0, -14 * np.tanh(-d / 14), 6 * np.tanh(d / 6)).astype(F32) * k
    say("gullies, std on the hills", d[k > .5].std().round(2), "p1 p5 p95 p99", np.percentile(d[k > .5], [1, 5, 95, 99]).round(1)); return grow(d, 2, g, 3)

@njit(parallel=True, cache=False)
def comb(h, nz, m, cells, out):
    """noise drawn out along the fall of the ground h, for the given cells"""
    n = h.size // m; e = nz.shape[0]
    for q in prange(cells.size):
        s = 0.; w = 0.
        for way in (-1, 1):
            y = float(cells[q] // m); x = float(cells[q] % m)
            for k in range(HALF_WAY):
                i = int(y + .5); j = int(x + .5)
                if i < 1 or j < 1 or i >= n - 1 or j >= m - 1: break
                gy = h[(i + 1) * m + j] - h[(i - 1) * m + j]; gx = h[i * m + j + 1] - h[i * m + j - 1]; l = math.sqrt(gy * gy + gx * gx)
                if l < 1e-4: break
                if k: y += way * gy / l; x += way * gx / l
                i = math.floor(y); j = math.floor(x); u = x - j; v = y - i; c = 1 - k / HALF_WAY
                s += c * ((nz[i % e, j % e] * (1 - u) + nz[i % e, (j + 1) % e] * u) * (1 - v) + (nz[(i + 1) % e, j % e] * (1 - u) + nz[(i + 1) % e, (j + 1) % e] * u) * v); w += c
        out[q] = s / w if w > 0 else 0.

def grain(H: np.ndarray, bare: np.ndarray, hard: np.ndarray, g: Grid) -> np.ndarray:
    """what one sees from close by: rills down the steeper slopes, flutes that rain cut into walls, short broken outcrops, and rough rock. Metres to add"""
    rng = np.random.default_rng(36); e = 1024
    def N(s: float) -> np.ndarray: a = gaussian_filter(rng.standard_normal((e, e)), s, mode="wrap", output=F32); return a / a.std()     # repeats after 2 km, which nobody sees
    on = lambda a, r: a[np.ix_(np.arange(r.start, r.stop) % e, np.arange(g.w) % e)]
    lines, runs, wide, patch, some, bend, block, crumb, knob = N(1.25), N(2.5), N(9), N(26), N(19), N(16), N(5), N(1.6), N(1.1); h = blur(H, 1.6); out = np.zeros(g.shape, F32); parts = {k: [] for k in ("flutes", "rills", "outcrops", "rough")}
    for r in strips(g.h):
        gz, gx = tilt(h, r, C); sl = np.hypot(gx, gz); b = bare[r]; wall = ss((sl - .62) / .45) * b; f = np.zeros(sl.shape, F32); cells = np.flatnonzero(wall > .01)
        if len(cells): q = np.empty(len(cells)); comb(h.ravel(), lines, g.w, cells + r.start * g.w, q); t = q * 1.9 + on(wide, r).ravel()[cells] * .25; f.ravel()[cells] = (1 - np.exp(-2.6 * np.abs(t + .12)) - .66) * np.minimum(1.6 * sl.ravel()[cells], 3.2) * (1 - .75 * ss((sl.ravel()[cells] - 1.8) / 1.6))
        f *= wall; rill = ss((sl - .3) / .25) * (1 - .7 * ss((sl - .75) / .4)) * ss(.55 + on(some, r) * .5) * b; w = np.zeros(sl.shape, F32); cells = np.flatnonzero(rill > .01)
        if len(cells): q = np.empty(len(cells)); comb(h.ravel(), runs, g.w, cells + r.start * g.w, q); w.ravel()[cells] = (1 - np.exp(-2.2 * np.abs(q * 1.6 + on(wide, r).ravel()[cells] * .3)) - .62) * 2.6 * rill.ravel()[cells]
        rocky = ss(-.2 + on(patch, r) * .75 + hard[r] * .7) * ss(.5 + on(block, r) * .8) * b; y = H[r] + on(bend, r) * 5
        o = step(H[r] / OUT[0] + uneven(np.random.default_rng(37), y, 5, 1.1) + on(bend, r) * .8 + on(block, r) * .5 + on(crumb, r) * .12, OUT) * ss((sl - .42) / .25) * (1 - .6 * ss((sl - .9) / .4)) * rocky
        k = (np.abs(on(knob, r)) - .8) * .34 * ss((sl - .22) / .3) * (.35 + .65 * rocky) * b
        out[r] = f + w + o + k
        for n, v in (("flutes", f[wall > .5]), ("rills", w[rill > .5]), ("outcrops", o[rocky > .5]), ("rough", k[rocky > .5])): parts[n].append((len(v), float((v.astype(float)**2).sum())))
    say("close by, rms m", {n: (sum(a for a, _ in v), round(math.sqrt(sum(b for _, b in v) / max(1, sum(a for a, _ in v))), 2)) for n, v in parts.items()}); return blur(out, .45) * (1 - grow(at_caves(g), 2, g))
