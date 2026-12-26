"""Jan's trousers: dark grey work trousers, gathered over the boots, flat thigh pockets, knee panels."""

import numpy as np

from fall import fall, skin
from wear import Sheet, Surface, flap, patch

WAIST, HEM = 0.985, 0.212
CROTCH = 0.735


def leg(p, suit):
    """Height along the leg and angle round it, 0 at the inside, growing over the front (left) of each leg."""
    J, side = suit.joint, np.where(p[:, 0] >= 0, 1.0, -1.0)
    z = p[:, 2]
    line = np.array([J["L_Foot"], J["L_Calf"], J["L_Thigh"]])
    cx = np.interp(z, line[:, 2], line[:, 0]) * side
    cy = np.interp(z, line[:, 2], line[:, 1])
    cy = np.where(z > J["L_Thigh"][2], line[2, 1], cy)
    a = np.arctan2(-(p[:, 1] - cy), (p[:, 0] - cx) * side)  # 0 outside, pi/2 front, pi inside
    return z, a, side, cx, cy


def make(suit, bodies):
    p = suit.mesh("trousers").without(("Forearm", "Hand", "Finger")).cut((0, 0, WAIST), (0, 0, 1)).cut((0, 0, 0.115), (0, 0, -1))
    p = p.finer(2)
    z, a, side, cx, cy = leg(p.points, suit)
    # wider than the leg: table of half widths over height, sideways and front to back
    H = [0.10, 0.20, 0.30, 0.42, 0.50, 0.60, 0.70, 0.78, 0.88, 0.99]
    wide = np.interp(z, H, [0.070, 0.080, 0.083, 0.084, 0.085, 0.090, 0.095, 0.095, 0, 0])
    deep = np.interp(z, H, [0.076, 0.086, 0.088, 0.089, 0.090, 0.096, 0.102, 0.106, 0, 0])
    q = p.points.copy()
    dx, dy = q[:, 0] - cx, q[:, 1] - cy
    r = np.hypot(dx, dy)
    ux, uy = dx / r, dy / r
    want = 1 / np.sqrt((ux / np.maximum(wide, 1e-3)) ** 2 + (uy / np.maximum(deep, 1e-3)) ** 2)
    low = np.clip((0.80 - z) / 0.12, 0, 1)
    low = low * low * (3 - 2 * low)
    rr = np.maximum(r + 0.007, want)
    q[:, 0], q[:, 1] = q[:, 0] * (1 - low) + (cx + ux * rr) * low, q[:, 1] * (1 - low) + (cy + uy * rr) * low
    n = p.normals()
    q += n * (0.007 * (1 - low))[:, None]
    # the crotch hangs lower than the body
    c = np.exp(-((q[:, 0] / 0.05) ** 2)) * np.clip((0.88 - z) / 0.08, 0, 1) * np.clip((z - 0.70) / 0.05, 0, 1)
    q[:, 2] -= c * 0.045
    inner = z < CROTCH + 0.03
    q[:, 0] = np.where(inner & (q[:, 0] * side < 0.006), 0.006 * side, q[:, 0])
    p.points = q
    p.soften(6, 0.5)
    z0 = p.points[:, 2].copy()
    p.uv = flat(p, suit, z0)
    # the elastic hem sits on top of the boot; above it the cloth is cut longer than its way, which makes the folds
    p.points[:, 2] = np.where(z0 < 0.55, 0.55 - (0.55 - z0) * (0.55 - HEM) / (0.55 - z0.min()), z0)
    hem = z0 < z0.min() + 0.012
    for k, c in enumerate((cx, cy)):
        p.points[hem, k] = c[hem] + (p.points[hem, k] - c[hem]) * (0.060, 0.068)[k] / (wide, deep)[k][hem]
    pins = hem | (z0 > WAIST - 0.04)

    def longer(m, d):
        v = np.abs(d[:, 2])
        z = m[:, 2]
        much = np.interp(z, [HEM, HEM + 0.02, 0.32, 0.42, 0.50, 0.60, 0.72, 0.80, 0.9], [1.0, 1.11, 1.08, 1.03, 1.015, 1.01, 1.01, 1.01, 1.0])
        return 1 + (much - 1) * v

    body, normal = skin(*bodies) if bodies else (np.zeros((0, 3)),) * 2
    p.points = fall(p.points, p.faces, pins, body, normal, longer, weight=0.30, bend=1.2e-5, stay=4, worn=0.06, seconds=1.5, side=np.where(z0 < CROTCH, side, 0))
    return p.soften_weights(6)


