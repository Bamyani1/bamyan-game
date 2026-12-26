"""Jan's body: a free MakeHuman man (CC0) put on the joints the game's movements use.

python base.py <mpfb data folder> <pose_stand.npz> <out.npz> [face.npz]
Metres, y up, he faces +z.
"""

import gzip
import json
import sys

import numpy as np

SIZE = 0.105  # MakeHuman counts in decimetres; her man is 1.66 m
EYES = np.array([0, 1.637, 0.080])  # between the eyes; 1 cm above the old head, for a longer neck
MACRO = {"asian": 0.72, "caucasian": 0.28}
LEAN, STRONG = 0.25, 0.20
SHAPE = {"stomach/stomach-tone-incr": 0.4}
TRUNK = {"pelvis": "Pelvis", "spine_01": "Spine", "spine_02": "Spine1", "spine_03": "Spine2", "neck_01": "Neck", "head": "Head"}
CHAINS = {"thumb": "0", "index": "1", "middle": "2", "ring": "3", "pinky": "4"}


def read_obj(path):
    points, uv, faces, group = [], [], [], None
    for line in open(path):
        s = line.split()
        if not s:
            continue
        if s[0] == "v":
            points.append([float(x) for x in s[1:4]])
        elif s[0] == "vt":
            uv.append([float(x) for x in s[1:3]])
        elif s[0] == "g":
            group = s[1]
        elif s[0] == "f":
            c = [x.split("/") for x in s[1:]]
            faces.append((group, [int(x[0]) - 1 for x in c], [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in c]))
    return np.array(points), np.array(uv), faces


def add(points, data, path, weight):
    for line in gzip.open(f"{data}/targets/{path}.target.gz", "rt"):
        if line[0] != "#" and line.strip():
            i, *d = line.split()
            points[int(i)] += weight * np.array([float(x) for x in d])


def shape(points, data):
    for race, k in MACRO.items():
        add(points, data, f"macrodetails/{race}-male-young", k)
    for build, a in (("averageweight", 1 - LEAN), ("minweight", LEAN)):
        for muscle, b in (("averagemuscle", 1 - STRONG), ("maxmuscle", STRONG)):
            add(points, data, f"macrodetails/universal-male-young-{muscle}-{build}", a * b)
            add(points, data, f"macrodetails/proportions/male-young-{muscle}-{build}-idealproportions", a * b * 0.6)
    for path, k in SHAPE.items():
        add(points, data, path, k)


def joints(path):
    """Names, parents and rest places of the game's joints, as poses.py reads them."""
    z = np.load(path, allow_pickle=True)
    return [str(n) for n in z["names"]], z["parent"], z["bind"]


def frame(along, across):
    x = along / np.linalg.norm(along)
    z = across - x * (across @ x)
    z /= np.linalg.norm(z)
    return np.array([x, np.cross(z, x), z]).T


