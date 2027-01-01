"""Where the streets of a finished city meet its rivers. The open map draws the middle of a river and guesses its width, and its bridges were laid one by one, so that of two carriageways side by side only one had a deck.
For roadform.py: shore() keeps side streets beside the water, crossings() gives every street over water a deck; decks that lie side by side become one, as on the picture of 2022. For level.py: spans() shapes the ground at new decks."""
import json, math
from pathlib import Path
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
from valley_lib import ss

LAKE, BANK, INTO = 60, 1.5, .35         # wider pieces are the rows of a lake; m of bank between street and water; how much of a river's guessed width a street may take

def rivers(J: dict, name: str) -> list[tuple[int, LineString, float]]:
    """the open rivers; not the lakes, and not the reach between walls, which riverbed.py fits to the streets"""
    f = Path(__file__).resolve().parents[3] / f"src/city/{name}/river.json"; w = json.loads(f.read_text()) if f.exists() else dict(first=0, last=-1)
    return [(i, LineString(np.reshape(r["p"], (-1, 2))), r["w"]) for i, r in enumerate(J["rivers"]) if r["w"] < LAKE and not w["first"] <= i <= w["last"]]

def shore(p: np.ndarray, n: np.ndarray, water: list, tree: STRtree) -> tuple[int, np.ndarray]:
    """on which side of a street water runs along it (0 left, 1 right of its points p), and the room up to it at each point"""
    room = np.full(len(p), 99.); side = np.zeros(len(p))
    for j in tree.query(LineString(p).buffer(25), predicate="intersects"):
        _, L, w = water[j]; s = shapely.line_locate_point(L, shapely.points(p)); c, a, b = (shapely.get_coordinates(shapely.line_interpolate_point(L, np.clip(s + d, 0, L.length))) for d in (0, -2, 2)); t = (b - a) / np.maximum(np.hypot(*(b - a).T), 1e-6)[:, None]; d = np.hypot(*(p - c).T)
        on = (np.abs((t * n).sum(1)) < .5) & (s > .1) & (s < L.length - .1) & (d < room); room[on] = d[on] - w * (.5 - INTO) - BANK; side[on] = np.sign(((c - p) * n).sum(1))[on]
    sg = 1 if side.sum() > 0 else -1; wrong = side == -sg; room[wrong] = -room[wrong] - 2 * BANK; return int(sg > 0), room

def frame(b: dict) -> tuple[np.ndarray, np.ndarray, np.ndarray]: s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); return np.array([b["x"], b["z"]]), np.array([c, -s]), np.array([s, c])
def deck(b: dict, more: float = 0) -> Polygon: o, u, v = frame(b); u, v = u * (b["w"] / 2 + more), v * (b["len"] / 2 + more); return Polygon([o + u + v, o + u - v, o - u - v, o - u + v])

def clear(b: dict, U: list, V: list, water: list, room: float) -> list[float]:
    """how much further a deck has to reach, so that the banks of a slanting river clear its corners"""
    o, u, v = frame(b); near = [(W, w) for _, W, w in water if W.distance(Point(o)) < 60]; more = []
    for k, far in ((-1, min(V)), (1, max(V))): more += [far + k * n for n in range(1, 16) if any(W.distance(Point(o + u * e + v * (far + k * (n - 1)))) < w / 2 + room for e in (min(U), max(U)) for W, w in near)]
    return more

