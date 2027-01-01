# Houses on Kabul's hillsides that the open map lacks. The map outlines only part of them, so they stood alone on the slope; on the open 1 m pictures (Satellogic 2022) their roofs lie in rows along the slope, wall to wall, and stand out from the ground and the shadows round them.
#   python -I tools/geo/city/slopes.py find kabul public/data <folder of the two pictures, cut into the city's tiles>      -> cities/kabul_slopes.json, read by houses.py in a full run
#   python -I tools/geo/city/slopes.py put kabul public/data      takes them into the finished tiles (a second run changes nothing); then rekind.py, roadform.py, level.py, shops.mjs
# (numpy, scipy, shapely, pillow.) A rectangle is laid where the picture is bright enough; where two families share a roof, how deep a house goes into the slope and its floors are guesses.
import json, math, struct, sys, zlib
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from pathlib import Path
import numpy as np, shapely
from scipy import ndimage as nd
from shapely.geometry import Polygon
sys.path[:0] = [str(Path(__file__).resolve().parent), str(Path(__file__).resolve().parents[1])]
import kinds
from frame import Frame
from rehouse import light, read
CITIES = Path(__file__).resolve().parents[1] / "cities"; T, M, PAD = 1024, 577, 64; MAIN = ("trunk", "primary", "secondary", "tertiary")      # buses stand there too
SIZES = sorted(((w, d) for w in (5, 6.5, 8, 10, 12, 14) for d in (3.5, 4.5, 6, 7.5) if d <= w * 1.01), key=lambda q: -q[0] * q[1])

