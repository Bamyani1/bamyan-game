# Streets built or moved since the map and its pictures, for decks.py: "roads" in cities/<name>_decks.json, done one after the other before widths are worked out.
#   add: a line, from the crossing at its first point to the one at its last; where a road passes there instead it gets a crossing, else the road ends there
#   move: both ends of a road of the map, then its new line (p)
import numpy as np, shapely
from shapely.geometry import LineString, Point

KEYS = ("cls", "w", "lanes", "oneway", "paved", "name", "en")

class New:
    def __init__(self, C: object, todo: list[dict]) -> None:
        self.C = C
        for d in todo: self.add(d) if "add" in d else self.move(d)
        if todo: print("streets added or moved", len(todo))
    def at(self, i: int) -> np.ndarray: return np.array([self.C.N[i][0], self.C.N[i][-1]], float)
    def crossing(self, q: list[float]) -> int:
        """the crossing at a point, made where there is none"""
        C = self.C; n = np.array([[v[0], v[-1]] for v in C.N]); d = np.hypot(*(n - q).T); i = int(np.argmin(d))
        if d[i] < 1.5: return i
        best = min((LineString(p).distance(Point(q)), i) for i, (r, p) in enumerate(zip(C.R, C.P)) if r["w"] >= 3 and "dk" not in r); C.N.append([round(float(q[0]), 1), 0, round(float(q[1]), 1)] if len(C.N[0]) == 3 else [round(float(q[0]), 1), round(float(q[1]), 1)]); new = len(C.N) - 1
        if best[0] > 1.5: return new
        i = best[1]; r, p = C.R[i], C.P[i]; L = LineString(p); s = shapely.line_locate_point(L, shapely.points(p)); u = L.project(Point(q)); x = shapely.get_coordinates(L.interpolate(u)); C.N[new] = [round(float(x[0, 0]), 1), *C.N[new][1:-1], round(float(x[0, 1]), 1)]
        head, tail = np.r_[p[s < u - 1], x], np.r_[x, p[s > u + 1]]; C.R.append({k: v for k, v in r.items() if k != "p"} | dict(a=new, p=[0.] * (3 * len(tail)))); C.P.append(tail); r["b"] = new; r["p"] = [0.] * (3 * len(head)); C.P[i] = head; return new
    def line(self, p: list, a: int, b: int) -> np.ndarray:
        """a bend instead of corners, points every 5 m, its ends on the crossings"""
        p = np.array(p, float); p[0], p[-1] = self.at(a), self.at(b); L = LineString(p)
        for _ in range(3 if len(p) > 2 else 0): q = shapely.get_coordinates(L); L = LineString(np.r_[q[:1], np.stack([q[:-1] * .75 + q[1:] * .25, q[:-1] * .25 + q[1:] * .75], 1).reshape(-1, 2)[1:-1], q[-1:]])
        return shapely.get_coordinates(shapely.line_interpolate_point(L, np.linspace(0, L.length, max(2, round(L.length / 5) + 1))))
    def add(self, d: dict) -> None: a, b = self.crossing(d["add"][0]), self.crossing(d["add"][-1]); p = self.line(d["add"], a, b); self.C.R.append(dict(cls="tertiary", w=7, paved=True, oneway=False) | {k: d[k] for k in KEYS if k in d} | dict(a=a, b=b, new=1, p=[0.] * (3 * len(p)))); self.C.P.append(p)
    def move(self, d: dict) -> None:
        C = self.C; u, v = np.array(d["move"], float); i = min(range(len(C.R)), key=lambda i: np.hypot(*(self.at(C.R[i]["a"]) - u)) + np.hypot(*(self.at(C.R[i]["b"]) - v)) + (C.R[i]["w"] < 3) * 9); r = C.R[i]; assert np.hypot(*(self.at(r["a"]) - u)) + np.hypot(*(self.at(r["b"]) - v)) < 3, d
        a, b = self.crossing(d["p"][0]), self.crossing(d["p"][-1]); C.P[i] = self.line(d["p"], a, b); r |= {k: d[k] for k in KEYS if k in d} | dict(a=a, b=b, new=1, p=[0.] * (3 * len(C.P[i])))
