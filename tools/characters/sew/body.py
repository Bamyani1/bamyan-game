"""The body that the clothes are sewn around: a free MakeHuman body (CC0) with Jan's own joints.

python body.py <mpfb data folder> <pose.npz of pose.py> <out.npz>
The result has the body in STEPS + 1 places, from the arms spread (as clothes are cut) to the pose.
"""

import gzip
import json
import sys

import numpy as np
from scipy.spatial.transform import Rotation, Slerp

STEPS = 16
LEAN = 0.35  # part of the thin body in the mix
TRUNK = {"pelvis": "Pelvis", "spine_01": "Spine", "spine_02": "Spine1", "spine_03": "Spine2", "neck_01": "Neck", "head": "Head"}
HAND = ("hand", "thumb", "index", "middle", "ring", "pinky")
LIMBS = {
    "upperarm": ("lowerarm", "UpperArm", "Forearm"),
    "lowerarm": ("hand", "Forearm", "Hand"),
    "thigh": ("calf", "Thigh", "Calf"),
    "calf": ("foot", "Calf", "Foot"),
}


def read_body(data):
    points, faces, group = [], [], None
    for line in open(f"{data}/3dobjs/base.obj"):
        s = line.split()
        if not s:
            continue
        if s[0] == "v":
            points.append([float(x) for x in s[1:4]])
        elif s[0] == "g":
            group = s[1]
        elif s[0] == "f":
            faces.append((group, [int(x.split("/")[0]) - 1 for x in s[1:]]))
    return np.array(points), faces


def shape(points, data):
    def target(path, weight):
        for line in gzip.open(f"{data}/targets/{path}.target.gz", "rt"):
            if line[0] != "#" and line.strip():
                i, *d = line.split()
                points[int(i)] += weight * np.array([float(x) for x in d])

    target("macrodetails/caucasian-male-young", 0.5)
    target("macrodetails/asian-male-young", 0.5)
    for build, weight in (("averageweight", 1 - LEAN), ("minweight", LEAN)):
        target(f"macrodetails/universal-male-young-averagemuscle-{build}", weight)
        target(f"macrodetails/proportions/male-young-averagemuscle-{build}-idealproportions", weight / 2)


