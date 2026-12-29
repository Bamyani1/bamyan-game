# Smooths the ski runs above Khawal into the finished valley tiles: steps and gullies become one even slope that holds its snow. Their lines go into valley.json under `runs`.
# python tools/geo/ski_run.py <public/data> [--dry]
# Runs that are there already are left alone. The lines are tools/geo/ski_run.json, from the top down, found on the real ground.
import json, math, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.optimize import lsq_linear
from scipy.sparse import diags

sys.path.insert(0, str(Path(__file__).parent))
from race_track import PAD, T, T0, M, Tile, light

STEP, BEND = 2.0, 14                          # metres between points of the line; how far its corners are rounded
STEEP, LEAST, TOP = 29.0, 6.0, 16             # degrees down the run and metres at its top that are nearly level; `steep` and `top` of a run in the list take their place
STIFF = 900.0                                 # how unwilling the run is to follow the ground up and down (`stiff`): over sharp edges people fly far
SIDE = 9, 20                                   # degrees it may climb or drop to the side, in the middle and at its edge: a gully stays a gully
BANK = 14                                     # metres beside it until the ground is as it was
REACH = 120


def even(p: np.ndarray) -> tuple:
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; n = round(s[-1] / STEP); q = np.linspace(0, s[-1], n + 1); return np.c_[np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1])], s[-1] / n


def fall(y: np.ndarray, ds: float, steep: float, top: float, stiff: float) -> np.ndarray:
    """height along the run: near the ground, always downhill, never steeper than steep, without kinks"""
    n = len(y); t = np.tan(np.radians([LEAST, steep])); low, high = np.full(n - 1, t[0]), np.full(n - 1, t[1]); m = int(top / ds); low[:m], high[:m] = .01, .06; down = np.r_[np.zeros((1, n - 1)), np.tril(np.full((n - 1, n - 1), -ds))]; D = diags([-1., 1.], [0, 1], shape=(n - 2, n - 1)) * math.sqrt(stiff) / ds
    # its height at the top is free too
    A = np.r_[np.c_[np.ones(n), down], np.c_[np.zeros(n - 2), D.toarray()]]; r = lsq_linear(A, np.r_[y, np.zeros(n - 2)], bounds=(np.r_[-1e4, low], np.r_[1e4, high]))
    return r.x[0] - np.r_[0, np.cumsum(r.x[1:]) * ds]


