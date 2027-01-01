# Roads above roads, for roadform.py: cities/<name>_decks.json says which carriageways lie on a deck, from where to where, and what was measured there.
# A deck lies between two one-way roads of the map ("sides") or along a line of its own ("line"), with one or both ways; a ramp leaves another deck where its line begins ("from": its place in the list).
# What was built round it since the map was drawn stands there too, under "roads" (newroads.py). cut() takes them out of the ground before widths are worked out, wall() makes their ramps solid like houses, finish() gives them their heights, sets the columns between the roads below and writes "decks" into valley.json.
import json, math
from collections import defaultdict
from pathlib import Path
import numpy as np, shapely
from scipy.ndimage import gaussian_filter1d
from shapely.geometry import LineString, Point, Polygon
import shapely.ops
from footbridge import Foot
from newroads import New

CITIES = Path(__file__).resolve().parents[1] / "cities"; STEP = 5.; BEND = 40.
AWAY = 1.                                             # a column keeps this far from the tar
smooth = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))

def right(p: np.ndarray) -> np.ndarray:
    from roadform import right
    return right(p)

class Deck:
    def __init__(self, C: object, d: dict, no: int) -> None:
        self.C, self.d, self.no = C, d, no; self.roads, self.nodes, self.gaps = [], [], []; self.half = d["half"]; self.off = self.half - d["walk"] - d["tar"] / 2 if "walk" in d else d["middle"] + d["tar"] / 2 if d["middle"] else 0.
        if "line" in d: L = LineString(d["line"]); m, soft = shapely.get_coordinates(shapely.line_interpolate_point(L, np.linspace(0, L.length, round(L.length) + 1))), d.get("soft", 4)
        else:
            self.ends = [np.array(q, float) for q in d["sides"]]; self.ids = [self.find(q) for q in self.ends]; a, b = (LineString(C.P[i]) for i in self.ids); s0, s1 = (a.project(Point(q)) for q in self.ends[0]); p = shapely.get_coordinates(shapely.line_interpolate_point(a, np.linspace(s0, s1, round(s1 - s0) + 1))); q = shapely.get_coordinates(shapely.line_interpolate_point(b, shapely.line_locate_point(b, shapely.points(p))))
            m = (p + q) / 2; m += right(m) * d.get("shift", 0); soft = 12
        n = 60; m = np.r_[2 * m[0] - m[n:0:-1], m, 2 * m[-1] - m[-2:-n - 2:-1]]; self.L = LineString(gaussian_filter1d(m, soft, axis=0)[n:-n]); self.open = [self.L.project(Point(q)) for q in d["open"]] if "open" in d else [0., 0.]
    def edge(self, sg: int) -> LineString: q = shapely.get_coordinates(shapely.segmentize(self.L, 1.)); return LineString(q + right(q) * sg * (self.half - .25))
    def lay(self, others: list["Deck"]) -> None:
        """its stations: one at every place where the edge of another deck runs into it, for the railings end there"""
        L = self.L; cuts = {0., *self.open, L.length}; holes = []
        for o in others:
            for sg in (-1, 1):
                e = self.edge(sg)
                for c in shapely.get_parts(e.intersection(o.L.buffer(o.half - .25, cap_style="flat"))):
                    u, v = sorted(L.project(Point(q)) for q in (c.coords[0], c.coords[-1])) if len(shapely.get_coordinates(c)) > 1 else (0, 0)
                    if v - u > .5: holes.append((sg, u, v)); cuts |= {u, v}
        cuts = sorted(cuts); cuts = [v for k, v in enumerate(cuts) if not k or v - cuts[k - 1] > .3]; cuts[-1] = L.length
        self.s = np.concatenate([np.linspace(u, v, max(1, math.ceil((v - u) / STEP)), endpoint=False) for u, v in zip(cuts, cuts[1:])] + [[L.length]]); self.p = shapely.get_coordinates(shapely.line_interpolate_point(L, self.s)); self.n = right(self.p); at = lambda v: int(np.argmin(abs(self.s - v))); self.at = [at(v) for v in self.open]; self.gaps = [[sg, at(u), at(v)] for sg, u, v in holes]
        if "line" not in self.d:
            for i, e, sg in zip(self.ids, self.ends, (1, -1)): self.part(i, e, self.p[::sg] + self.n[::sg] * self.off * sg)
            return
        forks = [o.L.coords[0] for o in others if o.d.get("from") == self.no]; lines = [self.p + self.n * self.off, (self.p - self.n * self.off)[::-1]] if self.off else [self.p]
        for q in lines:                               # a ramp begins at a crossing in the middle of its lane
            q = LineString(q); here = sorted(q.project(Point(f)) for f in forks if q.distance(Point(f)) < 1.); ends = [0., *here, q.length]; ids = [self.node(q.interpolate(v)) for v in ends]
            for u, v, a, b in zip(ends, ends[1:], ids, ids[1:]): p = shapely.get_coordinates(shapely.segmentize(shapely.ops.substring(q, u, v), STEP)); p[0], p[-1] = ((self.C.N[i][0], self.C.N[i][-1]) for i in (a, b)); self.roads.append(len(self.C.R)); self.C.R.append(dict(cls="tertiary", w=self.d["tar"] * (1 if self.off else 2), paved=True, oneway=True, lanes=self.d.get("lanes", 2), dk=self.no, src="m", a=a, b=b, p=[0.] * (3 * len(p)))); self.C.P.append(p)
    def node(self, q: Point) -> int:
        """a crossing of its own, or the one another deck has there"""
        N = self.C.N; every = [i for k in self.C.decks for i in k.nodes]
        for i in every:
            if math.dist((N[i][0], N[i][-1]), (q.x, q.y)) < 1.: return i
        N.append([round(q.x, 1), 0, round(q.y, 1)] if len(N[0]) == 3 else [round(q.x, 1), round(q.y, 1)]); self.nodes.append(len(N) - 1); return len(N) - 1
    def find(self, e: np.ndarray) -> int:
        """the one-way road that runs by both ends in this order"""
        best = min(((LineString(p).distance(Point(e[0])) + LineString(p).distance(Point(e[1])), i) for i, (r, p) in enumerate(zip(self.C.R, self.C.P)) if r["oneway"] and LineString(p).project(Point(e[0])) < LineString(p).project(Point(e[1])))); assert best[0] < 12, best; return best[1]
    def part(self, i: int, e: np.ndarray, line: np.ndarray) -> None:
        """what lies before the deck keeps the number, the deck and what follows it are new roads; both ends bend to the deck"""
        C = self.C; r, p = C.R[i], C.P[i]; L = LineString(p); s = shapely.line_locate_point(L, shapely.points(p)); u, v = (L.project(Point(q)) for q in (line[0], line[-1])); N = [len(C.N), len(C.N) + 1]; three = len(C.N[0]) == 3
        for x in (line[0], line[-1]): C.N.append([round(float(x[0]), 1), 0, round(float(x[1]), 1)] if three else [round(float(x[0]), 1), round(float(x[1]), 1)])
        self.nodes += N; head, tail = np.r_[p[s < u - 1], [line[0]]], np.r_[[line[-1]], p[s > v + 1]]
        for q, at, w in ((head, 0, u), (tail, -1, v)):
            x = shapely.get_coordinates(L.interpolate(w))[0]; k = slice(None, -1) if at == 0 else slice(1, None); d = np.hypot(*(q[k] - x).T); q[k] += ((line[0] if at == 0 else line[-1]) - x) * (1 - smooth(d / BEND))[:, None]
        end = r["b"]; r["b"] = N[0]; C.P[i] = head
        for q, a, b, deck in ((line, N[0], N[1], True), (tail, N[1], end, False)):
            t = {k: v for k, v in r.items() if k not in ("p", "park")} | dict(a=a, b=b, p=[0.] * (3 * len(q)))
            if deck: t |= dict(w=self.d["tar"], lanes=self.d.get("lanes", 2), dk=self.no, src="m"); self.roads.append(len(C.R))
            C.R.append(t); C.P.append(np.array(q))
        r["p"] = [0.] * (3 * len(head))
    def band(self, u: float, a: int, b: int) -> Polygon: return Polygon(np.r_[self.p[a:b + 1] + self.n[a:b + 1] * u, (self.p[a:b + 1] - self.n[a:b + 1] * u)[::-1]])
    def closed(self) -> list[Polygon]:
        """the ramps, a step inside their foot"""
        a, b = self.at; return [q for q in (self.band(self.half, 1, a), self.band(self.half, b, len(self.s) - 2)) if q.area > 1]

    def heights(self) -> None:
        """from the ground at one foot over the measured top to the ground at the other, without a kink"""
        if "from" in self.d: return self.down(self.C.decks[self.d["from"]])
        T, d, s = self.C.T, self.d["top"], self.s; L = s[-1]; side = [T.y(self.p + self.n * u) for u in np.linspace(-self.half, self.half, 9)]; self.ground = np.array(side); g = self.ground.mean(0); mid = self.L.project(Point(d["at"])) if "at" in d else sum(self.open) / 2; k = int(np.argmin(abs(s - mid))); top = g[k] + d["h"]
        e0, e1 = np.polyfit(s[:6], g[:6], 1)[0], np.polyfit(s[-6:], g[-6:], 1)[0]; f = np.arange(0, L + .05, .1); (foot, foot2), over = d["foot"] if isinstance(d["foot"], list) else [d["foot"]] * 2, d["over"]
        a = np.interp(f, [0, foot, mid - over / 2, mid + over / 2], [0, 1, 1, 0]); b = np.interp(f, [mid - over / 2, mid + over / 2, L - foot2, L], [0, 1, 1, 0]); c = np.interp(f, [0, foot], [e0, 0]) + np.interp(f, [L - foot2, L], [0, e1]); A, B, K = (np.r_[0, np.cumsum((v[1:] + v[:-1]) / 2 * .1)] for v in (a, b, c)); m = int(mid * 10)
        g1, g2 = np.linalg.solve([[A[m], B[m]], [A[-1], B[-1]]], [top - g[0] - K[m], g[-1] - g[0] - K[-1]]); self.y = np.interp(s, f, g[0] + A * g1 + B * g2 + K); self.y[[0, -1]] = g[[0, -1]]; fit = lambda k: np.polyfit(np.linspace(-self.half, self.half, 9), self.ground[:, k], 1)[0]
        self.tilt = fit(0) * (1 - smooth(s / 30)) + fit(-1) * (1 - smooth((L - s) / 30)); print(self.d["en"], "length", round(L), "grades %", round(g1 * 100, 1), round(g2 * 100, 1), "top", round(float(self.y.max()), 1), "over ground there", round(float((self.y - g).max()), 1))

    def down(self, o: "Deck") -> None:
        """a ramp: level with the deck it leaves for as long as they touch, then evenly down to the ground"""
        s = self.s; L = s[-1]; self.ground = np.array([self.C.T.y(self.p + self.n * u) for u in np.linspace(-self.half, self.half, 9)]); g = self.ground.mean(0); x = shapely.line_locate_point(o.L, shapely.points(self.p)); c = shapely.get_coordinates(shapely.line_interpolate_point(o.L, x)); k = np.clip(np.searchsorted(o.s, x), 0, len(o.s) - 1); u = ((self.p - c) * o.n[k]).sum(1); flat = o.over(x, np.clip(u, -o.half, o.half)) - .03
        a = max([int(v) for _, _, v in self.gaps], default=0); f = np.arange(s[a], L + .05, .1); e1 = np.polyfit(s[-5:], g[-5:], 1)[0]; e0 = (flat[a] - flat[a - 1]) / (s[a] - s[a - 1]) if a else 0.; w = np.interp(f, [s[a], s[a] + 15, L - 20, L], [0, 1, 1, 0]); c = np.interp(f, [s[a], s[a] + 15], [e0, 0]) + np.interp(f, [L - 20, L], [0, e1]); A, K = (np.r_[0, np.cumsum((v[1:] + v[:-1]) / 2 * .1)] for v in (w, c)); G = (g[-1] - flat[a] - K[-1]) / A[-1]
        self.y = np.where(np.arange(len(s)) <= a, flat, np.interp(s, f, flat[a] + A * G + K)); self.y[-1] = g[-1]; self.tilt = np.polyfit(np.linspace(-self.half, self.half, 9), self.ground[:, -1], 1)[0] * (1 - smooth((L - s) / 25)); print(self.d["en"], "length", round(L), "grade %", round(G * 100, 1), "leaves at", round(s[a]), "from", round(float(self.y[0]), 1), "to", round(float(self.y[-1]), 1))

    def columns(self) -> None:
        """rows of columns under the open part, aslant like the roads below, as evenly as those leave room"""
        (sa, sb), U = self.open, self.d.get("cols", [-11.2, -4.2, 4.2, 11.2]); self.rows, self.under = [], []
        if sb - sa < 1: return                        # a ramp all of earth
        near = self.band(self.half + 6, *self.at); under = [(LineString(p), r["w"] / 2) for r, p in zip(self.C.R, self.C.P) if "dk" not in r and r["w"] >= 3 and LineString(p).intersects(near)]
        self.under = under; axis = LineString(self.p); lean = []
        for l, w in under:                            # how far along the deck a road gets while it crosses a metre of it
            q = shapely.get_coordinates(shapely.intersection(l, near)); v = q[-1] - q[0]; k = int(np.clip(np.searchsorted(self.s, axis.project(Point(q.mean(0)))), 1, len(self.s) - 2)); t = self.p[k + 1] - self.p[k - 1]; t /= np.hypot(*t); a, b = v @ t, v @ self.n[k]
            if abs(b) > 1.2 * self.half: lean.append((abs(b) * w, a / b))
        slant = float(np.clip(np.average([v for _, v in lean], weights=[w for w, _ in lean]), -1, 1)) if lean else 0.; at = lambda s, u: np.array([np.interp(s, self.s, self.p[:, e]) + u * np.interp(s, self.s, self.n[:, e]) for e in (0, 1)]); rows = {}
        for s in np.arange(sa + 4, sb - 3.9, .5):
            c = [(s + u * slant, u) for u in U if sa + 3 < s + u * slant < sb - 3]
            if len(c) >= max(2, len(U) - 1): rows[float(s)] = (min(l.distance(Point(at(*q))) - w for q in c for l, w in under) if under else 9., [at(*q) for q in c], c)
        good = [s for s, (free, *_) in rows.items() if free > self.d.get("away", AWAY) + .6]; best = {sa: (0., None)}      # the widest span as small as it can be, rows at least 14 m apart
        for s in [*good, sb]: best[s] = min(((max(best[q][0], s - q) + .5, q) for q in best if s - q >= 14), default=(1e9, None))
        self.rows, q = [], best[sb][1]
        while q is not None and q != sa: self.rows.insert(0, (q, *rows[q])); q = best[q][1]

    def over(self, x: np.ndarray, u: np.ndarray) -> np.ndarray:
        """height of the top at metres x along the deck and u to its right"""
        return np.interp(x, self.s, self.y) + u * np.interp(x, self.s, self.tilt)
    def write(self) -> dict:
        d, C = self.d, self.C; axis = LineString(self.p); room = 99.
        for l, w in self.under:                       # what drives below has room to do so
            q = shapely.get_coordinates(shapely.intersection(shapely.segmentize(l, 1.), self.band(self.half, *self.at)))
            if len(q): room = min(room, float((self.over(shapely.line_locate_point(axis, shapely.points(q)), np.zeros(len(q))) - C.T.y(q)).min()) - d["slab"])
        for i in self.roads:
            q = C.P[i]; x = shapely.line_locate_point(axis, shapely.points(q)); sg = 1 if x[-1] > x[0] else -1; C.R[i]["p"] = np.c_[q[:, 0], self.over(x, np.full(len(q), self.off * sg)), q[:, 1]].round(2).ravel().tolist()
        print(self.d["en"], "clear height below", round(room, 2), "rows of columns", [(round(q[0]), len(q[3])) for q in self.rows]); assert room >= d.get("clear", 0), room; more = {k: v for k, v in dict(look=d.get("look"), gaps=self.gaps, joined="from" in d).items() if v}
        return more | dict(k=d["kind"], en=d["en"], roads=self.roads, half=self.half, tar=d["tar"], middle=d["middle"], slab=d["slab"], rail=d["rail"], open=self.at, p=np.c_[self.p, self.y, self.tilt, self.ground.min(0)].round(3).ravel().tolist(), rows=[np.array(q[2]).round(2).ravel().tolist() for q in self.rows])

def cut(C: object) -> None:
    f = CITIES / f"{C.J['city']}_decks.json"; C.decks = []; J = json.loads(f.read_text()) if f.exists() else {}; every = [d for d in J.get("decks", []) if d["kind"] == "fly"]
    C.decks = [Deck(C, d, n) for n, d in enumerate(every)]
    for k in C.decks: k.lay([o for o in C.decks if o is not k and o.L.distance(k.L) < o.half + k.half and ("from" in o.d or "from" in k.d)])
    New(C, J.get("roads", [])); q = np.array([p for k in C.decks for p in k.closed()], object)
    if len(q): C.T.hand += list(q); C.T.houses = np.concatenate([C.T.houses, q])

def finish(C: object) -> None:
    out = []
    for k in C.decks: k.heights(); k.columns(); out.append(k.write())
    f = CITIES / f"{C.J['city']}_decks.json"
    for d in (json.loads(f.read_text())["decks"] if f.exists() else []):
        if d["kind"] == "foot": q = Foot(C, d); q.ways(len(out)); out += q.out
    C.J.pop("decks", None)
    if out: C.J["decks"] = out