def turn(a, b):
    """The shortest rotation that takes direction a to direction b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    axis, c = np.cross(a, b), a @ b
    s = np.linalg.norm(axis)
    return Rotation.from_rotvec(axis / max(s, 1e-9) * np.arctan2(s, c))


def places(names, parent, bind, pose):
    """The bones between the two poses. Hips and legs stand from the start, the rest follows."""
    first = lambda n: any(k in n for k in ("Pelvis", "Thigh", "Calf", "Foot", "Toe"))
    order = sorted(range(len(names)), key=lambda i: depth(i, parent))
    for step in range(STEPS + 1):
        t = step / STEPS
        t = t * t * (3 - 2 * t)
        world = np.tile(np.eye(4), (len(names), 1, 1))
        for i in order:
            up = parent[i]
            a, b = (np.linalg.inv(m[up]) @ m[i] if up >= 0 else m[i] for m in (bind, pose))
            k = 1.0 if up < 0 or first(names[i]) else t
            r = Rotation.from_matrix(np.array([a[:3, :3], b[:3, :3]]))
            local = np.eye(4)
            local[:3, :3] = Slerp([0, 1], r)([k]).as_matrix()[0]
            local[:3, 3] = a[:3, 3] * (1 - k) + b[:3, 3] * k
            world[i] = world[up] @ local if up >= 0 else local
        yield world @ np.linalg.inv(bind)


def depth(i, parent):
    return 0 if parent[i] < 0 else 1 + depth(parent[i], parent)


def main(data, pose_file, out):
    points, faces = read_body(data)
    shape(points, data)
    rig = json.load(open(f"{data}/rigs/standard/rig.game_engine.json"))
    rig = rig.get("bones", rig)
    weights = json.load(open(f"{data}/rigs/standard/weights.game_engine.json"))["weights"]
    cubes = {}
    for g, f in faces:
        if g.startswith("joint-"):
            cubes.setdefault(g, set()).update(f)
    body = np.array([f for g, f in faces if g == "body"])
    used = np.unique(body)
    points[:, 1] -= points[used, 1].min()
    points *= 0.1
    names = [n for n in rig if rig[n]["head"].get("cube_name") in cubes]
    head = {n: points[list(cubes[rig[n]["head"]["cube_name"]])].mean(0) for n in names}

    skin = np.zeros((len(points), len(names)))
    for n, pairs in weights.items():
        if n in names:
            for i, w in pairs:
                skin[i, names.index(n)] += w
    skin = skin[used] / np.maximum(skin[used].sum(1, keepdims=True), 1e-9)
    v = points[used]
    old = np.full(len(points), -1)
    old[used] = np.arange(len(used))
    quads = old[body]
    tris = np.r_[quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]

    z = np.load(pose_file)
    jan = [n.replace("Bip01_", "") for n in z["names"]]
    J = {n: z["bind"][i, :3, 3] for i, n in enumerate(jan)}
    mean = lambda bone: (J["L_" + bone] + J["R_" + bone]) / 2

    # The trunk is stretched between hip, shoulder, neck and head.
    from_y = [0, head["thigh_l"][1], head["upperarm_l"][1], head["neck_01"][1], head["head"][1]]
    to_y = [0, mean("Thigh")[1], mean("UpperArm")[1], J["Neck"][1], J["Head"][1]]
    wide = J["L_UpperArm"][0] / head["upperarm_l"][0]
    deep = np.mean([mean("UpperArm")[2] - head["upperarm_l"][2], mean("Thigh")[2] - head["thigh_l"][2]])
    trunk = np.c_[v[:, 0] * wide, np.interp(v[:, 1], from_y, to_y) + np.maximum(0, v[:, 1] - from_y[-1]), v[:, 2] + deep]

    fitted, bone_of = np.zeros_like(v), np.zeros((len(v), len(jan)))
    for i, n in enumerate(names):
        w = skin[:, i]
        on = w > 0
        if not on.any():
            continue
        part, _, side = n.rpartition("_")
        S, base = side.upper(), part.rstrip("0123456789_")
        moved = trunk[on]
        if n in TRUNK:
            to_bone = TRUNK[n]
        elif base == "clavicle":
            to_bone = S + "_Clavicle"
        elif part in ("foot", "ball"):
            to_bone = S + "_Foot"
            moved = v[on] - head[f"foot_{side}"] + J[S + "_Foot"]
        elif side in ("l", "r") and (part in LIMBS or base in HAND):
            bone = part if part in LIMBS else "lowerarm"
            to, a, b = LIMBS[bone]
            to_bone = f"{S}_{a if part in LIMBS else 'Hand'}"
            start, along = head[f"{bone}_{side}"], head[f"{to}_{side}"] - head[f"{bone}_{side}"]
            goal = J[f"{S}_{b}"] - J[f"{S}_{a}"]
            size, long = np.linalg.norm(along), np.linalg.norm(goal)
            axis, q = along / size, v[on] - start
            if part in LIMBS:
                q = q + np.outer(q @ axis, axis) * (long / size - 1)
            else:
                # The hand is a smooth cone, on which a cuff stops; fingers would tear it.
                past = np.maximum(0, q @ axis - size)
                side_on = q - np.outer(q @ axis, axis)
                side_on /= np.maximum(np.linalg.norm(side_on, axis=1, keepdims=True), 1e-6)
                q = np.outer(long + past, axis) + side_on * np.interp(past, [0, 0.03, 0.08, 0.2], [0.029, 0.041, 0.043, 0.02])[:, None]
            moved = J[f"{S}_{a}"] + turn(along, goal).apply(q)
        else:
            to_bone = "Pelvis"
        fitted[on] += w[on, None] * moved
        bone_of[:, jan.index(to_bone)] += w

    frames = []
    for m in places(list(z["names"]), z["parent"], z["bind"], z["pose"]):
        at = np.einsum("vb,bij,vj->vi", bone_of, m[:, :3, :3], fitted, optimize=True) + bone_of @ m[:, :3, 3]
        frames.append(np.r_[at, z["shoes"]])
    # 1 and 2: the left and the right arm from the middle of the upper arm on, which only their own sleeves may touch.
    forearm = np.zeros(len(frames[-1]), int)
    for k, S in enumerate("LR"):
        arm = [jan.index(f"{S}_{n}") for n in ("UpperArm", "Forearm", "Hand")]
        past = np.linalg.norm(fitted - J[S + "_UpperArm"], axis=1) > 0.13
        forearm[: len(v)][(bone_of[:, arm].sum(1) > 0.5) & past] = k + 1
    np.savez(out, frames=np.array(frames, np.float32), tris=np.r_[tris, z["shoe_tris"] + len(v)], forearm=forearm, fitted=fitted, bone_of=bone_of)
    print("body", len(v), "points; at the end", frames[-1].min(0).round(3), frames[-1].max(0).round(3))


if __name__ == "__main__":
    main(*sys.argv[1:])
