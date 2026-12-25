# Places somebody builds by hand (cities/<name>_grounds.json): inside the line the map gives only even ground, no computer-drawn houses, ways, fields or trees.
import json
from pathlib import Path
import numpy as np, shapely
from scipy.spatial import cKDTree
from shapely.geometry import LineString
from frame import Frame
from valley_lib import say, ss

def places(name: str, g: Frame) -> list[dict]:
    f = Path(__file__).resolve().parents[1] / "cities" / f"{name}_grounds.json"
    return [p | {"q": shapely.Polygon(g.shapes([p["wkt"]])[0].exterior)} for p in json.loads(f.read_text())] if f.exists() else []

def inside(A: list[dict], x: np.ndarray, z: np.ndarray) -> np.ndarray:
    out = np.zeros(np.shape(x), bool)
    for p in A: out |= shapely.contains_xy(p["q"], x, z)
    return out

def houses(A: list[dict], P: np.ndarray, tag: list[dict]) -> None:
    """leaves out what stands inside, and the houses named in `also`, which stand on the line"""
    for p in A: gone = [i for i, q in enumerate(P) if q is not None and (tag[i]["id"] in p["also"] or p["q"].contains(q.centroid))]; P[gone] = None; say("left out in", p["id"], len(gone), "houses")

def ways(A: list[dict], R: list[dict], N: list, first: int) -> tuple[list[dict], list]:
    if not A: return R, N
    stay = [r for r in R if not any(p["q"].contains(LineString(r["q"]).interpolate(.5, normalized=True)) for p in A)]; old = sorted({r[e] for r in stay for e in "ab"}); new = {o: first + i for i, o in enumerate(old)}
    for r in stay: r["a"], r["b"] = new[r["a"]], new[r["b"]]
    say("ways left out", len(R) - len(stay)); return stay, [N[o - first] for o in old]

def trees(A: list[dict], g: Frame, T_: np.ndarray) -> np.ndarray:
    """the trees of the canopy map outside; inside the builder's own list: latitude, longitude, kind, scale"""
    T_ = T_[~inside(A, T_[:, 0], T_[:, 1])]
    for p in A:
        if "trees" not in p: continue
        t = np.array(json.loads((Path(__file__).resolve().parents[1] / "cities" / p["trees"]).read_text()), float); q = g.xz(t[:, 1::-1]); size = np.array([12., 8., 5.])[t[:, 2].astype(int)] * t[:, 3]; turn = np.abs(np.sin(q[:, 0] * 12.9898 + q[:, 1] * 78.233) * 43758.5453) % 1 * 7.3 % 1
        T_ = np.r_[T_, np.c_[q, t[:, 2], t[:, 3], turn, size]]; say("trees of", p["id"], len(t), "all inside:", bool(inside([p], q[:, 0], q[:, 1]).all()))
    return T_

def walls(A: list[dict], wall: list[dict]) -> list[dict]:
    return [w for w in wall if not any(not p["walls"] and p["q"].buffer(2).contains(LineString(np.reshape(w["p"], (-1, 2)))) for p in A)]

def even(A: list[dict], g: Frame, H: np.ndarray, R: list[dict]) -> None:
    """the plane the builder gives, blended out over 15 m, but never into a street; a place without one keeps its ground"""
    A = [p for p in A if "plane" in p]
    if not A: return
    S = np.concatenate([np.c_[np.reshape(r["p"], (-1, 3)), np.full(len(r["p"]) // 3 if np.ndim(r["p"]) == 1 else len(r["p"]), r["w"] / 2)] for r in R]); tree = cKDTree(S[:, [0, 2]])
    for p in A:
        q, e = p["q"], p["plane"]; Y = lambda x, z: e["y"] + e["east"] * (x - e["x"]) + e["south"] * (z - e["z"])
        x0, z0, x1, z1 = q.buffer(16).bounds; X, Z = np.meshgrid(np.flatnonzero((g.xs > x0) & (g.xs < x1)), np.flatnonzero((g.zs > z0) & (g.zs < z1))); i, k = X.ravel(), Z.ravel(); x, z = g.xs[i], g.zs[k]
        dp = shapely.distance(shapely.points(x, z), q); near, j = tree.query(np.c_[x, z], k=8); dr = np.maximum((near - S[j, 3]).min(1) - 1, 0); t = np.where(dp > 0, ss(dr / np.maximum(dr + dp, .01)) * (1 - ss(dp / 15)), 1); y = Y(x, z); old = H[k, i]; H[k, i] = (old + (y - old) * t).astype(H.dtype)
        m = (dp == 0) & (dr > 1); say("even ground in", p["id"], "moved by p95 %.2f m" % np.percentile(np.abs(y - old)[m], 95), "step to the streets at the line at most %.2f m" % np.abs(y - old)[(dp < 4) & (dr < 2)].max(initial=0))
