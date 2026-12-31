"""Main streets read as earth though the picture shows grey tar: puts them right in <city>_roads.json. Earth is warmer than tar, also in the shade.
usage: grey.py <city> <folder with the 1 m pictures, one for each game tile>   (needs numpy, Pillow)   Run it after combine.py."""
import gzip, json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

CITIES = Path(__file__).parent.parent / "cities"
MAIN = {"trunk", "primary", "secondary", "tertiary"}
WARM = .03                                            # (red - blue) / brightness; paved streets of Kabul: 95 in 100 lie under .02

def main(name, pics):
    c = json.loads((CITIES / f"{name}.json").read_text()); la, lo = c["corner"]; mx, mz = 111320 * math.cos(math.radians(la)), 110940
    W = json.loads(gzip.decompress((CITIES / f"{name}_ways.json.gz").read_bytes()))["ways"]; f = CITIES / f"{name}_roads.json"; D = json.loads(f.read_text()); seen, n, left = {}, 0, 0
    def look(x, z):
        t = int(x // 1024), int(z // 1024)
        if t not in seen: p = Path(pics) / f"{t[0]}_{t[1]}.jpg"; seen[t] = np.asarray(Image.open(p)).astype(float) if p.exists() else None
        return None if seen[t] is None else seen[t][min(int(z % 1024), seen[t].shape[0] - 1), min(int(x % 1024), seen[t].shape[1] - 1)]
    for s in D["stretches"]:
        if s.get("surf") != "unpaved" or s["cls"].replace("_link", "") not in MAIN or str(s["way"]) not in W: continue
        q = np.cumsum(np.array(W[str(s["way"])][2], float).reshape(-1, 2), 0) / 1e6; p = np.c_[(q[:, 0] - lo) * mx, (la - q[:, 1]) * mz]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; got = []
        for m in np.arange(s["a"] + 1, s["b"], 3):
            i = min(max(int(np.searchsorted(d, m)), 1), len(d) - 1); u = (p[i] - p[i - 1]) / max(d[i] - d[i - 1], 1e-6); at = p[i - 1] + u * (m - d[i - 1])
            for e in np.linspace(-.5, .5, 7) * max(s["w"] - 1.6, 1) + (s.get("off") or 0): v = look(*(at + e * np.array([-u[1], u[0]]))); got += [] if v is None else [(v[0] - v[2]) / (v.mean() + 1)]
        if not got: continue
        if np.median(got) < WARM: s["surf"], s["sby"] = "paved", "colour"; n += 1
        else: left += 1
    rows = f.read_text().split("\n"); no = len(rows) - 2 - len(D["stretches"])
    f.write_text("\n".join(json.dumps(D["stretches"][i - no], ensure_ascii=False, separators=(",", ":")) + r[len(r.rstrip(",")):] if 0 <= (i - no) < len(D["stretches"]) else r for i, r in enumerate(rows))); print(n, "stretches are tar,", left, "stay earth")

if __name__ == "__main__": main(*sys.argv[1:])
