# Gives the main streets of a finished city their measured shape: python -I tools/geo/city/roadform.py kabul public/data [--look <folder>]   (numpy, scipy, shapely)
# In: valley.json and the tiles, cities/<name>_roads.json (measured), <name>_ways.json.gz (roadmeasure/ways.py), <name>_roads_hand.json. Out: valley.json (w, lanes, park, wa, src, points) and walk_<tile>.bin: kerbs, pavements,
# middle strips, islands and the tar between the arms of junctions, cut into the squares of a 4 m grid. The roads as they were lie in <name>_graph.json.gz, so it can run again, after new measurements or new houses.
import argparse, gzip, json, math, struct, subprocess, sys, time, zlib
from collections import Counter, defaultdict
from itertools import chain
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, shapely
from scipy.ndimage import gaussian_filter1d
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.ops import unary_union
import decks, roadmesh, water

CITIES = Path(__file__).resolve().parents[1] / "cities"; TILE, PAD, N = 1024, 64, 577
MAIN = {"primary", "secondary", "tertiary"}; RANK = dict(primary=3, secondary=2, tertiary=1)
BIN = 25.; LEAST = 40.; STEP = .7                     # a street is looked at every 25 m and changes its width by 0.7 m or not at all
DIVIDE = .9                                           # two carriageways side by side keep at least this between them
BED = 7.                                              # half the width in which a covered stream's bed is filled
ROW = 2.4                                             # a row of parked cars
T0 = time.time()
SHIFT = 2.5                                           # a side street moves at most this far to lie between its houses

def right(p: np.ndarray) -> np.ndarray:
    """unit vectors to the right of the way at each point"""
    t = np.gradient(p, axis=0) if len(p) > 2 else np.repeat(p[1:] - p[:1], len(p), 0); t = t / np.maximum(np.hypot(*t.T), 1e-6)[:, None]; return np.c_[-t[:, 1], t[:, 0]]
def run(p: np.ndarray) -> np.ndarray: return np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]

