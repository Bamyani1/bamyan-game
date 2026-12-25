"""python sew.py <garment> <body.npz> <joints.json> <out folder> [finished garments below ...] [over:<garment on top>]

Cuts, sews and drapes one garment. With over: a finished garment settles under the one on top, from where it lay.
SPACING is the distance of the points in mm (6)."""

import json
import os
import sys

import cloth
import numpy as np
import patterns
from scipy.spatial import cKDTree

SEWING, FALLING, MOVING, RESTING, SETTLING = 40, 25, 45, 40, 60
SOFT = 25


def face_outwards(c, skin, normal):
    n = c.normals(c.x)
    piece = c.piece[c.corners[:, 0]]
    for k in range(len(c.names)):
        on = np.unique(c.tris[piece == k])
        if (n[on] * normal[cKDTree(skin).query(c.x[on])[1]]).sum() < 0:
            c.tris[piece == k] = c.tris[piece == k][:, ::-1]
            c.corners[piece == k] = c.corners[piece == k][:, ::-1]


def main(name, body_file, joints_file, out, *others):
    h = float(os.environ.get("SPACING", 6)) / 1000
    joints = {pose: {k: np.array(v) for k, v in p.items()} for pose, p in json.load(open(joints_file)).items()}
    g = getattr(patterns, name)(h, joints)
    c = g.build()
    z = np.load(body_file)
    poses, last = z["frames"], len(z["frames"]) - 1
    if name != "scarf":
        face_outwards(c, poses[0], cloth.normals(poses[0], z["tris"]))
    lid = [o[5:] for o in others if o.startswith("over:")]
    below = [np.load(f"{out}/{o}.npz") for o in others if not o.startswith("over:")]
    under, start = cloth.Under(), SEWING + FALLING
    if name == "scarf":  # laid on when everything else hangs
        poses, last = np.repeat(poses[-1:], 2, 0), 1
        below = [dict(film=np.repeat(u["film"][-1:], 2, 0), tris=u["tris"]) for u in below]
    sleeve = np.array([p.startswith(("sleeve", "cuff")) for p in c.names])[c.of]
    if lid:
        before, top = np.load(f"{out}/{name}.npz"), np.load(f"{out}/{lid[0]}.npz")
        under.add(poses[-1:], z["tris"], z["forearm"])
        for u in below:
            under.add(u["film"][-1:], u["tris"], soft=SOFT)
        over = cloth.Under()
        over.add(top["film"][-1:], top["tris"])
        inside = np.isin(c.of, [c.names.index(p) for p in patterns.COVERED])
        film = cloth.drape(c, under, 0, SETTLING, start=before["film"][-1], over=over, inside=inside, sleeve=sleeve, blow=(1.5, 0, 25), log=name)
    else:
        total = start + MOVING + RESTING
        when = np.clip((np.arange(total) - start) / MOVING, 0, 1) * last
        i = np.minimum(when.astype(int), last - 1)
        q = (when - i)[:, None, None]
        under.add(poses[i] * (1 - q) + poses[i + 1] * q, z["tris"], z["forearm"])
        for u in below:
            under.add(u["film"], u["tris"], soft=SOFT)
            frames, tris = under.parts[-1]
            under.parts[-1] = np.r_[np.repeat(frames[:1], start, 0), frames], tris
        hold = patterns.HOLD.get(name)
        film = cloth.drape(c, under, SEWING, total, hold and hold(c, g), sleeve=sleeve, blow=(1.5, SEWING, total - 30), log=name)[start:]
    np.savez(f"{out}/{name}.npz", film=film, tris=c.tris, corners=c.corners, flat=c.flat, weld=c.weld, piece=c.piece, names=c.names, rim=c.rim)


main(*sys.argv[1:])
