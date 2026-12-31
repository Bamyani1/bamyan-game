# Takes only the houses of a fresh build (city.py) into the finished tiles, when ground, streets and trees are to stay as they are: python -I tools/geo/city/rehouse.py <fresh>/<name> <public/data>/<name>
import json, struct, sys, zlib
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

def main(fresh: Path, D: Path) -> None:
    n = moved = 0; same = True
    for f in sorted(D.glob("*_*.bin")):
        if not f.stem.replace("_", "").isdigit(): continue
        magic, j, rest = read(f); new = {k: {key(h): h for h in read(fresh / f.name)[1][k]} for k in ("own", "near")}
        for k, l in new.items():
            old = {key(h) for h in j[k]}; more = [h for q, h in l.items() if q not in old]; less = [h for h in j[k] if key(h) not in l]; j[k] = [h for h in j[k] if key(h) in l]; same &= not (more or less)
            for h in more + less: print(f.stem, k, "new" if h in more else "gone", h.get("t"), h["h"], h["p"][:2])
            for i, h in enumerate(j[k]):
                q = l[key(h)]; n += 1
                if abs(q["lo"] - h["lo"]) > .3: q = q | {"y": h["y"], "lo": h["lo"]}; moved += 1       # the ground was made another way
                j[k][i] = q | {e: h[e] for e in ("p", "hand") if e in h}
            j[k] = sorted(j[k] + more, key=lambda b: (round(b["p"][0] / 64), b["p"][0], b["p"][1])) if more else j[k]
        t = json.dumps(j, ensure_ascii=False, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4); f.write_bytes(zlib.compress(magic + struct.pack("<I", len(t)) + t + rest, 9))
    ha, a = light(D / "light.bin"); hb, b = light(fresh / "light.bin"); bases = [{(t[0], t[1]): t[2] for t in json.loads((q / "valley.json").read_text())["tiles"]} for q in (D, fresh)]
    for t, u, p, q in zip(ha, hb, a, b):
        at = (t["i"], t["k"]); assert at == (u["i"], u["k"]) and (t["houses"] == u["houses"] or not same); t["houses"] = u["houses"]; w = 8 if u.get("roof") else 7; v = np.frombuffer(q[1], "<i2").reshape(-1, w).copy(); v[:, 5] += (bases[1][at] - bases[0][at]) * 16; p[1] = v.tobytes()
        if w == 8: t["roof"] = 1
    t = json.dumps(dict(tiles=ha), separators=(",", ":")).encode(); (D / "light.bin").write_bytes(zlib.compress(struct.pack("<I", len(t)) + t + b"".join(sum(a, [])), 9)); print("houses", n, "kept their height above the sea", moved)      # new houses in it: then roadform.py and shops.mjs

if __name__ == "__main__": main(Path(sys.argv[1]), Path(sys.argv[2]))