class Tiles:
    """heights and house outlines of the finished tiles"""
    def __init__(self, D: Path, name: str) -> None:
        self.h, self.houses = {}, []; self.dry: list[np.ndarray] = []
        for f in sorted(D.glob("*_*.bin")):
            if not f.stem.translate({45: "", 95: ""}).isdigit(): continue
            b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); q = np.frombuffer(b, np.uint8, 2 * N * N, 8 + n).astype(np.int64); v = (q[:N * N] + (q[N * N:] << 8)).reshape(N, N)
            self.h[j["i"], j["k"]] = j["base"] + (np.cumsum(np.cumsum(v, 0), 1) & 0xffff) / 100; self.houses += [Polygon(np.array(o["p"]).reshape(-1, 2)) for o in j["own"] if len(o["p"]) > 5]
        L = [(o, shapely.make_valid(Polygon(np.array(o["p"]).reshape(-1, 2)))) for o in json.loads(subprocess.run(["node", str(Path(__file__).parent / "byhand.mjs"), name], capture_output=True, check=True).stdout)]; self.yards = [q for o, q in L if o.get("yard")]; self.lay = [(o["lay"], q) for o, q in L if o.get("lay")]
        # hand-built places stand for the map's houses in them, as in the game (valley/byhand.ts): a sixth inside is enough, and any corner where it says touch
        self.hand = [q for q in shapely.get_parts(unary_union([q for o, q in L if not o.get("yard") and not o.get("lay")])) if q.area > 1]; H = np.array([shapely.make_valid(q) for q in self.houses], object); a, b = STRtree(H).query(clear := self.hand + [q for _, q in self.lay], predicate="intersects"); gone = [e for q, e in zip(a, b) if shapely.intersection(H[e], clear[q]).area > H[e].area / 6]; way = [q for o, q in L if o.get("touch")]; gone += list(STRtree(H).query(way, predicate="intersects")[1]) if way else []; self.houses = np.concatenate([np.delete(H, gone), np.array(self.hand, object)]); print("hand-built places", len(self.hand), "for", len(set(gone)), "houses")
    def fill(self, p: np.ndarray) -> None:
        """a stream that runs under the ground today: its bed level with both banks, as in the game (valley/byhand.ts, `fill`)"""
        L = LineString(p); x0, z0, x1, z1 = L.bounds; new = []
        for (i, k), h in self.h.items():
            ox, oz = i * TILE - 2048 - PAD, k * TILE - 2048 - PAD; a, b = np.meshgrid(np.arange(max(0, math.ceil((x0 - BED - ox) / 2)), min(N, (x1 + BED - ox) / 2 + 1), dtype=int), np.arange(max(0, math.ceil((z0 - BED - oz) / 2)), min(N, (z1 + BED - oz) / 2 + 1), dtype=int))
            if not a.size: continue
            a, b = a.ravel(), b.ravel(); q = np.c_[ox + 2 * a, oz + 2 * b]; P = shapely.points(q); on = shapely.distance(P, L) < BED; a, b, q, P = a[on], b[on], q[on], P[on]
            if not len(a): continue
            s = shapely.line_locate_point(L, P); c = shapely.get_coordinates(shapely.line_interpolate_point(L, s)); u = shapely.get_coordinates(shapely.line_interpolate_point(L, np.minimum(s + 1, L.length))) - shapely.get_coordinates(shapely.line_interpolate_point(L, np.maximum(s - 1, 0))); u /= np.hypot(*u.T)[:, None]; n = np.c_[-u[:, 1], u[:, 0]]; t = np.clip(((q - c) * n).sum(1) / BED, -1, 1) / 2 + .5
            new.append((h, b, a, self.y(c - n * BED) * (1 - t) + self.y(c + n * BED) * t))
        for h, b, a, y in new: h[b, a] = y
    def y(self, p: np.ndarray) -> np.ndarray:
        out = np.zeros(len(p))
        for t, (x, z) in enumerate(p):
            i, k = int((x + 2048) // TILE), int((z + 2048) // TILE); h = self.h.get((i, k))
            if h is None: i, k = min(self.h, key=lambda t: math.dist((t[0] * TILE - 1536, t[1] * TILE - 1536), (x, z))); h = self.h[i, k]
            a, b = min(N - 1.001, max(0, (x + 2048 - i * TILE + PAD) / 2)), min(N - 1.001, max(0, (z + 2048 - k * TILE + PAD) / 2)); u, v = a % 1, b % 1; a, b = int(a), int(b)
            out[t] = (h[b, a] * (1 - u) + h[b, a + 1] * u) * (1 - v) + (h[b + 1, a] * (1 - u) + h[b + 1, a + 1] * u) * v
        return out

class City:
    def __init__(self, name: str, D: Path) -> None:
        self.D, self.J = D, json.loads((D / "valley.json").read_text()); c = json.loads((CITIES / f"{name}.json").read_text()); self.la, self.lo = c["corner"]; self.mx, self.mz = 111320 * math.cos(math.radians(self.la)), 110940
        keep = CITIES / f"{name}_graph.json.gz"; J = self.J
        if J.get("form"):
            now = J["roads"]; J |= json.loads(gzip.decompress(keep.read_bytes()))
            for r, q in zip(J["roads"], now): [r.pop(k, None) for k in ("name", "en")]; r |= {k: q[k] for k in ("name", "en") if k in q}         # names may have been put right since; pieces cut off come after all others
        else: keep.write_bytes(gzip.compress(json.dumps({k: J[k] for k in ("nodes", "roads", "bridges")}, ensure_ascii=False, separators=(",", ":")).encode(), 9, mtime=0))
        self.T = Tiles(D, name); W = json.loads(gzip.decompress((CITIES / f"{name}_ways.json.gz").read_bytes())); self.ways = {int(k): (c, r, self.xz(p)) for k, (c, r, p) in W["ways"].items()}
        self.areas = [(k, Polygon(self.xz(o), [self.xz(i) for i in inner])) for k, o, inner in W["areas"]]; self.points = [(k, *self.xz([a, b])[0]) for k, a, b in W["points"]]
        self.S = defaultdict(list); [self.S[s["way"]].append(s) for s in json.loads((CITIES / f"{name}_roads.json").read_text())["stretches"]]
        for s in chain(*self.S.values()):
            if s["cls"].endswith("_link") and s["w"] > max(12, s["b"] - s["a"]): s["w"], s["off"] = 8., 0            # a gap to turn in between two carriageways: what was read is the square around it
        f = CITIES / f"{name}_roads_hand.json"; self.hand = json.loads(f.read_text()) if f.exists() else {}
        for h in self.hand.get("ways", []):
            for w in h["ways"]:
                for s in self.S[w]: s |= h["set"] if s["w"] < h.get("under", 99) else {}
        self.R = J["roads"]; dry = J.setdefault("dry", [])
        for d in self.hand.get("dry", []):
            for r in [r for r in J["rivers"] if math.dist(r["p"][:2], d["from"]) < 5]: J["rivers"].remove(r); dry.append(r["p"])
        for p in dry: q = np.array(p).reshape(-1, 2); self.T.fill(q); line = LineString(q); J["bridges"] = [b for b in J["bridges"] if b["len"] > 12 or line.distance(Point(b["x"], b["z"])) > 6]
        if not dry: del J["dry"]
        self.water = water.rivers(J, name); self.river = STRtree([L for _, L, _ in self.water]); self.N = [list(n) for n in J["nodes"]]; self.P = [np.array(r["p"]).reshape(-1, 3)[:, ::2] for r in self.R]; self.B = J["bridges"]; self.first = len(self.R); decks.cut(self)
    def xz(self, flat: list[int]) -> np.ndarray: q = np.cumsum(np.array(flat, float).reshape(-1, 2), 0) / 1e6; return np.c_[(q[:, 0] - self.lo) * self.mx - 2048, (self.la - q[:, 1]) * self.mz - 2048]

    def join(self) -> None:
        """which stretch was measured where: for each point of each road the numbers of the way it lies on"""
        ids = [i for i in self.ways if i in self.S]; L = [LineString(self.ways[i][2]) for i in ids]; tree = STRtree(L); self.M, off = [], 0; self.way = []
        for r, p in zip(self.R, self.P):
            line = LineString(p); best = None; at = shapely.points(p[[len(p) // 4, len(p) // 2, 3 * len(p) // 4]])
            for j in tree.query(line.buffer(4)) if "new" not in r else []:
                d = float(shapely.distance(at, L[j]).max())
                if d < 3 and (best is None or d < best[0] - .05): best = (d, j)
            if best is None: self.M.append(None); self.way.append(None); off += r["cls"] in MAIN; continue
            j = best[1]; s = shapely.line_locate_point(L[j], shapely.points(p)); same = s[-1] >= s[0]; closed = L[j].is_ring
            if closed: same = True
            st = self.S[ids[j]]; self.way.append(ids[j]); self.M.append([dict(min(st, key=lambda q: max(q["a"] - v, v - q["b"], 0)), same=bool(same)) for v in s])
        print("roads", len(self.R), "measured", sum(m is not None for m in self.M), "main roads without a measurement", off)

    def chains(self) -> list[list[tuple[int, bool]]]:
        """main roads that go on in each other, as (piece, in its own direction)"""
        at = defaultdict(list); main = [i for i, r in enumerate(self.R) if r["cls"] in MAIN and r["paved"] is not None and "dk" not in r]
        for i in main: at[self.R[i]["a"]].append((i, 0)); at[self.R[i]["b"]].append((i, 1))
        def out(i: int, e: int) -> np.ndarray: p = self.P[i] if not e else self.P[i][::-1]; k = min(len(p) - 1, 3); v = p[k] - p[0]; return v / max(np.hypot(*v), 1e-6)
        nxt = {}
        for ends in at.values():
            c = sorted((float(out(*a) @ out(*b)) - .1 * (self.R[a[0]]["cls"] == self.R[b[0]]["cls"]), a, b) for n, a in enumerate(ends) for b in ends[n + 1:] if a[0] != b[0] and self.R[a[0]]["oneway"] == self.R[b[0]]["oneway"] and (not self.R[a[0]]["oneway"] or a[1] != b[1]))
            for v, a, b in c:
                if v < -.8 and a not in nxt and b not in nxt: nxt[a], nxt[b] = b, a
        done, C = set(), []
        for start in [(i, e) for i in main for e in (0, 1) if (i, e) not in nxt] + [(i, 0) for i in main]:
            if start[0] in done: continue
            c, q = [], start
            while q and q[0] not in done: done.add(q[0]); c.append((q[0], q[1] == 0)); q = nxt.get((q[0], 1 - q[1]))
            C.append(c)
        return C

    def smooth(self) -> None:
        """one width for long pieces of a street, the middle of the tar where the pictures show it, rows and lanes by majority"""
        self.form = {}; self.shift = {}; kept = Counter()
        for c in self.chains():
            x, w, o, g, idx = [], [], [], [], []; s0 = 0.
            for i, fwd in c:
                p, m = self.P[i], self.M[i]; s = run(p); r = self.R[i]; order = range(len(p)) if fwd else range(len(p) - 1, -1, -1)
                for q in order:
                    d = m[q] if m else None; good = d is not None and d["src"] == "m"; x.append(s0 + (s[q] if fwd else s[-1] - s[q])); w.append(d["w"] if d else r["w"]); g.append((dict(h=1., m=.8).get(d.get("conf"), .6) if good else .03)); idx.append((i, q))
                    v = (d["off"] if d["same"] else -d["off"]) if good else 0.; o.append(v if fwd else -v)
                s0 += s[-1]
            x, w, o, g = map(np.array, (x, w, o, g)); n = max(1, round(s0 / BIN)); b = np.minimum((x / max(s0, 1e-6) * n).astype(int), n - 1); size = s0 / n
            def mid(v: np.ndarray, k: np.ndarray) -> float: e = np.argsort(v); u = np.cumsum(k[e]); return float(v[e][np.searchsorted(u, u[-1] / 2)])
            groups = [np.flatnonzero(b == q) for q in range(n)]; full = [q for q in range(n) if len(groups[q])]; bw = np.array([mid(w[groups[q]], g[groups[q]]) if len(groups[q]) else np.nan for q in range(n)]); bg = np.array([g[groups[q]].mean() if len(groups[q]) else 0. for q in range(n)]); bw = np.interp(np.arange(n), full, bw[full])
            near = np.array([mid(bw[max(0, q - 3):q + 4], bg[max(0, q - 3):q + 4] + 1e-6) for q in range(n)]); need = max(1, math.ceil(LEAST / size)); cost = np.full(n + 1, np.inf); cost[0] = 0; back = [0] * (n + 1)
            for e in range(1, n + 1):                 # long pieces of one width; each change costs as much as 1.2 m over 50 m
                for a in range(max(0, e - 60), e - need + 1) if e >= need else [0]:
                    q = cost[a] + float((bg[a:e] * np.abs(near[a:e] - mid(near[a:e], bg[a:e] + 1e-6))).sum()) * size + 50.
                    if q < cost[e]: cost[e], back[e] = q, a
            cuts, e = [], n
            while e > 0: cuts.append((back[e], e)); e = back[e]
            plate = np.zeros(n)
            for a, e in cuts[::-1]: v = mid(near[a:e], bg[a:e] + 1e-6); plate[a:e] = plate[a - 1] if a and abs(v - plate[a - 1]) < STEP else round(v, 1)
            bo = np.array([mid(o[groups[q]], g[groups[q]]) if len(groups[q]) else np.nan for q in range(n)]); bo = np.interp(np.arange(n), full, bo[full]); bo = np.array([mid(bo[max(0, q - 4):q + 5], bg[max(0, q - 4):q + 5] + 1e-6) for q in range(n)]); bo = np.clip(gaussian_filter1d(bo, 2.5, mode="nearest"), -3, 3); sm = np.interp(x, (np.arange(n) + .5) * size, bo)
            for t, (i, q) in enumerate(idx):
                fwd = dict(c)[i]; f = self.form.setdefault(i, {}); f[q] = plate[b[t]]; self.shift.setdefault(i, {})[q] = sm[t] if fwd else -sm[t]
            kept["chains"] += 1; kept["widths"] += len(set(plate))
        print(dict(kept))

    def house_room(self) -> None:
        """keeps the tar off the houses and the two carriageways of a street apart: first by moving them, then by making them narrower"""
        H = STRtree(self.T.houses); main = sorted(self.form); one = [i for i in main if self.R[i]["oneway"]]; cut = Counter(); L = [LineString(self.P[i]) for i in one]; tree = STRtree(L); self.pair = {}
        for i in main:
            p = self.P[i]; n = right(p); w = np.array([self.form[i][q] for q in range(len(p))]); o = np.array([self.shift[i][q] for q in range(len(p))]); room = np.full((2, len(p)), 40.); other = np.full((2, len(p)), 99.)
            for side, sg in ((0, -1), (1, 1)):
                ray = shapely.linestrings(np.stack([p, p + n * sg * 24], 1)); a, b = H.query(ray, predicate="intersects"); d = shapely.distance(shapely.points(p)[a], shapely.intersection(ray[a], self.T.houses[b])); np.minimum.at(room[side], a, d)
                if self.R[i]["oneway"]:
                    a, b = tree.query(ray, predicate="intersects")
                    for q, j in zip(a, b):
                        if one[j] == i: continue
                        x = ray[q].intersection(L[j]); d = Point(p[q]).distance(x); k = int(np.argmin(np.hypot(*(self.P[one[j]] - np.array(x.centroid.coords[0])).T))); t = right(self.P[one[j]])[k]
                        if t @ n[q] < -.7 and d < other[side][q]: other[side][q] = d; self.pair.setdefault(i, {})[q] = (side, d, one[j], k)
            room = np.array([np.convolve(np.pad(v, 2, mode="edge"), np.ones(5) / 5, "valid") * .3 + .7 * np.array([v[max(0, q - 2):q + 3].min() for q in range(len(v))]) for v in room]); self.form[i] = dict(w=w, o=o, room=room, other=other)
        grow = {}                                     # a street read too narrow on the side that lay in the shadow of its houses: both sides as wide as the wider one, as far as the houses leave a pavement
        for i, q in self.pair.items():
            if not self.M[i] or not any(m.get("even") for m in self.M[i]): continue
            f = self.form[i]; g = np.zeros(len(f["w"])); sg = 1 if np.mean([h[0] for h in q.values()]) > .5 else -1
            for k, (side, d, j, e) in q.items(): g[k] = min(max(0., self.form[j]["w"][e] - f["w"][k]), max(0., f["room"][1 - side][k] + sg * f["o"][k] - f["w"][k] / 2 - self.M[i][k]["even"]))
            g = np.array([np.median(g[max(0, k - 4):k + 5]) for k in range(len(g))]); grow[i] = (np.round(gaussian_filter1d(g, 2, mode="nearest") * 2) / 2, sg)
        for i, (g, sg) in grow.items(): f = self.form[i]; f["w"] = f["w"] + g; f["o"] = f["o"] - sg * g / 2; cut["widened to match the other side"] += int((g > .2).sum())
        for i, q in self.pair.items():
            f = self.form[i]; f["lack"] = np.zeros(len(f["w"]))
            for k, hit in q.items(): f["lack"][k] = self.lack(i, k, hit) * (-1 if hit[0] else 1)
        for i in main:
            f = self.form[i]; o, w = f["o"], f["w"]
            if "lack" in f: o += np.clip(gaussian_filter1d(f["lack"], 3, mode="nearest") / 2, -1.6, 1.6)
            lo, hi = -(f["room"][0] - .85), f["room"][1] - .85; mid = (lo + hi) / 2; half = w / 2; o[:] = np.where(hi - lo < w, np.where(hi - lo < 4, o, mid), np.clip(o, lo + half, np.maximum(lo + half, hi - half))); o[:] = np.clip(gaussian_filter1d(o, 3, mode="nearest"), -3.5, 3.5)
            fit = 2 * np.minimum(o - lo, hi - o); cut["points"] += len(w); cut["too narrow between houses"] += int((fit < w - .3).sum()); f["fit"] = np.maximum(fit, 5.)
        for i, q in self.pair.items():                # what moving could not give the strip, both edges give
            f = self.form[i]; lack = np.array([self.lack(i, k, q[k]) if k in q else 0. for k in range(len(f["w"]))]); lack = np.array([lack[max(0, k - 4):k + 5].max() for k in range(len(lack))]); f["fit"] = np.minimum(f["fit"], np.maximum(f["w"] - lack, 5.)); cut["narrowed for the strip"] += int((lack > .2).sum())
        for i in main:                                # what newroads.py laid is right as it is
            if "new" in self.R[i]: f = self.form[i]; f["w"][:] = f["fit"][:] = self.R[i]["w"]; f["o"][:] = 0
        print(dict(cut))
    def lack(self, i: int, k: int, hit: tuple) -> float:
        """metres missing to the strip between two carriageways; the other one lies on the same side of its own way"""
        side, d, j, e = hit; f, g = self.form[i], self.form[j]; sg = 1 if side else -1; want = self.M[i][k].get("divide", DIVIDE) if self.M[i] else DIVIDE; return max(0., want + .15 - (d - sg * (f["o"][k] + g["o"][e]) - (f["w"][k] + g["w"][e]) / 2))

    def move(self) -> None:
        """the crossings follow the roads that meet there, and the side streets follow the crossings"""
        at = defaultdict(list)
        for i, f in self.form.items():
            if i not in self.shift: continue
            n = right(self.P[i]); at[self.R[i]["a"]].append((n[0], f["o"][0])); at[self.R[i]["b"]].append((n[-1], f["o"][-1]))
        D = {}
        for node, q in at.items(): A = np.array([v for v, _ in q]); b = np.array([v for _, v in q]); D[node] = np.clip(np.linalg.solve(A.T @ A + .05 * np.eye(2), A.T @ b), -3.5, 3.5)
        for k in self.decks: D |= {v: np.zeros(2) for v in k.nodes}
        lane = self.lanes(); at.clear()
        for i, o in lane.items(): n = right(self.P[i]); at[self.R[i]["a"]].append((n[0], o[0])); at[self.R[i]["b"]].append((n[-1], o[-1]))
        for node, q in at.items():
            if node not in D: A = np.array([v for v, _ in q]); b = np.array([v for _, v in q]); D[node] = np.clip(np.linalg.solve(A.T @ A + .2 * np.eye(2), A.T @ b), -(m := max(SHIFT, np.abs(b).max())), m)
        for v, d in D.items(): self.N[v][0] = round(self.N[v][0] + float(d[0]), 1); self.N[v][-1] = round(self.N[v][-1] + float(d[1]), 1)
        for i, r in enumerate(self.R):
            p = self.P[i]; s = run(p); da, db = (D.get(r[e], np.zeros(2)) for e in "ab"); o = right(p) * (self.form[i]["o"] if i in self.form else lane[i] if i in lane else np.zeros(len(p)))[:, None]; reach = min(25., s[-1] / 2) if i in self.form or i in lane else min(40., s[-1])
            u, v = np.clip(1 - s / max(reach, 1e-6), 0, 1)[:, None], np.clip(1 - (s[-1] - s) / max(reach, 1e-6), 0, 1)[:, None]; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); self.P[i] = p + o + (da - o[0]) * u + (db - o[-1]) * v

    def lanes(self) -> dict[int, np.ndarray]:
        """side streets lie in the middle between their houses: metres to the right of the mapped line for each point. Where only one side is built up, as far from it as the street is wide"""
        H = STRtree(self.T.houses); out = {}; hand = [unary_union([LineString(self.ways[w][2]) for w in h["ways"]]) for h in self.hand.get("roads", [])]; far = []
        for i, r in enumerate(self.R):
            p = self.P[i]
            if i in self.form or "dk" in r or "new" in r or r["w"] < 3 or r["cls"] in MAIN or any(float(shapely.distance(shapely.points(p[[len(p) // 4, len(p) // 2, 3 * len(p) // 4]]), h).max()) < 3 for h in hand): continue
            n = right(p); room = np.full((2, len(p)), 12.); half = self.wide(i) / 2 + .3
            for side, sg in ((0, -1), (1, 1)):
                ray = shapely.linestrings(np.stack([p, p + n * sg * 12], 1)); a, b = H.query(ray, predicate="intersects"); d = shapely.distance(shapely.points(p)[a], shapely.intersection(ray[a], self.T.houses[b])); np.minimum.at(room[side], a, d)
            wet, d = water.shore(p, n, self.water, self.river); room[wet] = np.minimum(room[wet], d); most = SHIFT + 5 * (gaussian_filter1d((d < half).astype(float), 2.5) > .02)
            a, b = (np.array([v[max(0, q - 1):q + 2].min() for q in range(len(v))]) for v in room); both = (a < 12) & (b < 12); o = np.where(both, (b - a) / 2, np.where(a < half, half - a, np.where(b < half, b - half, 0.))); k = np.where(both & (a + b < 2 * half + 4), 1., .25)
            out[i] = np.clip(gaussian_filter1d(o * k, 2.5, mode="nearest") / gaussian_filter1d(k, 2.5, mode="nearest"), -most, most); far.append(np.abs(out[i]).mean())
        print("side streets put in the middle", len(out), "moved by", np.percentile(far, (50, 90)).round(2)); return out

    def wide(self, i: int) -> float:
        """a side street from wall to wall: what was read on the picture falls short under 7 m, by a metre at 4 (56 streets looked at again by eye, 2027-01-01)"""
        m = self.M[i]
        if not m or not any(q["src"] == "m" for q in m): return self.R[i]["w"]
        w = float(np.median([q["w"] for q in m])); return w + float(np.interp(w, (3.2, 4.5, 7), (.8, 1, .4)))

    def split(self) -> None:
        """one width for each piece: where it changes a new piece begins, the first keeps its number"""
        n = len(self.R); stat = Counter()
        for i in range(n):
            r = self.R[i]
            if "dk" in r: continue
            if i not in self.form:
                m = self.M[i]; r["src"] = "c"
                if r["w"] < 3 or not m or r["cls"] in MAIN: continue
                if any(q["src"] == "m" for q in m): r["w"], r["src"] = self.side(i), "m"
                kind = Counter(q.get("surf") for q in m if q.get("sby")).most_common(1)
                if kind: r["paved"] = kind[0][0] != "unpaved"; r.pop("s", None); r |= {"s": "concrete"} if kind[0][0] == "concrete" else {}; stat[kind[0][0]] += 1
                continue
            f = self.form[i]; w = np.minimum(f["w"], np.array([np.percentile(f["fit"][max(0, q - 4):q + 5], 25) for q in range(len(f["w"]))])); s = run(self.P[i]); plate, a = [], 0
            for q in range(1, len(w) + 1):
                if q == len(w) or abs(w[q] - np.median(w[a:q])) >= STEP and s[q] - s[a] >= LEAST and s[-1] - s[q] >= LEAST: plate.append((a, min(q, len(w) - 1))); a = q
            r["src"] = "m" if self.M[i] and any(q["src"] == "m" for q in self.M[i]) else "c"; end = r["b"]
            for t, (a, e) in enumerate(plate):
                j = i if not t else len(self.R)
                if t: self.R.append(dict(r)); self.P.append(None); self.M.append(None); self.way.append(self.way[i]); stat["new pieces"] += 1
                q = self.R[j]; q["w"] = round(float(np.median(w[a:max(a + 1, e)])), 1); m = self.M[i][a:e + 1] if self.M[i] else []; self.detail(q, m)
                self.form[j] = dict(at=(i, a, e)); q["a"] = r["a"] if not t else self.R[was]["b"]; q["b"] = end
                if t + 1 < len(plate): x = self.P[i][e]; self.N.append([round(float(x[0]), 1), round(float(x[1]), 1)] if len(self.N[0]) == 2 else [round(float(x[0]), 1), 0, round(float(x[1]), 1)]); q["b"] = len(self.N) - 1
                was = j
            whole, M = self.P[i], self.M[i]
            for t, (a, e) in enumerate(plate): j = i if not t else len(self.R) - len(plate) + t; self.P[j] = whole[a:e + 1]; self.M[j] = M[a:e + 1] if M else None
        for h in self.hand.get("roads", []): way = unary_union([LineString(self.ways[w][2]) for w in h["ways"]]); self.by_hand(h, [i for i, p in enumerate(self.P) if self.R[i]["cls"] not in MAIN and "dk" not in self.R[i] and way.distance(Point(p[len(p) // 2])) < 60 and float(shapely.distance(shapely.points(p[[len(p) // 4, len(p) // 2, 3 * len(p) // 4]]), way).max()) < 3])
        print(dict(stat), "roads now", len(self.R))

    def by_hand(self, h: dict, ids: list[int]) -> None:
        """side streets that the map holds for footpaths or lanes: kind, width and middle read off the pictures by eye"""
        L = shapely.line_merge(unary_union([LineString(self.P[i]) for i in ids])); assert ids and L.geom_type == "LineString", h; own = np.array(L.coords); flip = LineString(self.P[ids[0]]); flip = L.project(Point(flip.coords[0])) > L.project(Point(flip.coords[-1])); L = LineString(own[::-1]) if flip else L; own = np.array(L.coords); n = right(own); at = run(own)
        def by(p: np.ndarray) -> np.ndarray: s = np.array([L.project(Point(q)) for q in p]); u = np.clip(np.minimum(s, L.length - s) / 12, 0, 1); return np.c_[np.interp(s, at, n[:, 0]), np.interp(s, at, n[:, 1])] * (h.get("off", 0) * u * u * (3 - 2 * u))[:, None]
        move = {v: by(np.array([[self.N[v][0], self.N[v][-1]]]))[0] for i in ids for v in (self.R[i]["a"], self.R[i]["b"])}
        for i in ids: self.P[i] = self.P[i] + by(self.P[i]); self.R[i] |= h["set"]; self.R[i]["src"] = "h"
        for i, r in enumerate(self.R):
            for e, k in (("a", 0), ("b", -1)):
                if i not in ids and "dk" not in r and r[e] in move: s = run(self.P[i]); s = s if not k else s[-1] - s; self.P[i] = self.P[i] + move[r[e]] * np.clip(1 - s / min(20, s.max()), 0, 1)[:, None]
        for v, d in move.items(): self.N[v][0] = round(self.N[v][0] + float(d[0]), 1); self.N[v][-1] = round(self.N[v][-1] + float(d[1]), 1)

    def side(self, i: int) -> float:
        """its width, within what the houses leave"""
        p = self.P[i]; k = slice(1, -1) if len(p) > 4 else slice(None); at = shapely.points(p[k]); d = shapely.distance(at, self.T.houses[self.htree.nearest(at)]); d = np.minimum(d, water.shore(p, right(p), self.water, self.river)[1][k] + .2); return round(max(3.2, min(self.wide(i), 2 * float(np.percentile(d, 20)) - .4, 10.)), 1)

    def detail(self, r: dict, m: list[dict]) -> None:
        for k in ("lanes", "park"): r.pop(k, None)
        if m:
            if sum(bool(q.get("fresh")) for q in m) > .5 * len(m): r["s"] = "new"
            rows = round(float(np.mean([q.get("park", 0) for q in m]))); lanes = int(np.median([q.get("lanes", 0) for q in m])); most = max(1, int((r["w"] - rows * ROW) / 2.7))
            while rows and r["w"] - rows * ROW < (3.4 if r["oneway"] else 5.8): rows -= 1
            if rows: r["park"] = [ROW if rows > 1 else 0, ROW]
            r["lanes"] = max(1 if r["oneway"] else 2 if r["w"] >= 5.5 else 1, min(lanes, most))
            if sum(q.get("surf") == "unpaved" for q in m) > .6 * len(m): r["paved"] = False
        else: r["lanes"] = max(1 if r["oneway"] else 2 if r["w"] >= 5.5 else 1, round(r["w"] / 3.3))

    def bridges(self) -> None:
        """as wide as their road now, in its middle"""
        L = [LineString(p) for p in self.P]; tree = STRtree(L); cut = 0.
        for b in self.B:
            q = Point(b["x"], b["z"]); off = {j: abs(self.R[j]["w"] + (1.4 if self.R[j]["w"] >= 3 else .8) - b["w"]) for j in tree.query(q.buffer(9))}; near = [j for j in off if off[j] < 9] or [j for j in off if off[j] < 14]; best, d = None, 8
            for j in near:
                s = L[j].project(q); u, v = L[j].interpolate(max(0, s - 3)), L[j].interpolate(min(L[j].length, s + 3)); a = math.atan2(v.x - u.x, v.y - u.y); e = L[j].distance(q) + 6 * abs(math.sin(a - b["yaw"])) + (0 if (self.R[j]["w"] < 3) == (b["w"] < 3) else 6)
                if e < d: best, d = int(j), e
            if best is None: print("bridge without a road", b); continue
            r = self.R[best]; x = L[best].interpolate(L[best].project(q)); b["x"], b["z"], b["w"] = round(x.x, 1), round(x.y, 1), round(r["w"] + (1.4 if r["w"] >= 3 else .8), 1); b["road"] = best; cut += self.trim(b)
        water.crossings(self); print("bridge decks made shorter by", round(cut), "m")

    def trim(self, b: dict) -> float:
        """the map's bridges go on over level ground: the deck ends 3 m behind the bank, or it shuts the lanes that pass there"""
        h = b["len"] / 2; s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); v = np.linspace(-h, h, max(8, round(b["len"]) + 1)); u = np.linspace(-b["w"] / 2, b["w"] / 2, 7); U, V = np.meshgrid(u, v)
        deep = self.T.y(np.c_[(b["x"] + c * U + s * V).ravel(), (b["z"] - s * U + c * V).ravel()]).reshape(U.shape).min(1); low = np.flatnonzero(deep < b["y"] - .8)
        if not len(low): return 0
        low = next(k for k in np.split(low, np.flatnonzero(np.diff(v[low]) > 12) + 1) if deep[low].min() in deep[k])      # the river, not a dip of the street further on
        p, q = v[low][[0, -1]] + (-3, 3); p, q = max(-h, p), min(h, q); gone = b["len"] - (q - p)
        if gone < 3: return 0
        m = (p + q) / 2; b["x"], b["z"], b["len"] = round(b["x"] + s * m, 1), round(b["z"] + c * m, 1), round(q - p, 1); b.pop("cut", None); return gone

    def rails(self) -> None:
        """other streets run through the railings of a bridge, or beside it over the same deck: those stretches stay open"""
        L = [LineString(p) for p in self.P]; tree = STRtree(L); n = 0
        for b in self.B:
            b.pop("open", None); h = b["len"] / 2; c, s = math.cos(b["yaw"]), math.sin(b["yaw"]); v = np.linspace(-h, h, max(2, round(b["len"] / .5) + 1)); near = tree.query(Point(b["x"], b["z"]).buffer(h + 20)); out = []; D = water.deck(b); own = {b.get("road")} | {j for j in near if "add" in b and L[j].intersection(D).length > .7 * b["len"]}
            for side in (-1, 1):
                u = side * (b["w"] / 2 - .15); at = shapely.points(np.c_[b["x"] + c * u + s * v, b["z"] - s * u + c * v]); on = np.zeros(len(v), bool)
                for j in near:
                    w = self.R[j]["w"]; d = shapely.distance(at, L[j]); hit = d < (.9 if j in own else w / 2 + .3)
                    if w < 3 and hit.any():
                        l = L[j].project(at[int(np.argmin(d))]); p, q = L[j].interpolate(max(0, l - 2)), L[j].interpolate(min(L[j].length, l + 2)); hit &= abs(math.sin(math.atan2(q.x - p.x, q.y - p.y) - b["yaw"])) > .5 or "add" in b and abs(v[int(np.argmin(d))]) > h - 5
                    on |= hit
                gap = [[float(v[q[0]]) - .4, float(v[q[-1]]) + .4] for q in np.split(np.arange(len(v)), np.flatnonzero(np.diff(on)) + 1) if on[q[0]]]; runs = []
                for g in gap:
                    if runs and g[0] - runs[-1][1] < 2.5: runs[-1][1] = g[1]
                    else: runs.append(g)
                out.append([[round(p, 1), round(q, 1)] for p, q in runs])
            if any(out): b["open"] = out; n += 1
        print("bridges with open railings", n)

    def stairs(self) -> None:
        """ways of steps on a slope; the flat ones lead up to a house or a footbridge"""
        L = [LineString(p) for p in self.P]; tree = STRtree(L); n = 0
        for c, _, p in self.ways.values():
            if c != "steps": continue
            band = LineString(p).buffer(2.5)
            for i in tree.query(band, predicate="intersects"):
                r = self.R[i]; y = self.T.y(self.P[i])
                if r["cls"] == "path" and shapely.intersection(L[i], band).length > .8 * L[i].length and abs(y[-1] - y[0]) > max(.7, .1 * L[i].length): r["steps"] = 1; r["w"] = 2.4; n += 1
        print("stairs up the hills", n)

    def write(self) -> None:
        J = self.J; bridge = STRtree([Point(b["x"], b["z"]).buffer(b["len"] / 2 + 12) for b in self.B])
        for i, (r, p) in enumerate(zip(self.R, self.P)):
            if "dk" in r: continue
            old = np.array(r["p"]).reshape(-1, 3); y = self.T.y(p); keep = np.zeros(len(p), bool); keep[np.unique(bridge.query(shapely.points(p), predicate="intersects")[0])] = True
            if keep.any(): k = [int(np.argmin(np.hypot(old[:, 0] - a, old[:, 2] - b))) for a, b in p[keep]]; y[keep] = old[k, 1]
            r["p"] = np.c_[p[:, 0], y, p[:, 1]].round(2).ravel().tolist()
        at = {}
        for i, r in enumerate(self.R): at.setdefault(r["a"], []).append((i, 0)); at.setdefault(r["b"], []).append((i, 1))
        for i, r in enumerate(self.R):                # a wider or narrower piece takes 10 m to get there
            r.pop("wa", None); r.pop("new", None); prev = [j for j, e in at[r["a"]] if j != i and self.R[j]["cls"] in MAIN and e == 1]
            if i in self.form and len(at[r["a"]]) == 2 and len(prev) == 1 and abs(self.R[prev[0]]["w"] - r["w"]) > .05: r["wa"] = self.R[prev[0]]["w"]
        J["roads"], J["nodes"], J["bridges"] = self.R, self.N, self.B; J["form"] = 1

def main() -> None:
    a = argparse.ArgumentParser(); a.add_argument("name"); a.add_argument("data", type=Path); a.add_argument("--look", type=Path); a = a.parse_args(); C = City(a.name, a.data / a.name); C.htree = STRtree(C.T.houses)
    C.join(); C.smooth(); C.house_room(); C.move(); C.split(); C.bridges(); C.rails(); C.stairs(); C.write(); decks.finish(C); print('roads ready after', round(time.time() - T0), 's'); mesh = roadmesh.build(C); [(C.D / f"walk_{i}_{k}.bin").write_bytes(b) for (i, k), b in mesh.items()]
    C.J["points"] = roadmesh.points(C); b = json.dumps(C.J, ensure_ascii=False, separators=(",", ":")).encode(); (C.D / "valley.json").write_bytes(b); print("valley.json", round(len(b) / 1e6, 2), "MB")
    if a.look: roadmesh.look(C, a.look)

if __name__ == "__main__": main()
