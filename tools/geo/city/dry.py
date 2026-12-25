# Dry stream beds under bridges ("dry_beds" of the city). The open map marks these pieces of road as bridges but has no water under them, because the beds carry some only after rain.
# Place, length and direction of each bridge are from the map. The line of the bed follows the fall of the ground in the height model, and how deep it is is a guess: a person can stand under the deck.
import math
import numpy as np, shapely
from shapely.geometry import LineString
from frame import Frame
from valley_lib import blur, say
from valley_roads import clear

LONG, STEP, BANKS, OVER = 230., 6., 10., 40.      # metres: how far a bed is followed to each side, its steps, both banks together under the deck, straight on from the bridge

def follow(H: np.ndarray, g: Frame, p: np.ndarray, way: np.ndarray, down: int) -> list[np.ndarray]:
    """from the bridge along the fall of the ground (down: 1) or against it (-1), never back towards the road"""
    out, t = [], way.copy()
    for n in range(int(LONG / STEP)):
        p = p + t * STEP; out.append(p); e = 12.; at = lambda x, z: float(g.at(H, np.array([x]), np.array([z]))[0])
        if n * STEP < OVER: continue
        fall = -down * np.array([at(p[0] + e, p[1]) - at(p[0] - e, p[1]), at(p[0], p[1] + e) - at(p[0], p[1] - e)]); t = t + .22 * fall / max(math.hypot(*fall), 1e-6); t /= math.hypot(*t)
        if t @ way < .5: side = t - (t @ way) * way; t = .5 * way + .866 * side / max(math.hypot(*side), 1e-6)
    return out

def beds(g: Frame, H: np.ndarray, R: list[dict], W: list[dict], B: list[dict]) -> list[dict]:
    """a bed for each bridge of the map without water; adds the bridges to B. In the form of rivers, for ground.shape alone: nothing here is wet"""
    soft, G, out = blur(H, 10), [LineString(r["q"]) for r in R], []
    for i, r in enumerate(R):
        for lo, hi in r["deck"]:
            m, a, b = (np.array(G[i].interpolate(s).coords[0]) for s in ((lo + hi) / 2, lo, hi))
            if hi - lo < 6 or any(math.dist(m, (q["x"], q["z"])) < (q["len"] + hi - lo) / 2 + 3 for q in B) or not g.zone.buffer(-LONG).contains(shapely.Point(m)): continue
            u = (b - a) / math.dist(a, b); n = np.array([-u[1], u[0]]); y = g.at(soft, *np.array([m + n * 60, m - n * 60]).T); n = n if y[0] < y[1] else -n
            p = np.array([*follow(soft, g, m, -n, -1)[::-1], m, *follow(soft, g, m, n, 1)]); w = max(7.2, hi - lo - BANKS)
            q = dict(x=round(float(m[0]), 1), z=round(float(m[1]), 1), y=0., yaw=round(math.atan2(*u), 3), w=round(r["w"] + 1.4, 1), len=round(hi - lo, 1))
            clear(q, [(G[k], R[k]["w"] / 2 + 1) for k in range(len(R)) if i != k and not {R[k]["a"], R[k]["b"]} & {r["a"], r["b"]} and G[k].distance(shapely.Point(m)) < 40], [], LineString(p), w, False); B.append(q); out.append(dict(w=w, p=p, dry=1))
    say("dry beds", len(out), "bridges", [(b["x"], b["z"], b["len"]) for b in B]); return out
