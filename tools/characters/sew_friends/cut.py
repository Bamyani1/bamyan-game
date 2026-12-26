"""A shirt or a jumper as flat patterns, like shirt() in ../sew/patterns.py, with every length open.

Used by kaka.py and latif.py. `rib` instead of a slit: the hem is drawn together by a knitted band."""

import numpy as np
from cloth import Garment
from patterns import round_arm, round_body

SLEEVE = dict(long=0.475, wide=0.24, end=0.120, cuff=0.094, band=0.055, gather=0.27, reach=0.465, cap=0)


def top(h, joints, s, body, stiff):
    g, v = Garment(h), {**SLEEVE, **s["sleeve"]}
    rib, slit = s.get("rib", 0), s.get("slit", 0)
    low, hem = s["low"], s["hem"] + rib
    L = s["top"] - hem
    tip, arm = (s["shoulder"][0], L - s["shoulder"][1]), (s["chest"], L - s["deep"])
    n_arm, n_neck = round(0.245 / h), 2 * round(0.105 / h)
    n_side, n_top = g.count((low - (0.02 if slit else 0), slit), arm), g.count((s["neck"], L), tip)
    m = lambda p: (-p[0], p[1])
    for name, front, drop in (("front", 1, s.get("drop", 0.075)), ("back", -1, 0.015)):
        low = s["low"] - front * s.get("ahead", 0)  # how far the side seam runs to the front on its way down
        corner, n_hem = (low - (0.02 if slit else 0), slit), 2 * round(low / h)
        sides = [
            ("hem", (-low, 0), (low, 0), -s.get("tail", 0) / (2 * low), n_hem),
            *([("slitL", (low, 0), corner, 0, None)] if slit else []),
            ("sideL", corner, arm, 0, n_side),
            ("armL", arm, tip, 0.10, n_arm),
            ("topL", tip, (s["neck"], L), 0, n_top),
            ("neck", (s["neck"], L), (-s["neck"], L), drop / (2 * s["neck"]), n_neck),
            ("topR", (-s["neck"], L), m(tip), 0, n_top),
            ("armR", m(tip), m(arm), 0.10, n_arm),
            ("sideR", m(arm), m(corner), 0, n_side),
            *([("slitR", m(corner), (-low, 0), 0, None)] if slit else []),
        ]
        g.piece(name, sides, round_body(front, hem, L, low, s["chest"], 0.235, 0.012, 0.82, 0.018 if slit else 0.0), body, back=front < 0)
    for side in ("topL", "topR", "sideL", "sideR"):
        g.seam("front", side, "back", side)

    long, wide, end, cuff, n_cuff = v["long"], v["wide"], v["end"], v["cuff"], round(v["gather"] / h)
    for S in "LR":
        cap = v["cap"]  # a sleeve that is higher in the middle hangs down by itself, with less cloth in the armpit
        inner = g.count((wide, cap), (end, long))
        around = lambda a, b, **k: round_arm(joints, S, a, b, long, end=v["reach"], **k)
        sleeve = [
            ("top1", (wide, cap), (0, 0), 0, n_arm),
            ("top2", (0, 0), (-wide, cap), 0, n_arm),
            ("in1", (-wide, cap), (-end, long), 0, inner),
            ("end", (-end, long), (end, long), 0, n_cuff),
            ("in2", (end, long), (wide, cap), 0, inner),
        ]
        b = v["band"]
        band = [("top", (-cuff, 0), (cuff, 0), 0, n_cuff), ("r", (cuff, 0), (cuff, b), 0, None), ("b", (cuff, b), (-cuff, b), 0, None), ("l", (-cuff, b), (-cuff, 0), 0, None)]
        g.piece("sleeve" + S, sleeve, around(wide, end), body)
        g.piece("cuff" + S, band, around(cuff, cuff, y0=long + 0.005), stiff)
        g.seam("sleeve" + S, "in1", "sleeve" + S, "in2", True)
        g.seam("sleeve" + S, "end", "cuff" + S, "top")
        g.seam("cuff" + S, "r", "cuff" + S, "l", True)
    for a, b, c, turn in (("front", "L", "top1", False), ("back", "L", "top2", True), ("back", "R", "top1", True), ("front", "R", "top2", False)):
        g.seam(a, "arm" + b, "sleeve" + b, c, turn)

    half, tall = s["collar"]

    def ring(p):
        a, r = (p[:, 0] / half + 1) * np.pi, half / np.pi * 1.27
        return np.c_[-np.sin(a) * r, s["top"] - 0.03 + p[:, 1] - 0.03 * np.cos(a), np.cos(a) * r * 1.05]

    g.piece("collar", [("b", (-half, 0), (half, 0), 0, 2 * n_neck), ("r", (half, 0), (half, tall), 0, None), ("t", (half, tall), (-half, tall), 0, None), ("l", (-half, tall), (-half, 0), 0, None)], ring, stiff)
    g.seam("collar", "r", "collar", "l", True)
    f = g.pieces[0]["edges"]["neck"]
    middle = len(f) // 2
    g.pieces[0]["edges"].update(neck1=f[middle:], neck2=f[: middle + 1])
    g.seam("collar", "b", None, [("front", "neck1", False), ("back", "neck", True), ("front", "neck2", False)])

    if rib:
        w = s["waist"]
        for name, front, of in (("ribF", 1, "front"), ("ribB", -1, "back")):
            shape = round_body(front, s["hem"], L, w, w, 0.20, 0.02, 0.82)
            g.piece(name, [("b", (-w, 0), (w, 0), 0, None), ("l", (w, 0), (w, rib), 0, None), ("t", (w, rib), (-w, rib), 0, n_hem), ("r", (-w, rib), (-w, 0), 0, None)], shape, stiff, back=front < 0)
            g.seam(name, "t", of, "hem", True)
        g.seam("ribF", "l", "ribB", "l")
        g.seam("ribF", "r", "ribB", "r")
    return g
