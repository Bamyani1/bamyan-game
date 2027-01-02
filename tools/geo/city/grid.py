# Grows src/city/<name>/zones.json (kinds of quarter, a letter for 64 m; first made by tools/city/zones.mjs) to the box of cities/<name>.json: python -I tools/geo/city/grid.py kabul   (numpy, shapely)
# Cells that have a letter keep it. A new one takes the kind that holds most of nine points in it, by cities/<name>_zones.json, first match wins.
import json, sys
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np, shapely
from frame import load

name = sys.argv[1]; _, g = load(name, False); root = Path(__file__).resolve().parents[3]; f = root / f"src/city/{name}/zones.json"; J = json.loads(f.read_text()); c = J["cell"]; key = {v: k for k, v in J["keys"].items()}
Z = [(z["id"], g.shapes([z["wkt"]])[0]) for z in json.loads((Path(__file__).resolve().parents[1] / f"cities/{name}_zones.json").read_text())]; n, m = int(g.wide // c), int(g.deep // c)
x, z = (q.ravel() for q in np.meshgrid(g.wx + (np.arange(n * 3) + .5) * c / 3, g.wz + (np.arange(m * 3) + .5) * c / 3)); got = np.full(len(x), ".", object); got[~shapely.contains_xy(g.area, x, z)] = " "
for k, q in Z: shapely.prepare(q); free = got == "."; got[free] = np.where(shapely.contains_xy(q, x[free], z[free]), key[k], ".")
got = got.reshape(m * 3, n * 3); rows = [[Counter(got[3 * b:3 * b + 3, 3 * a:3 * a + 3].ravel()).most_common(1)[0][0].replace(" ", ".") for a in range(n)] for b in range(m)]; u, v = int((J["x0"] - g.wx) // c), int((J["z0"] - g.wz) // c)
same = [rows[v + b][u + a] == k for b, r in enumerate(J["rows"]) for a, k in enumerate(r)]
for b, r in enumerate(J["rows"]): rows[v + b][u:u + len(r)] = list(r)
f.write_text(json.dumps(dict(J, x0=int(g.wx), z0=int(g.wz), rows=["".join(r) for r in rows]), indent=1) + "\n"); print("old cells this way too", round(float(np.mean(same)), 3), Counter("".join(map("".join, rows))), J["keys"])
