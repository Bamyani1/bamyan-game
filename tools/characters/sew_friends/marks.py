"""python marks.py <who> <folder of finish.py> <file of the first round> <out.json>: which points of the clothes may never be seen, for bench.mjs.

2 lies under other cloth when he stands, well away from its edge: seen, it has broken through. 1 is cloth whose inside may not be seen. 3 is free:
hands, shoes, and the last 6 cm to an open edge, where one looks into a sleeve or a hem."""

import importlib
import json
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sew"))
who, folder, file, out = sys.argv[1:]
M = importlib.import_module(who)
P = np.load(folder + "/places.npz")
names = [str(n) for n in P["names"]]
EDGE = 0.06
marks = {}
for part, sheet in zip(json.load(open(file))["parts"], "ab"):
    G, at = P[sheet + "_garment"], P[sheet + "_at"]
    mark = np.full(len(part["pos"]) // 3, 3)
    for k, g in enumerate(names):
        on = np.flatnonzero(G == k)
        x = P[g + "_x"]
        edge = x[M.rim(x, P[g + "_tris"])]
        v = P[g + "_weld"][at[on]]
        kind = np.where(cKDTree(edge).query(x)[0] > EDGE, 1, 3)
        if g == "shirt":
            kind[(x[:, 1] > 1.36) & (np.hypot(x[:, 0], x[:, 2]) < 0.13)] = 3  # one looks into the collar
        if g == "shirt" and "vest" in names:
            kind[(kind == 1) & (x[:, 1] < 0.90)] = 3  # the skirt of the shirt swings, and shows its inside
            top = P["vest_x"]
            rim = cKDTree(top[M.rim(top, P["vest_tris"])]).query(x)[0]
            sleeve = np.array([str(P["shirt_pieces"][q]).startswith(("sleeve", "cuff")) for q in P["shirt_of"]])
            kind[(cKDTree(top).query(x)[0] < 0.05) & (rim > EDGE) & ~sleeve] = 2
        if g == "vest":  # it hangs open: when he leans forward one sees the lining of the front
            front = np.array([str(P["vest_pieces"][q]).startswith("vfront") for q in P["vest_of"]])
            kind[(kind == 1) & front & (x[:, 1] < 1.0)] = 3
        if g == "trousers":  # below the slit or the hem they show by right
            kind = np.where(x[:, 1] > M.HIDDEN, 2, 3)
        mark[on] = kind[v]
    marks[part["name"]] = mark.tolist()
    print(part["name"], dict(zip(*np.unique(mark, return_counts=True))))
json.dump(marks, open(out, "w"))
