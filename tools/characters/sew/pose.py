"""python pose.py <hero.glb> <dump of bench.mjs> <out.npz>

How the bones of Jan stand in one pose, and what stays of him under new clothes: his shoes, which the trousers touch."""

import json
import struct
import sys

import numpy as np


def bind_places(file):
    b = open(file, "rb").read()
    j = json.loads(b[20 : 20 + struct.unpack("<I", b[12:16])[0]])
    nodes = j["nodes"]
    parent = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}

    def world(i):
        n = nodes[i]
        if "matrix" in n:
            m = np.array(n["matrix"]).reshape(4, 4).T
        else:
            x, y, z, w = n.get("rotation", [0, 0, 0, 1])
            r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
            m = np.eye(4)
            m[:3, :3] = np.array(r) * np.array(n.get("scale", [1, 1, 1]))
            m[:3, 3] = n.get("translation", [0, 0, 0])
        return world(parent[i]) @ m if i in parent else m

    joints = j["skins"][0]["joints"]
    at = {i: k for k, i in enumerate(joints)}
    return [nodes[i]["name"] for i in joints], np.array([at.get(parent.get(i), -1) for i in joints]), np.array([world(i) for i in joints])


def read(dump):
    """Every mesh of the dump in the place where the game draws it."""
    out = {}
    for m in json.load(open(dump)):
        square = lambda k: np.array(m[k]).reshape(-1, 4, 4).transpose(0, 2, 1)
        pos = np.array(m["pos"]).reshape(-1, 3)
        bones, si, sw = square("bm"), np.array(m["si"]).astype(int).reshape(-1, 4), np.array(m["sw"]).reshape(-1, 4)
        sw = sw / np.maximum(sw.sum(1, keepdims=True), 1e-9)
        to = square("world")[0] @ square("binv")[0]
        s = np.einsum("ij,vjk,kl->vil", to, (bones[si] * sw[..., None, None]).sum(1), square("bind")[0])
        at = np.einsum("vij,vj->vi", s[:, :3, :3], pos) + s[:, :3, 3]
        kind = np.array(m["bd"]).reshape(-1, 4)[:, 3].round().astype(int) if m["bd"] else None
        out[m["n"]] = dict(at=at, tris=np.array(m["ix"]).reshape(-1, 3), kind=kind, bones=bones, inv=square("inv"), si=si, sw=sw)
    return out


def finer(x, t):
    """Four triangles for one, so that a point of cloth always finds a near one."""
    m, n, k = x[t], len(x), np.arange(len(t))
    a, b, c = n + k, n + len(t) + k, n + 2 * len(t) + k
    x = np.r_[x, (m[:, 0] + m[:, 1]) / 2, (m[:, 1] + m[:, 2]) / 2, (m[:, 2] + m[:, 0]) / 2]
    return x, np.r_[np.c_[t[:, 0], a, c], np.c_[a, t[:, 1], b], np.c_[c, b, t[:, 2]], np.c_[a, b, c]]


if __name__ == "__main__":
    glb, dump, out = sys.argv[1:]
    names, parent, bind = bind_places(glb)
    b = read(dump)["hero_body"]
    pose = np.array([b["bones"][k] @ np.linalg.inv(b["inv"][k]) for k in range(len(names))])
    # The drawn bones are thinned across; cloth is cut for the man, so only turn and place count.
    for m in (bind, pose):
        u, _, v = np.linalg.svd(m[:, :3, :3])
        m[:, :3, :3] = u @ v
    shoe = b["tris"][(b["kind"][b["tris"]] == 2).all(1)]
    used, tris = np.unique(shoe, return_inverse=True)
    x, tris = finer(b["at"][used], tris.reshape(-1, 3))
    np.savez(out, names=names, parent=parent, bind=bind, pose=pose, shoes=x, shoe_tris=tris)
    at = lambda n: pose[names.index("Bip01_" + n), :3, 3].round(3).tolist()
    print(out, {n: at(n) for n in ("Pelvis", "Neck", "L_UpperArm", "L_Hand", "R_Hand", "L_Foot")})
