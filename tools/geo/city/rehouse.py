# Takes only the houses of a fresh build (city.py) into the finished tiles, when ground, streets and trees are to stay as they are: python -I tools/geo/city/rehouse.py <fresh>/<name> <public/data>/<name> [x0,z0,x1,z1: only there]
import json, struct, sys, zlib
from collections import Counter
from pathlib import Path
import numpy as np

def read(f: Path) -> tuple[bytes, dict, bytes]: b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[4:8])[0]; return b[:4], json.loads(b[8:8 + n]), b[8 + n:]
def key(h: dict) -> tuple: return (h["s"], *(round(v) for v in h["p"][:2]))
def light(f: Path) -> tuple[list[dict], list[list[bytes]]]:
    """head and, for each tile, ground, houses and trees"""
    b = zlib.decompress(f.read_bytes()); n = struct.unpack("<I", b[:4])[0]; o = 4 + n; head = json.loads(b[4:o])["tiles"]; out = []
    for t in head:
        q = [33 * 33 * 2, t["houses"] * (16 if t.get("roof") else 14), t["trees"] * 9]; out.append([b[o + sum(q[:i]):o + sum(q[:i + 1])] for i in range(3)]); o += sum(q)
    assert o == len(b); return head, out

def main(fresh: Path, D: Path, part: list[float]) -> None:
    """the houses of a tile stand in the order of the fresh build, in the tile and in light.bin"""
    inside = lambda h: not part or part[0] <= h["p"][0] <= part[2] and part[1] <= h["p"][1] <= part[3]; stat: Counter = Counter(); rows = {}
    for f in sorted(D.glob("*_*.bin")):
        if not f.stem.translate({45: "", 95: ""}).isdigit(): continue
        magic, j, rest = read(f); new = read(fresh / f.name)[1]
        for k in ("own", "near"):
            old = {key(h): (h, i) for i, h in enumerate(j[k])}; hand = {h["s"]: (h, i) for i, h in enumerate(j[k]) if h.get("hand")}; out, row = [], []      # houses of added.py stay as they are
            for q in new[k]:
                h, i = hand.get(q["s"]) or old.get(key(q)) or (None, -1)
                if h is None:
                    if not inside(q): stat["new, but outside"] += 1; continue
                    stat[k + " new"] += 1
                elif h.get("hand") or not inside(h): q = h | ({"f": q["f"]} if "f" in q else {}); stat[k + " kept"] += 1
                else:
                    if abs(q["lo"] - h["lo"]) > .3: q = q | {"y": h["y"], "lo": h["lo"]}; stat["kept their height above the sea"] += 1      # the ground was made another way
                    q = q | {"p": h["p"]}; stat[k + " replaced"] += 1; i = -1
                out.append(q); row.append((key(q), i))
            have = {q for q, _ in row}; lost = [(h, i) for h, i in old.values() if key(h) not in have]; stay = [(h, i) for h, i in lost if not inside(h)]; stat[k + " gone"] += len(lost) - len(stay); j[k] = out + [h for h, _ in stay]
            if k == "own": rows[j["i"], j["k"]] = (row + [(key(h), i) for h, i in stay], [key(q) for q in new[k]], j)
        t = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); f.write_bytes(zlib.compress(magic + struct.pack("<I", len(t)) + t + rest, 9))
    ha, a = light(D / "light.bin"); hb, b = light(fresh / "light.bin"); bases = [{(t[0], t[1]): t[2] for t in json.loads((q / "valley.json").read_text())["tiles"]} for q in (D, fresh)]
    for t, u, p, q in zip(ha, hb, a, b):
        at = (t["i"], t["k"]); assert at == (u["i"], u["k"]) and t.get("roof") == u.get("roof"); w = 8 if u.get("roof") else 7; A = np.frombuffer(p[1], "<i2").reshape(-1, w); B = np.frombuffer(q[1], "<i2").reshape(-1, w).copy()
        B[:, 5] += (bases[1][at] - bases[0][at]) * 16; row, order, j = rows[at]; n = {q: i for i, q in enumerate(order)}; by = {round(q[0], 4): i for q, i in n.items()}
        p[1] = np.array([A[i] if i >= 0 else B[n.get(q, by.get(round(q[0], 4)))] for q, i in row], "<i2").reshape(-1, w).tobytes(); t["houses"] = len(row); assert len(row) == len(j["own"])
    t = json.dumps(dict(tiles=ha), separators=(",", ":")).encode(); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(t)) + t + b"".join(sum(a, [])), 9)); print(dict(stat))      # new houses in it: then roadform.py and shops.mjs

if __name__ == "__main__": main(Path(sys.argv[1]), Path(sys.argv[2]), [float(v) for v in sys.argv[3].split(",")] if len(sys.argv) > 3 else [])
