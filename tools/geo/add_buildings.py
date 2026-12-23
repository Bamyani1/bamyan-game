# Adds the houses that OpenStreetMap lacks, from Microsoft's open building outlines (ODbL).
# python3 -I tools/geo/add_buildings.py <outlines.json> <public/data>   Safe to run again: it first removes what it added.
import array, json, math, sys, zlib
src, D = sys.argv[1], sys.argv[2]
W = json.load(open(D + "/world.json")); B = [b for b in json.load(open(D + "/buildings.json")) if not b.get("m")]
HALF, res = W["half"], W["height"]["res"]; lo, hi = W["height"]["min"], W["height"]["max"]
H = array.array("H"); H.frombytes(open(D + "/height.bin", "rb").read())
def at(x, z):
    c = 2 * HALF / (res - 1); a, b = min(res - 2, max(0, (x + HALF) / c)), min(res - 2, max(0, (z + HALF) / c)); i, j = int(a), int(b); f, g = a - i, b - j
    q = lambda m, n: H[n * res + m]
    return lo + (hi - lo) / 65535 * ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g)
def seg(x, z, a, b, c, d):
    e, f = c - a, d - b; t = max(0, min(1, ((x - a) * e + (z - b) * f) / ((e * e + f * f) or 1))); return math.hypot(x - a - e * t, z - b - f * t)
def inside(x, z, p):
    r = False; n = len(p) // 2
    for i in range(n):
        a, b, c, d = p[2 * i], p[2 * i + 1], p[(2 * i + 2) % (2 * n)], p[(2 * i + 3) % (2 * n)]
        if (b > z) != (d > z) and x < (c - a) * (z - b) / (d - b) + a: r = not r
    return r
CELL = 24; lines = {}
def line(pts, w, kind):
    for (a, b), (c, d) in zip(pts, pts[1:]):
        for i in range(int((min(a, c) - 20) // CELL), int((max(a, c) + 20) // CELL) + 1):
            for j in range(int((min(b, d) - 20) // CELL), int((max(b, d) + 20) // CELL) + 1): lines.setdefault((i, j), []).append((a, b, c, d, w, kind))
for r in W["roads"]: p = r["p"]; line([(p[i], p[i + 2]) for i in range(0, len(p), 3)], r["w"] / 2 + 1, "road")
for r in W["rivers"]: p = r["p"]; line([(p[i], p[i + 1]) for i in range(0, len(p), 2)], r["w"] / 2 + 3, "river")
cl = W["cliff"]["pts"]; cliff = [(cl[i], cl[i + 1]) for i in range(0, len(cl), 2)]
# mission spots, kept free (src/game/kit.ts)
KEEP = [(-470, -612), (-476, -622), (60, -224), (690, -262), (-292, -470), (-299, -476), (-312, -462), (751, -276), (600, -262), (-985, -655), (-1004, -700), (-985, -620), (-990, -630), (-217, -925), (736, 745), (752, 716), (800, 655)]
bz = [(r["p"][i], r["p"][i + 2]) for r in W["roads"] if r["name"] == "خیابان بازار" for i in range(0, len(r["p"]), 3)]
grid = {}
for b in B:
    for i in range(0, len(b["p"]), 2): grid.setdefault((int(b["p"][i] // CELL), int(b["p"][i + 1] // CELL)), []).append((b["p"][i], b["p"][i + 1]))
new, why = [], {}
for p in json.load(open(src)):
    n = len(p) // 2; v = [(p[2 * i], p[2 * i + 1]) for i in range(n)]; x, z = sum(a for a, _ in v) / n, sum(b for _, b in v) / n
    area = abs(sum(v[i][0] * v[(i + 1) % n][1] - v[(i + 1) % n][0] * v[i][1] for i in range(n))) / 2; key = (int(x // CELL), int(z // CELL))
    ys = [at(*q) for q in v]; mid = [((v[i][0] + v[(i + 1) % n][0]) / 2, (v[i][1] + v[(i + 1) % n][1]) / 2) for i in range(n)]; near = {l for q in v + [(x, z)] for l in lines.get((int(q[0] // CELL), int(q[1] // CELL)), [])}
    bad = ("small" if area < 9 else "edge" if max(abs(x), abs(z)) > HALF - 14 else "steep" if max(ys) - min(ys) > 2.2 else "cliff" if min(math.hypot(x - a, z - b) for a, b in cliff) < 60
           else "ruins" if inside(x, z, W["gholghola"]) else "mission" if any(math.hypot(x - a, z - b) < 16 + math.sqrt(area) / 2 for a, b in KEEP)
           else next((k for a, b, c, d, w, k in near if any(seg(*q, a, b, c, d) < w for q in v + mid + [(x, z)])), None)
           or ("touching" if any(math.hypot(q[0] - a, q[1] - b) < 1.2 for q in v for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in grid.get((int(q[0] // CELL) + i, int(q[1] // CELL) + j), [])) else None))
    if bad: why[bad] = why.get(bad, 0) + 1; continue
    u = zlib.crc32(f"{x:.0f},{z:.0f}".encode()) / 2**32; db = min(math.hypot(x - a, z - b) for a, b in bz)
    k = "shop" if db < 34 and area < 420 else "modern" if (z > 1100 and u < .55) or (db < 150 and u < .4) or area > 420 else "mud"
    h = dict(shop=6.4 if u < .22 else 3.7, modern=6.4 if u < .3 else 3.4, mud=3.1 + u * .9 if u < .9 else 5.8)[k]
    new.append(dict(k=k, h=round(h, 1), y=round(sum(ys) / n, 2), lo=round(min(ys), 2), p=p, s=round(u, 4), n="", m=1))
    for q in v: grid.setdefault((int(q[0] // CELL), int(q[1] // CELL)), []).append(q)
T = array.array("f"); T.frombytes(open(D + "/trees.bin", "rb").read()); keep = array.array("f"); cut = 0
box = [(min(b["p"][::2]) - 1.5, max(b["p"][::2]) + 1.5, min(b["p"][1::2]) - 1.5, max(b["p"][1::2]) + 1.5) for b in new]
for i in range(0, len(T), 6):
    x, z = T[i], T[i + 2]
    if any(a < x < b and c < z < d for a, b, c, d in box): cut += 1
    else: keep.extend(T[i:i + 6])
json.dump(B + new, open(D + "/buildings.json", "w"), ensure_ascii=False, separators=(",", ":")); open(D + "/trees.bin", "wb").write(keep.tobytes())
print("added", len(new), {k: sum(b["k"] == k for b in new) for k in ("mud", "modern", "shop")}, "left out", why, "trees moved out of the way", cut, "total buildings", len(B) + len(new))
