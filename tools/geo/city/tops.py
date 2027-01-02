# Gives hilltops back what bare() in ground.py took from them before it knew tops(): built summits had become pits up to 20 m deep. Works on the finished files of a city, so nothing has to be fetched or built anew:
# uv run --with numpy --with scipy --with pillow --with shapely --with rasterio --with numba python -I tools/geo/city/tops.py kabul <Copernicus heights.tif> <public/data>
# Fields above "fields_below" of cities/<name>.json, where no water reaches, become open ground.
# Moves the ground, the roads on it (level across, with even slopes), nodes, houses and the light layer. A second run finds nothing left to do; a city built with today's ground.py does not need it.
import argparse, json, struct, sys, zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np
from scipy.ndimage import label, maximum_filter1d
from scipy.spatial import cKDTree
import ground, valley
from frame import load
from valley_lib import C, CURVE, blur, dense, say, ss, stretch

M = 577
def read(g: object, D: Path) -> tuple[np.ndarray, dict]:
    """heights of the whole city, and for each tile its list and what follows the heights in its file"""
    raw = {}; H = np.zeros(g.shape)
    for i, k in g.tiles:
        b = zlib.decompress((D / f"{i}_{k}.bin").read_bytes()); n = struct.unpack("<II", b[:8])[1]; j = json.loads(b[8:8 + n]); o = 8 + n; lo, hi = (np.frombuffer(b, np.uint8, M * M, o + e * M * M).reshape(M, M).astype(np.int64) for e in (0, 1)); H[g.tile(i, k)] = (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"]; raw[i, k] = j, b[o + 2 * M * M:]
    return H, raw

def keep(g: object, D: Path, J: dict, raw: dict, H: np.ndarray, moved: np.ndarray) -> None:
    """writes the moved ground, the houses that stand on it and the light layer"""
    on = moved.astype(np.float32); zone = blur(on, 8) > 1e-4
    def house(b: dict) -> dict:
        if not zone[g.iz(b["p"][1]), g.ix(b["p"][0])]: return b
        p = np.reshape(b["p"], (-1, 2)); e = np.concatenate([p + (np.roll(p, -1, 0) - p) * t for t in np.arange(0, 1, .25)])
        if not g.at(on, *e.T).any(): return b
        v = g.at(H, *e.T); return b | dict(y=round(max(float(v[:len(p)].mean()), float(v.max()) - b["h"] * .5), 2), lo=round(float(v.min()), 2))
    cm = np.rint(H * 100).astype(np.int64); done, B, where = {}, [], []
    def tile(t: tuple[int, int]) -> tuple:
        s = g.tile(*t); j, rest = raw[t]; f = D / f"{t[0]}_{t[1]}.bin"; j = j | dict(own=[house(b) for b in j["own"]], near=[house(b) for b in j["near"]])
        if moved[s].any(): q = cm[s]; b = int(np.floor(q.min() / 100)); v = np.zeros((M + 1, M + 1), np.int64); v[1:, 1:] = q - b * 100; r = ((v[1:, 1:] - v[1:, :-1] - v[:-1, 1:] + v[:-1, :-1]) % 65536).astype("<u2"); n = valley.text(j | dict(base=b)); valley.put(f, zlib.compress(b"".join([struct.pack("<II", valley.MAGIC, len(n)), n, (r & 255).astype(np.uint8).tobytes(), (r >> 8).astype(np.uint8).tobytes(), rest]), 9)); say("tile", *t)
        return t, valley.unpack(f, t), j["own"]
    with ThreadPoolExecutor() as ex:      # packing takes seconds a tile
        for t, v, own in ex.map(tile, g.tiles): done[t] = v; B += own; where += [t] * len(own)
    J["tiles"] = [done[t][0] for t in sorted(done)]; was = (D / "light.bin").read_bytes(); valley.put(D / "light.bin", valley.light(g, done, cm, B, np.array(where))); valley.put(D / "valley.json", json.dumps(J, ensure_ascii=False, separators=(",", ":")).encode()); say("light.bin", len(zlib.decompress(was)), "->", len(zlib.decompress((D / "light.bin").read_bytes())), "bytes unpacked")

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("dem", type=Path); a.add_argument("out", type=Path); a.add_argument("--look", action="store_true", help="says what it would do and writes nothing"); a = a.parse_args(); city, g = load(a.name, False); D = a.out / a.name; J = json.loads((D / "valley.json").read_text()); H, raw = read(g, D)
    if (high := city.get("fields_below")) and not a.look:
        n = 0
        for t, (j, rest) in raw.items():
            r = np.frombuffer(rest, np.uint8).copy(); dry = (r[:M * M] > 0) & (H[g.tile(*t)].ravel() > high); f = D / f"{t[0]}_{t[1]}.bin"
            if dry.any(): n += int(dry.sum()); [np.putmask(r[e * M * M:(e + 1) * M * M], dry, 0) for e in (0, 3, 6)]; rest = r.tobytes(); raw[t] = j, rest; b = zlib.decompress(f.read_bytes()); valley.put(f, zlib.compress(b[:len(b) - len(rest)] + rest, 9))
        say("dry fields taken out, ha", round(n * C * C / 1e4, 1))
    L = ground.CELL; x, z = np.arange(g.x0 - 64, g.xs[-1] + 65, L), np.arange(g.z0 - 64, g.zs[-1] + 65, L); h = g.picture(a.dem, x, z, 3) - city["base"] - ((x - g.bx)[None]**2 + (z - g.bz)[:, None]**2) * CURVE
    big = lambda q, order=3: stretch(q, (g.zs - z[0]) / L, (g.xs - x[0]) / L, order); lost = blur(np.maximum(big(blur(h, 1.)) - H, 0), 4); parts, _ = label(lost > 2); deep = np.zeros(parts.max() + 1); np.maximum.at(deep, parts.ravel(), (lost * (big(ground.tops(h), 1) > .5)).ravel()); deep[0] = 0; up = np.clip(big(ground.tops(h), 1), 0, 1) * blur((deep > 6)[parts].astype(np.float32), 6)
    lift = np.maximum(big(blur(h, .5)) - H, 0) * up; lift[lift < .05] = 0; rim = np.minimum(np.minimum(g.xs - g.wx, g.wx + g.wide - g.xs)[None], np.minimum(g.zs - g.wz, g.wz + g.deep - g.zs)[:, None]); lift *= ss((rim - 200) / 100); old = H.copy()      # the edge lies on the lines of the far ground
    if lift.max() < 6: say("nothing to do, largest lift", lift.max().round(1)); return
    todo = []
    for r in J["roads"]:                          # the way along the middle keeps its bends and gets even slopes
        p = np.reshape(r["p"], (-1, 3)); q, u, s = dense(p[:, [0, 2]], 3.)
        if g.at(lift, *q.T).max() > .3: todo.append([r, p, q, u, s, np.interp(u, s, p[:, 1]) + g.at(lift, *q.T)])
    end = {n: [] for t in todo for n in (t[0]["a"], t[0]["b"])}
    for turn in range(500):
        for v in end.values(): v.clear()
        for t in todo:
            y = t[5]
            if len(y) > 2: k = np.abs(np.diff(y)) / (t[3][1] - t[3][0]) > .3; k = maximum_filter1d(k.astype(int), 9) > 0; y[1:-1] += np.diff(y, 2) / 4 * ((turn < 60) | k[1:] | k[:-1])      # first all of it, then only where it is steep
            end[t[0]["a"]].append(t[5][min(1, len(y) - 1)]); end[t[0]["b"]].append(t[5][max(-2, -len(y))])
        for t in todo:
            for n, e in ((t[0]["a"], 0), (t[0]["b"], -1)):
                if len(end[n]) > 1: t[5][e] = np.mean(end[n])
    for r, p, q, u, s, y in todo: p[:, 1] = np.interp(s, u, y); r["p"] = [round(float(v), 2) for v in p.ravel()]; J["nodes"][r["a"]][1], J["nodes"][r["b"]][1] = round(float(y[0]), 2), round(float(y[-1]), 2)
    S = np.concatenate([np.c_[t[2], t[5], np.full(len(t[2]), t[0]["w"] / 2)] for t in todo]); H += lift; f = np.flatnonzero(g.around(S[:, :2], 24)); q = np.c_[g.xs[f % g.w], g.zs[f // g.w]]; d, i = cKDTree(S[:, :2]).query(q, k=4, workers=-1); e = np.maximum(d - S[i, 3], 0); w = 1 / (e + .35)**3; y = (w * S[i, 2]).sum(1) / w.sum(1); t = 1 - ss((e.min(1) - 1.2) / 10); H.ravel()[f] += (y - H.ravel()[f]) * t
    H = np.rint(H * 100) / 100; moved = np.abs(H - old) > .02; say("ground moved, ha", round(moved.sum() * C * C / 1e4, 1), "most", (H - old).max().round(1), "roads", len(todo), "steepest", max(float(np.abs(np.diff(v[5]) / np.diff(v[3])).max()) for v in todo))
    for n in range(1, len(deep)):
        m = (parts == n) & (lift > 6)
        if m.any(): k, i = np.unravel_index(np.argmax(np.where(m, H - old, 0)), H.shape); say("hill at", g.xs[i], g.zs[k], "from", round(float(old[k, i]), 1), "to", round(float(H[k, i]), 1))
    if a.look: return
    keep(g, D, J, raw, H, moved)

if __name__ == "__main__": main()
