"""python link.py <bare.json> <part file> <out.json>: makes one connected part of all the trousers, near or far.

The game tells trousers from a shirt by the bones of each connected part (prepare() in src/actors/look/build.ts): more than 75 % thigh, calf and
foot. Trousers sewn from four pieces with a real seat fall below that. Triangles without a size join the pieces, and a few points on the shin
that nobody sees raise the share. In the same way a cuff, which goes along with the hand, is joined to its sleeve, or the game takes it for skin.
"""
import json
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

NEED = 0.775


def key(part):
    return [tuple(v) for v in np.round(np.c_[np.reshape(part["pos"], (-1, 3)), np.reshape(part["uv"], (-1, 2))], 6)]


def connected(ix, n):
    e = np.r_[ix[:, :2], ix[:, 1:]]
    return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)[1]


bare, src = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
for near, part in zip(bare["parts"], src["parts"]):
    if "legs" not in near:
        continue
    names = key(near)
    pieces = lambda on, ix, n: np.array([on[of[on] == c][0] for of in [connected(ix, n)] for c in np.unique(of[on])])
    mine = {names[i] for i in near["sleeves"]}
    on = np.array([i for i, k in enumerate(key(part)) if k in mine])
    ix = np.reshape(part["ix"], (-1, 3))
    first = pieces(on, ix, len(part["pos"]) // 3)
    part["ix"] = [int(v) for v in np.r_[ix, np.array([[a, b, a] for a, b in zip(first[:-1], first[1:])]).reshape(-1, 3)].ravel()]
    mine = {names[i] for i in near["legs"]}
    on = np.array([i for i, k in enumerate(key(part)) if k in mine])
    n, ix = len(part["pos"]) // 3, np.reshape(part["ix"], (-1, 3))
    si, sw = np.reshape(part["si"], (-1, 4)), np.reshape(part["sw"], (-1, 4)).astype(float)
    share = (np.isin(si, near["leg_bones"]) * sw).sum(1) / sw.sum(1)
    first = pieces(on, ix, n)
    was, total = share[on].mean(), share[on].sum()
    more = max(0, int(np.ceil((NEED * len(on) - total) / (1 - NEED) / 3))) * 3
    shin = on[np.argmax(share[on])]
    for k, w in (("pos", 3), ("nor", 3), ("uv", 2), ("si", 4), ("sw", 4)):
        part[k] = list(part[k]) + list(part[k][shin * w : shin * w + w]) * more
    extra = np.arange(n, n + more).reshape(-1, 3)
    chain = [[a, b, a] for a, b in zip(first[:-1], first[1:])] + [[shin, first[0], shin]] + [[t[0], shin, t[0]] for t in extra]
    part["ix"] = [int(v) for v in np.r_[ix, extra, np.array(chain)].ravel()]
    print(f"trousers {len(first)} pieces joined, share of the legs {was:.3f}, now {(total + more) / (len(on) + more):.3f} with {more} points")
json.dump(src, open(sys.argv[3], "w"))
