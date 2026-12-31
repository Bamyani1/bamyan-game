# Footbridges, for decks.py: a level span between two ends and stairs along the lines given for them, each a straight piece of its own in valley.json's "decks". Railings run round all of it but where one piece leads to the next.
import math
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon

RISER, PITCH, UNDER, FREE = .175, .78, 2.3, .5        # steepest rise of a stair for a metre; lower than UNDER nobody walks below it; a post keeps FREE from the tar
unit = lambda v: v / np.hypot(*v)
right = lambda t: np.array([-t[1], t[0]])

class Foot:
    def __init__(self, C: object, d: dict) -> None:
        self.C, self.d, self.out = C, d, []; self.half = d["width"] / 2; a, b = (np.array(q, float) for q in d["ends"]); t = unit(b - a); w = self.half; L = np.hypot(*(b - a)); y = C.T.y; road = [(LineString(p), r) for r, p in zip(C.R, C.P) if r["w"] >= 3]
        mid = [s for s in np.linspace(0, L, 60) if any(l.distance(Point(a + t * s)) < r["w"] / 2 for l, r in road)]; self.top = float(np.median(y(a + t * np.array(mid)[:, None]))) + d["h"]; self.road = road
        self.piece(a - t * w, b + t * w, self.top, self.top, posts=self.between(a - t * w, t, L + 2 * w)); [self.stair(q, (a, b)[q["end"]]) for q in d["stairs"]]; self.fences(); self.look(a, b)
    def between(self, a: np.ndarray, t: np.ndarray, L: float) -> list[float]:
        """where along the span posts can stand: in the middle of each gap between the carriageways"""
        s = np.arange(.3, L - .25, .1); free = np.array([min(l.distance(Point(a + t * v)) - r["w"] / 2 for l, r in self.road) > FREE for v in s]); at = np.flatnonzero(np.diff(np.r_[0, free, 0])); return [float(s[(i + j - 1) // 2]) for i, j in zip(at[::2], at[1::2])]
    def piece(self, a: np.ndarray, b: np.ndarray, ya: float, yb: float, posts: list[float] = ()) -> None:
        L = float(np.hypot(*(b - a))); t = (b - a) / L; n = right(t); g = lambda s: float(min(self.C.T.y((a + t * s + n * np.linspace(-self.half, self.half, 5)[:, None])))); s = {0., L}; at = lambda v: ya + (yb - ya) * v / L; steps = 0
        if ya != yb: steps = math.ceil(abs(ya - yb) / RISER); low = [v for v in np.arange(.1, L, .1) if at(v) - g(v) < UNDER + self.d["slab"]]; s |= {float(low[0])} if low else set()
        cut = sorted(s); s = np.array(sorted({v for u, w in zip(cut, cut[1:]) for v in np.linspace(u, w, max(1, math.ceil((w - u) / 5)) + 1)})); o = [0, len(s) - 1 if len(cut) == 2 else int(np.argmin(abs(s - cut[1])))]
        d = self.d; self.out.append(dict(k="foot", en=d["en"], roads=[], half=self.half, middle=self.half, tar=0, slab=d["slab"], rail=d["rail"], open=o, p=np.round([[*(a + t * v), at(v), 0, g(v)] for v in s], 3).ravel().tolist(), rows=[np.round([*(a + t * v - n * (self.half - .2)), *(a + t * v + n * (self.half - .2))], 2).tolist() for v in posts], steps=steps)); self.out[-1]["box"] = (a, b, n, ya, yb)
    def stair(self, q: dict, e: np.ndarray) -> None:
        """from the end of the span down along the points `to`, with a level landing at each corner"""
        w = self.half; P = [e, *(np.array(v, float) for v in q["to"])]; T = [unit(b - a) for a, b in zip(P, P[1:])]; run = [np.hypot(*(b - a)) - w - (w if i < len(T) - 1 else 0) for i, (a, b) in enumerate(zip(P, P[1:]))]; foot = P[-1]
        for _ in range(4): rise = self.top - float(self.C.T.y([foot])[0]); add = max(0, rise / PITCH - sum(run)); run[-1] += add; foot = foot + T[-1] * add
        fall, y, a = rise / sum(run), self.top, e; print("  stairs", [round(v, 1) for v in run], "m long, down", round(rise, 1), "as steep as", round(math.degrees(math.atan(fall))), "degrees, longer than mapped by", round(sum(run) + w * (2 * len(run) - 1) - sum(np.hypot(*(b - a)) for a, b in zip(P, P[1:])), 1))
        for i, (t, r) in enumerate(zip(T, run)):
            u = a + t * w; v = u + t * r; self.piece(u, v, y, y - fall * r); y -= fall * r
            if i < len(T) - 1: a = v + t * w; self.piece(v, a + t * w, y, y, posts=[w])
    def fences(self) -> None:
        flat = [Polygon([a - n * self.half, b - n * self.half, b + n * self.half, a + n * self.half]) for a, b, n, *_ in (o["box"] for o in self.out)]
        for i, o in enumerate(self.out):
            a, b, n, ya, yb = o.pop("box"); h = self.half - .06; L = np.hypot(*(b - a)); t = (b - a) / L; c = [a - n * h, b - n * h, b + n * h, a + n * h]; o["fence"] = []; y = lambda q: ya + (yb - ya) * float((q - a) @ t) / L
            for j, (u, v) in enumerate(zip(c, c[1:] + c[:1])):
                if o["steps"] and j % 2: continue       # both ends of a flight are open
                q = LineString([u, v]).difference(shapely.unary_union([f for k, f in enumerate(flat) if k != i]).buffer(.2, join_style="mitre"))
                for l in getattr(q, "geoms", [q]):
                    if l.length > .3: g = np.array(l.coords); o["fence"].append(np.round([g[0, 0], y(g[0]), g[0, 1], g[-1, 0], y(g[-1]), g[-1, 1]], 3).tolist())
        self.flat = flat
    def look(self, a: np.ndarray, b: np.ndarray) -> None:
        """says what is in the way, and how high the span hangs over the tar"""
        d = self.d; room = min(self.top - d["slab"] - float(self.C.T.y([LineString([a, b]).intersection(l).centroid.coords[0]])[0]) for l, r in self.road if l.crosses(LineString([a, b])))
        print(d["en"], "span", round(float(np.hypot(*(b - a))), 1), "m, clear height below", round(room, 1), "posts at", [round(math.hypot(q[0] - a[0], q[1] - a[1]), 1) for q in self.out[0]["rows"]], "pieces", len(self.out)); assert room >= d["clear"], room
        for i, f in enumerate(self.flat[1:]):
            for l, r in self.road:
                if (x := r["w"] / 2 - l.distance(f)) > 0: print("  piece", i + 1, "reaches", round(x, 1), "m into a", r["cls"], "of", r["w"], "m")
            for h in self.C.T.houses[self.C.htree.query(f, predicate="intersects")]: print("  piece", i + 1, "stands in a house,", round(h.intersection(f).area, 1), "m2 of", round(h.area), "m2 at", [round(v) for v in h.centroid.coords[0]])
    def ways(self, no: int) -> None:
        """the map's own line of the span runs up there, so nobody walks it on the road"""
        C = self.C; f = self.flat[0].buffer(2)
        for r, p in zip(C.R, C.P):
            if r["w"] < 3 and LineString(p).length > 6 and LineString(p).intersection(f).length > .8 * LineString(p).length: r["dk"] = no; r["p"] = np.c_[p[:, 0], np.full(len(p), self.top), p[:, 1]].round(2).ravel().tolist(); self.out[0]["roads"].append(next(i for i, q in enumerate(C.R) if q is r))
        print("  map's own ways on it:", len(self.out[0]["roads"]))