def flat(p, suit, z0):
    """Left leg in the left half of the picture, right leg in the right half; the cut runs down the inside."""
    z, a, side, *_ = leg(p.points, suit)
    out = []
    for f in p.faces:
        s = np.sign(np.sum(p.points[f, 0])) or 1.0
        t = a[f].copy()
        # angle from the inside over the front to the inside: -pi .. pi with the cut at +-pi
        if t.max() - t.min() > np.pi:
            t[t < 0] += 2 * np.pi
        u = (t + np.pi) / (2 * np.pi)
        u = np.where(u > 1.3, u - 1, u)
        u = u * 0.48 + (0.01 if s > 0 else 0.51)
        out.append(np.c_[u, (z0[f] - 0.10) / 0.90])
    return out


def finish(p):
    """Thigh pockets with pleats and flaps, knee panels, waistband, fly and back pocket flaps."""
    S, q, n = Surface(p), p.points, p.normals()
    on = lambda half: lambda t: (t + np.pi) / (2 * np.pi) * 0.48 + half
    v = lambda z: (z - 0.10) / 0.90
    pleats = lambda u, t: 0.006 * np.sin(np.pi * u) ** 0.5 * np.sin(np.pi * np.clip(t, 0, 1)) ** 0.6 - 0.0045 * sum(np.exp(-(((u - c) / 0.035) ** 2)) for c in (0.34, 0.66)) * np.clip(t * 6, 0, 1)
    out = []
    for half in (0.01, 0.51):
        u = on(half)
        line = lambda a: lambda z, a=a: u(a)
        out.append(patch("knee", S, line(0.42), line(2.75), v(0.276), v(0.515), 40, 40, 0.0014, sink=0.002))
        out.append(patch("pocket", S, line(-0.85), line(0.95), v(0.535), v(0.715), 40, 26, 0.0035, shape=pleats))
        out.append(flap("flap", S, u(-0.90), u(1.0), v(0.735), 0.058 / 0.9, thick=0.0105, corner=0.012 / 0.9))
    a = np.arctan2(q[:, 0], -q[:, 1])
    top = q[:, 2] > 0.90
    band = Sheet(p, np.c_[np.where(a < 0, a + 2 * np.pi, a), q[:, 2]], top)
    out.append(patch("band", band, lambda z: 0.03, lambda z: 2 * np.pi - 0.03, WAIST - 0.038, WAIST - 0.001, 90, 5, 0.003, sink=0.002))
    front, back = Sheet(p, q[:, [0, 2]], (n[:, 1] < 0.1) & (q[:, 2] > 0.78)), Sheet(p, q[:, [0, 2]], (n[:, 1] > -0.1) & (q[:, 2] > 0.78))
    out.append(patch("fly", front, lambda z: 0.0, lambda z: 0.036 * min(1, ((z - 0.789) / 0.035 + 0.02)) ** 0.5, 0.790, 0.840, 8, 14, 0.0018, sink=0.002))
    for sheet in (front, back):  # the seam in the middle
        out.append(patch("seam", sheet, lambda z: -0.0022, lambda z: 0.0022, 0.782, 0.840, 4, 12, 0.0014, sink=0.003))
    for s in (1, -1):
        out.append(flap("back", back, *sorted((s * 0.052, s * 0.142)), 0.868, 0.036, thick=0.004, corner=0.008))
    return dict(cotton=[p] + out)
