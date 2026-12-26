"""Jan's shirt: one thin, plain, dark layer. Mostly its front shows, between the edges of the jacket."""

import numpy as np

from fall import fall, skin

HEM = 0.850


def make(suit, bodies):
    p = suit.mesh("shirt").without(("Thigh", "Calf", "Foot", "Toe"), 0.95).without(("Forearm", "Hand", "Finger"), 0.05).without(("UpperArm",), 0.75)
    p = p.cut((0, 0, HEM), (0, 0, -1)).cut((0, -0.02, 1.462), (0, -0.55, 0.85)).without(("Head",), 0.5).finer(2)
    q, n = p.points.copy(), p.normals()
    z = q[:, 2]
    H = [0.84, 0.95, 1.05, 1.20, 1.30, 1.40]
    wide, deep, mid = np.interp(z, H, [0.176, 0.170, 0.162, 0.165, 0.165, 0.10]), np.interp(z, H, [0.118, 0.112, 0.108, 0.116, 0.118, 0.08]), np.interp(z, H, [0.010, 0.010, 0.004, 0.008, 0.012, 0.014])
    dx, dy = q[:, 0], q[:, 1] - mid
    r = np.hypot(dx, dy) + 1e-9
    ux, uy = dx / r, dy / r
    want = 1 / (np.abs(ux / wide) ** 2.2 + np.abs(uy / deep) ** 2.2) ** (1 / 2.2)
    k = np.clip((1.36 - z) / 0.12, 0, 1)
    rr = np.maximum(r + 0.006, want)
    q = (q + n * 0.005) * (1 - k)[:, None] + np.c_[ux * rr, mid + uy * rr, z] * k[:, None]
    p.points = q
    p.soften(5, 0.5)
    p.rest = p.points.copy()
    a = np.arctan2(p.rest[:, 0], -(p.rest[:, 1] - 0.01))
    p.uv = [np.c_[a[f], p.rest[f, 2]] for f in p.faces]
    _, edge = p.around()
    pins = edge & (z > 1.2)
    longer = lambda m, d: 1 + np.interp(m[:, 2], [HEM, 0.88, 1.0, 1.15, 1.3], [0.0, 0.03, 0.05, 0.02, 0.0]) * np.abs(d[:, 2])
    p.points = fall(p.points, p.faces, pins, *skin(*bodies), longer, weight=0.15, bend=4e-6, stay=2, worn=0.08, seconds=1.0, thick=0.004, seed=7)
    return p.soften_weights(8)
