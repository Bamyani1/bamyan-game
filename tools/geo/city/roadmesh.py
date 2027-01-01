# The shapes beside and between the tar of main streets, for roadform.py: junction corners, pavements up to the houses, middle strips, islands, squares. All of it is cut along a 4 m grid, so it can follow the ground.
import math, time, zlib
from itertools import chain
from collections import defaultdict
from multiprocessing import get_context
from pathlib import Path
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiPoint, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

MAIN = {"primary", "secondary", "tertiary"}; TILE, CELL, GRID = 1024, 64, 4
DEEP = dict(primary=4.5, secondary=4., tertiary=3.)   # a pavement, where the walls stand further off than
WALL = 14.
ALLEY = 4                                             # rays of 3 m from wall to wall: over a gap this narrow the pavement keeps to the line of the houses
FILL = 1.7                                            # holes between it and the walls up to twice this are paved too
STRIP = 14.                                           # carriageways further apart have ground of their own between them
SCRAP = 30.                                           # m2: smaller islands in a crossing are not seen on the pictures; there is tar
KERB = .28
TAR, SLAB, STONE, EARTH, GREEN, KERB_, DRAIN, LUMP, BACK, FACE = 0, 1, 2, 3, 4, 5, 6, 7, 8, 9   # 5 kerbstones, 6 bottom of an open gutter, 7 middle line of a row of broken concrete, 8 and 9 upright sides: away from the tar, and the kerb
GUTTER = .45                                          # an open gutter behind the kerbstones, where one was seen
flat = dict(cap_style="flat", join_style="mitre", mitre_limit=2.); soft = dict(quad_segs=4)

def polys(g: object) -> list[Polygon]: return [q for p in shapely.get_parts(g) for q in shapely.get_parts(p) if q.geom_type == "Polygon" and q.area > .02] if not isinstance(g, Polygon) else [g] if g.area > .02 else []
def clean(g: object, r: float = .2) -> object: return shapely.union_all(polys(shapely.make_valid(g).buffer(-r, join_style="mitre").buffer(r * 1.02, join_style="mitre")))

def tar_of(r: dict, p: np.ndarray, grow: float = 0.) -> object:
    L = LineString(p); w = r["w"] / 2 + grow
    if "wa" not in r or L.length < 12: return L.buffer(w, **flat)
    a = r["wa"] / 2 + grow; cut = [shapely.ops.substring(L, s, s + 2.5).buffer(a + (w - a) * (s + 1.25) / 10, **flat) for s in np.arange(0, 10, 2.5)]; return unary_union([*cut, shapely.ops.substring(L, 9.9, L.length).buffer(w, **flat)])

