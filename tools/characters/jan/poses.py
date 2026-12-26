"""Test poses on Jan's joints: how he stands in the game, and the hardest places of the new movements."""

import numpy as np
from scipy.spatial.transform import Rotation

HARD = {"crouch": ("crouch_wait", 0), "climb": ("climb", 8), "aim": ("rifle_aim", 40), "sprint": ("sprint", 12), "turn": ("run_turn_back", 44), "pick": ("pick_up", 41), "reach": ("climb", 44)}


def load(stand, aim, hard):
    """Name -> one 4x4 matrix a joint that moves the resting body."""
    z = np.load(stand, allow_pickle=True)
    names, parent, bind = [str(n) for n in z["names"]], z["parent"], z["bind"]
    away = np.linalg.inv(bind)
    out = {"rest": np.tile(np.eye(4), (len(names), 1, 1)), "stand": z["pose"] @ away, "aim_game": np.load(aim, allow_pickle=True)["pose"] @ away}
    up = lambda m, i: np.linalg.inv(m[parent[i]]) @ m[i]
    h = np.load(hard, allow_pickle=True)
    bones = [str(b) for b in h["bones"]]
    order = sorted(range(len(names)), key=lambda i: _depth(i, parent))
    for name, (clip, k) in HARD.items():
        turn, place, world = h[f"{clip}_world"][k], h[f"{clip}_places"][k], bind.copy()
        for i in order:
            if names[i] in bones:
                b = bones.index(names[i])
                world[i, :3, :3], world[i, :3, 3] = Rotation.from_quat(turn[b]).as_matrix(), place[b]
            else:
                world[i] = world[parent[i]] @ up(z["pose"] if "Finger" in names[i] else bind, i)
        yaw = np.eye(4)
        yaw[[0, 2], 3] = -world[0, [0, 2], 3]
        side = world[names.index("Bip01_L_Thigh"), :3, 3] - world[names.index("Bip01_R_Thigh"), :3, 3]
        a = np.arctan2(side[2], side[0])
        r = np.eye(4)
        r[:3, :3] = Rotation.from_euler("y", a).as_matrix()
        out[name] = r @ yaw @ world @ away
    return names, bind, out


def _depth(i, parent):
    return 0 if parent[i] < 0 else 1 + _depth(parent[i], parent)


def bend(points, weights, m):
    return np.einsum("vb,bij,vj->vi", weights, m[:, :3, :3], points, optimize=True) + weights @ m[:, :3, 3]
