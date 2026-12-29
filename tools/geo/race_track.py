# Lays the hidden race track east of Shahr-e Zuhak into the finished valley tiles: levelled ground, banked bends, its line in valley.json under `tracks`.
# uv run --with numpy --with scipy --with pillow python -I tools/geo/race_track.py <public/data> [--dry]
# Run it once after valley.py; it stops when the track is there already. The line itself is tools/geo/race_track.json, laid by hand on the real ground.
import io, json, math, struct, sys, zlib
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import CubicSpline
from scipy.sparse import diags, eye
from scipy.sparse.linalg import spsolve

M, S, PAD, T0, T = 577, 577 * 577, 64, -2048, 1024
STEP = 4.0                                    # metres between points of the line
WIDE, SIDE = 12.0, 4.5                        # tar, and level earth beside it: a whole square of the ground as it is drawn 200 m away, or the bank would cover the edge
CUT, FILL = 1.0, 0.62                        # steepest slope of the banks, rise over run
BANK, STIFF = 0.07, 1e7                       # steepest tilt of a bend; how unwilling the track is to follow the ground up and down


def line(pts: list) -> tuple:
    p = np.array(pts + pts[:1], float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T) ** .5)]; c = CubicSpline(t, p, bc_type="periodic")
    a = c(np.linspace(0, t[-1], 20000)); s = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]; n = round(s[-1] / STEP); q = np.linspace(0, s[-1], n, endpoint=False)
    x, z = np.interp(q, s, a[:, 0]), np.interp(q, s, a[:, 1]); ds = s[-1] / n; d = lambda v: (np.roll(v, -1) - np.roll(v, 1)) / (2 * ds); dx, dz = d(x), d(z)
    return x, z, dx / np.hypot(dx, dz), dz / np.hypot(dx, dz), nd.gaussian_filter1d((dx * d(dz) - dz * d(dx)) / np.hypot(dx, dz) ** 3, 3, mode="wrap"), ds


def smooth(y: np.ndarray, ds: float) -> np.ndarray:
    """height along the track: near the ground, with long even curves up and down"""
    n = len(y); D = diags([1, -2, 1, 1, 1], [-1, 0, 1, n - 1, 1 - n], shape=(n, n)).tocsc() / ds ** 2; return spsolve((eye(n) + STIFF * D.T @ D).tocsc(), y.astype(float))


class Tile:
    def __init__(self, f: Path) -> None:
        self.f = f; b = zlib.decompress(f.read_bytes()); n = struct.unpack("<II", b[:8])[1]; self.j = json.loads(b[8:8 + n]); o = 8 + n
        r = np.frombuffer(b, np.uint8, 2 * S, o).astype(np.int64); self.cm = np.cumsum(np.cumsum((r[:S] + 256 * r[S:]).reshape(M, M), 0), 1) % 65536 + 100 * self.j["base"]
        o += 2 * S; self.p = np.frombuffer(b, np.uint8, 9 * S, o).reshape(9, M, M).copy(); o += 9 * S; m = self.j["trees"]; self.trees = [b[o + a * m:o + e * m] for a, e in ((0, 2), (2, 4), (4, 5), (5, 6), (6, 7))]; self.webp = b[o + 7 * m:]
        self.x0, self.z0 = T0 + T * self.j["i"] - PAD, T0 + T * self.j["k"] - PAD
    def write(self) -> list:
        lo = math.floor(self.cm.min() / 100); self.j["base"] = lo; u = self.cm - 100 * lo; p = np.zeros((M + 1, M + 1), np.int64); p[1:, 1:] = u; r = ((p[1:, 1:] - p[1:, :-1] - p[:-1, 1:] + p[:-1, :-1]) % 65536).astype("<u2")
        j = json.dumps(self.j, ensure_ascii=False, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
        self.f.write_bytes(zlib.compress(b"".join([struct.pack("<II", 0x31545642, len(j)), j, (r & 255).astype(np.uint8).tobytes(), (r >> 8).astype(np.uint8).tobytes(), self.p.tobytes(), *self.trees, self.webp]), 9))
        return [self.j["i"], self.j["k"], lo, lo, math.ceil(self.cm.max() / 100)]


def light(f: Path, Q: dict, felled: dict, was: dict, base: dict) -> None:
    """the same ground and trees in the layer that is seen from far away"""
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[:4])[0]; head = json.loads(b[4:4 + n]); o = 4 + n; body = []
    for h in head["tiles"]:
        key = (h["i"], h["k"]); a, m = h["houses"], h["trees"]; ht, hs, tr = b[o:o + 2178], b[o + 2178:o + 2178 + 14 * a], b[o + 2178 + 14 * a:o + 2178 + 14 * a + 9 * m]; o += 2178 + 14 * a + 9 * m
        if key in felled:
            t = Q[key]; stay = felled[key]; up = was[key] - base[key]; ht = (t.cm[32:545:16, 32:545:16] - 100 * base[key]).astype("<u2").tobytes(); H7 = np.frombuffer(hs, "<i2").reshape(-1, 7).copy(); H7[:, 5] += 16 * up; hs = H7.tobytes()
            u, w = (np.frombuffer(v, "<u2") / 64 + 32 for v in t.trees[:2]); y = np.rint((nd.map_coordinates(t.cm / 100., [w, u], order=1, mode="nearest") - base[key]) * 16).astype("<i2").tobytes(); tr = b"".join([*t.trees[:2], y, *t.trees[2:]]); h["trees"] = int(stay.sum())
        body += [ht, hs, tr]
    j = json.dumps(head, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); f.write_bytes(zlib.compress(b"".join([struct.pack("<I", len(j)), j, *body]), 9))


