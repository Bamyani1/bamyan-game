"""Jan's clothes as flat patterns in metres: long shirt, wide trousers, waistcoat, scarf.

y runs up a body piece and down a sleeve. `place` functions lay the flat pieces round the body before sewing.
"""

import numpy as np
from cloth import Fabric, Garment

COTTON = Fabric(0.21, 6e-6, bias=0.03, thick=0.004, worn=0.07)
LEGS = Fabric(0.24, 1e-5, bias=0.03, thick=0.004, worn=0.10)
CUFF = Fabric(0.40, 2e-3, bias=0.004, thick=0.004)
WOOL = Fabric(0.52, 3.5e-5, bias=0.02, thick=0.013, worn=0.035)
SCARF = Fabric(0.15, 2.5e-6, bias=0.08, thick=0.003, rub=0.6, worn=0.05)


def flutes(s, deep, seed, wide=0.085):
    """Uneven folds across a width s: how far each point stands out."""
    return deep * np.sin(2 * np.pi * s / wide + 1.4 * np.sin(9 * s + seed) + seed)


def round_body(front, hem, length, low, high, depth, gap, squeeze=1.0, folds=0.0):
    """A panel bent round the chest; `front` is 1 or -1. Folds: how deep the spare width is laid at the hem."""

    def place(p):
        x, y = p[:, 0], p[:, 1] + hem
        w = np.interp(p[:, 1], [0, length - 0.3, length], [low, high, high * 0.86])
        a = np.clip(x / w, -1, 1) * np.pi / 2 * 0.96
        up, down = np.clip((y - 1.34) / 0.16, 0, 1), np.clip(1 - p[:, 1] / (length - 0.25), 0, 1)
        out = flutes(x, folds, front + 2.0) * down
        r = np.c_[np.sin(a) * w * squeeze * (1 - (0.22 if folds else 0) * down), front * (np.cos(a) * (depth - 0.09 * up) + gap)]
        return np.c_[r[:, 0] + np.sin(a) * out, y, r[:, 1] + front * np.cos(a) * out]

    return place


def round_arm(joints, side, wide0, wide1, length, start=0.03, y0=0.0, end=0.465):
    """A tube round the arm. The sleeve is longer than the arm: it is pushed up to `end`, and falls into folds."""
    a, e, h = (joints["bind"][f"Bip01_{side}_{b}"] for b in ("UpperArm", "Forearm", "Hand"))
    upper, lower = np.linalg.norm(e - a), np.linalg.norm(h - e)
    d1, d2 = (e - a) / upper, (h - e) / lower

    def place(p):
        t = start + np.minimum(p[:, 1] + y0, length) * (end - start) / length + np.maximum(0, p[:, 1] + y0 - length)
        k = np.clip((t - upper) / 0.08 + 0.5, 0, 1)[:, None]
        middle = np.where((t < upper)[:, None], a + d1 * t[:, None], e + d2 * (t - upper)[:, None])
        d = d1 * (1 - k) + d2 * k
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        up = np.array([0, 1.0, 0]) - d * d[:, 1:2]
        up /= np.linalg.norm(up, axis=1, keepdims=True)
        w = np.interp(p[:, 1] + y0, [0, length], [wide0, wide1])
        turn = p[:, 0] / w * np.pi * 0.985
        return middle + (up * np.cos(turn)[:, None] + np.cross(d, up) * np.sin(turn)[:, None]) * (w / np.pi)[:, None]

    return place


SHIRT = dict(hem=0.55, top=1.485, chest=0.305, low=0.41, slit=0.30, neck=0.078, shoulder=(0.225, 0.048), deep=0.255)


