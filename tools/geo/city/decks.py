# Roads above roads, for roadform.py: cities/<name>_decks.json says which carriageways lie on a deck, from where to where, and what was measured there.
# cut() takes them out of the ground before widths are worked out, wall() makes their ramps solid like houses, finish() gives them their heights, sets the columns between the roads below and writes "decks" into valley.json.
import json, math
from collections import defaultdict
from pathlib import Path
import numpy as np, shapely
from scipy.ndimage import gaussian_filter1d
from shapely.geometry import LineString, Point, Polygon
from footbridge import Foot

CITIES = Path(__file__).resolve().parents[1] / "cities"; STEP = 5.; BEND = 40.
AWAY = 1.                                             # a column keeps this far from the tar
smooth = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))

class Deck:
    def __init__(self, C: object, d: dict, no: int) -> None:
        from roadform import right, run
        self.C, self.d, self.no = C, d, no; self.roads, self.nodes = [], []; self.half = d["half"]; ends = [np.array(q, float) for q in d["sides"]]; ids = [self.find(q) for q in ends]
        a, b = (LineString(C.P[i]) for i in ids); s0, s1 = (a.project(Point(q)) for q in ends[0]); p = shapely.get_coordinates(shapely.line_interpolate_point(a, np.linspace(s0, s1, round(s1 - s0) + 1))); q = shapely.get_coordinates(shapely.line_interpolate_point(b, shapely.line_locate_point(b, shapely.points(p))))
        m = (p + q) / 2; m += right(m) * d.get("shift", 0); n = 60; m = np.r_[2 * m[0] - m[n:0:-1], m, 2 * m[-1] - m[-2:-n - 2:-1]]; m = gaussian_filter1d(m, 12, axis=0)[n:-n]; L = LineString(m); self.open = [L.project(Point(q)) for q in d["open"]]; cuts = [0, *self.open, L.length]
        self.s = np.concatenate([np.linspace(u, v, max(1, math.ceil((v - u) / STEP)), endpoint=False) for u, v in zip(cuts, cuts[1:])] + [[L.length]]); self.p = shapely.get_coordinates(shapely.line_interpolate_point(L, self.s)); self.n = right(self.p); self.at = [int(np.argmin(abs(self.s - v))) for v in self.open]
        self.off = self.half - d["walk"] - d["tar"] / 2 if "walk" in d else d["middle"] + d["tar"] / 2
        for i, e, sg in zip(ids, ends, (1, -1)): self.part(i, e, self.p[::sg] + self.n[::sg] * self.off * sg)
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
        T, d, s = self.C.T, self.d["top"], self.s; L = s[-1]; side = [T.y(self.p + self.n * u) for u in np.linspace(-self.half, self.half, 9)]; self.ground = np.array(side); g = self.ground.mean(0); mid = sum(self.open) / 2; k = int(np.argmin(abs(s - mid))); top = g[k] + d["h"]
        e0, e1 = np.polyfit(s[:6], g[:6], 1)[0], np.polyfit(s[-6:], g[-6:], 1)[0]; f = np.arange(0, L + .05, .1); foot, over = d["foot"], d["over"]
        a = np.interp(f, [0, foot, mid - over / 2, mid + over / 2], [0, 1, 1, 0]); b = np.interp(f, [mid - over / 2, mid + over / 2, L - foot, L], [0, 1, 1, 0]); c = np.interp(f, [0, foot], [e0, 0]) + np.interp(f, [L - foot, L], [0, e1]); A, B, K = (np.r_[0, np.cumsum((v[1:] + v[:-1]) / 2 * .1)] for v in (a, b, c)); m = int(mid * 10)
        g1, g2 = np.linalg.solve([[A[m], B[m]], [A[-1], B[-1]]], [top - g[0] - K[m], g[-1] - g[0] - K[-1]]); self.y = np.interp(s, f, g[0] + A * g1 + B * g2 + K); self.y[[0, -1]] = g[[0, -1]]; fit = lambda k: np.polyfit(np.linspace(-self.half, self.half, 9), self.ground[:, k], 1)[0]
        self.tilt = fit(0) * (1 - smooth(s / 30)) + fit(-1) * (1 - smooth((L - s) / 30)); print(self.d["en"], "length", round(L), "grades %", round(g1 * 100, 1), round(g2 * 100, 1), "top", round(float(self.y.max()), 1), "over ground there", round(float((self.y - g).max()), 1))

    def columns(self) -> None:
        """rows of columns under the open part, aslant like the roads below, as evenly as those leave room"""
        (sa, sb), U = self.open, self.d.get("cols", [-11.2, -4.2, 4.2, 11.2]); near = self.band(self.half + 6, *self.at); under = [(LineString(p), r["w"] / 2) for r, p in zip(self.C.R, self.C.P) if "dk" not in r and r["w"] >= 3 and LineString(p).intersects(near)]
        self.under = under; axis = LineString(self.p); lean = []
        for l, w in under:                            # how far along the deck a road gets while it crosses a metre of it
            q = shapely.get_coordinates(shapely.intersection(l, near)); v = q[-1] - q[0]; k = int(np.clip(np.searchsorted(self.s, axis.project(Point(q.mean(0)))), 1, len(self.s) - 2)); t = self.p[k + 1] - self.p[k - 1]; t /= np.hypot(*t); a, b = v @ t, v @ self.n[k]
            if abs(b) > 1.2 * self.half: lean.append((abs(b) * w, a / b))
        slant = float(np.clip(np.average([v for _, v in lean], weights=[w for w, _ in lean]), -1, 1)) if lean else 0.; at = lambda s, u: np.array([np.interp(s, self.s, self.p[:, e]) + u * np.interp(s, self.s, self.n[:, e]) for e in (0, 1)]); rows = {}
        for s in np.arange(sa + 4, sb - 3.9, .5):
            c = [(s + u * slant, u) for u in U if sa + 3 < s + u * slant < sb - 3]
            if len(c) >= max(2, len(U) - 1): rows[float(s)] = (min(l.distance(Point(at(*q))) - w for q in c for l, w in under) if under else 9., [at(*q) for q in c], c)
        good = [s for s, (free, *_) in rows.items() if free > AWAY + .6]; best = {sa: (0., None)}      # the widest span as small as it can be, rows at least 14 m apart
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
        for i, sg in zip(self.roads, (1, -1)): C.R[i]["p"] = np.c_[C.P[i][:, 0], (self.y + self.tilt * self.off * sg)[::sg], C.P[i][:, 1]].round(2).ravel().tolist()
        print(self.d["en"], "clear height below", round(room, 2), "rows of columns", [(round(q[0]), len(q[3])) for q in self.rows]); assert room >= d["clear"], room
        return dict(k=d["kind"], en=d["en"], roads=self.roads, half=self.half, tar=d["tar"], middle=d["middle"], slab=d["slab"], rail=d["rail"], open=self.at, p=np.c_[self.p, self.y, self.tilt, self.ground.min(0)].round(3).ravel().tolist(), rows=[np.array(q[2]).round(2).ravel().tolist() for q in self.rows])

def cut(C: object) -> None:
    f = CITIES / f"{C.J['city']}_decks.json"; C.decks = []
    for d in (json.loads(f.read_text())["decks"] if f.exists() else []):
        if d["kind"] == "fly": C.decks.append(Deck(C, d, len(C.decks)))
    q = np.array([p for k in C.decks for p in k.closed()], object)
    if len(q): C.T.hand += list(q); C.T.houses = np.concatenate([C.T.houses, q])

def finish(C: object) -> None:
    out = []
    for k in C.decks: k.heights(); k.columns(); out.append(k.write())
    f = CITIES / f"{C.J['city']}_decks.json"
    for d in (json.loads(f.read_text())["decks"] if f.exists() else []):
        if d["kind"] == "foot": q = Foot(C, d); q.ways(len(out)); out += q.out
    C.J.pop("decks", None)
    if out: C.J["decks"] = out
