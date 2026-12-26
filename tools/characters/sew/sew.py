"""python sew.py <garment> <body.npz> <pose.npz> <out folder> [finished garments below ...] [over:<garment on top>]

Cuts, sews and drapes one garment. With over: a finished garment settles under the one on top, from where it lay.
SPACING is the distance of the points in mm (6)."""

import os
import sys

import cloth
import numpy as np
import patterns
from scipy.ndimage import gaussian_filter, maximum_filter
from scipy.spatial import cKDTree

SEWING, FALLING, MOVING, RESTING, SETTLING = 40, 25, 45, 40, 60


def face_outwards(c, skin, normal):
    n = c.normals(c.x)
    piece = c.piece[c.corners[:, 0]]
    for k in range(len(c.names)):
        on = np.unique(c.tris[piece == k])
        if (n[on] * normal[cKDTree(skin).query(c.x[on])[1]]).sum() < 0:
            c.tris[piece == k] = c.tris[piece == k][:, ::-1]
            c.corners[piece == k] = c.corners[piece == k][:, ::-1]


def trunk(u):
    """A garment without its sleeves, at rest: an arm before the chest would catch the scarf."""
    arm = np.array([n.startswith(("sleeve", "cuff")) for n in u["names"]])[u["piece"][u["corners"][:, 0]]]
    of, tris = np.unique(u["tris"][~arm], return_inverse=True)
    return dict(film=np.repeat(u["film"][-1:, of], 2, 0), tris=tris.reshape(-1, 3))


def hips(trousers, body, low=0.44, high=1.12, rows=70, cols=96):
    """A smooth form round hips and trousers. Shirt and waistcoat fall over it: they would catch in the gathers of the waist."""
    x = np.r_[trousers[trousers[:, 1] < 0.92], body[np.abs(body[:, 0]) < 0.25]]
    x = x[(x[:, 1] > low - 0.03) & (x[:, 1] < high + 0.03)]
    row = np.round((x[:, 1] - low) / (high - low) * (rows - 1)).astype(int)
    col = np.floor((np.arctan2(x[:, 0], x[:, 2]) / (2 * np.pi) + 0.5) * cols).astype(int) % cols
    wide = np.zeros((rows, cols))
    ok = (row >= 0) & (row < rows)
    np.maximum.at(wide, (row[ok], col[ok]), np.hypot(x[ok, 0], x[ok, 2]))
    wide = maximum_filter(wide, 3, mode=("nearest", "wrap"))
    wide = gaussian_filter(wide, (4, 3), mode=("nearest", "wrap"))
    a = ((np.arange(cols) + 0.5) / cols - 0.5) * 2 * np.pi
    y = np.repeat(np.linspace(low, high, rows)[:, None], cols, 1)
    r, c = np.meshgrid(np.arange(rows - 1), np.arange(cols), indexing="ij")
    p, q = (r * cols + c).ravel(), (r * cols + (c + 1) % cols).ravel()
    return np.stack([np.sin(a) * wide, y, np.cos(a) * wide], 2).reshape(-1, 3), np.r_[np.c_[p, q, q + cols], np.c_[p, q + cols, p + cols]]


def main(name, body_file, pose_file, out, *others):
    h = float(os.environ.get("SPACING", 6)) / 1000
    p = np.load(pose_file)
    joints = {pose: dict(zip(p["names"], p[pose][:, :3, 3])) for pose in ("bind", "pose")}
    g = getattr(patterns, name)(h, joints)
    c = g.build()
    z = np.load(body_file)
    poses, last = z["frames"], len(z["frames"]) - 1
    if name != "scarf":
        face_outwards(c, poses[0], cloth.normals(poses[0], z["tris"]))
    lid = [o[5:] for o in others if o.startswith("over:")]
    below = [np.load(f"{out}/{o}.npz") for o in others if not o.startswith("over:")]
    if name in ("shirt", "vest"):
        body = poses[-1][z["forearm"] == 0]
        for i, u in enumerate(below):
            form, t = hips(u["film"][-1], body)
            below[i] = dict(film=np.repeat(form[None].astype(np.float32), len(u["film"]), 0), tris=t)
    under, start = cloth.Under(), SEWING + FALLING
    if name == "scarf":  # laid on when everything else hangs
        poses, last = np.repeat(poses[-1:], 2, 0), 1
        below = [trunk(u) for u in below]
    if name == "scarf":  # its ends begin just before what he wears
        front = np.concatenate([u["film"][-1] for u in below])
        at = np.abs(front[:, 0]) < 0.16
        d, i = cKDTree(front[at][:, :2]).query(c.x[:, :2], k=24)
        z_front = np.where(d < 0.05, front[at][i, 2], -1).max(1)
        end = c.x[:, 1] < c.x[:, 1].max() - 0.20
        c.x[end, 2] = np.maximum(c.x[end, 2], z_front[end] + 0.012)
    sleeve = np.array([1 + "LR".index(p[-1]) if p.startswith(("sleeve", "cuff")) else 0 for p in c.names])[c.of]
    if lid:
        before, top = np.load(f"{out}/{name}.npz"), np.load(f"{out}/{lid[0]}.npz")
        under.add(poses[-1:], z["tris"], z["forearm"])
        for u in below:
            under.add(u["film"][-1:], u["tris"])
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
            under.add(u["film"], u["tris"], soft=25 if name == "scarf" else 0)
            frames, tris = under.parts[-1]
            under.parts[-1] = np.r_[np.repeat(frames[:1], start, 0), frames], tris
        hold = patterns.HOLD.get(name)
        film = cloth.drape(c, under, SEWING, total, hold and hold(c, g), sleeve=sleeve, blow=(1.5, SEWING, total - 30), log=name)[start:]
    np.savez(f"{out}/{name}.npz", film=film, tris=c.tris, corners=c.corners, flat=c.flat, weld=c.weld, piece=c.piece, names=c.names, rim=c.rim)


main(*sys.argv[1:])
