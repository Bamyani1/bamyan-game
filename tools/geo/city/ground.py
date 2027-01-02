# The ground of a city on the 2 m grid: Copernicus 30 m heights without the roofs in them, streets level across, rivers cut in, the outer edge on the lines of the far ground.
import math
import numpy as np, shapely
from scipy.ndimage import distance_transform_edt, gaussian_filter1d, minimum_filter
from scipy.spatial import cKDTree
import valley_ground as vg
from valley_lib import C, CURVE, F32, FH, FHI, FLO, FR, Far, T, blur, dense, each, say, ss, stretch, strips
from frame import Frame

CAP = dict(primary=(.11, 7.), secondary=(.13, 7.), tertiary=(.16, 6.))      # steepest slope of a street, and how deep it may be cut or filled for it; all others:
LANE = (.24, 5.)
CELL = 32.
OVER_BED = 6.5                                # the deck of a long bridge over the low water in a wide bed

class Dem:
    """heights above the base of the city, less the curve of the earth"""
    def __init__(self, g: Frame, raw: object) -> None: self.g = g; self.files = [raw / f"{n}.tif" for n in g.city["far_dem"]]
    def __call__(self, x: np.ndarray, z: np.ndarray, order: int = 1) -> np.ndarray:
        lon, lat = self.g.lonlat(x, x * 0)[0], self.g.lonlat(z * 0, z)[1]; out = np.full((len(z), len(x)), np.nan, F32)
        for f in self.files:                      # N34_00_E068_00: its south-west corner
            n, e = (int(f.name.split("_")[q][1:]) for q in (0, 2)); m, r = np.floor(lon) == e, np.floor(lat) == n
            if m.any() and r.any(): out[np.ix_(r, m)] = self.g.picture(f, x[m], z[r], order)
        if np.isnan(out).any(): raise ValueError(f"far_dem lacks heights: the ground reaches from {lat.min():.2f} N {lon.min():.2f} E to {lat.max():.2f} N {lon.max():.2f} E")
        return out - self.g.city["base"] - ((x - self.g.bx)[None]**2 + (z - self.g.bz)[:, None]**2) * CURVE

class Lone(Far):
    """the far ground of a city with no Bamyan beside it: the lines of the far mesh lie on the far ground itself"""
    def __init__(self, q: np.ndarray) -> None: super().__init__(q, None)
    def knot(self, x: np.ndarray, z: np.ndarray) -> np.ndarray: return self.raw(x, z)

def far_ground(g: Frame, dem: Dem) -> np.ndarray:
    """far_height.bin of the city, nothing marked yet"""
    v = np.linspace(-FH, FH, FR); h = dem(v, v); say("far ground", h.min().round(), "to", h.max().round(), "m, cut off above", round(float((h > FHI).mean()), 4)); return (np.rint((np.clip(h, FLO, FHI) - FLO) / (FHI - FLO) * 65535).astype("<u2") & 0xFFFE)

def tops(h: np.ndarray) -> np.ndarray:
    """0 to 1: a hill that stands out of the land around. It is level on top like a street, but the lowest height near by is its slope: taking that made a pit of the summit"""
    return ss((blur(h, 1.) - blur(h, 6.) - 8) / 8)

def bare(g: Frame, dem: Dem, built: np.ndarray) -> np.ndarray:
    """the radar saw roofs: on flat built-up ground the lowest height near by counts, on slopes the smoothed one"""
    x, z = np.arange(g.x0 - 64, g.xs[-1] + 65, CELL), np.arange(g.z0 - 64, g.zs[-1] + 65, CELL); h = dem(x, z, 3); soft = blur(h, 1.); gz, gx = np.gradient(blur(h, 2.), CELL); s = np.hypot(gx, gz)
    low = blur(minimum_filter(h, 3), 1.4); share = g.at(built, *(v.ravel() for v in np.meshgrid(x, z))).reshape(h.shape); w = ss((share - .05) / .15) * (1 - ss((s - .05) / .10)); say("roofs taken out of the heights: lowered by up to", ((soft - low) * w).max().round(1), "m, mean", ((soft - low) * w).mean().round(2))
    up = tops(h); say("hilltops with houses on them keep their height, cells", int((w * up > .5).sum()))
    return stretch(soft + ((low - soft) * (1 - up) + (blur(h, .5) - soft) * up) * w, (g.zs - z[0]) / CELL, (g.xs - x[0]) / CELL, 3)

