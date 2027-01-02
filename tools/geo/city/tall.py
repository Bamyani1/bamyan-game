# Gives tall houses of finished tiles their measured height back: uv run --with numpy --with shapely python -I tools/geo/city/tall.py kabul public/data <folder with the older tiles>
# rekind.py lost it where two houses share a number, and for the parts of cities/<name>_parts.json. A height comes back when cities/<name>_roofs.npz (shadows) or the parts say so, never from the old tiles alone. They are marked `hand`, so rekind.py leaves them.
import json, struct, sys, zlib
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
sys.path.insert(0, str(Path(__file__).resolve().parent))
from rehouse import light, read
HERE = Path(__file__).resolve().parents[1] / "cities"; GAME = {"T06": ("modern", "office"), "T07": ("modern", "office"), "T08": ("shop", "market"), "T12": ("civic", "school")}

def main(name: str, D: Path, was: Path) -> None:
    at = lambda h: (round(h["p"][0]), round(h["p"][1])); files = [f for f in sorted(D.glob("*_*.bin")) if f.stem.translate({45: "", 95: ""}).isdigit()]; T = {f: read(f) for f in files}; old = {(h["s"], *at(h)): h for f in files for h in read(was / f.name)[1]["own"]}
    d = np.load(HERE / f"{name}_roofs.npz"); seen: dict = {}; part = {}; put = {}
    for i, c, m in zip(d["id"], np.clip(d["rgb"].astype(int) + 4 >> 3, 0, 31), d["dm"]): seen.setdefault((round(int(i) / 2**32, 4), int(c[0] << 10 | c[1] << 5 | c[2])), []).append(m / 10)
    for v in json.loads((HERE / f"{name}_parts.json").read_text()).values():
        for q in v.get("parts", []) if isinstance(v, dict) else []: part[round(q["p"][0]), round(q["p"][1])] = q
    for f in files:
        for h in T[f][1]["own"]:
            if h.get("hand"): continue
            if (q := part.get(at(h))) and abs(Polygon(np.reshape(h["p"], (-1, 2))).area / Polygon(np.reshape(q["p"], (-1, 2))).area - 1) < .1:
                k, c = GAME[q["t"]]; put[(h["s"], *at(h))] = dict(k=k, c=c, t=q["t"], h=q["h"]) | ({"f": q["n"]} if round(q["h"] / 3.2) != q["n"] else {})
            elif (o := old.get((h["s"], *at(h)))) and o["h"] >= 12 and h["h"] < o["h"] - 2.5 and any(abs(m - .6 - o["h"]) < 1.5 for m in seen.get((h["s"], h.get("r", -1)), [])): put[(h["s"], *at(h))] = {k: o[k] for k in ("k", "c", "t", "h", "f") if k in o}
    def new(h: dict) -> dict: return h if (w := put.get((h["s"], *at(h)))) is None else {k: v for k, v in h.items() if k not in ("f", "dome")} | w | {"hand": 1}
    for f in files:
        magic, j, rest = T[f]; own, near = ([new(h) for h in j[k]] for k in ("own", "near"))
        if own == j["own"] and near == j["near"]: continue
        j["own"], j["near"] = own, near; t = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); f.write_bytes(zlib.compress(magic + struct.pack("<I", len(t)) + t + rest, 9))
    head, body = light(D / "light.bin"); mine = {(T[f][1]["i"], T[f][1]["k"]): T[f][1]["own"] for f in files}
    for t, p in zip(head, body): A = np.frombuffer(p[1], "<i2").reshape(-1, 8 if t.get("roof") else 7).copy(); assert len(A) == len(mine[t["i"], t["k"]]); A[:, 6] = np.rint([h["h"] * 16 for h in mine[t["i"], t["k"]]]); p[1] = A.tobytes()
    q = json.dumps(dict(tiles=head), separators=(",", ":")).encode(); q += b" " * (-len(q) % 4); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(q)) + q + b"".join(b"".join(p) for p in body), 9)); print("tall houses back", len(put), sorted((v["h"] for v in put.values()), reverse=True)[:60])

if __name__ == "__main__": main(sys.argv[1], Path(sys.argv[2]) / sys.argv[1], Path(sys.argv[3]))
