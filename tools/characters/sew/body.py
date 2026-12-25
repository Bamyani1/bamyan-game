"""The body that the clothes are sewn around: a free MakeHuman body (CC0) with Jan's own joints.

python body.py <mpfb data folder> <joints.json> <shoes.npz> <out.npz>
joints.json holds {"bind": {name: [x, y, z]}, "stand": {...}} in metres. The result has the body in
STEPS + 1 poses, from the arms spread (as clothes are cut) to how he stands. The legs stand from the start.
"""

import gzip
import json
import sys

import numpy as np
from scipy.spatial.transform import Rotation

STEPS = 16
LEAN = 0.35  # part of the thin body in the mix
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


def main(data, joints_file, shoes_file, out):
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
    ground = points[used, 1].min()
    points[:, 1] -= ground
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

    jan = json.load(open(joints_file))
    J = {pose: {k: np.array(p) for k, p in jan[pose].items()} for pose in ("bind", "stand")}
    of = lambda pose, side, bone: J[pose][f"Bip01_{side}_{bone}"]
    mean = lambda pose, bone: (of(pose, "L", bone) + of(pose, "R", bone)) / 2

    # The trunk is stretched between hip, shoulder, neck and head.
    from_y = [0, head["thigh_l"][1], head["upperarm_l"][1], head["neck_01"][1], head["head"][1]]
    to_y = [0, mean("bind", "Thigh")[1], mean("bind", "UpperArm")[1], J["bind"]["Bip01_Neck"][1], J["bind"]["Bip01_Head"][1]]
    wide = of("bind", "L", "UpperArm")[0] / head["upperarm_l"][0]
    deep = np.mean([mean("bind", "UpperArm")[2] - head["upperarm_l"][2], mean("bind", "Thigh")[2] - head["thigh_l"][2]])
    trunk = np.c_[v[:, 0] * wide, np.interp(v[:, 1], from_y, to_y) + np.maximum(0, v[:, 1] - from_y[-1]), v[:, 2] + deep]

    frames = []
    for step in range(STEPS + 1):
        t = step / STEPS
        arms = t * t * (3 - 2 * t)
        at = np.zeros_like(v)
        for i, n in enumerate(names):
            w = skin[:, i]
            on = w > 0
            if not on.any():
                continue
            part, _, side = n.rpartition("_")
            t = 1.0 if part in ("thigh", "calf", "foot", "ball") else arms
            S = side.upper()
            base = part.rstrip("0123456789_")
            moved = trunk[on]
            if part in LIMBS or part in ("hand", "foot") or side in "lr" and base in ("thumb", "index", "middle", "ring", "pinky", "ball"):
                bone = part if part in LIMBS else "calf" if part in ("foot", "ball") else "lowerarm"
                to, a, b = LIMBS[bone]
                start, along = head[f"{bone}_{side}"], head[f"{to}_{side}"] - head[f"{bone}_{side}"]
                ends = [of(p, S, b) - of(p, S, a) for p in ("bind", "stand")]
                first, last = turn(along, ends[0]), turn(along, ends[1])
                r = Rotation.from_rotvec((last * first.inv()).as_rotvec() * t) * first
                # the start of a lower bone hangs on the end of the upper one, so lengths stay right between the poses
                upper = {"lowerarm": ("upperarm", "UpperArm", "Forearm"), "calf": ("thigh", "Thigh", "Calf")}.get(bone)
                if upper:
                    ub, ua, ue = upper
                    ud = head[f"{bone}_{side}"] - head[f"{ub}_{side}"]
                    ue_ = [of(p, S, ue) - of(p, S, ua) for p in ("bind", "stand")]
                    f, l = turn(ud, ue_[0]), turn(ud, ue_[1])
                    ur = Rotation.from_rotvec((l * f.inv()).as_rotvec() * t) * f
                    root = of("bind", S, ua) * (1 - t) + of("stand", S, ua) * t
                    origin = root + ur.apply(ud / np.linalg.norm(ud)) * np.linalg.norm(ue_[0])
                else:
                    origin = of("bind", S, a) * (1 - t) + of("stand", S, a) * t
                axis = along / np.linalg.norm(along)
                q = v[on] - start
                if part in LIMBS:
                    q = q + np.outer(q @ axis, axis) * (np.linalg.norm(ends[0]) / np.linalg.norm(along) - 1)
                else:
                    # The hand is a smooth cone, on which a cuff stops; fingers would tear it.
                    past = np.maximum(0, q @ axis - np.linalg.norm(along))
                    side_on = q - np.outer(q @ axis, axis)
                    side_on /= np.maximum(np.linalg.norm(side_on, axis=1, keepdims=True), 1e-6)
                    wide_at = np.interp(past, [0, 0.03, 0.08, 0.2], [0.029, 0.046, 0.05, 0.02])
                    q = np.outer(np.linalg.norm(ends[0]) + past, axis) + side_on * wide_at[:, None]
                if part in ("foot", "ball"):
                    foot = of("bind", S, "Foot") * (1 - t) + of("stand", S, "Foot") * t
                    moved = v[on] - head[f"foot_{side}"] + foot
                else:
                    moved = origin + r.apply(q)
            at[on] += w[on, None] * moved
        frames.append(at)
    shoes = np.load(shoes_file)
    lower = [i for i, n in enumerate(names) if n.startswith(("lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky"))]
    forearm = np.r_[skin[:, lower].sum(1) > 0.5, np.zeros(len(shoes["x"]), bool)]
    tris = np.r_[tris, shoes["tris"] + len(v)]
    frames = [np.r_[at, shoes["x"]] for at in frames]
    np.savez(out, frames=np.array(frames, np.float32), tris=tris, forearm=forearm)
    last = frames[-1]
    print("body", len(v), "points; stands", last.min(0).round(3), last.max(0).round(3))


main(*sys.argv[1:])
