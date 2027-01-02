"""Tar or earth, by the colour of the 1 m picture; writes surf into <city>_roads.json (sby: colour). Earth is warmer and lighter than tar. Run it after combine.py.
Main streets read as earth though the picture shows grey tar are put right; those nobody judged yet are tar or earth by the same line (it parts the tagged ones of Barchi and Darulaman too). Side streets nobody tagged are tar if they are clearly grey: of the tagged ones that pass,
none is earth (of 7.5 km) and 9 in 10 km are tar, the rest concrete. What stays open may still be paved.
usage: grey.py <city> <folder with the pictures, one for each game tile>   (needs numpy, Pillow)"""
import gzip, json, math, sys
from collections import defaultdict
from pathlib import Path
import numpy as np
from PIL import Image

CITIES = Path(__file__).parent.parent / "cities"
MAIN, SIDE = {"trunk", "primary", "secondary", "tertiary"}, {"residential", "unclassified", "service", "living_street"}
WARM = .03                                            # (red - blue) / brightness; of the paved main streets of Kabul 95 in 100 lie under .02
LIT, PALE = 85, 125                                   # darker is shade and says nothing about a side street; lighter is concrete or dust
warmth = lambda v: float(np.median((v[:, 0] - v[:, 2]) / (v.mean(1) + 1)))

def main(name, pics):
    c = json.loads((CITIES / f"{name}.json").read_text()); la, lo = c["corner"]; mx, mz = 111320 * math.cos(math.radians(la)), 110940
    W = json.loads(gzip.decompress((CITIES / f"{name}_ways.json.gz").read_bytes()))["ways"]; f = CITIES / f"{name}_roads.json"; D = json.loads(f.read_text()); seen = {}
    def tile(t):
        if t not in seen: p = Path(pics) / f"{t[0]}_{t[1]}.jpg"; seen[t] = np.asarray(Image.open(p).convert("RGB")).astype(float) if p.exists() else None
        return seen[t]
    def look(s):
        """colours on the street, not nearer than a metre to its edges"""
        q = np.cumsum(np.array(W[str(s["way"])][2], float).reshape(-1, 2), 0) / 1e6; p = np.c_[(q[:, 0] - lo) * mx, (la - q[:, 1]) * mz]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; m = np.arange(s["a"] + 1, s["b"], 1.5)
        i = np.clip(np.searchsorted(d, m), 1, len(d) - 1); u = (p[i] - p[i - 1]) / np.maximum(d[i] - d[i - 1], 1e-6)[:, None]; at = p[i - 1] + u * (m - d[i - 1])[:, None]; e = np.linspace(-.5, .5, 5) * max(s["w"] - 2, .6) + (s.get("off") or 0)
        a = np.floor(at[:, None] + np.c_[-u[:, 1], u[:, 0]][:, None] * e[None, :, None]).reshape(-1, 2).astype(int); return np.array([tile((x // 1024, z // 1024))[z % 1024, x % 1024] for x, z in a if tile((x // 1024, z // 1024)) is not None]).reshape(-1, 3)
    n, left, sides = 0, 0, defaultdict(list)
    for s in D["stretches"]:
        c = s["cls"].replace("_link", "")
        if str(s["way"]) not in W: continue
        if c in SIDE and s.get("surf") is None and s["src"] == "m": sides[s["way"]].append(s)
        if c not in MAIN or s.get("surf") != "unpaved" and s.get("sby"): continue
        v = look(s)
        if len(v) and warmth(v) < WARM: s["surf"], s["sby"] = "paved", "colour"; n += 1
        else: left += 1; s.setdefault("surf", "unpaved"); s.setdefault("sby", "colour")
    grey = 0
    for L in sides.values():
        v = np.concatenate([look(s) for s in L]); whole = len(v); v = v[v.mean(1) > LIT]
        if len(v) < max(25, whole / 4) or warmth(v) >= -WARM or np.median(v.mean(1)) >= PALE: continue
        grey += sum(s["b"] - s["a"] for s in L)
        for s in L: s["surf"], s["sby"] = "paved", "colour"
    rows = f.read_text().split("\n"); S = D["stretches"]; no = len(rows) - 2 - len(S)
    f.write_text("\n".join(json.dumps(S[i - no], ensure_ascii=False, separators=(",", ":")) + r[len(r.rstrip(",")):] if 0 <= i - no < len(S) else r for i, r in enumerate(rows)))
    print(n, "stretches of main streets are tar,", left, "stay earth;", round(grey / 1000), "km of side streets are tar")

if __name__ == "__main__": main(*sys.argv[1:])
