# Lays the ground of a finished city level across its streets as they are today. ground.py did it for the widths of the open map; roadform.py widened and moved the streets since, and on a slope they leaned sideways.
# uv run --with numpy --with scipy --with pillow --with shapely --with numba --with rasterio python -I tools/geo/city/level.py kabul public/data [--look: says what it would do and writes nothing]
# Run it after roadform.py and before shops.mjs, again after every new run of roadform.py or rehouse.py; a second run on the same streets moves only a fifth as much. Ground near bridges, flyovers, rivers and the outer edge stays.
import argparse, json, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, shapely
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
from scipy.spatial import cKDTree
from frame import load
from tops import keep, read
from valley_lib import dense, say, ss
import water

LEAN, STEP, FAR = .25, 2., 16.                     # m of height across a street that is too much; m between points along it; how far a bank reaches at most, gentle at its foot and then steep
SIDE, WALK = 2.2, 5.7                              # m beside a side street and, for its pavement, beside a main street that lie level too

class Street:
    def __init__(self, g: object, H: np.ndarray, r: dict, flow: cKDTree, Q: np.ndarray) -> None:
        self.q = dense(np.reshape(r["p"], (-1, 3))[:, [0, 2]], STEP)[0]; self.half = r["w"] / 2; self.main = "lanes" in r; self.side = WALK if self.main else SIDE; self.one = bool(r.get("oneway")) and self.main
        t = np.gradient(self.q, axis=0); self.t = t / np.maximum(np.hypot(*t.T), 1e-6)[:, None]; self.n = np.c_[-self.t[:, 1], self.t[:, 0]]
        (x0, z0), (x1, z1), f = self.q.min(0), self.q.max(0), self.half + FAR; self.box = g.box(x0 - f, z0 - f, x1 + f, z1 + f); X, Z = np.meshgrid(g.xs[self.box[1]], g.zs[self.box[0]]); p = np.c_[X.ravel(), Z.ravel()]
        d, i = cKDTree(self.q).query(p, k=min(3, len(self.q)), distance_upper_bound=f); ok = np.isfinite(d); self.i = np.where(ok, i, 0); w = np.where(ok, 1 / (np.where(ok, d, 1) + .2)**2, 0); self.w = w / np.maximum(w.sum(1), 1e-9)[:, None]
        self.e = np.where(ok[:, 0], np.maximum(np.abs(((p - self.q[self.i[:, 0]]) * self.n[self.i[:, 0]]).sum(1)), d[:, 0] - STEP) - self.half, 99).reshape(X.shape); self.two = np.zeros(len(self.q), bool)
        d, i = flow.query(self.q, distance_upper_bound=self.half + 30); ok = np.isfinite(d); w, y, lake = Q[np.where(ok, i, 0), 2:].T; self.wet = ok & (d < w + np.where(lake > 0, 0, self.half + 3)); self.low = np.where(self.wet, y + np.where(lake > 0, .6, 1.2), -1e3); a = self.across(g, H); self.bank = self.wet & (lake < 1); self.y0 = self.height(a)
    def height(self, a: np.ndarray) -> np.ndarray: return np.maximum(np.where(self.bank, a.max(0), a.mean(0)), self.low)      # beside a river as high as its land side
    def across(self, g: object, H: np.ndarray) -> np.ndarray: return np.array([g.at(H, *(self.q + self.n * self.half * t).T) for t in np.linspace(-1, 1, 7)])
    def spread(self, v: np.ndarray) -> np.ndarray: return (self.w * v[self.i]).sum(1).reshape(self.e.shape)

def twins(S: list[Street]) -> None:
    """two carriageways of one street lie at one height"""
    O = [s for s in S if s.main]; o = np.cumsum([0] + [len(s.q) for s in O]); q, t, n, y = (np.concatenate([getattr(s, a) for s in O]) for a in ("q", "t", "n", "y0")); h, k, one = (np.repeat([f(m, s) for m, s in enumerate(O)], np.diff(o)) for f in (lambda m, s: s.half, lambda m, s: m, lambda m, s: s.one))
    d, i = cKDTree(q).query(q, k=40, distance_upper_bound=40); ok = np.isfinite(d); i = np.where(ok, i, 0); way = (t[i] * t[:, None]).sum(2); aside = np.abs(((q[i] - q[:, None]) * n[:, None]).sum(2)); ok &= (k[i] != k[:, None]) & (aside > .8 * d) & (d < h[i] + h[:, None] + np.where(one[i] & one[:, None] & (way < 0), 14, 3)) & (np.abs(way) > .8)
    two = ok.any(1); near = ok & (np.cumsum(ok, 1) <= 4)
    for _ in range(4): y = np.where(two, (y + (y[i] * near).sum(1) / np.maximum(near.sum(1), 1)) / 2, y)      # three or four side by side too
    for a, b, s in zip(o, o[1:], O): s.y0, s.two = y[a:b], two[a:b]