def heights(j: dict, r: bytes) -> np.ndarray: lo, hi = (np.frombuffer(r, np.uint8, M * M, e * M * M).reshape(M, M).astype(np.int64) for e in (0, 1)); return (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"]
def stamp(shape: tuple, P: list, x0: float, z0: float) -> np.ndarray:
    from PIL import Image, ImageDraw
    m = Image.new("L", shape[::-1]); d = ImageDraw.Draw(m)
    for p in P: d.polygon([(a - x0, b - z0) for a, b in p], fill=255)
    return np.array(m) > 0

def tile(a: tuple) -> list:
    """the missing houses of one tile"""
    from PIL import Image
    name, D, pictures, i, k = a; D = Path(D); n = T + 2 * PAD; x0, z0 = -2048 + i * T - PAD, -2048 + k * T - PAD; _, j, rest = read(D / f"{i}_{k}.bin"); G = heights(j, rest); near = [np.reshape(h["p"], (-1, 2)) for h in j["own"] + j["near"]]
    J = json.loads((D / "valley.json").read_text()); g = Frame(json.loads((CITIES / f"{name}.json").read_text()), (0, 0)); hill = [q for z in json.loads((CITIES / f"{name}_zones.json").read_text()) if z["id"] in ("HILL", "INFORMAL", "OLD") for q in shapely.get_parts(g.shapes([z["wkt"]])) if q.intersects(shapely.box(x0, z0, x0 + n, z0 + n))]
    if not hill: return []
    inside = np.zeros((n, n), bool)
    for q in hill: inside |= stamp((n, n), [np.array(q.exterior.coords)], x0, z0) & ~stamp((n, n), [np.array(r.coords) for r in q.interiors], x0, z0)
    if not inside.any(): return []
    house = stamp((n, n), near, x0, z0); road = np.zeros((n, n), bool); lines = []
    for r, side, step in [(r, 7 if r["cls"].split("_")[0] in MAIN else 1.1, 3) for r in J["roads"]] + [(r, 12 if r["w"] > 8 else 2, 2) for r in J["rivers"]]:
        p = np.reshape(r["p"], (-1, step))[:, [0, -1]]
        if p[:, 0].max() > x0 - 20 and p[:, 0].min() < x0 + n + 20 and p[:, 1].max() > z0 - 20 and p[:, 1].min() < z0 + n + 20: lines.append(shapely.LineString(p).buffer(r["w"] / 2 + side, cap_style="flat"))
    if lines: road = stamp((n, n), [np.array(q.exterior.coords) for q in shapely.get_parts(shapely.make_valid(np.array(lines, object))) if q.geom_type == "Polygon"], x0, z0)
    see = {}
    for kind in pictures:
        im = Image.new("RGB", (n, n))
        for u in (-1, 0, 1):
            for v in (-1, 0, 1):
                if (f := Path(kind) / f"{i + u}_{k + v}.jpg").exists(): im.paste(Image.open(f), (PAD + u * T, PAD + v * T))
        c = np.array(im).astype(np.float32); v = c @ np.float32([.3, .59, .11]); m = nd.uniform_filter(v, 41); see[kind] = (c, nd.gaussian_filter((v - m) / np.sqrt(np.maximum(nd.uniform_filter(v * v, 41) - m * m, 150)), .6))
    """the pictures lie up to 5 m beside the map, another way in each part: each square of 128 m takes the picture and the move that fit its known houses best"""
    C = np.full((n, n), -9., np.float32); col = np.zeros((n, n, 3), np.float32); S = 128; got = []
    for a0 in range(0, n, S):
        for b0 in range(0, n, S):
            if not inside[a0:a0 + S, b0:b0 + S].any(): continue
            A0, A1, B0, B1 = max(8, a0 - 48), min(n - 8, a0 + S + 48), max(8, b0 - 48), min(n - 8, b0 + S + 48); w = house[A0:A1, B0:B1]; best = (0, None)
            if w.sum() < 400: continue
            for kind, (_, q) in see.items():
                for dz in range(-6, 7):
                    for dx in range(-6, 7): c = q[A0 + dz:A1 + dz, B0 + dx:B1 + dx]; on, off = c[w].mean(), c[~w].mean(); best = max(best, (on - off, (kind, dz, dx, on, off)), key=lambda e: e[0])
            if best[0] < .45: continue
            kind, dz, dx, on, off = best[1]; e, f = min(S, n - a0), min(S, n - b0); za, zb = np.clip(np.arange(a0, a0 + e) + dz, 0, n - 1), np.clip(np.arange(b0, b0 + f) + dx, 0, n - 1); C[a0:a0 + e, b0:b0 + f] = (see[kind][1][np.ix_(za, zb)] - off) / (on - off); col[a0:a0 + e, b0:b0 + f] = see[kind][0][np.ix_(za, zb)]; got.append(best[0])
    """1: as bright as a known roof, 0: as the ground between. A house: most of its rectangle bright, lying along the slope, free of houses and ways"""
    lum = col @ np.float32([.3, .59, .11]); taken = nd.binary_dilation(house, iterations=1) | road; bright = np.clip(C, -.5, 1.6); H = nd.zoom(nd.gaussian_filter(G, 3), n / M, order=1)[:n, :n]; gz, gx = np.gradient(H); gz, gx = gz * n / (M * 2) , gx * n / (M * 2); steep = np.hypot(gz, gx); free = ~taken & inside & (C > -5) & (nd.gaussian_filter(steep, 8) > .1) & nd.binary_dilation(house, iterations=18) & (nd.uniform_filter(house.astype(np.float32), 81) > .12); seed = nd.uniform_filter(np.where(free, bright, -1), 3); seed[:PAD - 4], seed[-PAD + 4:], seed[:, :PAD - 4], seed[:, -PAD + 4:] = (-9,) * 4
    plain = nd.binary_opening((bright > .4) & ~house, np.ones((15, 15))); free &= ~nd.binary_dilation(plain, iterations=3); seed[~free] = -1      # bright and wide both ways: bare ground
    order = np.argwhere((seed > .62) & (seed == nd.maximum_filter(seed, 3))); order = order[np.argsort(-seed[order[:, 0], order[:, 1]])]; out = []
    for z, x in order:
        if taken[z, x]: continue
        t = math.atan2(gx[z, x], -gz[z, x]) if steep[z, x] > .05 else 0.; best = None      # along the contour line
        for w, d in SIZES:
            if best and best[0] > w * d * 1.0: break
            u, v = np.meshgrid(np.arange(-w / 2 + .5, w / 2, 1), np.arange(-d / 2 + .5, d / 2, 1)); u, v = u.ravel(), v.ravel()
            for turn in (0, .2, -.2):
                c, s = math.cos(t + turn), math.sin(t + turn)
                for du in (0, w / 4, -w / 4, w / 2.5, -w / 2.5):
                    for dv in (0, d / 4, -d / 4):
                        X, Z = np.rint(x + (u + du) * c - (v + dv) * s).astype(int), np.rint(z + (u + du) * s + (v + dv) * c).astype(int)
                        if X.min() < 0 or Z.min() < 0 or X.max() >= n or Z.max() >= n or taken[Z, X].any(): continue
                        q = bright[Z, X]; m = q.mean()
                        if m < .5 or (q > .3).mean() < .72: continue
                        if not best or w * d * m > best[0]: best = (w * d * m, w, d, c, s, x + du * c - dv * s, z + du * s + dv * c, Z, X)
        if not best: taken[z, x] = True; continue
        _, w, d, c, s, x1, z1, Z, X = best; r = lambda W, D_: np.array([(x1 + u * c - v * s + x0 + .5, z1 + u * s + v * c + z0 + .5) for u, v in ((-W / 2, -D_ / 2), (W / 2, -D_ / 2), (W / 2, D_ / 2), (-W / 2, D_ / 2))])
        ring = stamp((n, n), [r(w + 6, d + 6)], x0, z0) & ~taken & ~stamp((n, n), [r(w + 1, d + 1)], x0, z0)
        if ring.sum() > 20 and np.percentile(lum[ring], 30) > .66 * np.median(lum[Z, X]): taken[z, x] = True; continue      # no shade beside it: a patch of ground, not a roof
        rgb = np.median(col[Z, X], 0); cx, cz = x1 + x0 + .5, z1 + z0 + .5; grown = r(w + .6, max(d, 4.4) + .6); taken |= stamp((n, n), [r(w + 1.4, d + 1.4)], x0, z0)
        if x0 + PAD <= cx < x0 + PAD + T and z0 + PAD <= cz < z0 + PAD + T: out.append([*np.round(grown.ravel(), 1).tolist(), *rgb.round().astype(int).tolist()])
    print(f"{i}_{k}: {len(j['own'])} houses, {len(out)} found, known houses stand out by {np.mean(got) if got else 0:.2f}", flush=True); return out

def join(H: list, D: Path) -> list:
    """wall to wall: a found house grows sideways along the slope to a neighbour less than 2.6 m away, never over a way"""
    J = json.loads((D / "valley.json").read_text()); known = [Polygon(np.reshape(h["p"], (-1, 2))).buffer(0) for f in sorted(D.glob("*_*.bin")) if f.stem.replace("_", "").isdigit() for h in read(f)[1]["own"]]; P = [Polygon(np.reshape(h[:8], (-1, 2))) for h in H]
    tree = shapely.STRtree(known); ways = shapely.STRtree([shapely.LineString(np.reshape(r["p"], (-1, 3))[:, [0, 2]]).buffer(r["w"] / 2 + .8, cap_style="flat") for r in J["roads"]]); mine = shapely.STRtree([p.buffer(3) for p in P]); grown = 0
    for i, h in enumerate(H):
        p = np.reshape(h[:8], (4, 2)).astype(float)      # its corners run round it, the first side along the slope
        for a, b, c, d in ((1, 0, 2, 3), (0, 1, 3, 2)):
            u = (p[a] - p[b]) / (np.hypot(*(p[a] - p[b])) + 1e-9); v = (p[c] - p[a]) / (np.hypot(*(p[c] - p[a])) + 1e-9); strip = Polygon([p[a] + v * .4, p[a] + v * .4 + u * 2.6, p[c] - v * .4 + u * 2.6, p[c] - v * .4])
            near = [known[q] for q in tree.query(strip, predicate="intersects")] + [P[q] for q in mine.query(strip) if q != i and P[q].intersects(strip)]
            if not near or len(ways.query(strip, predicate="intersects")): continue
            step = min(((shapely.get_coordinates(strip.intersection(q)) - p[a]) @ u).min() for q in near) - .05
            if step > .1: p[a] += u * step; p[c] += u * step; grown += 1
        P[i] = Polygon(p); h[:8] = np.round(p.ravel(), 1).tolist()
    every = shapely.STRtree(P); gone: set = set()      # two tiles may find the same roof on their border
    for i, p in enumerate(P):
        q = [known[j] for j in tree.query(p, predicate="intersects")] + [P[j] for j in every.query(p, predicate="intersects") if j > i and j not in gone]
        if any(p.intersection(o).area > 3 for o in q) or any(p.intersection(ways.geometries[j]).area > 1 for j in ways.query(p, predicate="intersects")): gone.add(i)
    print("sides grown to a neighbour", grown, "left out", len(gone)); return [h for i, h in enumerate(H) if i not in gone]

def find(name: str, D: Path, pictures: list[Path]) -> None:
    n, m = json.loads((CITIES / f"{name}.json").read_text())["size"]
    with ProcessPoolExecutor(4) as pool: H = [h for q in pool.map(tile, [(name, str(D), [str(p) for p in pictures], i, k) for i in range(n) for k in range(m)], chunksize=1) for h in q]
    H = join(H, D)
    head = {"about": "Houses on the hillsides that the map lacks, from Satellogic EarthView (2022, CC BY 4.0) by slopes.py: four corners x, z in the city's metres, then the colour of the roof in the picture. Good to 1 or 2 m; width and depth are often a guess."}
    (CITIES / f"{name}_slopes.json").write_text(json.dumps(head)[:-1] + ',\n"houses": [\n' + ",\n".join(json.dumps(h, separators=(",", ":")) for h in sorted(H)) + "\n]}\n"); print("found", len(H))

def listed(name: str) -> list[tuple[list[float], int]]:
    """outline and colour of the roof as the houses have it (five bits a channel); the line from the cut pictures to that colour fits 6,000 known houses (r .8)"""
    f = CITIES / f"{name}_slopes.json"; out = []
    for h in json.loads(f.read_text())["houses"] if f.exists() else []: r, v, b = (int(np.clip(a * q + c, 0, 255)) >> 3 for a, q, c in zip(h[8:], (.448, .4, .344), (76, 72, 71))); out.append((h[:8], r << 10 | v << 5 | b))
    return out

def put(name: str, D: Path) -> None:
    n, m = json.loads((CITIES / f"{name}.json").read_text())["size"]; tiles = {(i, k): [*read(D / f"{i}_{k}.bin")] for i in range(n) for k in range(m)}; G = {c: heights(j, r) for c, (_, j, r) in tiles.items()}; g = Frame(json.loads((CITIES / f"{name}.json").read_text()), (0, 0)); new: dict = {c: ([], []) for c in tiles}
    zone = [(z["id"], g.shapes([z["wkt"]])[0]) for z in json.loads((CITIES / f"{name}_zones.json").read_text())]; old = {(h["s"], *h["p"][:2]) for _, j, _ in tiles.values() for h in j["own"]}; L = listed(name); of = {}
    for z, q in zone: shapely.prepare(q); of[z] = shapely.contains_xy(q, *np.array([(np.mean(p[::2]), np.mean(p[1::2])) for p, _ in L]).T)
    for e, (p, roof) in enumerate(L):
        q = Polygon(np.reshape(p, (-1, 2))); p = [*map(float, p)]; key = f"sat/{p[0]:.0f}/{p[1]:.0f}"; s = round(zlib.crc32(key.encode()) / 2**32, 4); cx, cz = q.centroid.x, q.centroid.y; c = int((cx + 2048) // T), int((cz + 2048) // T)
        if q.exterior.is_ccw: p = np.reshape(p, (-1, 2))[::-1].ravel().tolist()
        if (s, *p[:2]) in old or c not in tiles: continue
        y = [G[c][min(M - 1, max(0, round((b + 2048 - c[1] * T) / 2) + 32)), min(M - 1, max(0, round((a + 2048 - c[0] * T) / 2) + 32))] for a, b in np.reshape(p, (-1, 2))]; town = bool(of.get("OLD", np.zeros(len(L), bool))[e]); f = kinds.pick(kinds.FLOORS["T16"][0], kinds.dice(key, "n")) if town and q.area >= 30 else 1; t = "T16" if town else "T04" if of["HILL"][e] else "T01"; k, kind = kinds.GAME[t]; h = round(f * kinds.deep(t, q.area), 1)
        H = dict(k=k, h=h, y=round(float(max(np.mean(y), max(y) - h * .5)), 2), lo=round(float(min(y)), 2), p=p, s=s, n="", c=kind, t=t, r=roof); new[c][0].append(H); a = np.reshape(p, (-1, 2))
        for (i, k_), v in new.items():
            x, z = -2048 + i * T, -2048 + k_ * T
            if (i, k_) != c and a[:, 0].max() > x - PAD and a[:, 0].min() < x + T + PAD and a[:, 1].max() > z - PAD and a[:, 1].min() < z + T + PAD: v[1].append(H)
    jobs: list = []; head, body = light(D / "light.bin"); base = {(t[0], t[1]): t[2] for t in json.loads((D / "valley.json").read_text())["tiles"]}
    for t, p in zip(head, body):
        c = (t["i"], t["k"]); magic, j, rest = tiles[c]; mine, by = new[c]; rows = []
        if not mine and not by: continue
        for h in mine: r = np.array(Polygon(np.reshape(h["p"], (-1, 2))).minimum_rotated_rectangle.exterior.coords)[:4]; a, d = r[1] - r[0], r[2] - r[1]; a, d = (d, a) if np.hypot(*a) < np.hypot(*d) else (a, d); q = r.mean(0); rows.append([(q[0] + 2048 - c[0] * T - T / 2) * 16, (q[1] + 2048 - c[1] * T - T / 2) * 16, np.hypot(*a) * 8, np.hypot(*d) * 8, math.atan2(a[1], a[0]) / (2 * math.pi) % .5 * 10000, (h["y"] - base[c]) * 16, h["h"] * 16, h["r"]])
        if rows: p[1] += np.rint(rows).astype("<i2").tobytes()
        j["own"] += mine; j["near"] += by; t["houses"] = len(j["own"]); u = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); u += b" " * (-len(u) % 4); jobs.append((D / f"{c[0]}_{c[1]}.bin", magic + struct.pack("<I", len(u)) + u + rest))
    with ThreadPoolExecutor(4) as pool: list(pool.map(lambda q: q[0].write_bytes(zlib.compress(q[1], 9)), jobs))
    u = json.dumps(dict(tiles=head), separators=(",", ":")).encode(); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(u)) + u + b"".join(sum(body, [])), 9)); print("put in", sum(len(v[0]) for v in new.values()), "of", len(L))

if __name__ == "__main__" and sys.argv[1] == "put": put(sys.argv[2], Path(sys.argv[3]) / sys.argv[2])
elif __name__ == "__main__": find(sys.argv[2], Path(sys.argv[3]) / sys.argv[2], [q for q in sorted(Path(sys.argv[4]).iterdir()) if q.is_dir()])
