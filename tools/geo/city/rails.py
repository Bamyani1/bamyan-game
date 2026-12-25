# Railway tracks and power lines of the open map, for the keys "rails" and "power" of valley.json. The bank under a track is a guess ("embankment" of the city, in metres).
from pathlib import Path
import numpy as np, shapely
from scipy.spatial import cKDTree
from frame import Frame
from lines import resample, rows
from valley_ground import smooth
from valley_lib import blur, dense, say, ss

TOP, SIDE = 2.6, 1.6      # half the width of the bank's top; metres outwards for each metre down

def rails(g: Frame, raw: Path, H: np.ndarray, R: list[dict], bank: float) -> list[dict]:
    """tracks with a point every 5 m; raises the ground to a bank under them, but not where a road crosses or at the outer edge"""
    out = []; soft = blur(H, 6); road = cKDTree(np.concatenate([dense(r["q"], 2.)[0] for r in R]))
    for _, t in rows(raw / "segment.parquet", "id, g", "subtype = 'rail' AND class IN ('standard_gauge', 'broad_gauge', 'narrow_gauge')"):
        c = g.shapes([t])[0].intersection(g.zone)
        for q in getattr(c, "geoms", [c]):
            if q.geom_type != "LineString" or q.length < 20: continue
            p = np.array(resample(np.array(q.coords), 5)); y = smooth(g.at(soft, *p.T), 12) if len(p) > 12 else g.at(soft, *p.T); rim = np.maximum(np.minimum(g.wide / 2 - np.abs(p[:, 0] - g.cx), g.deep / 2 - np.abs(p[:, 1] - g.cz)), 0); free = ss((road.query(p)[0] - 8) / 40) * ss(rim / 120); y = y + bank * free
            if bank:
                d, _, _ = dense(p, 1.); yd = np.interp(np.linspace(0, 1, len(d)), np.linspace(0, 1, len(p)), y); x0, z0 = p.min(0) - 14; x1, z1 = p.max(0) + 14; i = np.flatnonzero((g.xs > x0) & (g.xs < x1)); k = np.flatnonzero((g.zs > z0) & (g.zs < z1)); X, Z = np.meshgrid(i, k); e, j = cKDTree(d).query(np.c_[g.xs[X.ravel()], g.zs[Z.ravel()]], distance_upper_bound=14, workers=-1)
                m = np.isfinite(e); a, b = Z.ravel()[m], X.ravel()[m]; aim = yd[j[m]] - np.maximum(e[m] - TOP, 0) / SIDE; H[a, b] = np.where(road.query(np.c_[g.xs[b], g.zs[a]])[0] > 6, np.maximum(H[a, b], aim), H[a, b])
            out.append(dict(gauge=1.52, p=[round(float(v), 2) for t in zip(p[:, 0], y, p[:, 1]) for v in t]))
    say("tracks", len(out), "km", round(sum(len(r["p"]) / 3 * 5 for r in out) / 1000, 1)); return out

def power(g: Frame, raw: Path, H: np.ndarray) -> list[list[float]]:
    """power lines of the map: x, y, z of one tower after the other"""
    f = raw / "infrastructure.parquet"
    if not f.exists(): return []
    get = lambda c: g.shapes([t for _, t in rows(f, "id, g", f"class = '{c}'")]); tower = shapely.points([shapely.get_coordinates(q)[0] for q in get("power_tower")]); out = []; seen = np.zeros(len(tower), bool)
    for L in get("power_line"):
        run: list[int] = []
        for q in [*shapely.points(shapely.get_coordinates(L)), None]:
            n = int(shapely.distance(tower, q).argmin()) if q is not None and len(tower) else -1
            if n >= 0 and tower[n].distance(q) < 5 and g.zone.contains(q): run.append(n); continue
            if len(run) > 1: out.append(run); seen[run] = True
            run = []
    out += [[int(n)] for n in np.flatnonzero(~seen) if g.zone.contains(tower[n])]; say("power lines", len(out), "towers", sum(map(len, out)))
    return [[round(float(v), 2) for n in r for v in (tower[n].x, g.at(H, tower[n].x, tower[n].y)[0], tower[n].y)] for r in out]