WAY = [(768, 767), (767, 825), (825, 828), (828, 829)]    # the roads from Bamyan to the track, by their ends


def way_in(V: dict, x: np.ndarray, z: np.ndarray) -> list:
    """where the cars go that come here: 40 m along the highway, the dirt road, 60 m along the track; x and z every 2 m"""
    out = []
    for a, b in WAY:
        r = next(r for r in V["roads"] if {r["a"], r["b"]} == {a, b}); p = np.array(r["p"]).reshape(-1, 3)[:, ::2]; p = p if r["a"] == a else p[::-1]
        if not out: p = p[np.cumsum(np.r_[0, np.hypot(*np.diff(p[::-1], axis=0).T)])[::-1] < 40]
        out += p.tolist()
    p = np.array(out); d = np.array([np.hypot(x - a, z - b) for a, b in p]); i = int(np.argmax(d.min(1) < 5)); j = int(d[i].argmin()) + 5; p = np.vstack([p[:i], np.c_[x, z][j:j + 15]])
    p = p[np.r_[True, np.hypot(*np.diff(p, axis=0).T) > .5]]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = np.arange(0, s[-1], 2.); p = np.c_[np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1])]
    return nd.gaussian_filter1d(p, 2, axis=0, mode="nearest").round(2).ravel().tolist()


