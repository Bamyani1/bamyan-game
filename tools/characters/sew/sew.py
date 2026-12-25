"""python sew.py <garment> <body.npz> <joints.json> <out folder> [finished garments that lie below ...]

Cuts, sews and drapes one garment. SPACING is the distance of the points in mm (6)."""

import json
import os
import sys

import cloth
import numpy as np
import patterns
from scipy.spatial import cKDTree

SEWING, MOVING, RESTING = 40, 50, 50


def face_outwards(c, skin, normal):
    n = c.normals(c.x)
    piece = c.piece[c.corners[:, 0]]
    for k in range(len(c.names)):
        on = np.unique(c.tris[piece == k])
        if (n[on] * normal[cKDTree(skin).query(c.x[on])[1]]).sum() < 0:
            c.tris[piece == k] = c.tris[piece == k][:, ::-1]
            c.corners[piece == k] = c.corners[piece == k][:, ::-1]


def main(name, body_file, joints_file, out, *below):
    h = float(os.environ.get("SPACING", 6)) / 1000
    joints = {k: np.array(v) for k, v in json.load(open(joints_file))["bind"].items()}
    g = getattr(patterns, name)(h, joints)
    c = g.build()
    z = np.load(body_file)
    poses, last = z["frames"], len(z["frames"]) - 1
    when = np.clip((np.arange(SEWING + MOVING + RESTING) - SEWING) / MOVING, 0, 1) * last
    i = np.minimum(when.astype(int), last - 1)
    q = (when - i)[:, None, None]
    under = cloth.Under()
    under.add(poses[i] * (1 - q) + poses[i + 1] * q, z["tris"])
    for f in below:
        u = np.load(f"{out}/{f}.npz")
        under.add(u["film"], u["tris"])
    if name != "scarf":
        face_outwards(c, poses[0], cloth.normals(poses[0], z["tris"]))
    hold = patterns.HOLD.get(name)
    if hasattr(g, "after"):
        g.after(c)
    film = cloth.drape(c, under, SEWING, len(when), hold and hold(c, g), log=name)
    np.savez(f"{out}/{name}.npz", film=film, x=film[-1], tris=c.tris, corners=c.corners, flat=c.flat, weld=c.weld, piece=c.piece, names=c.names, rim=c.rim)


main(*sys.argv[1:])