def profile(y: np.ndarray, fixed: np.ndarray) -> np.ndarray:
    """the height along a street: bends evened out, held where other ground says it"""
    y = y.copy(); free = ~fixed[1:-1]
    for _ in range(60): y[1:-1] += np.diff(y, 2) / 4 * free
    return y

def level(g: object, H: np.ndarray, J: dict, lock: np.ndarray, flow: cKDTree, Q: np.ndarray, shore: np.ndarray) -> tuple[np.ndarray, np.ndarray, int]:
    """wide streets first; what one has laid level the next ones keep to, and each shapes only the ground that is nearest to it"""
    held = lock.copy(); done = 0; old = H.copy(); E = np.full(H.shape, 99.); room = np.zeros(H.shape); S = [s for r in J["roads"] if r["cls"] != "path" and "dk" not in r for s in [Street(g, H, r, flow, Q)] if len(s.q) > 2]; S.sort(key=lambda s: -s.half); twins(S)
    for s in S: near = s.e < E[s.box]; E[s.box] = np.where(near, s.e, E[s.box]); room[s.box] = np.where(near, s.side - .6, room[s.box])
    for s in S:
        b = s.box; a = s.across(g, H); k = np.clip(np.rint((s.q - [g.x0, g.z0]) / 2).astype(int), 0, [g.w - 1, g.h - 1]); fixed = held[k[:, 1], k[:, 0]]; on = ((a.max(0) - a.min(0) > LEAN) | (np.abs(a[3] - s.y0) > LEAN) & (s.two | s.wet) & ~fixed); high = s.height(a)
        if on.any():
            part = gaussian_filter1d(maximum_filter1d(on.astype(float), 9), 2.5); aim = s.spread(profile(np.where(fixed, a[3], np.where(s.two, s.y0, high)), fixed | (part < .02))); o = np.maximum(s.e - s.side, 0); bank = np.where(s.e < FAR - 1, np.where(shore[b], 2.5 * np.maximum(s.e - .6, 0), .45 * o + .07 * o**2), 1e3)
            H[b] += (np.clip(H[b], aim - bank, aim + bank) - H[b]) * ss(s.spread(part) * 1.6) * (~held[b] & ((s.e < E[b] + .01) | (s.e < 0))); done += int(on.sum())
        held[b] |= (s.e < 1.) & ((s.e < E[b] + .01) | (s.e < 0))
    soft = (np.abs(H - old) > .02) & (E > room) & ~lock & ~shore
    for _ in range(10): H += np.where(soft, (np.roll(H, 1, 0) + np.roll(H, -1, 0) + np.roll(H, 1, 1) + np.roll(H, -1, 1)) / 4 - H, 0) * .8
    return H, np.abs(H - old) > .02, done