def edge(g: Frame, H: np.ndarray, far: object) -> np.ndarray:
    """the ground bent so that it ends on the lines of the far ground, over 150 m; 0 to 1: how far from that edge"""
    x1, z1 = g.wx + g.wide, g.wz + g.deep; dx, dz = np.minimum(np.abs(g.xs - g.wx), np.abs(g.xs - x1)), np.minimum(np.abs(g.zs - g.wz), np.abs(g.zs - z1)); out_x, out_z = (g.xs < g.wx) | (g.xs > x1), (g.zs < g.wz) | (g.zs > z1)
    cx, cz = np.clip(g.xs, g.wx, x1), np.clip(g.zs, g.wz, z1); k = np.zeros(g.shape, F32)
    for s in strips(g.h):
        X, Z = np.meshgrid(g.xs, g.zs[s]); d = np.minimum(dx[None], dz[s][:, None]); d = np.where(out_x[None] | out_z[s][:, None], 0, d); k[s] = ss(d / 150)
        m = d < 150; near_x = dx[None] <= dz[s][:, None]; qx = np.where(near_x, np.where(np.abs(X - g.wx) < np.abs(X - x1), g.wx, x1), np.broadcast_to(cx, X.shape)); qz = np.where(near_x, np.broadcast_to(cz[s][:, None], X.shape), np.where(np.abs(Z - g.wz) < np.abs(Z - z1), g.wz, z1)); beyond = out_x[None] | out_z[s][:, None]
        lift = np.zeros(X.shape); lift[m] = far.mesh(np.where(beyond, X, qx)[m], np.where(beyond, Z, qz)[m]) - g.at(H, np.where(beyond, X, qx)[m], np.where(beyond, Z, qz)[m]); H[s] += (lift * (1 - k[s])).astype(F32)
    return k