def hut(D: Path, V: dict, x: float, z: float, size: list, h: float, yard: list) -> None:
    """a small house beside the foot of a run, as the others in the village are kept in their tile; its own ground is level already. yard: x, z of its corners, trodden ground without a field"""
    i, k = int((x - T0) // T), int((z - T0) // T); t = Tile(D / f"{i}_{k}.bin"); a, c = size[0] / 2, size[1] / 2; p = [x - a, z - c, x - a, z + c, x + a, z + c, x + a, z - c]
    if any(b["p"] == p for b in t.j["own"]): return
    y = nd.map_coordinates(t.cm / 100., [(np.array(p[1::2]) - t.z0) / 2, (np.array(p[::2]) - t.x0) / 2], order=1)
    t.j["own"].append(dict(k="mud", h=h, y=round(float(y.max()), 2), lo=round(float(y.min()), 2), p=p, s=.4, n="", c="shed", open=True))
    zz, xx = np.mgrid[0:M, 0:M]; xx, zz = t.x0 + 2. * xx, t.z0 + 2. * zz; q = np.array(yard, float); m = t.p[0] > 0
    for (ax, az), (bx, bz) in zip(q, np.roll(q, -1, axis=0)): m &= (bx - ax) * (zz - az) - (bz - az) * (xx - ax) >= 0
    t.p[0][m] = 0; t.p[3][m] = 0; t.p[4][m] = 255; t.p[6][m] = 0; print("yard", int(m.sum()) * 4, "m2 of field"); head = t.write(); V["tiles"] = [head if q[:2] == head[:2] else q for q in V["tiles"]]; print("hut", p, y.round(2))


def no_yards(D: Path, V: dict) -> None:
    """houses beside a run get no yard: its walls would stand in the way"""
    P = [(r["w"] / 2 + 12, np.array(r["p"]).reshape(-1, 3)[:, ::2]) for r in V["runs"]]; A = np.concatenate([q for _, q in P])
    for f in {D / f"{int(i)}_{int(k)}.bin" for d in (-PAD, PAD) for e in (-PAD, PAD) for i, k in (A + (d, e) - T0) // T}:
        if not f.exists(): continue
        t = Tile(f); n = 0
        for b in t.j["own"] + t.j["near"]:
            c = np.array(b["p"], float).reshape(-1, 2)
            if not b.get("open") and any(np.hypot(*(q[:, None] - c[None]).T).min() < far for far, q in P): b["open"] = True; n += 1; print("no yard", f.name, c.mean(0).round())
        if n: t.write()


def main() -> None:
    D = Path(sys.argv[1]) / "valley"; dry = "--dry" in sys.argv; V = json.loads((D / "valley.json").read_text()); have = {r["id"] for r in V.get("runs", [])}
    for R in json.loads(Path(__file__).with_name("ski_run.json").read_text()):
        if "hut" in R and not dry: hut(D, V, **R["hut"])
        if R["id"] in have: print(R["id"], "is there already"); continue
        p, _ = even(np.array(R["points"], float)); p, ds = even(nd.gaussian_filter1d(p, BEND / STEP, axis=0, mode="nearest")); x, z = p.T; n = len(x); half = R["wide"] / 2
        I, K = ([*range(int((v.min() - REACH - T0) // T), int((v.max() + REACH - T0) // T) + 1)] for v in (x, z)); Q = {(i, k): Tile(D / f"{i}_{k}.bin") for i in I for k in K if (D / f"{i}_{k}.bin").exists()}
        X0, Z0 = T0 + T * I[0] - PAD, T0 + T * K[0] - PAD; H = np.full((512 * len(K) + 65, 512 * len(I) + 65), -1, np.int64); at = lambda t: (slice((t.z0 - Z0) // 2, (t.z0 - Z0) // 2 + M), slice((t.x0 - X0) // 2, (t.x0 - X0) // 2 + M))
        for t in Q.values(): H[at(t)] = t.cm
        g = H / 100.; sm = nd.gaussian_filter(g, 2); on = lambda A, a, b: nd.map_coordinates(A, [(b - Z0) / 2, (a - X0) / 2], order=1)
        dx, dz = np.gradient(x), np.gradient(z); l = np.hypot(dx, dz); nx, nz = dz / l, -dx / l; k = (dx * np.gradient(dz) - dz * np.gradient(dx)) / l ** 3
        O = np.arange(-half, half + .1, 2.); raw = np.array([on(sm, x + nx * o, z + nz * o) for o in O]); mid = len(O) // 2; y = fall(raw[mid - 1:mid + 2].mean(0), ds, R.get("steep", STEEP), R.get("top", TOP), R.get("stiff", STIFF))
        most = np.tan(np.radians(np.interp(np.abs((O[1:] + O[:-1]) / 2), (3, half), SIDE)))[:, None]; lift = nd.gaussian_filter1d(np.clip(np.diff(raw, axis=0) / 2, -most, most), 10, axis=1); shape = np.r_[np.zeros((1, n)), np.cumsum(lift * 2, 0)]; shape = nd.gaussian_filter1d(shape - shape[mid], 1, axis=0)
        zz, xx = np.mgrid[0:H.shape[0], 0:H.shape[1]]; px, pz = X0 + 2. * xx, Z0 + 2. * zz; mark = np.ones(H.shape, bool); mark[np.rint((z - Z0) / 2).astype(int), np.rint((x - X0) / 2).astype(int)] = False
        near = nd.distance_transform_edt(mark) * 2 < 58; ax, az = px[near], pz[near]; best = np.full(len(ax), 1e9); s_ = np.zeros(len(ax)); off = s_.copy()
        for a in range(n - 1):                               # nearest point of the line, and the side
            ux, uz = x[a + 1] - x[a], z[a + 1] - z[a]; m = np.flatnonzero((np.abs(ax - x[a]) < 62) & (np.abs(az - z[a]) < 62)); t = np.clip(((ax[m] - x[a]) * ux + (az[m] - z[a]) * uz) / (ux * ux + uz * uz), 0, 1)
            ex, ez = ax[m] - x[a] - ux * t, az[m] - z[a] - uz * t; d = np.hypot(ex, ez); w = d < best[m]; q = m[w]; best[q] = d[w]; s_[q] = a + t[w]; off[q] = (np.sign(ex * uz - ez * ux) * d)[w]
        level = np.interp(s_, np.arange(n), y) + nd.map_coordinates(shape, [(np.clip(off, -half, half) + half) / 2, s_], order=1, mode="nearest"); b = np.clip((best - half + 2) / BANK, 0, 1); b = b * b * (3 - 2 * b); old = g[near]; new = level * (1 - b) + old * b
        G = g.copy(); G[near] = new; done = np.abs(G - g) > .005
        t = np.degrees(np.arctan(-np.gradient(y, ds))); gy, gx = np.gradient(G, 2); ang = np.degrees(np.arctan(np.hypot(gx, gy)))[near]
        print(f"{R['id']}: {n * ds:.0f} m, {y[0] - y[-1]:.0f} m down, {t.min():.0f} to {t.max():.0f} degrees, tightest bend {1 / np.abs(k[5:-5]).max():.0f} m, cut {(g - G).max():.1f} m, fill {(G - g).max():.1f} m, ground moved {np.maximum(g - G, 0).sum() * 4:.0f} / {np.maximum(G - g, 0).sum() * 4:.0f} m3, reach {best[done[near]].max():.0f} m, steepest on it {ang[best < half - 2].max():.0f}, steeper than 35 beside it {(ang[(best > half) & done[near]] > 35).mean() * 100:.0f} %")
        if dry: np.savez("/tmp/w/run.npz", G=G, g=g, X0=X0, Z0=Z0, x=x, z=z, y=y); continue
        H[near] = np.rint(G[near] * 100).astype(np.int64); gap = np.full(H.shape, 1e9); gap[near] = best - half; moved = np.zeros(H.shape, bool); moved[near] = done[near]; run = gap < 0; felled = {}; heads = {tuple(v[:2]): v for v in V["tiles"]}
        for key, t in Q.items():
            if not (moved | run)[at(t)].any(): continue
            m = run[at(t)] & (t.p[0] > 0); t.cm = H[at(t)]; t.p[0][m] = 0; t.p[3][m] = 0; t.p[4][m] = 255; t.p[6][m] = 0      # no field on it
            u, w = (np.frombuffer(v, "<u2") / 32 for v in t.trees[:2]); stay = nd.map_coordinates(np.minimum(gap[at(t)], 1e3), [(w + PAD) / 2, (u + PAD) / 2], order=1) > 4; felled[key] = stay
            t.trees = [np.frombuffer(v, ty)[stay].tobytes() for v, ty in zip(t.trees, ("<u2", "<u2", "u1", "u1", "u1"))]; t.j["trees"] = int(stay.sum()); heads[key] = t.write()
        was = {tuple(q[:2]): q[2] for q in V["tiles"]}; V["tiles"] = [heads[tuple(q[:2])] for q in V["tiles"]]; ground = lambda a, b: nd.map_coordinates(H / 100., [(b - Z0) / 2, (a - X0) / 2], order=1)
        for r in V["roads"]:                                 # paths that cross it lie on the new ground
            c = np.array(r["p"]).reshape(-1, 3); i = (c[:, 0] > X0 + 9) & (c[:, 2] > Z0 + 9) & (c[:, 0] < X0 + 2 * H.shape[1] - 11) & (c[:, 2] < Z0 + 2 * H.shape[0] - 11)
            if i.any() and (e := i.nonzero()[0][nd.map_coordinates(moved.astype(float), [(c[i, 2] - Z0) / 2, (c[i, 0] - X0) / 2], order=0) > 0]).size: c[e, 1] = ground(c[e, 0], c[e, 2]).round(2); r["p"] = c.ravel().tolist(); print("path moved", r["cls"], len(e))
        V.setdefault("runs", []).append(dict(id=R["id"], w=R["wide"], p=np.c_[x, ground(x, z), z][::2].round(2).ravel().tolist()))
        light(D / "light.bin", Q, felled, was, {k: v[2] for k, v in heads.items()}); (D / "valley.json").write_text(json.dumps(V, ensure_ascii=False, separators=(",", ":"))); print("tiles", sorted(felled), "trees felled", sum(int((~v).sum()) for v in felled.values()))

    if not dry: no_yards(D, V)


if __name__ == "__main__": main()