def plant(name: str, rise: object) -> None:
    """trees whose height is written down stand on the moved ground again"""
    home = Path(__file__).resolve().parents[3] / f"src/city/{name}"
    for f, wide, up in (("crowns.json", 5, 1), ("pines.json", 5, 1), ("landmarks/darulaman/strip.json", 3, 2)):
        if not (home / f).exists(): continue
        J = json.loads((home / f).read_text()); rows = [np.reshape(q["trees"] if wide == 5 else q, (-1, wide)) for q in (J if wide == 5 else [J])]
        for q, a in zip(J, rows): a[:, up] = (a[:, up] + rise(a[:, 0], a[:, 3 - up])).round(2); q.update(trees=a.ravel().tolist()) if wide == 5 else None
        (home / f).write_text(json.dumps(J if wide == 5 else rows[0].tolist(), separators=(",", ":")).replace(".0,", ",").replace(".0]", "]") + "\n")

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("out", type=Path); a.add_argument("--look", action="store_true"); a = a.parse_args(); t0 = time.time(); _, g = load(a.name, False); D = a.out / a.name; J = json.loads((D / "valley.json").read_text()); H, raw = read(g, D); old = H.copy()
    lock = np.zeros(g.shape, bool); rim = np.minimum(np.minimum(g.xs - g.wx, g.wx + g.wide - g.xs)[None], np.minimum(g.zs - g.wz, g.wz + g.deep - g.zs)[:, None]); lock |= rim < 24
    def shut(p: np.ndarray, far: np.ndarray) -> None:
        for (x, z), r in zip(p, far): s = g.box(x - r, z - r, x + r, z + r); X, Z = np.meshgrid(g.xs[s[1]], g.zs[s[0]]); lock[s] |= np.hypot(X - x, Z - z) < r
    own = np.zeros(g.shape, bool); hand = shapely.union_all([shapely.make_valid(shapely.Polygon(np.reshape(o["p"], (-1, 2)))).buffer(2) for o in json.loads(subprocess.run(["node", str(Path(__file__).parent / "byhand.mjs"), a.name], capture_output=True, check=True).stdout) if len(o["p"]) > 5 and not o.get("street")])      # their heights were measured on the ground as it is
    for q in shapely.get_parts(hand): x0, z0, x1, z1 = q.bounds; s = g.box(x0, z0, x1, z1); X, Z = np.meshgrid(g.xs[s[1]], g.zs[s[0]]); own[s] |= shapely.contains_xy(q, X, Z)
    done = water.spans(g, H, J, own); lock |= own
    for b in J["bridges"]: o, u, v = water.frame(b); f = b["len"] / 2 + 14 + b["w"]; s = g.box(o[0] - f, o[1] - f, o[0] + f, o[1] + f); X, Z = np.meshgrid(g.xs[s[1]] - o[0], g.zs[s[0]] - o[1]); lock[s] |= (np.abs(X * u[0] + Z * u[1]) < b["w"] / 2 + 3) & (np.abs(X * v[0] + Z * v[1]) < b["len"] / 2 + 14)
    for k in J.get("decks", []): p = np.reshape(k["p"], (-1, 5))[:, :2]; q = dense(p, 3.)[0]; shut(q, np.full(len(q), k["half"] + (22 if k["k"] == "fly" else 3)))
    if (f := Path(__file__).resolve().parents[3] / f"src/city/{a.name}/river.json").exists(): v = np.array(json.loads(f.read_text())["at"]); shut((v[:, :2] + v[:, 4:6]) / 2, np.hypot(*(v[:, :2] - v[:, 4:6]).T) / 2 + 4)      # so were the tops of the river walls
    open_, Q, shore = {i for i, _, _ in water.rivers(J, a.name)}, [], np.zeros(g.shape, bool)
    for i, w in enumerate(J["rivers"]):       # a street may take a part of the river's guessed width; the reach between walls stays as it is
        p = np.reshape(w["p"], (-1, 2)); q, u, e = dense(p, 2.); lake = w["w"] >= water.LAKE
        if lake or i in open_: Q.append(np.c_[q, np.full(len(q), w["w"] / 2), np.interp(u, e, w["y"]), np.full(len(q), float(lake))])
        if not lake: shut(q, np.full(len(q), w["w"] * (.5 - water.INTO) if i in open_ else w["w"] / 2 + 3))
        if i in open_: was, lock = lock, np.zeros_like(lock); shut(q, np.full(len(q), w["w"] / 2 + 3)); shore |= lock; lock = was
    Q = np.concatenate(Q); H, moved, n = level(g, H, J, lock, cKDTree(Q[:, :2]), Q, shore); moved |= done; H = np.where(moved, np.rint(H * 100) / 100, old); say("streets made level, km", round(n * STEP / 1000, 1), "ground moved, ha", round(moved.sum() * 4 / 1e4, 1), "up to", round(float((H - old).max()), 1), "and", round(float((H - old).min()), 1), "m; seconds", round(time.time() - t0))
    if a.look or not moved.any(): return
    on = moved.astype(np.float32)
    for r in J["roads"]:
        p = np.reshape(r["p"], (-1, 3)); m = g.at(on, p[:, 0], p[:, 2]) > .5
        if m.any() and "dk" not in r: p[m, 1] = g.at(H, p[m, 0], p[m, 2]); r["p"] = [round(float(v), 2) for v in p.ravel()]
    for b in [b for b in J["bridges"] if "add" in b]:      # and its line lies on the new decks
        o, u, v = water.frame(b)
        for r in J["roads"]:
            p = np.reshape(r["p"], (-1, 3)); m = (np.abs((p[:, [0, 2]] - o) @ u) < b["w"] / 2) & (np.abs((p[:, [0, 2]] - o) @ v) < b["len"] / 2 + 2)
            if m.any() and "dk" not in r: p[m, 1] = b["y"]; r["p"] = [round(float(v), 2) for v in p.ravel()]
    for v in J["nodes"]:
        if g.at(on, np.array([v[0]]), np.array([v[2]]))[0] > .5: v[1] = round(float(g.at(H, np.array([v[0]]), np.array([v[2]]))[0]), 2)
    keep(g, D, J, raw, H, moved); plant(a.name, lambda x, z: g.at(H, x, z) - g.at(old, x, z)); say("seconds", round(time.time() - t0))

if __name__ == "__main__": main()