def shape(g: Frame, H: np.ndarray, far: object, R: list[dict], N: list[list[float]], first: int, W: list[dict], B: list[dict], low: np.ndarray | None = None) -> np.ndarray:
    """streets and rivers worked into the ground, their heights read from `low` if there is one; writes the heights of roads (p), nodes, rivers (y) and bridges (y)"""
    k = edge(g, H, far); soft = blur(H if low is None else low, 4); at = g.at; rim = np.minimum(1, k / ss(16 / 150))      # nothing moves the outermost ground: it lies on the lines of the far ground
    for i, r in enumerate(W):                     # a river cut into pieces is one river: its water never runs up
        if any(q.get("on") == i for q in W[:i]): continue
        run = [r]
        while "on" in run[-1]: run.append(W[run[-1]["on"]])
        p = np.concatenate([q["p"] for q in run]); hw = np.concatenate([np.full(len(q["p"]), q["w"] / 2) for q in run]); keep = np.r_[True, np.hypot(*np.diff(p, axis=0).T) > .01]; p, hw = p[keep], hw[keep]
        t = np.gradient(p, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; bank = np.min([at(soft, *(p + s * n * (hw + 5)[:, None]).T) for s in (1, -1)], 0); y = gaussian_filter1d(vg.fall(gaussian_filter1d(bank, 4), np.ones(len(p))), 5, mode="nearest"); y = np.minimum.accumulate(y) - np.where("bed" in r, .8, np.where(hw > 3.5, 3.2, .6)); y = np.minimum.accumulate(y)
        if "dry" in r: s = np.abs(np.linspace(-1, 1, len(p))); y = np.where(s > .35, y + (np.maximum(bank + .7, y) - y) * ss((s - .35) / .65), y)      # both ends run out on the plain
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; o = 0.
        for q in run: u = np.r_[0, np.cumsum(np.hypot(*np.diff(q["p"], axis=0).T))]; q["y"] = np.interp(o + u, d, y); o += u[-1]
    Q = np.concatenate([np.c_[q, np.interp(u, s, r["y"]), np.full(len(q), r["w"] / 2)] for r in W for q, u, s in [dense(r["p"], 1.5)]] or [np.array([[1e7, 1e7, 0, .1]])]); river = cKDTree(Q[:, :2])
    for b in B: d, i = river.query([b["x"], b["z"]]); b["y"] = round(max(float(at(soft, b["x"], b["z"])[0]), Q[i, 2] + (OVER_BED if b["len"] > 150 else 2.6 if Q[i, 3] > 3.5 else 1.)), 2)
    def deck(q: np.ndarray, y: np.ndarray) -> np.ndarray:
        for b in B:
            dx, dz = q[:, 0] - b["x"], q[:, 1] - b["z"]
            if np.hypot(dx, dz).min() > 60: continue
            s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); l, o = np.abs(dx * s + dz * c), np.abs(dx * c - dz * s); w = (1 - ss((l - b["len"] / 2 - 1) / 30)) * (1 - ss((o - b["w"] / 2 - 2) / 8)); y = y * (1 - w) + b["y"] * w
        return y
    P = np.array(N); ny = {first + i: float(v) for i, v in enumerate(deck(P, at(soft, P[:, 0], P[:, 1])))}; held = set()
    for r in R:
        for e, n in ((0, r["a"]), (-1, r["b"])):
            if r["out"][e]: ny[n] = float(far.mesh(*r["q"][e])); held.add(n)
    line, todo = [], []
    for r in R: q, u, _ = dense(r["q"], 3.0); cap, deep = CAP.get(r["cls"], LANE); y = deck(q, vg.smooth(at(soft, *q.T), 3)) if len(q) > 3 else at(soft, *q.T); line.append((q, u)); todo.append((r["a"], r["b"], u, y, np.full(len(u), deep), cap))
    level = vg.level(todo, ny, held); pts = []
    for r, (q, u), y in zip(R, line, level): y = y + (vg.smooth(y, 2) - y) * np.minimum(ss(u / 12), ss((u[-1] - u) / 12)) if len(y) > 5 else y; r["_y"] = (u, y); pts.append(np.c_[q, y, np.full(len(q), r["w"] / 2)])
    S = np.concatenate(pts); tree = cKDTree(S[:, :2]); lift = np.zeros(g.shape, F32); hold = np.zeros(g.shape, F32); say("street points", len(S))
    for s in strips(g.h):                         # streets hold the ground; what lies between them follows softly
        X, Z = np.meshgrid(g.xs, g.zs[s]); D, I = tree.query(np.c_[X.ravel(), Z.ravel()], k=6, distance_upper_bound=16, workers=-1); ok = np.isfinite(D); I = np.where(ok, I, 0); e = np.where(ok, D - S[I, 3], 99); w = np.where(ok, 1 / (np.maximum(e, 0) + .35)**3, 0); t = w.sum(1); y = (w * S[I, 2]).sum(1) / np.maximum(t, 1e-9)
        lift[s] = np.where(t > 0, y - H[s].ravel(), 0).reshape(X.shape); hold[s] = np.where(t > 0, 1 - ss((e.min(1) - 1.2) / 4), 0).reshape(X.shape)
    m = (hold > .5).astype(F32); wide = blur(lift * m, 8) / np.maximum(blur(m, 8), .02) * ss(blur(m, 8) / .06); H += (hold * lift + (1 - hold) * wide) * np.maximum(k, hold) * rim; say("streets level", "p95 of the shift", np.percentile(np.abs(lift[m > 0]), 95).round(2))
    under = np.zeros(g.shape, bool)
    f = np.flatnonzero(g.around(Q[:, :2], 34)); p = np.c_[g.xs[f % g.w], g.zs[f // g.w]]; d, i = river.query(p, workers=-1); q = Q[i]; h = H.ravel()[f]; out = np.maximum(d - q[:, 3], 0); big = q[:, 3] > 3.5
    aim = q[:, 2] - .5 * (1 - ss(d / np.maximum(q[:, 3], .1))) + np.where(big, np.maximum(out - 2, 0) * 1.1, out * .5) + np.where(out > 0, .15, 0); street = hold.ravel()[f] > .9; near = np.zeros(len(f), bool)
    for b in B: dx, dz = p[:, 0] - b["x"], p[:, 1] - b["z"]; s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); near |= (np.abs(dx * s + dz * c) < b["len"] / 2 - 1) & (np.abs(dx * c - dz * s) < b["w"] / 2 + 3)
    H.ravel()[f] = h + (np.where((~street | near) & (out < 26), np.minimum(h, np.maximum(aim, q[:, 2] - .5)), h) - h) * rim.ravel()[f]; say("rivers cut")
    for r in W:                                   # gravel beside the low water: its own ups and downs, but never far above the water
        if "bed" not in r: continue
        (x0, z0, x1, z1), low = r["bed"].bounds, cKDTree(r["p"]); X, Z = np.meshgrid(np.flatnonzero((g.xs > x0) & (g.xs < x1)), np.flatnonzero((g.zs > z0) & (g.zs < z1))); m = shapely.contains_xy(r["bed"], g.xs[X], g.zs[Z]); X, Z = X[m], Z[m]; p = np.c_[g.xs[X], g.zs[Z]]; shore = shapely.distance(shapely.points(p), r["bed"].exterior); d, i = low.query(p, workers=-1); y = r["y"][i]; h = H[Z, X]; free = hold[Z, X] <= .9
        for b in B: dx, dz = p[:, 0] - b["x"], p[:, 1] - b["z"]; s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); free |= (np.abs(dx * s + dz * c) < b["len"] / 2 - 1) & (np.abs(dx * c - dz * s) < b["w"] / 2 + 3)
        aim = y + np.clip(.35 + .012 * d + .35 * (at(soft, *p.T) - y), .35, 2.4); H[Z, X] = np.where(free & (d > r["w"] / 2 + 2), h + (np.minimum(h, aim) - h) * ss(shore / 14) * k[Z, X], h); say("bed of gravel, ha", round(len(p) * C * C / 1e4, 1))
    H[:] = each(lambda a: np.rint(a * 100) / 100, H)
    for r in R:
        q = r["q"]; u, y = r.pop("_y"); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; r["p"] = [round(float(v), 2) for t in zip(q[:, 0], np.interp(s, u, y), q[:, 1]) for v in t]
    for i, n in enumerate(N): N[i] = [n[0], round(ny[first + i], 2), n[1]]
    for r in W: r["y"] = [round(float(v), 2) for v in r["y"]]
    return H

