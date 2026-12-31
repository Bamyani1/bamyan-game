"""Neon's answers on the 20 checked stretches against the reading by eye. usage: score.py NAME ..."""
import json, sys
import numpy as np
from kab import *
truth = json.load(open(S / "kit/truth_roads.json"))
for name in sys.argv[1:]:
    t = json.load(open(S / f"neon/{name}.json"))["response"]; ids = json.load(open(S / f"ask/{name}/names.json")) if (S / f"ask/{name}/names.json").exists() else {}
    err, tally = [], dict(surface=0, carriageways=0, median=0, parked=0, trees=0); extra = []
    for r in json.loads(t[t.index("["):t.rindex("]") + 1]):
        k = ids.get(r["id"], r["id"]); q = truth[k]; w = r["bottom_m"] - r["top_m"]
        err.append(min(abs(w - v) for v in (q["bottom"] - q["top"], q.get("alt_width", 1e9))))
        for f, n in zip(tally, ("surface", "carriageways", "median", "parked_rows", "trees")): tally[f] += r[n] in q[f]
        extra.append((k, q["bottom"] - q["top"], w, r.get("median_m"), r.get("service"), r.get("above"), r.get("below"), r["confidence"]))
    e = np.array(err, float); print(name, len(e), "within 1.5 m:", (e <= 1.5).sum(), "3 m:", (e <= 3).sum(), "median", np.median(e), "mean", e.mean().round(1), "worst", e.max(), tally)
    if len(sys.argv) == 2: print(*extra, sep="\n")