def shirt(h, joints):
    s, g = SHIRT, Garment(h)
    L = s["top"] - s["hem"]
    tip, arm = (s["shoulder"][0], L - s["shoulder"][1]), (s["chest"], L - s["deep"])
    corner = (s["low"] - 0.02, s["slit"])
    n_arm, n_neck = round(0.245 / h), 2 * round(0.105 / h)
    n_side, n_top = g.count(corner, arm), g.count((s["neck"], L), tip)
    m = lambda p: (-p[0], p[1])
    for name, front, drop in (("front", 1, 0.075), ("back", -1, 0.015)):
        sides = [
            ("hem", (-s["low"], 0), (s["low"], 0), 0, None),
            ("slitL", (s["low"], 0), corner, 0, None),
            ("sideL", corner, arm, 0, n_side),
            ("armL", arm, tip, 0.10, n_arm),
            ("topL", tip, (s["neck"], L), 0, n_top),
            ("neck", (s["neck"], L), (-s["neck"], L), drop / (2 * s["neck"]), n_neck),
            ("topR", (-s["neck"], L), m(tip), 0, n_top),
            ("armR", m(tip), m(arm), 0.10, n_arm),
            ("sideR", m(arm), m(corner), 0, n_side),
            ("slitR", m(corner), (-s["low"], 0), 0, None),
        ]
        g.piece(name, sides, round_body(front, s["hem"], L, s["low"], s["chest"], 0.235, 0.012, 0.82, 0.018), COTTON, back=front < 0)
    for side in ("topL", "topR", "sideL", "sideR"):
        g.seam("front", side, "back", side)

    long, wide, end, cuff, n_cuff = 0.475, 0.24, 0.120, 0.094, round(0.27 / h)
    for S in "LR":
        inner = g.count((wide, 0), (end, long))
        g.piece(
            "sleeve" + S,
            [
                ("top1", (wide, 0), (0, 0), 0, n_arm),
                ("top2", (0, 0), (-wide, 0), 0, n_arm),
                ("in1", (-wide, 0), (-end, long), 0, inner),
                ("end", (-end, long), (end, long), 0, n_cuff),
                ("in2", (end, long), (wide, 0), 0, inner),
            ],
            round_arm(joints, S, wide, end, long),
            COTTON,
        )
        g.piece(
            "cuff" + S,
            [
                ("top", (-cuff, 0), (cuff, 0), 0, n_cuff),
                ("r", (cuff, 0), (cuff, 0.055), 0, None),
                ("b", (cuff, 0.055), (-cuff, 0.055), 0, None),
                ("l", (-cuff, 0.055), (-cuff, 0), 0, None),
            ],
            round_arm(joints, S, cuff, cuff, long, y0=long + 0.005),
            CUFF,
        )
        g.seam("sleeve" + S, "in1", "sleeve" + S, "in2", True)
        g.seam("sleeve" + S, "end", "cuff" + S, "top")
        g.knots.append((("cuff" + S, "r", -1), ("cuff" + S, "l", 0)))  # the button
        g.seam("cuff" + S, "r", "cuff" + S, "l", True)
    g.seam("front", "armL", "sleeveL", "top1")
    g.seam("back", "armL", "sleeveL", "top2", True)
    g.seam("back", "armR", "sleeveR", "top1", True)
    g.seam("front", "armR", "sleeveR", "top2")

    half = 0.21

    def ring(p):
        a, r = (p[:, 0] / half + 1) * np.pi, 0.085
        return np.c_[-np.sin(a) * r, s["top"] - 0.03 + p[:, 1] - 0.03 * np.cos(a), np.cos(a) * r * 1.05]

    g.piece(
        "collar",
        [
            ("b", (-half, 0), (half, 0), 0, 2 * n_neck),
            ("r", (half, 0), (half, 0.034), 0, None),
            ("t", (half, 0.034), (-half, 0.034), 0, None),
            ("l", (-half, 0.034), (-half, 0), 0, None),
        ],
        ring,
        CUFF,
    )
    g.seam("collar", "r", "collar", "l", True)
    # The collar begins at the middle of the front and goes round by his right side.
    f = g.pieces[0]["edges"]["neck"]
    middle = len(f) // 2
    g.pieces[0]["edges"].update(neck1=f[middle:], neck2=f[: middle + 1])
    g.seam("collar", "b", None, [("front", "neck1", False), ("back", "neck", True), ("front", "neck2", False)])
    return g


TROUSERS = dict(waist=1.0, ankle=0.078, rise=0.42, top=0.40, bottom=0.182, knee=0.270, extra=0.035)