def crossings(C: object) -> None:
    """a deck for every street that goes through a river without one"""
    water = [(i, LineString(np.reshape(r["p"], (-1, 2))), r["w"]) for i, r in enumerate(C.J["rivers"]) if r["w"] < LAKE]; tree = STRtree([L for _, L, _ in water]); new = []; old = [deck(b, .5) for b in C.B]
    for i, r in enumerate(C.R):
        if "dk" in r or r.get("steps") or r["cls"] == "track": continue
        L = LineString(C.P[i])
        for j in tree.query(L, predicate="intersects"):
            n, W, w = water[j]
            for q in shapely.get_parts(L.intersection(W)):
                if q.geom_type != "Point" or any(d.contains(q) for d in old + [deck(b, .5) for b in new]): continue
                s, d = L.project(q), W.project(q); a, b, c, e = L.interpolate(max(0, s - 4)), L.interpolate(s + 4), W.interpolate(max(0, d - 4)), W.interpolate(d + 4); u, v = np.array([b.x - a.x, b.y - a.y]), np.array([e.x - c.x, e.y - c.y]); sin = abs(u[0] * v[1] - u[1] * v[0]) / max(math.hypot(*u) * math.hypot(*v), 1e-6)
                if sin < .4: continue
                twin = [b for b in C.B if math.dist((b["x"], b["z"]), (q.x, q.y)) < 60 and abs(math.sin(b["yaw"] - math.atan2(*u))) < .5 and b["len"] > 12]; far = np.array([[*L.interpolate(max(0, s + k)).coords[0]] for k in (-w / 2 - 16, w / 2 + 16)])
                y = min(twin, key=lambda b: math.dist((b["x"], b["z"]), (q.x, q.y)))["y"] if twin else max(float(C.T.y(far).mean()), float(np.interp(d, np.r_[0, np.cumsum(np.hypot(*np.diff(shapely.get_coordinates(W), axis=0).T))], C.J["rivers"][n]["y"])) + (2.6 if w > 7 else 1.))
                new.append(dict(x=q.x, z=q.y, y=round(y, 2), yaw=math.atan2(*u), w=r["w"] + (1.4 if r["w"] >= 3 else .8), len=min(70., w / sin + (12 if w > 7 else 4)), road=i, add=1))
    todo = new[:]; rest = list(C.B); one = [h["at"] for h in C.hand.get("one_deck", [])]
    while todo:
        G = [todo.pop(0)]; k = 0
        while k < len(G):
            a = G[k]; k += 1
            for l in (todo, rest):
                for b in [b for b in l if deck(a).distance(deck(b)) < (6 if min(a["w"], b["w"]) > 4 or any(math.dist(h, (b["x"], b["z"])) < 30 for h in one) else 1) and abs(math.sin(a["yaw"] - b["yaw"])) < .45]: l.remove(b); G.append(b)
        big = max(G, key=lambda b: ("add" not in b and b["w"] > 4, b["w"])); o, u, v = frame(big); U, V = [], []
        for b in G: m = (np.array([b["x"], b["z"]]) - o); h = b["w"] / 2 + min(b["len"], 36) / 2 * abs(math.sin(b["yaw"] - big["yaw"])); U += [m @ u - h, m @ u + h]; V += [m @ v - b["len"] / 2, m @ v + b["len"] / 2]
        if len(G) > 1: V += clear(big, U, V, water, 3.5)
        m = o + u * (min(U) + max(U)) / 2 + v * (min(V) + max(V)) / 2; b = dict(x=round(float(m[0]), 1), z=round(float(m[1]), 1), y=big["y"], yaw=round(big["yaw"], 3), w=round(float(max(U) - min(U)), 1), len=round(float(max(V) - min(V)), 1), road=big["road"], add=len(G)); rest.append(b)
        lanes = sorted((float((np.array(LineString(C.P[g["road"]]).interpolate(LineString(C.P[g["road"]]).project(Point(m))).coords[0]) - m) @ u), C.R[g["road"]]["w"] / 2) for g in G if C.R[g["road"]]["w"] >= 3); b["mid"] = []
        for (p, a), (q, c) in zip(lanes, lanes[1:]):      # a kerb between the lanes, as wide as the strip beside the bridge
            if q - c - p - a > .5: k, e = (p + a + q - c) / 2, min(1., (q - c - p - a) / 2); b["mid"].append([round(k - e, 2), round(k + e, 2)])
        if b["w"] < 4:                       # a path bends off behind the railing, not through it
            o, _, v = frame(b); p = C.P[b["road"]] = np.array(C.P[b["road"]], float); s = (p - o) @ v; end = b["len"] / 2 + .8; m = (np.abs(s) > end - 5) & (np.abs(s) < end); p[m] = o + np.outer(np.sign(s[m]) * end, v)
        print("new deck", b, "roads", [(C.R[g["road"]]["cls"], C.R[g["road"]]["w"]) if "add" in g else "had one" for g in G])
    for b in rest:                            # so do the map's own short bridges over a slanting stream
        small = [q for q in water if q[2] <= 7 and q[1].intersects(deck(b))]
        if "add" in b or b["w"] < 4 or not small: continue
        V = [-b["len"] / 2, b["len"] / 2]; V += clear(b, [-b["w"] / 2, b["w"] / 2], V, small, .8)
        if len(V) > 2: k = (min(V) + max(V)) / 2; b.update(x=round(b["x"] + math.sin(b["yaw"]) * k, 1), z=round(b["z"] + math.cos(b["yaw"]) * k, 1), len=round(max(V) - min(V), 1), add=1, mid=[]); print("longer over a slanting stream", b)
    C.B[:] = rest