def main(data, hero, out, face=None):
    points, uv, faces = read_obj(f"{data}/3dobjs/base.obj")
    shape(points, data)
    if face:
        points += np.load(face)["move"]
    rig = json.load(open(f"{data}/rigs/standard/rig.game_engine.json"))
    rig = rig.get("bones", rig)
    weights = json.load(open(f"{data}/rigs/standard/weights.game_engine.json"))["weights"]
    cubes = {}
    for g, f, _ in faces:
        if g.startswith("joint-"):
            cubes.setdefault(g, set()).update(f)
    body = np.unique([i for g, f, _ in faces if g == "body" for i in f])
    points[:, 1] -= points[body, 1].min()
    points *= SIZE
    names = [n for n in rig if n != "Root"]
    at = lambda e: points[list(cubes[e["cube_name"]])].mean(0)
    head = {n: at(rig[n]["head"]) for n in names}
    tail = {n: at(rig[n]["tail"]) for n in names if rig[n]["tail"].get("cube_name") in cubes}
    skin = np.zeros((len(points), len(names)))
    for n, pairs in weights.items():
        if n in names:
            for i, w in pairs:
                skin[i, names.index(n)] += w
    skin /= np.maximum(skin.sum(1, keepdims=True), 1e-9)

    jan, parent, bind = joints(hero)
    J = {n.replace("Bip01_", ""): bind[i, :3, 3] for i, n in enumerate(jan)}
    mean = lambda b: (J["L_" + b] + J["R_" + b]) / 2
    print("man", points[body, 1].max().round(3), "m tall; hips", head["thigh_l"].round(3), "shoulder", head["upperarm_l"].round(3), "neck", head["neck_01"].round(3), "head", head["head"].round(3))

    from_y = [0, head["thigh_l"][1], head["upperarm_l"][1], head["neck_01"][1], head["head"][1]]
    to_y = [0, mean("Thigh")[1], mean("UpperArm")[1], J["Neck"][1], J["Head"][1]]
    eyes = points[list(cubes["joint-l-eye"] | cubes["joint-r-eye"])].mean(0)
    skull = points - eyes + EYES
    to_y[-1] = head["head"][1] - eyes[1] + EYES[1]
    from_z = [from_y[1], from_y[2], from_y[4]]
    deep = np.interp(points[:, 1], from_z, [mean("Thigh")[2] - head["thigh_l"][2], mean("UpperArm")[2] - head["upperarm_l"][2], EYES[2] - eyes[2]])
    wide = np.interp(points[:, 1], [from_y[1], from_y[2]], [J["L_Thigh"][0] / head["thigh_l"][0], J["L_UpperArm"][0] / head["upperarm_l"][0]])
    wide = np.clip(wide, 0.95, 1.12)
    trunk = np.c_[points[:, 0] * wide, np.interp(points[:, 1], from_y, to_y) + np.maximum(0, points[:, 1] - from_y[-1]), points[:, 2] + deep]

    def part(n):
        """Joint of the game, and where its share of the body goes."""
        base, _, side = n.rpartition("_")
        S, q = side.upper(), points
        if n == "head":
            return "Head", skull
        if n in TRUNK:
            return TRUNK[n], trunk
        if base == "clavicle":
            return f"{S}_Clavicle", trunk
        if base in ("foot", "ball"):
            return f"{S}_{'Foot' if base == 'foot' else 'Toe0'}", q - head[f"foot_{side}"] + J[f"{S}_Foot"]
        limb = {"upperarm": ("lowerarm", "UpperArm", "Forearm"), "lowerarm": ("hand", "Forearm", "Hand"), "thigh": ("calf", "Thigh", "Calf"), "calf": ("foot", "Calf", "Foot")}.get(base)
        if limb:
            to, a, b = limb
            old, new = head[f"{to}_{side}"] - head[n], J[f"{S}_{b}"] - J[f"{S}_{a}"]
            across = np.array([0, 0, 1.0]) if base != "lowerarm" else None
            if across is None:
                A, B = frame(old, head[f"index_01_{side}"] - head[f"pinky_01_{side}"]), frame(new, J[f"{S}_Finger1"] - J[f"{S}_Finger4"])
            else:
                A, B = frame(old, across), frame(new, across)
            s = np.array([np.linalg.norm(new) / np.linalg.norm(old), 1, 1])
            return f"{S}_{a}", (((q - head[n]) @ A) * s) @ B.T + J[f"{S}_{a}"]
        A = frame(head[f"middle_01_{side}"] - head[f"hand_{side}"], head[f"index_01_{side}"] - head[f"pinky_01_{side}"])
        B = frame(J[f"{S}_Finger2"] - J[f"{S}_Hand"], J[f"{S}_Finger1"] - J[f"{S}_Finger4"])
        if base == "hand":
            s = np.linalg.norm(J[f"{S}_Finger2"] - J[f"{S}_Hand"]) / np.linalg.norm(head[f"middle_01_{side}"] - head[f"hand_{side}"])
            return f"{S}_Hand", (((q - head[n]) @ A) * [s, 1, 1]) @ B.T + J[f"{S}_Hand"]
        kind, k = base.split("_")
        k, f = int(k), CHAINS[kind]
        link = lambda i: f"{S}_Finger{f}" + ("" if i == 1 else str(i - 1))
        if k < 3:
            old, new = head[f"{kind}_0{k + 1}_{side}"] - head[n], J[link(k + 1)] - J[link(k)]
            s = np.linalg.norm(new) / np.linalg.norm(old)
        else:
            old, new = tail[n] - head[n], J[link(3)] - J[link(2)]
            s = np.linalg.norm(new) / np.linalg.norm(head[n] - head[f"{kind}_02_{side}"])
        P, Q = frame(old, A[:, 2] + 0.3 * A[:, 1]), frame(new, B[:, 2] + 0.3 * B[:, 1])
        return link(k), (((q - head[n]) @ P) * [s, 1, 1]) @ Q.T + J[link(k)]

    fitted, bones = np.zeros_like(points), np.zeros((len(points), len(jan)))
    for i, n in enumerate(names):
        on = skin[:, i] > 0
        if on.any():
            to, moved = part(n)
            fitted[on] += skin[on, i, None] * moved[on]
            bones[:, jan.index("Bip01_" + to)] += skin[:, i]
    fitted[skin.sum(1) == 0] = points[skin.sum(1) == 0]
    print("on the joints:", fitted[body].min(0).round(3), fitted[body].max(0).round(3), "head", (fitted[body, 1].max() - J["Head"][1]).round(3))
    group = sorted({g for g, _, _ in faces})
    quads = np.array([f if len(f) == 4 else f + [f[-1]] for _, f, _ in faces])
    np.savez_compressed(out, points=fitted, raw=points, weights=bones.astype("f4"), quads=quads, quad_uv=np.array([t if len(t) == 4 else t + [t[-1]] for _, _, t in faces]), uv=uv, group=np.array([group.index(g) for g, _, _ in faces]), groups=group, names=jan, parent=parent, bind=bind)


if __name__ == "__main__":
    main(*sys.argv[1:])