def trousers(h, joints):
    s, g = TROUSERS, Garment(h)
    L, crotch = s["waist"] - s["ankle"] + s["extra"], s["waist"] - s["ankle"] + s["extra"] - s["rise"]
    foot = {S: joints["pose"][f"Bip01_{S}_Foot"] for S in "LR"}
    knee = {S: joints["pose"][f"Bip01_{S}_Calf"] for S in "LR"}
    for S, sx in (("L", 1), ("R", -1)):
        for name, front in (("F", 1), ("B", -1)):

            def place(p, sx=sx, front=front, S=S):
                y = s["ankle"] + p[:, 1] * (s["waist"] - s["ankle"]) / L
                top = np.clip((y - 0.62) / 0.14, 0, 1)
                w = np.interp(p[:, 1], [0, crotch * 0.5, crotch, L], [s["bottom"], s["knee"], s["top"] + 0.06, s["top"]])
                q = np.clip(p[:, 0] / w, 0, 1)
                cx = np.interp(y, [0.1, 0.48, 0.9], [abs(foot[S][0]), abs(knee[S][0]), 0.10])
                cz = np.interp(y, [0.1, 0.48, 0.9], [foot[S][2] + 0.01, knee[S][2] - 0.02, 0.0])
                a, r = (q - 0.5) * np.pi * 0.97, np.minimum(w / np.pi, cx * 0.98)
                rz = np.maximum(w / np.pi, 0.085)
                out = flutes(q * w, 0.012, 3 * front + sx, 0.075) * q * np.sin(q * np.pi)
                leg = np.c_[cx + np.sin(a) * (np.maximum(r, 0.075) * 0.9 + out), cz + front * (np.cos(a) * (rz * 0.9 + out) + 0.004)]
                hip = np.c_[np.sin(q * np.pi / 2) * 0.23, front * (np.cos(q * np.pi / 2) * 0.19 + 0.008)]
                leg[:, 0] = np.maximum(leg[:, 0], 0.006)
                at = leg * (1 - top)[:, None] + hip * top[:, None]
                return np.c_[sx * at[:, 0], y, at[:, 1]]

            m, k = (s["bottom"], 0), (s["knee"], crotch * 0.5)
            sides = [
                ("hem", (0, 0), m, 0, None),
                ("out1", m, k, 0, g.count(m, k)),
                ("out2", k, (s["top"], L), 0, g.count(k, (s["top"], L))),
                ("waist", (s["top"], L), (0, L), 0, None),
                ("rise", (0, L), (0, crotch), 0, None),
                ("in", (0, crotch), (0, 0), 0, None),
            ]
            g.piece(name + S, sides, place, LEGS, back=sx * front < 0)
        for side in ("out1", "out2", "in"):
            g.seam("F" + S, side, "B" + S, side)
    g.seam("FL", "rise", "FR", "rise")
    g.seam("BL", "rise", "BR", "rise")
    return g


VEST = dict(hem=0.85, top=1.475, chest=0.268, low=0.302, neck=0.088, shoulder=(0.176, 0.050), deep=0.31, v=0.30, gap=0.016)


def vest(h, joints):
    s, g = VEST, Garment(h)
    L = s["top"] - s["hem"]
    tip, arm, neck = (s["shoulder"][0], L - s["shoulder"][1]), (s["chest"], L - s["deep"]), (s["neck"], L)
    n_arm = round(0.31 / h)
    n_top, n_side = g.count(neck, tip), g.count((s["low"], 0), arm)
    m = lambda p: (-p[0], p[1])
    place = lambda front: round_body(front, s["hem"], L, s["low"], s["chest"], 0.262, 0.022, 0.90)
    g.piece(
        "vback",
        [
            ("hem", (-s["low"], 0), (s["low"], 0), 0, None),
            ("sideL", (s["low"], 0), arm, 0, n_side),
            ("armL", arm, tip, 0.16, n_arm),
            ("topL", tip, neck, 0, n_top),
            ("neck", neck, m(neck), 0.02 / (2 * s["neck"]), None),
            ("topR", m(neck), m(tip), 0, n_top),
            ("armR", m(tip), m(arm), 0.16, n_arm),
            ("sideR", m(arm), (-s["low"], 0), 0, n_side),
        ],
        place(-1),
        WOOL,
        back=True,
    )
    gap, cut = s["gap"], L - s["v"]
    g.piece(
        "vfrontL",
        [
            ("hem1", (gap + 0.03, 0), (s["low"], 0), 0, None),
            ("sideL", (s["low"], 0), arm, 0, n_side),
            ("armL", arm, tip, 0.16, n_arm),
            ("topL", tip, neck, 0, n_top),
            ("v", neck, (gap, cut), 0.06, None),
            ("middle", (gap, cut), (gap, 0.03), 0, None),
            ("round", (gap, 0.03), (gap + 0.03, 0), -0.2, None),
        ],
        place(1),
        WOOL,
    )
    g.piece(
        "vfrontR",
        [
            ("hem1", (-s["low"], 0), (-gap - 0.03, 0), 0, None),
            ("round", (-gap - 0.03, 0), (-gap, 0.03), -0.2, None),
            ("middle", (-gap, 0.03), (-gap, cut), 0, None),
            ("v", (-gap, cut), m(neck), 0.06, None),
            ("topR", m(neck), m(tip), 0, n_top),
            ("armR", m(tip), m(arm), 0.16, n_arm),
            ("sideR", m(arm), (-s["low"], 0), 0, n_side),
        ],
        place(1),
        WOOL,
    )
    # One button is closed, a little above the waist.
    n = len(g.pieces[1]["edges"]["middle"]) - 1
    i = round((cut - 0.215) / (cut - 0.03) * n)
    g.knots.append((("vfrontL", "middle", i), ("vfrontR", "middle", n - i)))
    for S in "LR":
        g.seam("vback", "side" + S, "vfront" + S, "side" + S)
        g.seam("vback", "top" + S, "vfront" + S, "top" + S)
    return g


