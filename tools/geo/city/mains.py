# Adds main streets to src/city/<name>/level.json (the streets with the most people, stalls and lamps, and the first to get shops): python -I tools/geo/city/mains.py kabul public/data "Dasht-e Barchi Road" "Darulaman Road" ...
# Takes the pieces of valley.json that carry the name and lie outside every street already there, so it can run again. Made for the ground that join.py adds; the first list came from tools/city/level.mjs.
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np, shapely
from frame import load

name, data, want = sys.argv[1], Path(sys.argv[2]), sys.argv[3:]; _, g = load(name, False); f = Path(__file__).resolve().parents[3] / f"src/city/{name}/level.json"; L = json.loads(f.read_text())
old = shapely.union_all([shapely.LineString(g.xz(np.reshape(s["p"], (-1, 2))[:, ::-1])) for s in L["streets"]]).buffer(12); n = len(L["streets"])
for k, street in enumerate(want):
    got = [np.reshape(r["p"], (-1, 3))[:, ::2] for r in json.loads((data / name / "valley.json").read_text())["roads"] if r.get("en") == street and "dk" not in r]
    for line in shapely.get_parts(shapely.line_merge(shapely.multilinestrings([shapely.LineString(p) for p in got if len(p) > 1]))) if got else []:
        if (left := line.difference(old)).length < 20: continue
        for q in shapely.get_parts(left): c = np.array(q.simplify(1.).coords); lo, la = g.lonlat(c[:, 0], c[:, 1]); L["streets"].append(dict(id=f"N{k + 1}", en=street, fa="", p=[round(float(v), 6) for v in np.c_[la, lo].ravel()]))
    print(street, len(got), "pieces")
f.write_text(json.dumps(L, ensure_ascii=False, separators=(",", ":")) + "\n"); print(n, "->", len(L["streets"]))
