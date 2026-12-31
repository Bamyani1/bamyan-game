# Where the masts and huts on Koh-e Asmai stand, with the game's own ground under them: writes src/city/kabul/landmarks/asmai/site.json. Run it again when Kabul's ground was built anew:
# uv run --with numpy --with osmium python tools/city/asmai.py <kabul.osm.pbf>
import json, math, struct, sys, zlib
from pathlib import Path
import numpy as np, osmium
ROOT = Path(__file__).resolve().parents[2]; D = ROOT / "public/data/kabul"; N = 577; LAT, LON = 34.54224, 69.10934; MX, MZ = 111320 * math.cos(math.radians(LAT)), 110940
ZONES = [[(2560, 632), (2700, 638), (2752, 638), (2790, 655), (2790, 700), (2745, 752), (2715, 728), (2670, 700), (2560, 690)], [(2466, 598), (2516, 618), (2520, 630), (2430, 612), (2360, 570), (2352, 545), (2372, 516)], [(2243, 412), (2282, 456), (2356, 492), (2344, 512), (2300, 512), (2215, 440), (2212, 424)], [(1990, 292), (2036, 286), (2075, 300), (2108, 322), (2170, 352), (2200, 380), (2180, 402), (2090, 372), (2000, 345)]]
tiles = {}
def tile(i: int, k: int) -> tuple[dict, np.ndarray]:
    if (i, k) not in tiles: b = zlib.decompress((D / f"{i}_{k}.bin").read_bytes()); n = struct.unpack("<I", b[4:8])[0]; j = json.loads(b[8:8 + n]); lo, hi = (np.frombuffer(b, np.uint8, N * N, 8 + n + e * N * N).reshape(N, N).astype(np.int64) for e in (0, 1)); tiles[i, k] = j, (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"]
    return tiles[i, k]
def ground(x: float, z: float) -> float:
    i, k = int((x + 2048) // 1024), int((z + 2048) // 1024); h = tile(i, k)[1]; a, b = (x + 2048 - 1024 * i + 64) / 2, (z + 2048 - 1024 * k + 64) / 2; p, q = int(a), int(b); u, v = a - p, b - q; return float((h[q, p] * (1 - u) + h[q, p + 1] * u) * (1 - v) + (h[q + 1, p] * (1 - u) + h[q + 1, p + 1] * u) * v)
def inside(z: list, x: float, y: float) -> bool:
    c = False
    for (a, b), (p, q) in zip(z, z[1:] + z[:1]): c ^= (b > y) != (q > y) and x < (p - a) * (y - b) / (q - b) + a
    return c
# Nodes that lie on a road, a hut or another foot of the map: moved by so many metres; the shed under a mast is left out.
MOVE = {"1897100400": (-5.5, 4), "1897100403": (-3.5, 0), "1897100408": (1.5, 1.8), "2882788838": (0, 2), "12449922434": (-2.5, 1.5)}; DROP = [(2672, 670)]
class Masts(osmium.SimpleHandler):
    def __init__(self) -> None: super().__init__(); self.o = []
    def node(self, n: osmium.osm.Node) -> None:
        if n.tags.get("man_made") == "tower": self.o.append((n.id, (n.location.lon - LON) * MX - 2048, (LAT - n.location.lat) * MZ - 2048))
m = Masts(); m.apply_file(sys.argv[1]); r = lambda v: round(float(v), 1)
masts = {str(i): [r(x), r(z), r(ground(x, z))] for i, x, z in ((i, x + MOVE.get(str(i), (0, 0))[0], z + MOVE.get(str(i), (0, 0))[1]) for i, x, z in m.o) if any(inside(q, x, z) for q in ZONES) or 1940 < x < 1960 and 295 < z < 310}
huts = []
for t in ((3, 2), (4, 2)):
    for b in tile(*t)[0]["own"]:
        p = np.reshape(b["p"], (-1, 2)); c = p.mean(0); z = next((n for n, q in enumerate(ZONES) if inside(q, *c)), None)
        if z is None or any(math.dist(c, d) < 3 for d in DROP): continue
        g = [ground(*(p[a] + (p[(a + 1) % len(p)] - p[a]) * s)) for a in range(len(p)) for s in (0, .5)]; huts.append(dict(zone=z, lo=r(min(g)), hi=r(max(g)), p=[r(v) for v in p.ravel()]))
v = json.loads((D / "valley.json").read_text()); road = []
for q in v["roads"]:
    p = np.reshape(q["p"], (-1, 3))
    if q["cls"] == "service" and q["w"] == 4.5 and all(1950 < x < 2770 and 290 < z < 720 for x, z in p[[0, -1]][:, [0, 2]]): road.append([[r(x) for x in u] for u in p[::2].tolist() + [p[-1].tolist()]])
out = dict(masts=masts, huts=huts, zones=[[c for p in q for c in p] for q in ZONES], road=road); (ROOT / "src/city/kabul/landmarks/asmai/site.json").write_text(json.dumps(out, separators=(",", ":"))); print(len(masts), "masts", len(huts), "huts", len(road), "roads", [len(q) for q in road], [(q[0], q[-1]) for q in road])
