"""python prepare.py <dump of bench.mjs> <bones.glb> <out.npz>   How the bones of a man stand, and his shoes, which the trousers touch. As ../sew/pose.py does it for Jan."""

import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "sew"))
from pose import bind_places, finer, read

dump, glb, out = sys.argv[1:]
names, parent, bind = bind_places(glb)
name = next(m["n"] for m in json.load(open(dump)) if m["n"].endswith("_body"))
b = read(dump)[name]
pose = np.array([b["bones"][k] @ np.linalg.inv(b["inv"][k]) for k in range(len(names))])
for m in (bind, pose):
    u, _, v = np.linalg.svd(m[:, :3, :3])
    m[:, :3, :3] = u @ v
used, tris = np.unique(b["tris"][(b["kind"][b["tris"]] == 2).all(1)], return_inverse=True)
x, tris = finer(b["at"][used], tris.reshape(-1, 3))
np.savez(out, names=names, parent=parent, bind=bind, pose=pose, shoes=x, shoe_tris=tris)
print(out, {n: pose[names.index("Bip01_" + n), :3, 3].round(3).tolist() for n in ("Pelvis", "Neck", "L_UpperArm", "L_Hand", "R_Hand", "L_Foot")})
