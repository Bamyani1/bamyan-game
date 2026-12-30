"""Arman's test poses on her own joints: the same turns, with her shoulders."""
import os, sys
import numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jan'))
import poses
S, HARD = '/mnt/project-files/sangar/part1/sewing/scratch/pose_', '/mnt/project-files/characters/base/hard_poses/hard_poses.npz'
_all = {}

def own(path, name='stand'):
    """One matrix a joint that moves her resting body; path: her body.npz."""
    if not _all: _all['p'] = poses.load(S + 'stand.npz', S + 'aim.npz', HARD)
    names, his, moves = _all['p']; z = np.load(path, allow_pickle=True); parent, bind = z['parent'], z['bind']; world, out = moves[name] @ his, [None] * len(names)
    for i in sorted(range(len(names)), key=lambda i: poses._depth(i, parent)):
        p = parent[i]
        if p < 0: out[i] = world[i]; continue
        turn = np.linalg.inv(world[p]) @ world[i]; turn[:3, 3] = (np.linalg.inv(bind[p]) @ bind[i])[:3, 3]; out[i] = out[p] @ turn
    return np.array(out) @ np.linalg.inv(bind)