ROW = 60.                                     # a lake is laid out as rows of still water beside each other, as wide as this
def lakes(g: Frame, H: np.ndarray, L: list) -> list[dict]:
    """sinks the lakes into the ground, 2 m deep at most and with a low shore all round, and gives their water in the form of rivers"""
    out = []
    for q in L:
        x0, z0, x1, z1 = q.buffer(60).bounds; a, b = (slice(max(0, int((v0 - o) // C)), max(0, int((v1 - o) // C) + 2)) for v0, v1, o in ((z0, z1, g.zs[0]), (x0, x1, g.xs[0]))); X, Z = np.meshgrid(g.xs[b], g.zs[a]); shapely.prepare(q); inside = shapely.contains_xy(q, X, Z)
        if not inside.any(): continue
        deep, away = (distance_transform_edt(m) * C for m in (inside, ~inside)); h = H[a, b]; y = float(np.percentile(h[inside], 30)); w = 1 - ss((away - 12) / 40)
        H[a, b] = np.rint(np.where(inside, np.minimum(h, y - np.clip(deep * .08, .1, 2)), h + (np.maximum(h, y + .1 + away * .03) - h) * w) * 100) / 100; n = 0; wet = q.buffer(12).intersection(g.zone)
        for z in np.arange(z0 + ROW / 2, z1, ROW):
            for p in shapely.get_parts(wet.intersection(shapely.box(x0, z - ROW / 2, x1, z + ROW / 2))):
                if p.is_empty: continue
                u0, _, u1, _ = p.bounds; m = max(2, int((u1 - u0) / 30) + 1)
                if u1 - u0 > 6: out.append(dict(w=ROW + 4, p=np.c_[np.linspace(u0, u1, m), np.full(m, z)], y=[round(y, 2)] * m, jui=1)); n += 1
        say("lake of", round(q.area / 1e4, 1), "hectares at", round(y, 1), "m, rows", n)
    return out
