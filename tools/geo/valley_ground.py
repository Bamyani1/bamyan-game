# The ground of the valleys as it is played on: joined to the town and to the far ground, terraces, graded roads, bridges, cut rivers.
# Same steps and numbers as height3.py.
import math
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from valley_lib import C, F32, HALF, T, Far, Grid, Keep, Town, blur, dense, each, say, ss, stretch, tilt, strips

FADE_OUT, FADE_TOWN = 150.0, 120.0
ROAD, LANE = (.17, 5.5), (.21, 3.5)          # steepest slope of a road (from 5 m width on) and of a lane, and how deep they may be cut or filled for it

@njit(parallel=True, cache=False)
def join(px, pz, dmin, qx, qz, qv, start, items, nx, nz, x0, z0, cell):
    """inverse distance mean (Franke-Little) of the values qv; the reach grows with the distance to the nearest point, so near the line it is exact and far from it smooth"""
    out = np.zeros(len(px))
    for n in prange(len(px)):
        R = 3 * dmin[n] + 8; a0, a1 = int((px[n] - R - x0) // cell), int((px[n] + R - x0) // cell); b0, b1 = int((pz[n] - R - z0) // cell), int((pz[n] + R - z0) // cell); s = 0.; w = 0.; hit = -1
        for b in range(max(0, b0), min(nz - 1, b1) + 1):
            for a in range(max(0, a0), min(nx - 1, a1) + 1):
                for j in range(start[b * nx + a], start[b * nx + a + 1]):
                    q = items[j]; d = math.sqrt((px[n] - qx[q])**2 + (pz[n] - qz[q])**2)
                    if d < 1e-3: hit = q
                    elif d < R: k = ((R - d) / (R * d))**2; s += k * qv[q]; w += k
        out[n] = qv[hit] if hit >= 0 else s / w if w > 0 else 0.
    return out

def spread(p: np.ndarray, dm: np.ndarray, q: np.ndarray, v: np.ndarray) -> np.ndarray:
    cell = 64.; x0, z0 = q.min(0); nx, nz = (((q.max(0) - [x0, z0]) // cell).astype(int) + 1).tolist(); k = ((q[:, 1] - z0) // cell).astype(int) * nx + ((q[:, 0] - x0) // cell).astype(int); o = np.argsort(k, kind="stable")
    return join(p[:, 0], p[:, 1], dm, q[:, 0], q[:, 1], v, np.searchsorted(k[o], np.arange(nx * nz + 1)), o, nx, nz, x0, z0, cell)

def rims(g: Grid) -> tuple[np.ndarray, np.ndarray]:
    """points every 2 m on the tile sides that touch neither a tile nor the town, and on those shared with the town"""
    S = set(g.tiles); town = lambda t: 0 <= t[0] < 4 and 0 <= t[1] < 4; a = np.arange(0, T + 1, C); o, c = [], []
    for i, k in g.tiles:
        x, z = -HALF + T * i, -HALF + T * k
        for d, p in (((-1, 0), (x + 0 * a, z + a)), ((1, 0), (x + T + 0 * a, z + a)), ((0, -1), (x + a, z + 0 * a)), ((0, 1), (x + a, z + T + 0 * a))):
            n = (i + d[0], k + d[1])
            if n not in S: (c if town(n) else o).append(np.c_[p])
    u = lambda l: np.unique(np.concatenate(l), axis=0); o, c = u(o), u(c); both = {tuple(v) for v in c.tolist()}; return o[[tuple(v) not in both for v in o.tolist()]], c

def smooth(y: np.ndarray, s: float) -> np.ndarray: n = len(y); return gaussian_filter1d(np.r_[2 * y[0] - y[::-1], y, 2 * y[-1] - y[::-1]], s)[n:2 * n]
def ease(y: np.ndarray, u: np.ndarray, cap: float) -> np.ndarray:
    """a profile near y that keeps its ends and is nowhere steeper than cap; the cap grows until no cut or fill is deeper than 6 m"""
    l = u[-1]; mn, mx = np.minimum.accumulate, np.maximum.accumulate
    for c in cap * np.array([1, 1.1, 1.22, 1.4, 1.65, 2.]):
        c = max(c, 1.02 * abs(y[-1] - y[0]) / max(l, .1)); v = np.clip(y, np.maximum(y[0] - c * u, y[-1] - c * (l - u)), np.minimum(y[0] + c * u, y[-1] + c * (l - u))); top = np.minimum(mn(v - c * u) + c * u, mn((v + c * u)[::-1])[::-1] - c * u); low = np.maximum(mx(v + c * u) - c * u, mx((v - c * u)[::-1])[::-1] + c * u); v = .5 * (top + low)
        if np.abs(v - y).max() <= 6: return v
    return y
@njit(cache=False)
def _relax(a, b, most, z, t, lim, rounds):
    for n in range(rounds):
        for q in range(a.size):
            e = a.size - 1 - q if n & 1 else q; i, j = a[e], b[e]; d = z[j] - z[i]; over = abs(d) - most[e]
            if over <= 0: continue
            wi, wj = lim[i], lim[j]
            if wi + wj <= 0: continue
            m = over * (1 if d > 0 else -1) / (wi + wj); z[i] += m * wi; z[j] -= m * wj
        for i in range(z.size): z[i] = min(max(z[i], t[i] - lim[i]), t[i] + lim[i])
def level(roads: list[tuple[int, int, np.ndarray, np.ndarray, np.ndarray, float]], ny: dict[int, float], fixed: set[int]) -> list[np.ndarray]:
    """heights for all roads together, near the ground but not steeper than each may be. A road: its two nodes, points along it (m), the ground there, how far it may be cut or filled there, steepest slope.
    Moves the nodes that are not fixed (ny); gives the heights along each road"""
    no = {k: n for n, k in enumerate(ny)}; z = list(ny.values()); lim = [0. if k in fixed else 9. for k in ny]; a, b, most, own = [], [], [], []
    for r0, r1, u, t, l, cap in roads:
        i = [no[r0], *range(len(z), len(z) + len(u) - 2), no[r1]]; z += t[1:-1].tolist(); lim += l[1:-1].tolist(); own.append(np.array(i)); a += i[:-1]; b += i[1:]; most += (cap * np.diff(u)).tolist()
        for n, v in ((i[0], l[0]), (i[-1], l[-1])): lim[n] = min(lim[n], float(v))
    t = np.array(z); z = t.copy(); _relax(np.array(a), np.array(b), np.array(most), z, t, np.array(lim), 4000); d = np.abs(z - t); say("roads levelled, nodes moved up to", d[:len(ny)].max().round(1), "m, points p95", np.percentile(d, 95).round(2))
    for k, n in no.items(): ny[k] = float(z[n])
    return [z[i] for i in own]
def fall(y: np.ndarray, w: np.ndarray) -> np.ndarray:
    """the line nearest to y that never rises (pool adjacent violators)"""
    v, k, n = [], [], []
    for a, b in zip(y.tolist(), w.tolist()):
        v.append(a); k.append(b); n.append(1)
        while len(v) > 1 and v[-2] < v[-1]: a, b, c = v.pop(), k.pop(), n.pop(); v[-1] = (v[-1] * k[-1] + a * b) / (k[-1] + b); k[-1] += b; n[-1] += c
    return np.repeat(v, n)

class Shape:
    """cells with a fixed height: the town, the outer edge and everything beyond it"""
    def __init__(self, g: Grid, town: Town, far: Far) -> None:
        self.g = g; tiles = np.zeros(g.shape, bool)
        for t in g.tiles: tiles[g.tile(*t, 0)] = True
        self.out, self.rim = rims(g); self.tiles = tiles; self.fix = ~tiles; self.val = np.zeros(g.shape, F32); a, b = g.core_part()
        near = g.near(200) & ~tiles; f, p = g.points(near)
        for s in range(0, len(f), 400000): self.val.ravel()[f[s:s + 400000]] = far.mesh(*p[s:s + 400000].T)
        self.val[a] = town.h[b]; self.fix[a] = True; r, c = self.cells(self.out); self.val[r, c] = far.mesh(*self.out.T); self.fix[r, c] = True; self.line = self.val[r, c]
        self.far = ~near & ~tiles; self.far[a] = False
    def cells(self, p: np.ndarray) -> tuple[np.ndarray, np.ndarray]: return np.rint((p[:, 1] - self.g.z0) / C).astype(int), np.rint((p[:, 0] - self.g.x0) / C).astype(int)
    def hold(self, H: np.ndarray) -> np.ndarray:
        m = self.fix & ~self.far; H[m] = self.val[m]; return H

def meet(H: np.ndarray, s: Shape, keep: Keep) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """the ground bent so that it starts at the town and ends at the lines of the far ground; also the distances to both"""
    g = s.g; q = np.vstack([s.out, s.rim]); r, c = s.cells(q); v = s.val[r, c].astype(float) - H[r, c]
    do = keep("_do", g.reach(s.out, FADE_OUT + 4, None, False)[0]); dc = keep("_dc", g.reach(s.rim, FADE_TOWN + 4, None, False)[0]); w = each(lambda a, b: np.maximum(1 - ss(a / FADE_OUT), 1 - ss(b / FADE_TOWN)), do, dc); m = (w > 0) & s.tiles; f, p = g.points(m)
    H = H.copy(); H.ravel()[f] += (spread(p, np.minimum(do, dc).ravel()[f].astype(float), q, v) * w.ravel()[f]).astype(F32); say("joined, largest shift at the outer edge", np.abs(v[:len(s.out)]).max().round(1), "at the town", np.abs(v[len(s.out):]).max().round(1), "p50", np.median(np.abs(v[len(s.out):])).round(2))
    return s.hold(H), do, dc

def carve(base: dict, L: dict, s: Shape, town: Town, far: Far, urban: np.ndarray, keep: Keep) -> dict:
    g = s.g; H, do, dc = meet(base["H"], s, keep); at = g.at; act = g.near(120)
    RV = L["rivers"]; RD = L["roads"]; BR = L["bridges"]; rl = [np.array(r["p"], float).reshape(-1, 2) for r in RV]; wide = [np.array(r["q"], float) for r in RD]
    # roads and rivers of the town close to its edge reach over to our side
    tr = [(r, np.array(r["p"]).reshape(-1, 3)) for r in town.J["roads"]]; tr = [(r, p) for r, p in tr if np.abs(p[:, ::2]).max() > HALF - 60 and g.area.distance(__import__("shapely").LineString(p[:, ::2])) < 60]
    dv = keep("_dv", g.reach(np.concatenate([dense(p, 1.5)[0] for p in rl]), 90, act, False)[0]); dw = keep("_dw", g.reach(np.concatenate([dense(p, 1.5)[0] for p in wide] + [dense(p[:, ::2], 1.5)[0] for _, p in tr]), 60, act, False)[0])
    # ---- terraces
    Hb = blur(blur(H, 9), 4); sl = np.empty(g.shape, F32)
    for r in strips(g.h): gz, gx = tilt(Hb, r, C); sl[r] = np.hypot(gx, gz)
    del Hb; k = each(lambda green, urban, sl, dw, dv, do, dc: green.astype(F32) * (1 - ss((urban - .12) / .3)) * ss((sl - .028) / .015) * (1 - ss((sl - .10) / .05)) * ss((dw - 6) / 8) * ss((dv - 10) / 10) * np.minimum(ss((do - 2) / 14), ss((dc - 2) / 14)).astype(F32), base["green"], urban, sl, dw, dv, do, dc)
    rng = np.random.default_rng(77); n = int(900 * g.w * g.h / 2049**2); sd = np.c_[rng.uniform(g.x0, g.xs[-1], n), rng.uniform(g.z0, g.zs[-1], n)]; sm = (g.h // 4 + 2, g.w // 4 + 2); wob = [blur(rng.standard_normal(sm), 5) for _ in range(3)]
    f, p = g.points((k > 0.001) & act); wob = [stretch(w / w.std(), np.arange(g.h) / 4, np.arange(g.w) / 4).ravel()[f] for w in wob]; pid = cKDTree(sd).query(np.c_[p[:, 0] + wob[0] * 9, p[:, 1] + wob[1] * 9], workers=4)[1]; step = np.where(at(sl, *sd.T) > .055, 1.3, .8)[pid]
    ph = (H.ravel()[f] + wob[2] * .15) / step + rng.random(n)[pid]; wd = np.clip(1.6 * sl.ravel()[f] * C / step, .08, .5); edge = ss((ph - np.floor(ph) - .5) / wd + .5); lift = np.zeros(g.shape, F32); lift.ravel()[f] = (np.floor(ph) + edge - ph) * step; lift = blur(lift, .7) * blur(k.astype(F32), 2); H += lift * ~s.fix
    ter = np.zeros(g.shape, np.uint16); ter.ravel()[f] = np.where(k.ravel()[f] > .4, (np.floor(ph + .5).astype(np.int64) * 31 + pid * 977) % 32000 + 1, 0); say("terraced share of the tiles", (ter > 0)[s.tiles].mean().round(3), "largest lift", np.abs(lift).max().round(2)); del lift, wob, k, sl; ter = keep("ter", ter)
    # ---- rivers: water level from the ground beside them, always falling
    Hs = blur(H, 3); wat = []; RL = []
    for r, p in zip(RV, rl):
        tn = np.gradient(p, axis=0); tn /= np.maximum(np.hypot(*tn.T), 1e-6)[:, None]; nr = np.c_[-tn[:, 1], tn[:, 0]]; hw = r["w"] / 2; bank = np.min([np.max([at(Hs, *(p + sg * nr * (hw + d)).T) for d in (2, 6, 10)], 0) for sg in (1, -1)], 0)
        sure = .05 + ss(at(np.minimum(do, 200), *p.T) / 120); y = gaussian_filter1d(bank, 4, mode="nearest"); y = np.minimum(fall(y, sure), np.maximum.accumulate((y + .8)[::-1])[::-1]); y = gaussian_filter1d(np.minimum.accumulate(y), 5, mode="nearest") - (.9 if hw > 4 else .55); u = dense(p, 6)[2]
        if r["y1"] is not None: w = 1 - ss((u[-1] - u) / 150); y = np.maximum(y + (r["y1"] - y[-1]) * w, r["y1"])
        if r["y0"] is not None: w = 1 - ss(u / 150); y = np.minimum(y + (r["y0"] - y[0]) * w, r["y0"])
        y = np.minimum.accumulate(y)
        if r["t0"]: n = r["n0"]; y[:n] = r["t0"]; y[n:] = np.minimum(y[n:], y[n - 1])
        if r["t1"]: n = r["n1"]; y[-n:] = r["t1"][::-1]; y[:-n] = np.maximum(y[:-n], y[-n])
        d = bank - y; say("river", r["w"], "from", y[0].round(1), "to", y[-1].round(1), "banks above the water p5 p50 p95 max", np.percentile(d, [5, 50, 95, 100]).round(1)); wat.append(y)
    order = np.argsort([-r["w"] for r in RV], kind="stable")
    for a in order:                              # a side stream ends at the level of the river it meets
        for b in order:
            if a == b or RV[a]["w"] > RV[b]["w"] or RV[a]["y1"] is not None: continue
            d = np.hypot(*(rl[b] - rl[a][-1]).T)
            if d.min() < 25: lv = wat[b][d.argmin()]; u = dense(rl[a], 6)[2]; w = 1 - ss((u[-1] - u) / 60); say("stream", RV[a]["w"], "meets", RV[b]["w"], "levels", wat[a][-1].round(2), lv.round(2)); wat[a] = np.minimum.accumulate(np.maximum(wat[a] + (lv - wat[a][-1]) * w, lv)); break
    for r, p, y in zip(RV, rl, wat):
        tn = np.gradient(p, axis=0); tn /= np.maximum(np.hypot(*tn.T), 1e-6)[:, None]; hw = r["w"] / 2; th = np.unwrap(np.arctan2(tn[:, 1], tn[:, 0])); cv = gaussian_filter1d(np.gradient(th) / 6, 3) * hw * 2; q, u, v = dense(p, 1.0); f = lambda a: np.interp(u, v, a); RL.append(np.c_[q, f(y), np.full(len(q), hw), f(tn[:, 0]), f(tn[:, 1]), f(np.clip(cv, -.8, .8))])
    for r in town.J["rivers"]:                    # the town's own water near the edge
        p = np.c_[np.array(r["p"]).reshape(-1, 2), r["y"]]; m = np.abs(p[:, :2]).max(1) > HALF - 40
        if m.sum() < 2: continue
        for a, b in zip(np.flatnonzero(m)[:-1], np.flatnonzero(m)[1:]):
            if b == a + 1: d = p[b] - p[a]; l = math.hypot(d[0], d[1]) or 1; t = np.linspace(0, 1, 7)[:, None]; RL.append(np.c_[p[a] + d * t, np.full(7, r["w"] / 2), np.full(7, d[0] / l), np.full(7, d[1] / l), np.zeros(7)])
    Q = np.concatenate(RL); d, i = g.reach(Q[:, :2], 40, act); say("river lines", len(Q))
    # ---- roads: a smooth line along each one, level across, soft sides
    HR = blur(H, 2.5); H5 = blur(H, 5); n0 = len(town.J["nodes"]); nx = {}
    for r, p in zip(RD, wide): nx.setdefault(r["a"], p[0]); nx.setdefault(r["b"], p[-1])
    ny = {k: town.J["nodes"][k][1] if k < n0 else float(at(H5, *p)[0]) for k, p in nx.items()}; rimn = set()
    for r, p in zip(RD, wide):                    # where a road leaves the map it ends on the line of the far ground
        for e in (0, 1):
            if r["out"][e]: k = r["b"] if e else r["a"]; ny[k] = float(far.mesh(*p[-e])); rimn.add(k)
    deck, skip = [], []
    for b in BR:
        j = np.hypot(Q[:, 0] - b["x"], Q[:, 1] - b["z"]).argmin(); u = np.array([math.sin(b["yaw"]), math.cos(b["yaw"])]); e = [at(HR, b["x"] + v * u[0] * (b["len"] / 2 + 4), b["z"] + v * u[1] * (b["len"] / 2 + 4))[0] for v in (1, -1)]; o = math.hypot(Q[j, 0] - b["x"], Q[j, 1] - b["z"])
        deck.append(max(float(np.mean(e)), Q[j, 2] + (1.7 if Q[j, 3] > 4 else 1.3) if o < b["len"] / 2 + 3 else -1e9) + .05); skip.append(abs(e[0] - e[1]) > 5 and o > b["len"] / 2 + 3); say("bridge", b["x"], b["z"], "deck", round(deck[-1], 2), "banks", *(round(float(v), 2) for v in e), "water", Q[j, 2].round(2) if o < 40 else None)
    def pull(x: np.ndarray, z: np.ndarray, y: np.ndarray) -> np.ndarray:
        for b, h, no in zip(BR, deck, skip):
            if no: continue
            dx, dz = x - b["x"], z - b["z"]
            if np.hypot(dx, dz).min() > 60: continue
            sn, c = math.sin(b["yaw"]), math.cos(b["yaw"]); al, ac = np.abs(dx * sn + dz * c), np.abs(dx * c - dz * sn); k = (1 - ss((al - b["len"] / 2 - 1) / 30)) * (1 - ss((ac - b["w"] / 2 - 2) / 8)); y = y * (1 - k) + (h - .05) * k
        return y
    for k, p in nx.items():
        if k >= n0 and k not in rimn: ny[k] = float(pull(p[:1], p[1:], np.array([ny[k]]))[0])
    pts = []; line = []; todo = []
    for r, p in zip(RD, wide):
        q, u, _ = dense(p, 2.0); sg = 12 if r["paved"] or r["w"] >= 7 else 7 if r["w"] >= 4 else 3; y = smooth(at(HR, *q.T), sg / 2); line.append((q, u, y, sg / 2))
        if r["w"] >= 3 and len(q) > 2: cap, deep_ = ROAD if r["w"] >= 5 else LANE; t = pull(q[:, 0], q[:, 1], y); todo.append((r["a"], r["b"], u, t, deep_ * (pull(q[:, 0], q[:, 1], y + 1) - t), cap))
    even = iter(level(todo, ny, {k for k in ny if k < n0} | rimn))
    for r, (q, u, y, sg) in zip(RD, line):
        l = u[-1]; big = r["w"] >= 3
        if big and len(q) > 2: y = smooth(next(even), sg)
        y0, y1 = ny[r["a"]], ny[r["b"]]; w0, w1 = 1 - ss(u / min(30, l)), 1 - ss((l - u) / min(30, l)); y = y + (y0 - y[0]) * w0 + (y1 - y[-1]) * w1; y = ease(y, u, (ROAD if r["w"] >= 5 else LANE)[0]) if big else y; z = pull(q[:, 0], q[:, 1], y); z[0], z[-1] = y0, y1; pts.append(np.c_[q, z, np.full(len(q), r["w"] / 2)])
    for r, p in tr: q, u, v = dense(p[:, ::2], 2.0); m = np.abs(q).max(1) > HALF - 60; pts.append(np.c_[q, np.interp(u, v, p[:, 1]), np.full(len(q), r["w"] / 2)][m])
    R = np.concatenate(pts); near = np.flatnonzero((dw < 34) & s.tiles); P = np.c_[g.xs[near % g.w], g.zs[near // g.w]]; D, I = cKDTree(R[:, :2]).query(P, k=12, distance_upper_bound=34, workers=4); ok = np.isfinite(D); I = np.where(ok, I, 0)
    hw = R[I, 3]; ed = np.where(ok, D - hw, 99); wg = np.where(ok, 1 / (np.maximum(ed, 0) + .35)**3 * hw, 0); yy = (wg * R[I, 2]).sum(1) / np.maximum(wg.sum(1), 1e-9); e = ed.min(1); wall = np.zeros(g.shape, bool); wall.ravel()[near[np.where(hw >= 2.25, ed, 99).min(1) < 1.2]] = True; lane = np.zeros(g.shape, bool); lane.ravel()[near[e < 1.5]] = True; nar = np.where(hw[np.arange(len(near)), ed.argmin(1)] < 1.4, .6, 1); del D, wg
    del HR, H5, Hs; dif = np.zeros(g.shape, F32); dif.ravel()[near] = np.abs(yy - H.ravel()[near]); soft = np.clip(3 + blur(dif, 3).ravel()[near] * 2.2, 3, 22); w = (1 - ss((e - 1.2) / soft)) * nar * ss(do.ravel()[near] / 8); H0 = H.ravel()[near].copy(); H.ravel()[near] = H0 * (1 - w) + yy * w
    on = e < 0; say("roads", len(RD), "largest cut or fill on a road", np.abs(H.ravel()[near] - H0)[on].max().round(1), "p95", np.percentile(np.abs(H.ravel()[near] - H0)[on], 95).round(2)); del dif, ed, I, hw, ok
    # ---- cut the rivers last, tracks keep their fords; beside a wider road the bank is a wall, only under its bridge the river goes through
    for b in BR:
        c, r = round((b["x"] - g.x0) / C), round((b["z"] - g.z0) / C); n = int(b["len"] / 2 / C) + 6; q = np.s_[max(r - n, 0):r + n + 1, max(c - n, 0):c + n + 1]; dz, dx = np.meshgrid(g.zs[q[0]] - b["z"], g.xs[q[1]] - b["x"], indexing="ij"); sn, cs = math.sin(b["yaw"]), math.cos(b["yaw"])
        wall[q] &= ~((np.abs(dx * sn + dz * cs) < b["len"] / 2 + 1) & (np.abs(dx * cs - dz * sn) < b["w"] / 2 + 5))
    m = np.flatnonzero((d < 38) & ~s.fix); X, Z = g.xs[m % g.w], g.zs[m // g.w]; q = Q[i.ravel()[m]]; dd, lv, hw = d.ravel()[m], q[:, 2], q[:, 3]; side = np.sign((X - q[:, 0]) * -q[:, 5] + (Z - q[:, 1]) * q[:, 4]) * q[:, 6]; h = H.ravel()[m].astype(float); near_out = ss(do.ravel()[m] / 24)
    deep = np.where(hw > 4, .95, .6); off = dd / hw; bed = lv - deep * (1 - ss((off - .3 + np.clip(side, 0, .6) * .5) / .75)); outb = np.maximum(dd - hw - .3, 0); rise = np.where(side > .12, .10, np.where(side < -.12, .75, .38)); aim = np.where(dd <= hw + .3, bed, lv + .05 + outb * rise)
    lim = np.where(side > .12, 9, 6); cut = dd < hw + lim; aim += np.maximum(outb - lim, 0) * 1.3; fl = [dense(p, 1.5)[0] for r, p in zip(RD, wide) if r["w"] < 4.5]; ford = g.reach(np.concatenate(fl), 8, act, False)[0].ravel()[m] < 2.2
    n = np.where(cut, np.where(ford, np.minimum(h, np.maximum(aim, lv - .25)), np.minimum(h, aim)), np.minimum(h, aim)); low = cut & (dd < hw + 5) & (n < lv + .15) & (dd > hw + .3); n = np.where(low, np.minimum(lv + .15 + outb * .08, np.maximum(n, lv + .15)), n); n = np.where(wall.ravel()[m] | (lane.ravel()[m] & ~cut), h, n); H.ravel()[m] = h * (1 - near_out) + n * near_out
    s.hold(H); say("rivers cut")
    return dict(H=H.astype(F32), ter=ter, j_y=[[round(float(v), 2) for v in y] for y in wat], j_deck=[round(v, 2) for v in deck], j_ny={str(k): round(v, 2) for k, v in ny.items()})

def heights(L: dict, G: dict, g: Grid, town: Town, H: np.ndarray) -> None:
    """y of roads, new nodes and bridges from the finished ground, as roads3.py writes them"""
    B = L["bridges"]; n0 = len(town.J["nodes"])
    for b, v in zip(B, G["j_deck"]): b["y"] = v
    def y(x: np.ndarray, z: np.ndarray) -> np.ndarray:
        h = g.at(H, x, z)
        for b in B:
            dx, dz = x - b["x"], z - b["z"]
            if np.hypot(dx, dz).min() > 60: continue
            s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); l, q = np.abs(dx * s + dz * c) - b["len"] / 2, np.abs(dx * c - dz * s); k = ss(1 - np.maximum(l, 0) / 6) * (q < b["w"] / 2 + 1); h = h * (1 - k) + np.maximum(h, b["y"]) * k
        return h
    p = np.array(L["nodes"]); L["nodes"] = [[a, round(float(v), 2), c] for (a, c), v in zip(L["nodes"], y(p[:, 0], p[:, 1]))]
    for r in L["roads"]:
        q = np.array(r["q"]); h = y(q[:, 0], q[:, 1])
        for e, k in ((0, r["a"]), (-1, r["b"])): h[e] = (town.J["nodes"][k] if k < n0 else L["nodes"][k - n0])[1]
        r["p"] = [round(float(v), 2) for t in zip(q[:, 0], h, q[:, 1]) for v in t]
    for r, v in zip(L["rivers"], G["j_y"]): r["y"] = v
