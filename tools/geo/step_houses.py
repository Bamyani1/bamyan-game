# Puts the natural slope back under houses that stood on raised pads with cliffs, splits long houses on steep ground into parts that
# step down the slope, and lifts roofs the ground would poke through. Runs once.
# uv run --with numpy --with scipy --with pillow --with shapely python -I tools/geo/step_houses.py <public/data> [dry]
import json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_dilation, distance_transform_edt
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Polygon
from shapely.ops import split
D = sys.argv[1]; J = json.load(open(D + "/world.json")); W = J["height"]; n, lo, hi = W["res"], W["min"], W["max"]
if J.get("stepped"): sys.exit("already stepped")
Q = np.fromfile(D + "/height.bin", "<u2").reshape(n, n); H = lo + (hi - lo) / 65535 * Q.astype(np.float64); B = json.load(open(D + "/buildings.json"))
def at(p):
    u, v = np.clip((p[:, 0] + 2048) / 2, 0, n - 1.001), np.clip((p[:, 1] + 2048) / 2, 0, n - 1.001); i, j = u.astype(int), v.astype(int); f, g = u - i, v - j
    return (H[j, i] * (1 - f) + H[j, i + 1] * f) * (1 - g) + (H[j + 1, i] * (1 - f) + H[j + 1, i + 1] * f) * g
def cells(p, grow):  # grid cells inside a footprint: slice of the grid and mask
    g = (p + 2048) / 2; a, b = np.maximum(np.floor(g.min(0)).astype(int) - 2, 0), np.minimum(np.ceil(g.max(0)).astype(int) + 3, n); im = Image.new("1", tuple(b - a)); ImageDraw.Draw(im).polygon([tuple(q) for q in (g - a) * 1.0], fill=1); m = np.array(im)
    return (slice(a[1], b[1]), slice(a[0], b[0])), binary_dilation(m, np.ones((3, 3))) if grow else m
M = np.zeros((n, n), bool); F = [np.array(b["p"]).reshape(-1, 2) for b in B]
for p in F: s, m = cells(p, 1); M[s] |= m
M[0] = M[-1] = M[:, 0] = M[:, -1] = False; a, b = distance_transform_edt(M, return_indices=True)[1]; N = H[a, b]; k = np.flatnonzero(M); odd = (k // n + k % n) % 2 == 1; f = N.ravel()
for _ in range(260):  # smooth ground across the footprints from what lies around them
    for w in (k[odd], k[~odd]): f[w] += 1.7 * ((f[w - 1] + f[w + 1] + f[w - n] + f[w + n]) / 4 - f[w])
N = f.reshape(n, n); fixed = np.zeros((n, n), bool); reset = set()
for i, (b, p) in enumerate(zip(B, F)):
    s, m = cells(p, 1); step = np.abs(H[s] - N[s])[m].max()
    if step > .8 and b["k"] in ("mud", "modern", "construction") and not b["n"] and not (-20 < p[0][0] < 1120 and -440 < p[0][1] < -90): fixed[s] |= m; reset.add(i)  # the bazaar keeps its ground
for i, p in enumerate(F):
    s, m = cells(p, 1)
    if i not in reset: fixed[s] &= ~m
P, R = [], []  # the ground of roads and rivers stays as it is
for L, d, wd in [(r["p"], 3, r["w"] / 2 + 1) for r in J["roads"]] + [(r["p"], 2, r["w"] / 2 + 3) for r in J["rivers"]]:
    q = np.array(L).reshape(-1, d)[:, [0, d - 1]]; o = np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)))))[:, None] for a, b in zip(q[:-1], q[1:])]); P.append(o); R.append(np.full(len(o), wd))
P, R = np.concatenate(P), np.concatenate(R); w = np.argwhere(fixed); d, i = cKDTree(P).query(w[:, ::-1] * 2.0 - 2048); w = w[d < R[i]]; fixed[w[:, 0], w[:, 1]] = False
print("houses on pads with a cliff", len(reset), "| largest change m", np.abs(H - N)[fixed].max().round(1)); H = np.where(fixed, N, H); q = np.clip(np.round((H - lo) / (hi - lo) * 65535), 0, 65535).astype("<u2"); Q = np.where(fixed, q, Q).astype("<u2")
def edge(p): return at(np.concatenate([p + (np.roll(p, -1, 0) - p) * t for t in np.arange(0, 1, .125)]))
def cut(P):
    p = np.array(P.exterior.coords)[:-1]; y = edge(p); r = np.array(P.minimum_rotated_rectangle.exterior.coords)[:4]; a, b = r[1] - r[0], r[2] - r[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    L = np.hypot(*a)
    if y.max() - y.min() < 3 or L < 13: return [P]
    c = r.mean(0); o = [q for q in split(P, LineString([c - b, c + b])).geoms]
    if len(o) < 2 or min(q.area for q in o) < 9: return [P]
    return [z for q in o for z in cut(q)]
new, parts, many, lifted = [], 0, 0, 0
for i, b in enumerate(B):
    if i in reset: y = edge(F[i]); b["y"], b["lo"] = round(float(at(F[i]).mean()), 2), round(float(y.min()), 2)
    if [round(v) for v in b["p"][:2]] in ([-981, -672], [-983, -660]): continue  # world.ts leaves these two out, they block the great niche
    if b["k"] in ("mud", "modern") and not b["n"]:
        P = Polygon(np.array(b["p"]).reshape(-1, 2))
        if P.is_valid and len(S := cut(P)) > 1:
            many += 1; parts += len(S)
            for c, q in enumerate(S):
                q = q.simplify(.05); p = np.array((q.exterior.coords if q.exterior.is_ccw == P.exterior.is_ccw else q.exterior.coords[::-1])[:-1]); y = edge(p); o = b if c == 0 else dict(b)
                o.update(p=[round(float(v), 2) for v in p.ravel()], y=round(float(at(p).mean()), 2), lo=round(float(y.min()), 2), s=round((b["s"] + c * .381966) % 1, 3)); new.append(o) if c else None
B += new
for b in B:
    y = edge(np.array(b["p"]).reshape(-1, 2)); up = y.max() - b["h"] * .5
    if up > b["y"] + .05: b["y"] = round(float(up), 2); lifted += 1
print("houses split", many, "into", parts, "| lifted", lifted, "| buildings", len(B))
if len(sys.argv) > 2: sys.exit("dry run, nothing written")
J["stepped"] = 1; Q.tofile(D + "/height.bin"); json.dump(B, open(D + "/buildings.json", "w"), separators=(",", ":"), ensure_ascii=False); json.dump(J, open(D + "/world.json", "w"), separators=(",", ":"), ensure_ascii=False)
