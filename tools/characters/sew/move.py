"""python move.py <poses.json of poses.mjs> <body.npz> <pose.npz> <folder of sew.py> <out folder> <pose> ...

He moves from the pose in which his clothes hang into another pose of the game, and the clothes go with him. The last
places are what weigh.py learns from. SPACING must be that of sew.py."""

import json
import os
import sys

import cloth
import numpy as np
import patterns
from body import depth
from scipy.spatial.transform import Rotation, Slerp

MOVING, RESTING = 45, 25


def game_bones(file):
    """names, and for each pose the places of the bones and the matrices that move the points of his file."""
    j = json.load(open(file))
    out = {}
    for name, p in j["poses"].items():
        m = np.tile(np.eye(4), (len(j["names"]), 1, 1))
        m[:, :3, :3] = Rotation.from_quat(np.array(p["turn"])).as_matrix()
        m[:, :3, 3] = p["at"]
        out[name] = m, np.array(p["skin"]).reshape(-1, 4, 4).transpose(0, 2, 1)
    return j["names"], out


def between(a, b, parent, t):
    """The bones on the way from pose a to pose b."""
    world = np.tile(np.eye(4), (len(a), 1, 1))
    for i in sorted(range(len(a)), key=lambda i: depth(i, parent)):
        up = parent[i]
        p, q = (np.linalg.inv(m[up]) @ m[i] if up >= 0 else m[i] for m in (a, b))
        local = np.eye(4)
        local[:3, :3] = Slerp([0, 1], Rotation.from_matrix(np.array([p[:3, :3], q[:3, :3]])))([t]).as_matrix()[0]
        local[:3, 3] = p[:3, 3] * (1 - t) + q[:3, 3] * t
        world[i] = world[up] @ local if up >= 0 else local
    return world


def move(world, skin, x):
    return np.einsum("vb,bij,vj->vi", skin, world[:, :3, :3], x, optimize=True) + skin @ world[:, :3, 3]


def main(poses_file, body_file, pose_file, folder, out, *want):
    h = float(os.environ.get("SPACING", 9)) / 1000
    names, poses = game_bones(poses_file)
    z, b = np.load(pose_file), np.load(body_file)
    assert list(z["names"]) == names
    joints = {k: dict(zip(z["names"], z[k][:, :3, 3])) for k in ("bind", "pose")}
    parent, bind, stand = z["parent"], z["bind"], z["pose"]
    at = lambda n: names.index("Bip01_" + n)
    n_body = len(b["fitted"])
    shoes = b["frames"][-1][n_body:]
    foot = np.where(shoes[:, 0] > 0, at("L_Foot"), at("R_Foot"))
    clothes, last = {}, {}
    for name in ("trousers", "vest", "shirt"):
        g = getattr(patterns, name)(h, joints)
        clothes[name] = c = g.build()
        film = np.load(f"{folder}/{name}.npz")
        c.tris, last[name] = film["tris"], film["film"][-1]
    waist, places = patterns.drawn_waist(clothes["trousers"], patterns.trousers(h, joints))(0)
    c = clothes["shirt"]
    sleeve = np.array([1 + "LR".index(p[-1]) if p.startswith(("sleeve", "cuff")) else 0 for p in c.names])[c.of]
    inside = np.isin(c.of, [c.names.index(p) for p in patterns.COVERED])
    os.makedirs(out, exist_ok=True)
    for pose in want:
        body, belt = [], []
        for f in range(MOVING + RESTING):
            t = min(1, f / (MOVING - 1))
            t = t * t * (3 - 2 * t)
            world = between(stand, poses[pose][0], parent, t)
            since = world @ np.linalg.inv(stand)
            feet = np.einsum("vij,vj->vi", since[foot][:, :3, :3], shoes) + since[foot][:, :3, 3]
            body.append(np.r_[move(world @ np.linalg.inv(bind), b["bone_of"], b["fitted"]), feet])
            hip = since[at("Pelvis")]
            belt.append(places @ hip[:3, :3].T + hip[:3, 3])
        body, total, done = np.array(body), len(body), {}

        def under(*below):
            u = cloth.Under()
            u.add(body, b["tris"], b["forearm"])
            for name in below:
                u.add(done[name], clothes[name].tris, soft=25)
            return u

        done["trousers"] = cloth.drape(clothes["trousers"], under(), 0, total, lambda f: (waist, belt[f]), start=last["trousers"], log=f"{pose} trousers")
        done["vest"] = cloth.drape(clothes["vest"], under("trousers"), 0, total, start=last["vest"], log=f"{pose} vest")
        over = cloth.Under()
        over.add(done["vest"], clothes["vest"].tris)
        done["shirt"] = cloth.drape(c, under("trousers"), 0, total, start=last["shirt"], over=over, inside=inside, sleeve=sleeve, log=f"{pose} shirt")
        np.savez(f"{out}/{pose}.npz", skin=poses[pose][1], body=body[-1], **{k: v[-1] for k, v in done.items()})


if __name__ == "__main__":
    main(*sys.argv[1:])
