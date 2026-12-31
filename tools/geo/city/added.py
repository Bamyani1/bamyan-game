# Houses the open data lacks (cities/<name>_added.json). A full run (city.py) takes them in by itself; for the finished tiles:
# uv run --with numpy --with shapely python -I tools/geo/city/added.py kabul public/data     then roadform.py and shops.mjs. A second run changes nothing.
import csv, json, math, struct, sys, zlib
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
CITIES = Path(__file__).resolve().parents[1] / "cities"; M, T = 577, 1024

def listed(name: str) -> dict: f = CITIES / f"{name}_added.json"; return json.loads(f.read_text()) if f.exists() else dict(add=[], drop=[])
def dropped(L: dict, x: float, z: float) -> bool: return any(math.dist((x, z), d) < 6 for d in L["drop"])
def outlines(name: str, P: list, tag: list[dict]) -> None:
    """for houses.outlines: the same change before anything is built"""
    L = listed(name); keep = [i for i, q in enumerate(P) if not dropped(L, q.centroid.x, q.centroid.y)]; P[:], tag[:] = [P[i] for i in keep], [tag[i] for i in keep]
    for a in L["add"]: P.append(Polygon(np.reshape(a["p"], (-1, 2)))); tag.append(dict(id=a["id"], h=None, n=None, sub=None, cls=None, s=zlib.crc32(a["id"].encode()) / 2**32, roof=a["roof"]))

def main(name: str, D: Path) -> None:
    L = listed(name); n, m = json.loads((CITIES / f"{name}.json").read_text())["size"]; known = {r["osm_id"]: r for r in csv.DictReader((CITIES / f"{name}_heights.csv").open(newline=""))}
    x0 = z0 = -2048; tiles = {}; middle = lambda h: Polygon(np.reshape(h["p"], (-1, 2))).centroid.coords[0]
    for i in range(n):
        for k in range(m): b = zlib.decompress((D / f"{i}_{k}.bin").read_bytes()); o = 8 + struct.unpack("<I", b[4:8])[0]; tiles[i, k] = [b[:4], json.loads(b[8:o]), b[o:]]
    ids = {round(zlib.crc32(a["id"].encode()) / 2**32, 4) for a in L["add"]}; old = lambda h: dropped(L, *middle(h)) or h["s"] in ids and h.get("hand"); new = []
    def ground(p: np.ndarray) -> np.ndarray:
        out = []
        for x, z in p: i, k = int((x - x0) // T), int((z - z0) // T); _, j, r = tiles[i, k]; lo, hi = (np.frombuffer(r, np.uint8, M * M, e * M * M).reshape(M, M).astype(np.int64) for e in (0, 1)); H = (lo + (hi << 8)).cumsum(0).cumsum(1) % 65536 / 100 + j["base"]; out.append(H[round((z - z0 - k * T) / 2) + 32, round((x - x0 - i * T) / 2) + 32])
        return np.array(out)
    for a in L["add"]:
        p = np.reshape(a["p"], (-1, 2)); q = Polygon(p); p = p[::-1] if q.exterior.is_ccw else p; v = ground(p); h = float(known[a["id"]]["height_m"])
        new.append(dict(k="shop", h=h, y=round(max(float(v.mean()), float(v.max()) - h * .5), 2), lo=round(float(v.min()), 2), p=[float(w) for w in p.ravel()], s=round(zlib.crc32(a["id"].encode()) / 2**32, 4), n="", c="market", t="T10", r=a["roof"], hand=1))
    b = zlib.decompress((D / "light.bin").read_bytes()); o = 4 + struct.unpack("<I", b[:4])[0]; head = json.loads(b[4:o])["tiles"]; body = []; base = {(t[0], t[1]): t[2] for t in json.loads((D / "valley.json").read_text())["tiles"]}; done = set()
    for t in head:
        c, w = (t["i"], t["k"]), 16 if t.get("roof") else 14; g, f, e = 33 * 33 * 2, t["houses"] * w, t["trees"] * 9; box = np.frombuffer(b, "<i2", f // 2, o + g).reshape(-1, w // 2); _, j, _ = tiles[c]; ax, az = x0 + c[0] * T, z0 + c[1] * T
        stay = [q for q, h in enumerate(j["own"]) if not old(h)]; near = [h for h in j["near"] if not old(h)]; mine, by = [], []
        for h in new:
            q = np.reshape(h["p"], (-1, 2)); u, v = middle(h)
            if ax <= u < ax + T and az <= v < az + T: mine.append(h)
            elif q[:, 0].max() > ax - 64 and q[:, 0].min() < ax + T + 64 and q[:, 1].max() > az - 64 and q[:, 1].min() < az + T + 64: by.append(h)
        if mine or by or len(stay) < len(j["own"]) or len(near) < len(j["near"]):
            assert len(j["own"]) == len(box); rows = []
            for h in mine: r = np.array(Polygon(np.reshape(h["p"], (-1, 2))).minimum_rotated_rectangle.exterior.coords)[:4]; a, d = r[1] - r[0], r[2] - r[1]; a, d = (d, a) if np.hypot(*a) < np.hypot(*d) else (a, d); q = r.mean(0); rows.append(([(q[0] - ax - T / 2) * 16, (q[1] - az - T / 2) * 16, np.hypot(*a) * 8, np.hypot(*d) * 8, math.atan2(a[1], a[0]) / (2 * math.pi) % .5 * 10000, (h["y"] - base[c]) * 16, h["h"] * 16, h["r"]])[:w // 2])
            box = np.r_[box[stay], np.rint(np.reshape(rows, (-1, w // 2))).astype("<i2")]; j["own"] = [j["own"][q] for q in stay] + mine; j["near"] = near + by; done.add(c)
        body += [b[o:o + g], box.tobytes(), b[o + g + f:o + g + f + e]]; o += g + f + e; t["houses"] = len(box)
    assert o == len(b); pack = lambda j: (lambda t: t + b" " * (-len(t) % 4))(json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode())
    for c in done: magic, j, rest = tiles[c]; q = pack(j); (D / f"{c[0]}_{c[1]}.bin").write_bytes(zlib.compress(magic + struct.pack("<I", len(q)) + q + rest, 9))
    q = pack(dict(tiles=head)); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(q)) + q + b"".join(body), 9)); print("houses put in", len(new), "tiles", sorted(done))

if __name__ == "__main__": main(sys.argv[1], Path(sys.argv[2]) / sys.argv[1])
