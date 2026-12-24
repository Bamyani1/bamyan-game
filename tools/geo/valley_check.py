# Reads the finished valley files back and tests them: format, borders, outer edge, roads, water, houses, trees, sizes. Ends with 1 when something is wrong.
# uv run --with numpy --with scipy --with pillow --with shapely --with numba --with rasterio python -I tools/geo/valley_check.py <public/data>
import io, json, math, re, struct, sys, zlib
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from PIL import Image
from scipy.ndimage import minimum_filter
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from valley_cover import town_plots
from valley_base import far_cells, far_triangles, heights_far, viewshed
from valley_ground import rims
from valley_lib import C, FH, FR, HALF, M, STAY, T, Far, Grid, Town, blur, dense, pausable, room

BAD: list[str] = []
def test(name: str, ok: bool, *info: object) -> None:
    print("ok  " if ok else "BAD ", name, *info, flush=True)
    if not ok: BAD.append(name)

def read(f: Path) -> dict:
    b = zlib.decompress(f.read_bytes()); magic, l = struct.unpack("<II", b[:8]); j = json.loads(b[8:8 + l]); o = 8 + l; S = M * M; r = np.frombuffer(b, np.uint8, 2 * S, o).astype(np.int64); u = np.cumsum(np.cumsum((r[:S] + 256 * r[S:]).reshape(M, M), 0), 1) % 65536; o += 2 * S
    p = np.frombuffer(b, np.uint8, 9 * S, o).reshape(9, M, M); o += 9 * S; n = j["trees"]; xz = np.frombuffer(b, "<u2", 2 * n, o); q = np.frombuffer(b, np.uint8, 3 * n, o + 4 * n).reshape(3, n); o += 7 * n; im = Image.open(io.BytesIO(b[o:o + j["webp"]]))
    assert magic == 0x31545642 and l % 4 == 0 and o + j["webp"] == len(b) and im.size == (M, M) and im.format == "WEBP"
    return dict(j=j, cm=u + 100 * j["base"], p=p, x=xz[:n], z=xz[n:], q=q, color=np.asarray(im.convert("RGB")), size=f.stat().st_size)

