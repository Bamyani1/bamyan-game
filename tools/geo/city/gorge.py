# A gorge narrower than the height model can see ("gorge" of the city). Its 30 m heights fill the bottom, so the road would climb over the walls.
# The bottom falls evenly between the two ends of the narrow part, as wide as road and river of the map need; the walls rise to the heights that the model has beside it. How steep they are is a guess, and so are the benches in them.
import numpy as np, shapely, shapely.ops
from scipy.ndimage import distance_transform_edt, maximum_filter
from shapely.geometry import LineString, Point
from frame import Frame
from valley_lib import C, blur, dense, say, ss

ROAD, RIVER, WALL, FULL = 9., 7., 20., 75.       # metres: half the bottom beside road and river, foot to four fifths of the wall, foot to all of it

def rise(d: np.ndarray) -> np.ndarray: return .03 * np.clip(d / 3, 0, 1) + .77 * np.clip((d - 3) / (WALL - 3), 0, 1)**.85 + .2 * ss((d - WALL) / (FULL - WALL))

def carve(g: Frame, H: np.ndarray, conf: dict | None, R: list[dict], W: list[dict], P: np.ndarray) -> np.ndarray:
    """cuts the gorge into H, takes away the houses that would hang in its walls, and returns the ground without the walls: from that the heights of road and river are read"""
    if not conf: return H
    a, b = (Point(g.xz(np.array([p[::-1]]))[0]) for p in (conf["from"], conf["to"])); road = min((LineString(r["q"]) for r in R if r["map"] in ("trunk", "primary")), key=lambda q: q.distance(a) + q.distance(b)); s0, s1 = road.project(a), road.project(b); L = abs(s1 - s0); way = shapely.ops.substring(road, s0, s1)
    p, u, _ = dense(np.array(way.coords), 2.); near = [LineString(r["p"]).intersection(way.buffer(70)).buffer(RIVER) for r in W]; low = shapely.union_all([way.buffer(ROAD), *near]).buffer(32).buffer(-32)
    gone = [e for e, q in enumerate(P) if q is not None and q.distance(way) < 110 and not low.contains(q)];
    for e in gone: P[e] = None
    x0, z0, x1, z1 = way.buffer(230).bounds; i = np.flatnonzero((g.xs > x0) & (g.xs < x1)); k = np.flatnonzero((g.zs > z0) & (g.zs < z1)); at = np.ix_(k, i); X, Z = np.meshgrid(g.xs[i], g.zs[k]); q = shapely.points(X, Z)
    y0, y1 = (float(v) for v in g.at(blur(H, 5), *np.array([p[0], p[-1]]).T)); d = distance_transform_edt(~shapely.contains(low, q)) * C; s = shapely.line_locate_point(way, q); foot = y0 + (y1 - y0) * s / L; old = H[at].astype(float)
    t = np.gradient(p, axis=0)[np.clip((s / L * (len(p) - 1)).round().astype(int), 0, len(p) - 1)]; o = np.stack([X, Z], -1) - shapely.get_coordinates(shapely.line_interpolate_point(way, s)).reshape(*X.shape, 2); side = np.sign(t[..., 0] * o[..., 1] - t[..., 1] * o[..., 0])      # 1: right of the way from `from` to `to`
    rng = np.random.default_rng(15); wave = lambda n: (lambda v: v / v.std())(blur(rng.standard_normal(X.shape).astype(np.float32), n)); d = np.where(d > 0, np.maximum(d + (wave(9) * 3 + wave(3) * 1.) * ss(d / 6), .1), 0)
    top = np.maximum(blur(maximum_filter(old, 25).astype(np.float32), 8) - foot, 4); h = top * rise(d)
    for n in conf.get("benches", []):                 # above a height the wall stands back
        e = shapely.line_locate_point(way, Point(g.xz(np.array([n["at"][::-1]]))[0])); deep = n["deep"] * (1 - ss((np.abs(s - e) - n["long"] / 2) / 6)) * (side == n["side"]); back = top * rise(np.maximum(d - deep, 0)); h = np.where((h > n["up"]) & (deep > .5), np.maximum(back, n["up"]), h)
    h += np.where(h > 6, 1.6 * np.sin(h * .42 + wave(14)) * ss((h - 6) / 10), 0) * (d < 90) * (np.abs(h[..., None] - np.array([n["up"] for n in conf.get("benches", [])] or [1e9])).min(-1) > 1.5)
    for n in conf.get("gaps", []):                    # a cleft that cuts a bench in two, open to the bottom
        e = shapely.line_locate_point(way, Point(g.xz(np.array([n["at"][::-1]]))[0])); lane = ss((n["up"] + 8 - top * rise(np.maximum(d - n["deep"] - 1, 0))) / 8) * (side == n["side"]); h += (np.minimum(h, 6.) - h) * lane * (1 - ss((np.abs(s - e) - n["wide"] / 2) / 2))
    w = ss(np.minimum(s, L - s) / 90) * (1 - ss((d - 80) / 110)); H[at] = (old + (foot + h - old) * w).astype(H.dtype); flat = H.copy(); m = (d < 60) & (w > 0); f = flat[at]; f[m] = (old + (foot - old) * w)[m]; flat[at] = f
    say("gorge", round(L), "m long, bottom", round(y0), "to", round(y1), "m, width at the bottom", round(low.area / L), "m, walls p50 p90", np.percentile(top[(d > 0) & (d < 30) & (w > .9)], [50, 90]).round(), "houses in the walls", len(gone)); return flat