class Shapes:
    def __init__(self, C: object) -> None:
        t0 = time.time(); self.C = C; R, P = C.R, C.P; self.main = [i for i, r in enumerate(R) if i in C.form and r["paved"]]; ms = set(self.main); self.lanes = [i for i, r in enumerate(R) if r["w"] >= 3 and i not in ms and "dk" not in r]; self.poly = {i: tar_of(R[i], P[i]) for i in self.main + self.lanes}
        self.at = defaultdict(list)
        for i in self.poly: self.at[R[i]["a"]].append((i, 0)); self.at[R[i]["b"]].append((i, 1))
        joints = [Point(P[q[0][0]][-q[0][1]]).buffer(min(R[i]["w"] for i, _ in q) / 2, **soft) for v, q in self.at.items() if len(q) == 2 and all(i in ms for i, _ in q)]
        self.joints = joints; self.tar = unary_union([self.poly[i] for i in self.main] + joints); self.side = unary_union([self.poly[i] for i in self.lanes]); self.ms = ms; self.houses = C.T.houses; self.ht = STRtree(self.houses)
        water = [LineString(np.array(r["p"]).reshape(-1, 2)).buffer(r["w"] / 2 + 3) for r in C.J["rivers"] if len(r["p"]) > 3]; self.wet = unary_union(water + [self.span(b) for b in C.B]); [(f(), print(f.__name__, 'after', round(time.time() - t0), 's')) for f in (self.strips, self.corners, self.islands, self.walks)]
    def span(self, b: dict) -> object:
        s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); l = b["len"] / 2 + 7; return LineString([(b["x"] - s * l, b["z"] - c * l), (b["x"] + s * l, b["z"] + c * l)]).buffer(b["w"] / 2 + 1.2, cap_style="flat")

    def strips(self) -> None:
        """middle strips: what lies between two carriageways that run side by side"""
        from roadform import right
        C, R, P = self.C, self.C.R, self.C.P; L = [LineString(P[i]) for i in self.main]; tree = STRtree(L); Q = defaultdict(list); row = []
        for i in self.main:
            if not R[i]["oneway"]: continue
            p, n = P[i], right(P[i]); h = R[i]["w"] / 2; m = C.M[i]
            for sg in (-1, 1):
                ray = shapely.linestrings(np.stack([p + n * sg * .5, p + n * sg * (h + STRIP + 9)], 1)); hit = {}
                for q, j in zip(*tree.query(ray, predicate="intersects")):
                    o = self.main[j]
                    if o == i: continue
                    x = np.array(ray[q].intersection(L[j]).centroid.coords[0]); d = math.dist(x, p[q]); k = int(np.argmin(np.hypot(*(P[o] - x).T))); t = right(P[o])[k]
                    if abs(t @ n[q]) > .85 and (q not in hit or d < hit[q][0]): hit[q] = (d, R[o]["w"] / 2, o)
                for q in range(len(p) - 1):
                    if q not in hit or q + 1 not in hit: continue
                    c = [(p[e] + n[e] * sg * (h - .1), p[e] + n[e] * sg * (hit[e][0] - hit[e][1] + .1)) for e in (q, q + 1)]; gap = max((c[e][1] - c[e][0]) @ n[q + e] * sg for e in (0, 1))
                    if .3 < gap < STRIP and m and m[q].get("medk") == "lumps":      # nothing raised: tar from side to side, and the line the lumps lie on, once for both sides
                        Q[LUMP].append(shapely.make_valid(Polygon([c[0][0], c[1][0], c[1][1], c[0][1]])))
                        if i < min(hit[q][2], hit[q + 1][2]): row.append(LineString([(c[0][0] + c[0][1]) / 2, (c[1][0] + c[1][1]) / 2]))
                    elif .3 < gap < STRIP: kind = m[q].get("medk", "none") if m else "none"; Q[EARTH if kind == "earth" or kind == "none" and gap > 2.5 else GREEN if kind == "trees" else STONE if gap < 1.6 else EARTH].append(shapely.make_valid(Polygon([c[0][0], c[1][0], c[1][1], c[0][1]])))
        raw = {k: unary_union(v).buffer(.05).buffer(-.05) for k, v in Q.items()}; every = unary_union(list(raw.values())); way = STRtree([LineString(P[i]) for i in self.poly]); ids = list(self.poly); gates = []
        for j in way.query(every, predicate="crosses"): gates.append(tar_of(R[ids[j]], P[ids[j]], 2.2))
        off = unary_union([*gates, self.tar, self.side, self.wet]); self.mid, taken = {}, off
        for k in (GREEN, EARTH, STONE): q = clean(shapely.difference(raw[k], taken), .24) if k in raw else Polygon(); self.mid[k] = q; taken = unary_union([taken, q])
        self.scraps = []
        for k, g in self.mid.items(): q = polys(g); self.scraps += [p for p in q if p.area < SCRAP / 2 and p.length < 24]; self.mid[k] = MultiPolygon([p for p in q if not any(p is o for o in self.scraps)])
        self.middle = unary_union(list(self.mid.values())); self.bare = clean(shapely.difference(raw[LUMP], unary_union([off, self.middle])), .24) if LUMP in raw else Polygon(); self.row = shapely.intersection(shapely.line_merge(unary_union(row)), self.bare.buffer(-.4)) if row else LineString()

    def corners(self) -> None:
        """the tar goes round the corners of a crossing in a bow"""
        C, R, P = self.C, self.C.R, self.C.P; fill = []
        for v, q in self.at.items():
            k = {i for i, _ in q}
            if len(q) < 3 or not k & self.ms: continue
            c = Point(P[q[0][0]][-q[0][1]]); near = [i for i in k]; big = len([1 for i, _ in q if i in self.ms]) > 2 and len({R[i].get("name") or R[i].get("en", i) for i, _ in q if i in self.ms}) > 1; r = 6. if big else 3.2; reach = max(R[i]["w"] for i in k) / 2 + 2.2 * r
            U = unary_union([shapely.intersection(self.poly[i], c.buffer(reach + 2 * r, quad_segs=6)) for i in near]); fill.append(shapely.intersection(U.buffer(r, quad_segs=6).buffer(-r, quad_segs=6), c.buffer(reach, quad_segs=6)))
        base = unary_union([self.tar, self.side]); f = shapely.difference(unary_union(fill), unary_union([base, self.middle])); near = np.unique(self.ht.query(f, predicate="intersects")) if not f.is_empty else []
        self.fill = clean(shapely.difference(f, unary_union(self.houses[near]).buffer(.5) if len(near) else Polygon()), .05); lay = [q for k, q in self.C.T.lay if k == "tar"]
        if lay: self.fill = clean(unary_union([self.fill, shapely.difference(unary_union(lay), unary_union([base, self.middle]))]), .05)
        if not self.bare.is_empty: self.fill = clean(unary_union([self.fill, self.bare.buffer(.12)]).difference(base), .05)
        self.floor = unary_union([self.tar, self.fill])

    def islands(self) -> None:
        """ground that is shut in by tar: the middle of a roundabout, the triangles of a crossing"""
        got = {STONE: [], GREEN: []}; rest = []; ring = STRtree([Polygon(p) for c, r, p in self.C.ways.values() if r and len(p) > 3] or [Point(1e6, 1e6).buffer(1)]); whole = unary_union([self.floor, self.middle]).buffer(.03)
        for q in polys(whole):
            for h in q.interiors:
                h = Polygon(h)
                if not .8 < h.area < 6000: continue
                here = len(ring.query(h.representative_point(), predicate="within")) > 0
                if not here and h.area > 900 or len(self.ht.query(h, predicate="intersects")) or shapely.intersection(h, self.side).area > .1 * h.area or shapely.intersection(h, self.wet).area > 1: continue
                own = [] if h.area < SCRAP else [q for k, q in self.C.T.lay if k in ("green", "stone") and q.intersects(h)]      # an island laid by hand, or a round one: the rest of the hole is tar
                if not own and h.area > 60: c = shapely.maximum_inscribed_circle(h); own = [Point(c.coords[0]).buffer(c.length, quad_segs=12)] if math.pi * c.length ** 2 > (.6 if here else .7) * h.area else []; got[GREEN if h.area > 120 else STONE] += own
                if own or h.area < SCRAP: rest.append(shapely.difference(h.buffer(.05), unary_union(own)))
                else: got[GREEN if h.area > 120 else STONE].append(h.buffer(-.03))
        for k, q in self.C.T.lay:
            if k in ("green", "stone"): got[GREEN if k == "green" else STONE].append(q)
        if rest := rest + self.scraps: self.fill = clean(unary_union([self.fill, *rest]).difference(unary_union([self.tar, self.side, self.middle])), .05); self.floor = unary_union([self.tar, self.fill])
        self.island = {k: clean(unary_union(v), .2) if v else Polygon() for k, v in got.items()}
        print("islands", {k: (len(v), round(sum(q.area for q in v))) for k, v in got.items()})

    def city(self) -> dict[int, np.ndarray]:
        """where a main street runs through the city, every 10 m: a dozen houses within 130 m. Gaps under 200 m count too, pieces under 60 m don't"""
        mid = STRtree(shapely.centroid(self.houses)); out = {}
        for c in self.C.chains():
            c = [(i, f) for i, f in c if i in self.ms]; at = [(i, shapely.line_interpolate_point(L := LineString(self.C.P[i]), np.linspace(0, L.length, max(2, round(L.length / 10) + 1)))) for i, _ in c]
            if not at: continue
            k = [len(p) for _, p in at]; p = np.concatenate([p if f else p[::-1] for (_, p), (_, f) in zip(at, c)]); on = np.bincount(mid.query(p, predicate="dwithin", distance=130)[0], minlength=len(p)) >= 12
            for v, most in ((False, 20), (True, 6)):
                e = np.flatnonzero(np.diff(np.r_[2, on.astype(int), 2])); [on.__setitem__(slice(a, b), not v) for a, b in zip(e, e[1:]) if on[a] == v and b - a < most and (v or a > 0 and b < len(on))]
            out |= {i: q if f else q[::-1] for (i, f), q in zip(c, np.split(on, np.cumsum(k)[:-1]))}
        return out

    def beside(self) -> list:
        """from the kerb to the first wall, where one stands near enough, else as deep as such a street has it; none in the open country"""
        from roadform import right
        out = []; city = self.city(); wall = np.concatenate([self.houses, np.array(self.C.T.yards, object)]); tree = STRtree(wall)     # the fence of a park is a wall too
        for i in self.main:
            r = self.C.R[i]; L = LineString(self.C.P[i]); n = max(2, round(L.length / 3) + 1); p = shapely.get_coordinates(shapely.line_interpolate_point(L, np.linspace(0, L.length, n))); o = right(p); h = r["w"] / 2; deep = DEEP[r["cls"]]
            for sg in (-1, 1):
                ray = shapely.linestrings(np.stack([p + o * sg * h * .6, p + o * sg * (h + 30)], 1)); a, b = tree.query(ray, predicate="intersects"); d = np.full(n, 99.); np.minimum.at(d, a, shapely.distance(shapely.points(p + o * sg * h)[a], shapely.intersection(ray[a], wall[b]))); near = lambda v, k: np.array([v[max(0, q - k):q + k + 1].min() for q in range(n)])
                town = city[i][np.minimum(np.linspace(0, len(city[i]), n).astype(int), len(city[i]) - 1)]; m = near(d, 3); hit = np.flatnonzero(d <= WALL); line = np.interp(np.arange(n), hit, d[hit]) if len(hit) else d; l, e = np.searchsorted(hit, np.arange(n), "right") - 1, np.searchsorted(hit, np.arange(n)); alley = (l >= 0) & (e < len(hit)); alley[alley] = hit[e[alley]] - hit[l[alley]] <= ALLEY
                d = np.where(alley, line + .5, np.where(m <= WALL, np.minimum(m, deep), deep)); rise = lambda k: self.C.T.y(p + o * sg * np.reshape(h + k, (-1, 1))); d = np.where(near(-(np.abs(rise(d) - rise(np.zeros(n))) > .25 * d + .3).astype(float), 2) < 0, np.minimum(d, 3.5), d)      # it does not climb the bank behind it
                a, b = p + o * sg * (h - .3), p + o * sg * (h + np.maximum(d, .4))[:, None]
                for q in np.flatnonzero(town[:-1] & town[1:]): out.append(Polygon([a[q], a[q + 1], b[q + 1], b[q]]))
        return list(shapely.make_valid(np.array(out, object)))

    def walks(self) -> None:
        """tile by tile, each with a rim, so that the machine can do four at a time"""
        global S
        S = self; self.squares = [q for k, q in self.C.areas if k == "paved" and q.is_valid]; earth = [Point(p) for p in self.C.hand.get("earth_lots", {}).get("at", [])]; self.lots = [q for k, q in self.C.areas if k in ("park", "tar") and q.is_valid and not any(box(*q.bounds).centroid.distance(p) < 3 for p in earth)]; self.band = self.beside() + [q.buffer(3.) for q in polys(self.fill)]
        self.taken = [*self.poly.values(), *self.joints, *polys(self.fill), *polys(self.middle), *chain.from_iterable(map(polys, self.island.values())), *polys(self.wet), *self.C.T.yards]; self.trees = {id(l): (l, STRtree(l)) for l in (self.band, self.squares, self.lots, self.taken, self.C.T.hand)}; half = [box(x, z, x + 512, z + 512) for x in range(-2048, 6144, 512) for z in range(-2048, 4096, 512)]
        with get_context("fork").Pool() as pool: q = pool.map(walk_in, half, 2)
        self.lot, self.walk = shapely.union_all([a for a, _ in q], grid_size=.001), shapely.union_all([b for _, b in q], grid_size=.001)
        self.bare_sides()

    def bare_sides(self) -> None:
        """how much of both sides of the main streets in the city has neither pavement nor tar just behind the kerb, and where most of it is"""
        from roadform import right
        city, all_, at = self.city(), 0, []; done = unary_union([self.floor, self.side, self.walk, self.middle, self.lot, self.wet, *self.island.values()]); shapely.prepare(done)
        for i, on in city.items():
            L = LineString(self.C.P[i]); p = shapely.get_coordinates(shapely.line_interpolate_point(L, np.linspace(0, L.length, len(on)))); o = right(p) * (self.C.R[i]["w"] / 2 + .9)
            for sg in (-1, 1): q = (p + sg * o)[on]; all_ += len(q); at += q[~shapely.contains_xy(done, q)].tolist()
        self.bare_at = at; print("sides of main streets in the city, points", all_, "without pavement", len(at), at[::max(1, len(at) // 12)])

S: Shapes | None = None
def solid(g: object) -> object: return MultiPolygon(polys(g if g.is_valid else shapely.make_valid(g)))
def minus(a: object, b: object) -> object: return solid(shapely.difference(solid(a), solid(b), grid_size=.001))     # on a grid of a millimetre, or slivers stop the library
def walk_in(tile: Polygon) -> tuple[object, object]:
    rim = tile.buffer(20, join_style="mitre"); part = lambda l: shapely.union_all([solid(shapely.intersection(solid(l[i]), rim)) for i in S.trees[id(l)][1].query(rim, predicate='intersects')], grid_size=.001); near = shapely.union_all([solid(shapely.intersection(solid(S.houses[i]), rim)) for i in S.ht.query(rim, predicate='intersects')], grid_size=.001); hand = part(S.C.T.hand); wall = unary_union([minus(near, hand).buffer(-.4, join_style="mitre"), hand])
    zone = part(S.band).buffer(.05); squares = part(S.squares); reach = unary_union([zone.buffer(1.2), squares]); taken = part(S.taken)
    zone = shapely.intersection(minus(unary_union([zone, near]).buffer(FILL, quad_segs=2).buffer(-FILL, quad_segs=2), wall), reach); zone = unary_union([zone, minus(squares, wall)])
    lot = clean(minus(part(S.lots), unary_union([taken, near, zone])), .3); return shapely.intersection(lot, tile), shapely.intersection(clean(minus(zone, unary_union([taken, lot])), .3), tile)

def cut(g: object, size: float) -> tuple[np.ndarray, np.ndarray]:
    """the parts of g in the squares of a grid: polygons, and the numbers of their squares"""
    out, at = [], []
    for q in polys(g):
        x0, z0, x1, z1 = q.bounds; a, b = np.meshgrid(np.arange(math.floor(x0 / size), math.floor(x1 / size) + 1), np.arange(math.floor(z0 / size), math.floor(z1 / size) + 1)); a, b = a.ravel(), b.ravel(); B = shapely.box(a * size, b * size, (a + 1) * size, (b + 1) * size)
        shapely.prepare(q); on = shapely.intersects(q, B); a, b, B = a[on], b[on], B[on]; inner = shapely.contains(q, B); got = np.where(inner, B, None); got[~inner] = shapely.intersection(q, B[~inner]); parts, idx = shapely.get_parts(got, return_index=True); ok = (shapely.get_type_id(parts) == 3) & (shapely.area(parts) > .004); out.append(parts[ok]); at.append(np.c_[a, b][idx[ok]])
    return (np.concatenate(out), np.concatenate(at)) if out else (np.array([], object), np.zeros((0, 2), int))

def small(q: Polygon) -> np.ndarray: return shapely.get_coordinates(shapely.get_parts(shapely.constrained_delaunay_triangles(cut(q, GRID)[0]))).reshape(-1, 4, 2)[:, :3]
def triangles(g: object, pool: object) -> np.ndarray: return np.concatenate(pool.map(small, list(cut(g, 128)[0]), 8))
def by_cell(mid: np.ndarray, c: np.ndarray) -> list:
    cell = np.floor((mid + 2048) / CELL).astype(int); no = cell[:, 0] * 4096 + cell[:, 1]; e = np.argsort(no, kind="stable"); at = np.flatnonzero(np.diff(no[e], prepend=-1)); return [((int(no[q[0]]) // 4096, int(no[q[0]]) % 4096), c[q]) for q in np.split(e, at[1:])]

def build(C: object) -> dict[tuple[int, int], bytes]:
    S = C.shapes = Shapes(C); tar = unary_union([S.floor, S.side]); rim = tar.buffer(KERB, join_style="mitre"); wet = [S.poly[i] for i in S.main if C.M[i] and any(q.get("gutter") for q in C.M[i])]
    drain = clean(shapely.intersection(shapely.intersection(shapely.difference(tar.buffer(KERB + GUTTER, join_style="mitre"), rim), unary_union(wet).buffer(KERB + GUTTER + .8)), S.walk), .1) if wet else Polygon()
    raised = {SLAB: shapely.difference(S.walk, drain), EARTH: S.mid[EARTH], GREEN: unary_union([S.mid[GREEN], S.island[GREEN]]), STONE: unary_union([S.mid[STONE], S.island[STONE]])}; up = unary_union(list(raised.values()))
    layers = {TAR: unary_union([S.fill, S.lot]), KERB_: shapely.intersection(up, rim), DRAIN: drain}; layers |= {k: shapely.difference(raised[k], rim) for k in (SLAB, STONE, EARTH, GREEN)}; group: dict = defaultdict(list); count = {}
    pool = get_context("fork").Pool()
    for k, g in layers.items():
        if g.is_empty: continue
        c = triangles(shapely.simplify(g, .04), pool); mid = c.mean(1); u, v = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]; flip = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0] > 0; c[flip] = c[flip][:, ::-1]; count[k] = len(c)
        for key, q in by_cell(mid, c): group[key, k] = q
    edge = shapely.boundary(shapely.simplify(up, .04)); built = unary_union(S.houses[np.unique(S.ht.query(edge, predicate="dwithin", distance=.1))].tolist()).buffer(-.2); edge = shapely.difference(edge, built); a, b = [], []
    for l in shapely.get_parts(shapely.line_merge(edge)):
        p = shapely.get_coordinates(shapely.segmentize(l, GRID)); a.append(p[:-1]); b.append(p[1:])
    a, b = np.concatenate(a), np.concatenate(b); d = b - a; l = np.hypot(*d.T); ok = l > .03; a, b, d, l = a[ok], b[ok], d[ok], l[ok]; n = np.c_[-d[:, 1], d[:, 0]] / l[:, None]; shapely.prepare(up); on = shapely.contains(up, shapely.points((a + b) / 2 + n * .06)); a[on], b[on] = b[on].copy(), a[on].copy(); mid = (a + b) / 2; rim_ = [shapely.get_coordinates(q) for q in shapely.get_parts(shapely.boundary(tar))]; rim_ = STRtree(shapely.linestrings(np.concatenate([np.stack([q[:-1], q[1:]], 1) for q in rim_]))); kerb = np.zeros(len(mid), bool); kerb[np.unique(rim_.query(shapely.points(mid), predicate='dwithin', distance=.08)[0])] = True; count[FACE], count[BACK] = int(kerb.sum()), int((~kerb).sum())
    for k, e in ((FACE, kerb), (BACK, ~kerb)):
        for key, q in by_cell(mid[e], np.stack([a[e], b[e]], 1)): group[key, k] = q
    if not S.row.is_empty:
        p = [shapely.get_coordinates(shapely.segmentize(l, GRID)) for l in shapely.get_parts(S.row) if l.length > 1]; a, b = np.concatenate([q[:-1] for q in p]), np.concatenate([q[1:] for q in p]); count[LUMP] = len(a)
        for key, q in by_cell((a + b) / 2, np.stack([a, b], 1)): group[key, LUMP] = q
    tiles = defaultdict(list); n = TILE // CELL; have = {tuple(t[:2]) for t in C.J["tiles"]}
    for (key, k), c in sorted(group.items(), key=lambda q: (q[0][0][1], q[0][0][0], q[0][1])):
        t = (int(key[0] // n), int(key[1] // n))
        if t not in have: continue
        q = np.clip(np.rint((c.reshape(-1, 2) + 2048 - np.array(t) * TILE + 64) * 32), 0, 65535).astype(np.int64); v, idx = np.unique(q, axis=0, return_inverse=True); per = 2 if k >= LUMP else 3; f = idx.reshape(-1, per); f = f[(f[:, 0] != f[:, 1]) & (True if per == 2 else (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]))]
        tiles[t].append((int(key[1] % n) * n + int(key[0] % n), k, v, f))
    step = lambda a: np.diff(a, prepend=0) & 0xffff; out = {}     # numbers as steps from the one before, first all low bytes, then the high ones: packs twice as small
    for t in sorted(have):
        G = tiles.get(t, []); a = np.concatenate([[len(G)], *([c, k, len(v), len(f)] for c, k, v, f in G), *(step(r) for _, _, v, f in G for r in (v[:, 0], v[:, 1], f.ravel()))]).astype(np.uint16); out[t] = zlib.compress((a & 255).astype(np.uint8).tobytes() + (a >> 8).astype(np.uint8).tobytes(), 9)
    print("walks: triangles", count, "m2", {k: round(g.area) for k, g in layers.items()}, "most in a tile", max(sum(len(f) * (2 if k >= LUMP else 1) for _, k, _, f in G) for G in tiles.values()), "kB", sum(map(len, out.values())) // 1000, "largest", max(map(len, out.values())) // 1000); return out

def points(C: object) -> list[dict]:
    """crossings, bumps and bus stops that the map knows, with their road"""
    L = [LineString(p) for p in C.P]; ids = [i for i, r in enumerate(C.R) if r["w"] >= 3 and "dk" not in r]; tree = STRtree([L[i] for i in ids]); out = []
    for k, x, z in C.points:
        q = Point(x, z); j = ids[int(tree.nearest(q))]
        if L[j].distance(q) < 9: s = L[j].project(q); at = L[j].interpolate(s); out.append(dict(k=k, x=round(at.x, 1), z=round(at.y, 1), r=j, at=round(s, 1)))
    return out

def look(C: object, D: Path) -> None:
    """the shapes over the open pictures, one sheet for each place in LOOK"""
    from PIL import Image, ImageDraw
    S = C.shapes; D.mkdir(parents=True, exist_ok=True); pics = Path("/mnt/project-files/kabul/data/imagery/tiles_bare")
    for name, x, z, r in [("maiwand", 4250, 1080, 160), ("maiwand_west", 3750, 1190, 160), ("kote_sangi", -1280, 1264, 260), ("shahr", 2700, -700, 200), ("deh_afghanan", 3500, 620, 200), ("wide", 2600, 0, 700)]:
        z_ = 1400 / (2 * r); im = Image.new("RGB", (int(2 * r), int(2 * r)))
        for i in range(8):
            for k in range(6):
                f = pics / f"{i}_{k}.jpg"; ox, oz = -2048 + 1024 * i - (x - r), -2048 + 1024 * k - (z - r)
                if -1024 < ox < 2 * r and -1024 < oz < 2 * r and f.exists(): im.paste(Image.open(f), (int(ox), int(oz)))
        im = im.resize((1400, 1400)); lay = im.copy(); d = ImageDraw.Draw(lay); here = box(x - r, z - r, x + r, z + r)
        for g, c in ((S.side, (150, 120, 90)), (S.floor, (70, 70, 80)), (S.lot, (110, 90, 130)), (S.walk, (230, 200, 150)), (S.mid[3], (190, 110, 40)), (S.mid[4], (40, 160, 60)), (S.mid[2], (255, 255, 255)), (S.island[4], (0, 220, 80)), (S.island[2], (0, 230, 230))):
            for q in polys(shapely.intersection(g, here)): d.polygon([((a - x + r) * z_, (b - z + r) * z_) for a, b in q.exterior.coords], fill=c); [d.polygon([((a - x + r) * z_, (b - z + r) * z_) for a, b in h.coords], fill=(20, 20, 20)) for h in q.interiors]
        for q in S.houses[S.ht.query(here)]: [d.line([((a - x + r) * z_, (b - z + r) * z_) for a, b in p.exterior.coords], fill=(255, 60, 60)) for p in polys(q)]
        out = Image.new("RGB", (2800, 1400)); out.paste(im, (0, 0)); out.paste(Image.blend(im, lay, .8), (1400, 0)); out.save(D / f"{name}.jpg", quality=85)