def main() -> None:
    pausable(); D = Path(sys.argv[1]); V = json.loads((D / "valley/valley.json").read_text()); tiles = [tuple(t[:2]) for t in V["tiles"]]; g = Grid(tiles); town = Town(D); far = Far(np.fromfile(D / "far_height.bin", "<u2"), town); Q = {t: read(D / f"valley/{t[0]}_{t[1]}.bin") for t in tiles}; print(len(tiles), "tiles")
    test("tile list", all([q["j"]["base"], math.floor(q["cm"].min() / 100), math.ceil(q["cm"].max() / 100)] == list(v[2:]) and (q["j"]["i"], q["j"]["k"]) == tuple(v[:2]) for v, q in zip(V["tiles"], Q.values())) and len(list((D / "valley").glob("*_*.bin"))) == len(tiles))
    test("plot kinds 0 to 10", all(q["p"][6].max() <= 10 and (q["p"][6][q["p"][0] > 127] >= 1).all() for q in Q.values()))
    # ---- borders: put every tile with its rim on one big grid; what lies under two of them has to be the same
    H = np.full(g.shape, np.iinfo(np.int64).min); P = np.zeros((9, *g.shape), np.uint8); worst = other = 0
    for t, q in Q.items():
        s = g.tile(*t); h = H[s]; m = h > -10**9; worst = max(worst, int(np.abs(h - q["cm"])[m].max(initial=0))); other += int((P[(slice(None), *s)] != q["p"])[:, m].sum()); H[s] = q["cm"]; P[(slice(None), *s)] = q["p"]
    test("heights where tiles overlap", worst == 0, "largest difference cm", worst); test("pictures where tiles overlap", other == 0, "different samples", other)
    c, k = g.core_part(); m = H[c] > -10**9; d = np.abs(H[c] - np.rint(town.h[k] * 100))[m].max(initial=0); test("heights against the town", d == 0, "largest difference cm", int(d), "samples", int(m.sum()))
    ref = np.concatenate([np.moveaxis(town.A, 2, 0), np.moveaxis(town.B, 2, 0), np.moveaxis(town_plots(town)[2], 2, 0)])[(slice(None), *k)]; test("pictures against the town", int((ref != P[(slice(None), *c)])[:, m].sum()) == 0)
    out, rim = rims(g); full = set(map(tuple, json.loads((Path(sys.argv[2]) if len(sys.argv) > 2 else D).read_text()))) if len(sys.argv) > 2 else set(tiles)
    src = re.search(r"of \[(\[0, H, H / 128\].*?\])\]\)", (Path(__file__).resolve().parents[2] / "src/world/terrain.ts").read_text())[1].replace("H / 128", "16").replace("F.half", str(FH)).replace("H", str(HALF)); half = [a + (b - a) * i / n for a, b, n in json.loads(f"[{src}]") for i in range(n)] + [FH]
    test("far lines as in terrain.ts", len(far.lines) == 2 * len(half) - 1 and np.allclose(far.lines[len(half) - 1:], half), len(far.lines), "lines")
    if full == set(tiles): e = np.abs(H[np.rint((out[:, 1] - g.z0) / C).astype(int), np.rint((out[:, 0] - g.x0) / C).astype(int)] / 100 - far.mesh(*out.T)); test("outer edge on the lines of the far ground", e.max() < .011, "largest difference m", e.max().round(4), "samples", len(e))
    if full == set(tiles): far_seen(D, tiles, g, H)
    m = H > -10**9; h = np.where(m, H / 100., np.nan); ground_m = np.where(m, H / 100., -500.).astype(np.float32); at = lambda x, z: g.at(ground_m, x, z); inner = np.zeros(g.shape, bool)
    for t in tiles: inner[g.tile(*t, 0)] = True
    # walls of red rock (Kalu gorge) rise up to 11 m over 2 m
    jump = max(np.nanmax(np.abs(np.diff(np.where(inner, h, np.nan), axis=a))) for a in (0, 1)); second = [np.nanmax(np.abs(np.diff(np.where(inner, h, np.nan), 2, axis=a))) for a in (0, 1)]; test("no steps in the ground", jump < 12, "largest step over 2 m", round(float(jump), 2), "largest kink", np.round(second, 2)); gz, gx = np.gradient(h, 2.); sl = np.hypot(gx, gz)
    # ---- roads
    n0 = len(town.J["nodes"]); N = [n for n in town.J["nodes"]] + V["nodes"]; gap = [max(math.dist(r["p"][:3], N[r["a"]]), math.dist(r["p"][-3:], N[r["b"]])) for r in V["roads"]]; test("roads start and end at their nodes", max(gap) < .15, "largest gap m", round(max(gap), 3)); test("town nodes in use", True, len({v for r in V["roads"] for v in (r["a"], r["b"]) if v < n0}))
    area, rimline = g.area, g.area.union(g.town).boundary; far_in = [p for r in V["roads"] for p in np.array(r["p"]).reshape(-1, 3) if not area.buffer(2.1, join_style="mitre").covers(Point(p[0], p[2]))]
    if full == set(tiles): test("every point of a road lies in a tile", not far_in, len(far_in), [list(p) for p in far_in[:4]])
    def lines(R: list[dict]) -> list[tuple[dict, np.ndarray]]: return [(r, np.array(r["p"]).reshape(-1, 3)) for r in R]
    grade = lambda p: np.abs(np.diff(p[:, 1])) / np.maximum(np.hypot(np.diff(p[:, 0]), np.diff(p[:, 2])), 1); ref = {}
    for name, R in (("town", town.J["roads"]), ("valley", V["roads"])):
        for kind, f in (("wide", lambda r: r["w"] >= 5), ("lanes", lambda r: 3 <= r["w"] < 5)): a = np.concatenate([grade(p) for r, p in lines(R) if f(r) and len(p) > 2] or [np.zeros(1)]); ref[name, kind] = np.percentile(a, [50, 95, 99, 100]).round(3)
    for kind in ("wide", "lanes"): a, b = ref["valley", kind], ref["town", kind]; test(f"steepness of {kind}", a[1] <= max(b[1] * 1.6, .16) and a[3] <= max(b[3] * 1.35, .5), "p50 p95 p99 max", a, "in the town", b)
    steep = {k: [(round(float(v), 2), round(float(q[0])), round(float(q[2]))) for r, p in lines(V["roads"]) if f(r) and len(p) > 2 for v, q in zip(grade(p), p) if v > c and room(tiles, q[0], q[2])[0] >= STAY] for k, f, c in (("wide", lambda r: r["w"] >= 5, .23), ("lanes", lambda r: 3 <= r["w"] < 5, .26))}
    test("a car gets up every road", len(steep["wide"]) < 5 and max(steep["wide"], default=(0,))[0] < .27, "spots over 0.23:", len(steep["wide"]), sorted(steep["wide"])[-4:], "| lanes over 0.26:", len(steep["lanes"]), sorted(steep["lanes"])[-4:])
    side, up, spots = [], [], []; B = [(b, np.array([math.sin(b["yaw"]), math.cos(b["yaw"])])) for b in V["bridges"]]
    for r, p in lines(V["roads"]):
        if len(p) < 3 or r["w"] < 3: continue
        q = p[:, ::2]; t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]] * (r["w"] / 2 * .9); a, b = at(*(q + n).T), at(*(q - n).T); mid = at(*q.T); ok = (a > -490) & (b > -490) & (mid > -490) & np.array([rimline.distance(Point(v)) > 24 for v in q]); away = np.array([all(math.dist(v, (x["x"], x["z"])) > x["len"] / 2 + 8 for x, _ in B) for v in q]); ok[:2] = ok[-2:] = False
        side += (np.abs(a - b) / (r["w"] * .9))[ok & away].tolist(); u = (np.max([a, b, mid], 0) - p[:, 1])[ok]; up += u.tolist(); spots += [(round(float(v), 2), *w.round().tolist()) for v, w in zip(u, q[ok]) if v > .45]
    test("roads level across", np.percentile(side, 99) < .12, "side slope p50 p95 p99 max", np.percentile(side, [50, 95, 99, 100]).round(3)); test("ground does not stick through roads", len(spots) < .002 * len(up), "above the road by p99 max", np.percentile(up, [99, 100]).round(2), "over 45 cm:", len(spots), sorted(spots)[-4:])
    ov = []
    for b, f in B:
        if not area.contains(Point(b["x"], b["z"])): continue
        s = np.linspace(-b["len"] / 2 + .5, b["len"] / 2 - .5, 15); w = np.linspace(-b["w"] / 2, b["w"] / 2, 5); X, W = np.meshgrid(s, w); v = at(b["x"] + X.ravel() * f[0] + W.ravel() * f[1], b["z"] + X.ravel() * f[1] - W.ravel() * f[0]); ov.append((round(float(v.max() - b["y"]), 2), b["x"], b["z"]))
    past = []
    for b, f in B:                                   # the whole width of the road stays on its bridge, all along it
        for r, p in lines(V["roads"]):
            d = dense(p[:, ::2], .5)[0] - [b["x"], b["z"]]; k = (np.abs(d @ f) < b["len"] / 2) & (np.abs(d @ [f[1], -f[0]]) < 4)
            if k.any(): past.append((round(float(np.abs(d[k] @ [f[1], -f[0]]).max()) + r["w"] / 2 - b["w"] / 2, 2), b["x"], b["z"]))
    test("roads stay on their bridges", max(past)[0] < .1, "road beyond the side of the bridge, m", sorted(past)[-3:])
    close = []
    for b, f in B:                                   # railings end before the roads that meet at the end of a bridge
        near = [(LineString(p[:, ::2]), r["w"] / 2) for r, p in lines(V["roads"]) if r["w"] >= 3 and len(p) > 1 and np.hypot(*(p[:, ::2] - [b["x"], b["z"]]).T).min() < 30]; c = b.get("cut", [0] * 4)
        for i, s in enumerate((-1, 1)):
            for t in np.arange(-b["len"] / 2 + c[2 * i], b["len"] / 2 - c[2 * i + 1] + .01, .5): q = Point(np.array([b["x"], b["z"]]) + f * t + np.array([f[1], -f[0]]) * s * b["w"] / 2); close.append((round(min((g.distance(q) - w for g, w in near), default=9.), 2), b["x"], b["z"]))
    test("no railing stands in a road", min(close)[0] > .2, "from the edge of the nearest road, m", sorted(close)[:3])
    test("ground does not stick through bridges", all(v[0] < .06 for v in ov), sorted(ov)[-3:])
    # ---- water
    rise, dry, low = 0., [], []
    for r in V["rivers"]:
        p = np.array(r["p"]).reshape(-1, 2); y = np.array(r["y"]); assert len(p) == len(y); rise = max(rise, float(np.diff(y).max())); q, u, s = dense(p, 3.); ok = np.array([area.contains(Point(v)) and rimline.distance(Point(v)) > 40 for v in q]); v = at(*q.T); w = np.interp(u, s, y); ok &= v > -490; dry += (v - w)[ok].tolist()
        t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; n = np.c_[-t[:, 1], t[:, 0]]; bank = np.min([np.max([at(*(q + sg * n * (r["w"] / 2 + d)).T) for d in (1.5, 3, 5)], 0) for sg in (1, -1)], 0); low += (bank - w)[ok].tolist()
    test("water never runs uphill", rise <= .001, "largest rise m", round(rise, 3)); test("river beds lie under the water", np.mean(np.array(dry) > -.1) < .02, "share of dry spots", round(float(np.mean(np.array(dry) > -.1)), 4)); test("water stays between its banks", np.mean(np.array(low) < -.1) < .02, "share over the bank", round(float(np.mean(np.array(low) < -.1)), 4), "bank above water p50 p95", np.percentile(low, [50, 95]).round(2))
    ends = []
    for r in V["rivers"]:
        p = np.array(r["p"]).reshape(-1, 2)
        for e in (0, -1):
            if max(abs(p[e])) < HALF + 1: ends.append(min(math.hypot(*(p[e] - [a, b])) + abs(r["y"][e] - v) for o in town.J["rivers"] for (a, b), v in interp(o)))
    test("rivers go on from the town", all(v < 1.2 for v in ends), "distance and level m", np.round(ends, 2))
    # ---- houses
    own = [b for q in Q.values() for b in q["j"]["own"]]; poly = [Polygon(np.array(b["p"]).reshape(-1, 2)) for b in own]; tr = STRtree(poly); test("houses", all(p.is_valid and p.area > 5 for p in poly), len(own), "without a valid outline", sum(not p.is_valid for p in poly))
    RL = [LineString(p[:, ::2]).buffer(r["w"] / 2) for r, p in lines(V["roads"]) if len(p) > 1]; WL = [LineString(np.array(r["p"]).reshape(-1, 2)).buffer(r["w"] / 2) for r in V["rivers"]]; hit = lambda S: sum(any(s.intersection(poly[i]).area > .3 for i in [i]) for s in S for i in tr.query(s, predicate="intersects"))
    a, b = hit(RL), hit(WL); test("no house on a road", a == 0, a); test("no house in the water", b == 0, b); a = sum(poly[i].intersection(p).area > .5 for j, p in enumerate(poly) for i in tr.query(p) if i > j); test("houses do not overlap", a <= len(own) * .001, a)
    twn = [Polygon(np.array(b["p"]).reshape(-1, 2)) for b in town.houses if max(map(abs, b["p"])) > HALF - 40]; a = sum(poly[i].intersection(p).area > .3 for p in twn for i in tr.query(p)); test("no house in a house of the town", a == 0, a)
    f = np.array([[b["y"], b["lo"], at(b["p"][0::2], b["p"][1::2]).min(), at(b["p"][0::2], b["p"][1::2]).max(), b["h"]] for b in own]); test("houses stand on the ground", (np.abs(np.minimum(f[:, 2] - f[:, 1], 0)) < .05).all() and (f[:, 3] - f[:, 0] < f[:, 4] * .5 + .05).all(), "lowest ground under the floor p95 max", np.percentile(f[:, 0] - f[:, 1], [95, 100]).round(2), "town", np.percentile([b["y"] - b["lo"] for b in town.houses], [95, 100]).round(2))
    # ---- trees
    n = {t: len(q["x"]) for t, q in Q.items()}; X = np.concatenate([np.c_[q["x"] / 32 - HALF + T * t[0], q["z"] / 32 - HALF + T * t[1]] for t, q in Q.items()]); pic = lambda k: P[k][np.rint((X[:, 1] - g.z0) / C).astype(int), np.rint((X[:, 0] - g.x0) / C).astype(int)]
    kd = STRtree([Point(p) for p in X]); a = sum(len(kd.query(s, predicate="intersects")) for s in RL); b = sum(len(kd.query(s, predicate="intersects")) for s in WL); c_ = sum(len(kd.query(s, predicate="intersects")) for s in poly); test("no tree on a road", a == 0, a); test("no tree in the water", b == 0, b); test("no tree in a house", c_ == 0, c_); low = sum(int((q["q"][0] == 3).sum()) for q in Q.values()); test("number of trees", sum(n.values()) - low < 130000 and low < 50000, sum(n.values()) - low, "low growth", low, "most in a tile", max(n.values()))
    # ---- light.bin
    b = zlib.decompress((D / "valley/light.bin").read_bytes()); l = struct.unpack("<I", b[:4])[0]; j = json.loads(b[4:4 + l]); o = 4 + l; same = [(t["i"], t["k"]) for t in j["tiles"]] == sorted(tiles); dy = 0.
    for t in j["tiles"]:
        q = Q[t["i"], t["k"]]; h = np.frombuffer(b, "<u2", 33 * 33, o).reshape(33, 33).astype(np.int64); same &= bool((h + 100 * q["j"]["base"] == q["cm"][32:-32, 32:-32][::16, ::16]).all()); o += 2 * 33 * 33 + 14 * t["houses"]; m_ = t["trees"]; same &= t["houses"] == len(q["j"]["own"]) and m_ == len(q["x"]); x, z, y = (np.frombuffer(b, d, m_, o + 2 * m_ * i) for i, d in enumerate(("<u2", "<u2", "<i2"))); q3 = np.frombuffer(b, np.uint8, 3 * m_, o + 6 * m_).reshape(3, m_); o += 9 * m_
        same &= bool((x == q["x"]).all() and (z == q["z"]).all() and (q3 == q["q"]).all()); dy = max(dy, float(np.abs(y / 16 + q["j"]["base"] - at(x / 32 - HALF + T * t["i"], z / 32 - HALF + T * t["k"])).max(initial=0)))
    test("light.bin agrees with the tiles", same and o == len(b) and dy < .05, "tree heights off by m", round(dy, 3))
    # ---- look: fields on steep ground, colours beside the town
    F = (P[0] > 127) & inner; s_ = np.hypot(*np.gradient(blur(np.where(m, H / 100., 0), 2.5), 2.)); a = float((s_[F & erode(m)] > .41).mean()); b = float((np.hypot(*np.gradient(blur(town.h, 2.5), 2.))[town.A[..., 0] > 127] > .41).mean()); test("no fields on steep ground", a < .003, "share of field over 22 degrees", round(a, 5), "in the town", round(b, 4)); im = np.asarray(Image.open(D / "macro.jpg").convert("RGB")).astype(float); dc = []
    for t, q in Q.items():
        x0, z0 = -HALF + T * t[0] - 64, -HALF + T * t[1] - 64; v = np.arange(M) * 2.; X_, Z_ = np.meshgrid(x0 + v, z0 + v); d = np.maximum(np.abs(X_), np.abs(Z_)) - HALF
        for a_, b_ in ((d < -4, (d > 4) & (d < 60)),):
            if a_.sum() > 5000 and b_.sum() > 5000: dc.append(q["color"][a_].mean(0) - q["color"][b_].mean(0))
    if dc: test("colour goes on over the edge of the town", np.abs(dc).max() < 14, "largest difference 0-255", np.abs(dc).max().round(1), "mean", np.mean(dc, 0).round(1))
    s = [q["size"] for q in Q.values()]; test("sizes", max(s) < 1.6e6, "MB", round(sum(s) / 1e6, 1), "kB p50 max", np.percentile(s, [50, 100]).astype(int) // 1000, "light.bin kB", (D / "valley/light.bin").stat().st_size // 1000, "valley.json kB", (D / "valley/valley.json").stat().st_size // 1000)
    print("trees per tile", {f"{i},{k}": v for (i, k), v in n.items()}); print("wrong:", BAD or "nothing"); sys.exit(1 if BAD else 0)

def far_seen(D: Path, tiles: list[tuple[int, int]], g: Grid, H: np.ndarray) -> None:
    """from 300 places in the tiles where players can be, 2 m above the ground, no far ground in sight may be left out of the far mesh"""
    q = np.fromfile(D / "far_height.bin", "<u2"); f = heights_far(q); rng = np.random.default_rng(8); t = np.array(tiles)[rng.integers(len(tiles), size=900)]; p = -HALF + T * t + rng.uniform(0, T, (900, 2)); p = p[room(tiles, *p.T) >= STAY][:300]; y = H[np.rint((p[:, 1] - g.z0) / C).astype(int), np.rint((p[:, 0] - g.x0) / C).astype(int)] / 100 + 2
    seen, d = np.zeros((FR, FR), np.uint8), np.full((FR, FR), 1e9); viewshed(f, seen, d, p[:, 0], p[:, 1], y, FH, 2 * FH / (FR - 1), 2000, 0.); miss = (seen > 0) & (q.reshape(FR, FR) & 1 == 0); ln = Far(q, Town(D)).lines; n = np.clip(np.searchsorted(ln, np.arange(FR) * 2 * FH / (FR - 1) - FH, "right") - 1, 0, len(ln) - 2); hole = miss & ~far_cells(q, ln)[n[:, None], n]; near = int((hole & (d <= 8000)).sum())
    test("far ground in sight is drawn", near == 0 and hole.sum() < .0002 * seen.sum(), "left out within 8 km", near, "beyond", int(hole.sum()) - near, "| without a mark of their own", int((miss & (d <= 8000)).sum()), int((miss & (d > 8000)).sum()), "of", int(seen.sum()), "in sight | far triangles", far_triangles(q, tiles, ln))

def erode(m: np.ndarray) -> np.ndarray: return minimum_filter(m, 25)
def interp(r: dict) -> list[tuple[np.ndarray, float]]:
    """the points of a town river, close together"""
    p = np.array(r["p"]).reshape(-1, 2); q, u, s = dense(p, .5); return list(zip(q, np.interp(u, s, r["y"])))

if __name__ == "__main__": main()
