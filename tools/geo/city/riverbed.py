# Walls and low water of a walled river, for src/world/valley/banks.ts: python3 -I tools/geo/city/riverbed.py kabul   (numpy, scipy, shapely)
# In: cities/<name>_river.json (traced lines), valley.json and the tiles. Out: src/city/<name>/river.json, a station every 4 m and one at each edge of a bridge:
# left wall x, z, its top, metres of free ground behind it (0: no parapet, a bridge or a hand-built place stands there); the same for the right wall; stream x, z, height of its water; 1 under a bridge.
import json, math, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(1, str(Path(__file__).resolve().parents[1]))
import numpy as np, shapely
from scipy.ndimage import gaussian_filter1d, median_filter
from roadform import Tiles
import water
ROOM, KEEP = 2.8, 9.                    # a wall stands so far from the tar of a street; more free ground than KEEP is not looked at
name = sys.argv[1]; root = Path(__file__).resolve().parents[3]; J = json.loads((root / f"public/data/{name}/valley.json").read_text()); D = json.loads((root / f"tools/geo/cities/{name}_river.json").read_text()); T = Tiles(root / f"public/data/{name}", name)
L, R, S, yw = (np.array(D[k], float) for k in "LRSy"); B = [b for b in J["bridges"] if np.hypot(*(S - [b["x"], b["z"]]).T).min() < 25]
for b in B:                             # a station at both edges of each bridge, and one beside it, where the parapet begins
    s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); off = (S[:, 0] - b["x"]) * c - (S[:, 1] - b["z"]) * s; near = np.hypot(*(S - [b["x"], b["z"]]).T) < 40; h = b["w"] / 2 + .5; b["h"] = h
    for e in (-h - .8, -h, h, h + .8):
        i = next(i for i in range(len(S) - 1) if near[i] and (off[i] - e) * (off[i + 1] - e) <= 0); t = (e - off[i]) / (off[i + 1] - off[i])
        L, R, S = (np.insert(q, i + 1, [q[i] + (q[i + 1] - q[i]) * t], 0) for q in (L, R, S)); yw = np.insert(yw, i + 1, yw[i] + (yw[i + 1] - yw[i]) * t); off = np.insert(off, i + 1, e); near = np.insert(near, i + 1, True)
under = np.zeros(len(S), int); mid = lambda: (L + R) / 2
for b in B: s, c = math.sin(b["yaw"]), math.cos(b["yaw"]); m = mid() - [b["x"], b["z"]]; under |= (np.abs(m[:, 0] * c - m[:, 1] * s) <= b["h"] + .3) & (np.hypot(*m.T) < 40)
wide = [water.deck(b, -.5) for b in B if "add" in b]; cross = {b["road"] for b in B} | {i for i, r in enumerate(J["roads"]) if any(d.intersects(shapely.LineString(np.array(r["p"]).reshape(-1, 3)[:, ::2])) for d in wide)}; line = [(shapely.LineString(np.array(r["p"]).reshape(-1, 3)[:, ::2]), r["w"] / 2) for i, r in enumerate(J["roads"]) if r["w"] >= 3 and i not in cross]; box = shapely.box(*S.min(0) - 60, *S.max(0) + 60); tar = shapely.STRtree([q.buffer(w) for q, w in line if q.intersects(box)])
built = shapely.union_all([shapely.Polygon(np.array(p).reshape(-1, 2)) for p in D.get("built", [])]).buffer(1.5)
gap = lambda p: float(tar.geometries[tar.nearest(p)].distance(p)); out = []
for W, O in ((L, R), (R, L)):
    n = (W - O) / np.hypot(*(W - O).T)[:, None]; back = np.zeros(len(W)); own = shapely.contains_xy(built, W)
    for i in range(len(W)):             # away from the tar, and never past the end of a bridge
        while not under[i] and not own[i] and back[i] < 8 and gap(shapely.Point(W[i] - n[i] * back[i])) < ROOM: back[i] += .25
    W -= n * np.where(under, back, gaussian_filter1d(np.maximum(back, median_filter(back, 5)), 1.5))[:, None]
    for b in B:
        s, c = math.sin(b["yaw"]), math.cos(b["yaw"])
        for i in np.flatnonzero(under * (np.hypot(*(S - [b["x"], b["z"]]).T) < 40)):
            while abs((W[i, 0] - b["x"]) * s + (W[i, 1] - b["z"]) * c) > b["len"] / 2 - .9: W[i] -= n[i] * .2
    room = np.array([min(KEEP, gap(shapely.Point(q))) for q in W]); g = np.array([T.y(W + n * o) for o in (6, 8, 10)]); top = np.median(g, 0); top = np.where(room < KEEP - 1, T.y(W + n * (room[:, None] + 1)), top); top[(under > 0) | own] = np.nan; k = np.arange(len(top)); ok = ~np.isnan(top); top = gaussian_filter1d(np.interp(k, k[ok], median_filter(top[ok], 7)), 3)
    for b in B: i = np.flatnonzero(under * (np.hypot(*(S - [b["x"], b["z"]]).T) < 40)); top[i] = b["y"] - 1.1
    top = np.maximum(top, yw + 1.6); out.append(np.c_[W, top, np.where((under > 0) | own, 0, room)]); print("wall over the water", np.percentile(top - yw, [0, 10, 50, 90, 100]).round(1), "moved off the tar", (back > 0).mean().round(2), "most", back.max(), "room", np.percentile(room, [5, 25, 50]).round(1))
piece = lambda k: next(i for i, r in enumerate(J["rivers"]) if math.dist(r["p"][:2], D["starts"][k]) < 2)
rows = np.c_[out[0], out[1], S, yw, under].round(2).tolist(); (root / f"src/city/{name}/river.json").write_text(json.dumps(dict(first=piece(0), last=piece(1), at=rows), separators=(",", ":")) + "\n"); print(len(rows), "stations, bridges", len(B), "width", np.percentile(np.hypot(*(L - R).T), [0, 5, 50, 95]).round(1))