WRAP = dict(length=2.0, width=0.36, plies=4, start=0.24, radius=0.076, top=0.0)


def scarf(h, joints):
    """Once round the neck and both ends in front: laid as a pleated strip along a spiral, then let go."""
    s, g = WRAP, Garment(h)
    neck = joints["pose"]["Bip01_Neck"]
    ply = s["width"] / s["plies"]

    def place(p):
        q, u = np.clip(p[:, 0], 0, s["width"] - 1e-6), p[:, 1]
        k = np.floor(q / ply).astype(int)
        z = q / ply - k
        up = np.where(k % 2 == 1, 1 - z, z) * ply  # up and down again in every pleat
        off = q / s["width"] * 0.022
        turn = 2 * np.pi * 2.0  # from the left front round the nape to the front, and once more
        loop = s["length"] - 2 * s["start"]
        t = np.clip((u - s["start"]) / loop, 0, 1)
        a = 0.35 + t * (turn - 0.7)
        r = s["radius"] + 0.036 * t + off + 0.006 * np.sin(2.3 * a + 1)
        x, zz = np.sin(a) * r, np.cos(a) * r * 1.05
        low = np.cos(a)  # 1 in front, -1 at the nape
        y = neck[1] + s["top"] - 0.05 * low + up * 0.7 - 0.03 - 0.035 * t * (low + 1) / 2 + 0.008 * np.sin(1.7 * a)
        end = np.where(u < s["start"], s["start"] - u, np.where(u > s["length"] - s["start"], u - s["length"] + s["start"], 0))
        front = 0.05 * np.clip(end / 0.12, 0, 1)
        flat = np.clip(end / 0.1, 0, 1)
        side = np.where(t < 0.5, 1, -1)
        x = x * (1 - flat) + (side * 0.038 + (up - ply / 2) * 0.8) * flat
        y = y - end - up * 0.75 * flat
        return np.c_[neck[0] + x, y, neck[2] + zz + front + off * flat]

    W, L = s["width"], s["length"]
    g.piece("scarf", [("a", (0, 0), (W, 0), 0, None), ("b", (W, 0), (W, L), 0, None), ("c", (W, L), (0, L), 0, None), ("d", (0, L), (0, 0), 0, None)], place, SCARF)
    return g


def drawn_waist(c, g):
    """The cord of the trousers keeps their upper edge round the waist."""
    line = np.unique(np.concatenate([c.line(p, "waist", g) for p in ("FL", "BL", "FR", "BR")]))
    a = np.arctan2(c.x[line, 0], c.x[line, 2])
    to = np.c_[np.sin(a) * 0.158, np.full(len(line), TROUSERS["waist"]), 0.005 + np.cos(a) * 0.118]
    return lambda frame: (line, to)


HOLD = {"trousers": drawn_waist}
COVERED = ("front", "back", "collar")