def spans(g: object, H: np.ndarray, J: dict, own: np.ndarray) -> np.ndarray:
    """the river goes on under a new deck, and the street reaches its ends level; gives the places that were shaped; grounds of hand-built places (own) stay"""
    done = np.zeros(H.shape, bool); W = [(LineString(np.reshape(r["p"], (-1, 2))), r["w"] / 2, r) for r in J["rivers"]]; tree = STRtree([L for L, _, _ in W])
    for b in J["bridges"]:
        if "add" not in b: continue
        o, u, v = frame(b); f = math.hypot(b["len"] / 2 + 32, b["w"] / 2 + 10); s = g.box(o[0] - f, o[1] - f, o[0] + f, o[1] + f); X, Z = np.meshgrid(g.xs[s[1]], g.zs[s[0]]); p = np.c_[X.ravel(), Z.ravel()] - o; a, l = np.abs(p @ u) - b["w"] / 2, np.abs(p @ v) - b["len"] / 2; h = H[s].ravel(); was = h.copy(); q = shapely.points(p + o); aim = np.full(len(p), 1e3); wet = np.zeros(len(p), bool)
        for j in tree.query(deck(b, 30), predicate="intersects"):
            L, hw, r = W[j]; d = shapely.distance(L, q); out = np.maximum(d - hw, 0); at = np.r_[0, np.cumsum(np.hypot(*np.diff(shapely.get_coordinates(L), axis=0).T))]; y = np.interp(shapely.line_locate_point(L, q), at, r["y"]); aim = np.minimum(aim, y - .5 * (1 - ss(d / max(hw, .1))) + np.where(hw > 3.5, np.maximum(out - 2, 0) * 1.1, out * .5) + np.where(out > 0, .15, 0)); wet |= d < hw + 1
        part = (1 - ss(l / 30)) * (1 - ss((a - 2) / 8)); h = np.where((l > -2.5) & ~wet, h + (b["y"] - h) * part, h); h = np.where((l < -2.5) & (a < 3), np.minimum(h, aim), h); h = np.where((l < 0) & (a < 0), np.minimum(h, b["y"] - .1), h); off = shapely.distance(deck(b), q)
        for e in J["roads"]:              # a street that comes in from the side climbs to the deck too
            L = LineString(np.reshape(e["p"], (-1, 3))[:, [0, 2]])
            if "dk" in e or e["cls"] == "path" or not L.intersects(deck(b)) or L.intersection(deck(b)).length > .7 * b["len"] or not L.intersects(shapely.union_all([LineString([o + u * k * b["w"] / 2 - v * (b["len"] / 2 - 2), o + u * k * b["w"] / 2 + v * (b["len"] / 2 - 2)]) for k in (-1, 1)])): continue
            h = np.where((off > 0) & ~wet, h + (b["y"] - h) * (1 - ss(off / 28)) * (1 - ss((shapely.distance(L, q) - e["w"] / 2 - 1) / 5)), h)
        h = np.where(own[s].ravel() & ((l > 0) | (a > 0)), was, h); H[s] = h.reshape(X.shape); done[s] |= (np.abs(h - was) > .02).reshape(X.shape)
    return done