def main() -> None:
    D = Path(sys.argv[1]) / "valley"; dry = "--dry" in sys.argv; V = json.loads((D / "valley.json").read_text())
    if V.get("tracks") and not dry: sys.exit("the track is there already")
    x, z, dx, dz, k, ds = line(json.loads(Path(__file__).with_name("race_track.json").read_text())["points"]); n = len(x)
    e = [w["p"][q:q + 4] for w in V["walls"] for q in range(0, len(w["p"]) - 2, 2)]; free = min(np.hypot(x - a - (c - a) * t, z - b - (d - b) * t).min() for a, b, c, d in e for t in np.linspace(0, 1, 9))
    if free < WIDE / 2 + SIDE + .4: sys.exit(f"a yard wall stands {free:.1f} m from the middle of the track")
    I, K = sorted({int((v - T0) // T) for v in np.r_[x - 90, x + 90]}), sorted({int((v - T0) // T) for v in np.r_[z - 90, z + 90]}); Q = {(i, q): Tile(D / f"{i}_{q}.bin") for i in I for q in K}
    X0, Z0 = T0 + T * I[0] - PAD, T0 + T * K[0] - PAD; H = np.full((512 * len(K) + 65, 512 * len(I) + 65), -1, np.int64); at = lambda t: (slice((t.z0 - Z0) // 2, (t.z0 - Z0) // 2 + M), slice((t.x0 - X0) // 2, (t.x0 - X0) // 2 + M))
    for t in Q.values(): H[at(t)] = t.cm
    g = H / 100.; sm = nd.gaussian_filter(g, 1.5); on = lambda A, a, b: nd.map_coordinates(A, [(b - Z0) / 2, (a - X0) / 2], order=1); nx, nz = dz, -dx
    y = smooth(np.mean([on(sm, x + nx * o, z + nz * o) for o in (-5, 0, 5)], 0), ds); slope = (np.roll(y, -1) - np.roll(y, 1)) / (2 * ds); hump = (np.roll(y, -1) - 2 * y + np.roll(y, 1)) / ds ** 2
    # in a bend to the left (x east, z south) the right side stands higher
    tilt = nd.gaussian_filter1d(np.clip(k * 55 ** 2 / 9.8 * .22, -BANK, BANK), 8, mode="wrap")
    zz, xx = np.mgrid[0:H.shape[0], 0:H.shape[1]]; px, pz = X0 + 2. * xx, Z0 + 2. * zz; near = np.ones(H.shape, bool); mark = near.copy(); mark[np.clip(np.rint((z - Z0) / 2).astype(int), 0, None), np.rint((x - X0) / 2).astype(int)] = False
    near = nd.distance_transform_edt(mark) * 2 < 63; ax, az = px[near], pz[near]; best = np.full(len(ax), 1e9); s_ = np.zeros(len(ax)); off = s_.copy()
    for a in range(n):                                   # nearest point of the line, and the side
        b = (a + 1) % n; ux, uz = x[b] - x[a], z[b] - z[a]; l = math.hypot(ux, uz); m = np.flatnonzero((np.abs(ax - x[a]) < 68) & (np.abs(az - z[a]) < 68)); t = np.clip(((ax[m] - x[a]) * ux + (az[m] - z[a]) * uz) / l ** 2, 0, 1)
        ex, ez = ax[m] - x[a] - ux * t, az[m] - z[a] - uz * t; d = np.hypot(ex, ez); w = d < best[m]; q = m[w]; best[q] = d[w]; s_[q] = a + t[w]; off[q] = (np.sign(ex * uz - ez * ux) * d)[w]
    wrap = lambda v: np.interp(s_, np.arange(n + 1), np.r_[v, v[0]]); flat = WIDE / 2 + SIDE; level = wrap(y) + wrap(tilt) * np.clip(off, -flat, flat); far = np.maximum(best - flat, 0); old = g[near]; new = np.clip(old, level - FILL * far, level + CUT * far)
    # the foot of a bank runs out into the ground instead of ending in an edge
    G = g.copy(); G[near] = new; soft = nd.gaussian_filter(G, 1.6); keep = np.clip((best - flat - 1) / 5, 0, 1) * (np.abs(new - old) > .02); G[near] = new * (1 - keep) + soft[near] * keep; done = np.abs(G - g) > .005
    print(f"{n * ds:.0f} m, tightest bend {1 / np.abs(k).max():.0f} m, slope {slope.min() * 100:.1f} to {slope.max() * 100:.1f} %, sharpest crest {1 / max(1e-9, -hump.min()):.0f} m, dip {1 / hump.max():.0f} m, tilt {np.abs(tilt).max() * 100:.1f} %, cut {(g - G).max():.1f} m, fill {(G - g).max():.1f} m, ground moved {np.maximum(g - G, 0).sum() * 4:.0f} / {np.maximum(G - g, 0).sum() * 4:.0f} m3, reach {best[done[near]].max():.0f} m")
    np.savez("/tmp/t/track.npz", x=x, z=z, y=y, k=k, tilt=tilt, slope=slope, hump=hump, ds=ds) if dry and Path("/tmp/t").exists() else None
    if dry: return
    H[near] = np.rint(G[near] * 100).astype(np.int64); gap = np.full(H.shape, 1e9); gap[near] = best - WIDE / 2; road = np.clip(1 - (gap - .3) / 2.2, 0, 1) * 255; moved = np.zeros(H.shape, bool); moved[near] = done[near] | (best[:] < flat + 2); felled = {}; heads = {tuple(v[:2]): v for v in V["tiles"]}
    for key, t in Q.items():
        m = moved[at(t)]
        if not m.any(): continue
        t.cm = H[at(t)]; r = road[at(t)]; t.p[1] = np.maximum(t.p[1], r.astype(np.uint8)); t.p[0][m] = 0; t.p[2][r > 0] = 0; t.p[3][m] = 0; t.p[4][m] = 255; t.p[6][m] = 0      # field, crop, edge of the plot, kind
        u, w = (np.frombuffer(v, "<u2") / 32 for v in t.trees[:2]); stay = nd.map_coordinates(np.minimum(gap[at(t)], 1e3), [(w + PAD) / 2, (u + PAD) / 2], order=1) > SIDE + 3; felled[key] = stay
        t.trees = [np.frombuffer(v, ty)[stay].tobytes() for v, ty in zip(t.trees, ("<u2", "<u2", "u1", "u1", "u1"))]; t.j["trees"] = int(stay.sum()); heads[key] = t.write()
    hold = {k: v[2] for k, v in ((tuple(q[:2]), q) for q in V["tiles"])}; V["tiles"] = [heads[tuple(q[:2])] for q in V["tiles"]]
    ground = lambda a, b: nd.map_coordinates(H / 100., [(b - Z0) / 2, (a - X0) / 2], order=1)
    for r in V["roads"]:                                 # roads and paths that cross it lie on the new ground
        p = np.array(r["p"]).reshape(-1, 3); i = (p[:, 0] > X0 + 9) & (p[:, 2] > Z0 + 9) & (p[:, 0] < X0 + 2 * H.shape[1] - 11) & (p[:, 2] < Z0 + 2 * H.shape[0] - 11)
        if i.any() and (e := i.nonzero()[0][nd.map_coordinates(moved.astype(float), [(p[i, 2] - Z0) / 2, (p[i, 0] - X0) / 2], order=0) > 0]).size: p[e, 1] = ground(p[e, 0], p[e, 2]).round(2); r["p"] = p.ravel().tolist()
    q = np.c_[x, ground(x, z), z].round(2); V["tracks"] = [dict(cls="raceway", w=WIDE, paved=True, oneway=False, name="", s="new", a=-1, b=-1, p=np.vstack([q, q[:1]]).ravel().tolist(), way=way_in(V, x, z))]
    light(D / "light.bin", Q, felled, hold, {k: v[2] for k, v in heads.items()}); (D / "valley.json").write_text(json.dumps(V, ensure_ascii=False, separators=(",", ":")))
    print("tiles", sorted(felled), "trees felled", sum(int((~v).sum()) for v in felled.values()))


if __name__ == "__main__": main()
