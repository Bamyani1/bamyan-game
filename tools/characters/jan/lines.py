"""Lines traced by hand on the approved pictures, and the rings of the mesh round eyes and mouth that belong on them.

All eye lines are of his left eye, in millimetres from the middle of the pupil, x away from the nose, y up; from the corner at the nose to the outer one.
Lip lines are pixels of the picked face (f3.png), from his right to his left.
"""

from collections import defaultdict

import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree

# the lids as they shall be: between the tired ones of the picked face and the close picture
UPPER = np.array([(-13.4, -4.4), (-12.3, -2.6), (-9.8, -0.4), (-6.8, 1.4), (-3.8, 2.3), (0, 2.7), (3.2, 2.2), (6.2, 0.9), (9.2, -1.2), (11.0, -3.0)])
LOWER = np.array([(-13.4, -4.4), (-10.2, -4.2), (-7.2, -4.3), (-4.2, -5.0), (0, -5.4), (3.7, -5.1), (7.2, -4.1), (11.0, -3.0)])
FOLD = np.array([(-14.0, -3.6), (-11.7, -1.4), (-7.7, 2.2), (-3.7, 4.1), (0.2, 4.6), (5.2, 3.9), (10.2, 1.6), (13.2, -1.0), (14.5, -2.6)])


def _mm(points, middle, flip=1):
    return (np.array(points, float) - middle) / 20 * [flip, -1]


# the same lines where the pictures have them: traced on cuttings with 20 pixels for a millimetre
SEEN = {
    "eyes": {
        "L": dict(
            up=_mm([(153, 410), (180, 350), (225, 325), (280, 298), (330, 268), (430, 255), (520, 270), (590, 310), (650, 362)], (440, 340)),
            low=_mm([(153, 410), (240, 400), (320, 412), (420, 424), (520, 418), (600, 395), (650, 362)], (440, 340)),
            fold=_mm([(150, 385), (180, 345), (230, 290), (300, 240), (410, 222), (520, 228), (620, 255), (720, 310), (780, 365)], (440, 340)),
        ),
        "R": dict(
            up=_mm([(703, 425), (668, 365), (620, 320), (540, 275), (430, 265), (320, 285), (250, 325), (205, 365)], (440, 340), -1),
            low=_mm([(703, 425), (620, 402), (540, 418), (430, 427), (320, 405), (250, 380), (205, 365)], (440, 340), -1),
            fold=_mm([(712, 410), (690, 380), (650, 325), (590, 275), (510, 235), (400, 228), (290, 240), (200, 275), (130, 320), (80, 360)], (440, 340), -1),
        ),
    }
}
_lip = lambda *q: np.array([(430 + x / 3, 980 + y / 3) for x, y in q])
LIPS = dict(
    up=_lip((230, 580), (300, 520), (380, 465), (450, 420), (520, 393), (560, 395), (610, 420), (664, 435), (710, 420), (760, 396), (800, 390), (850, 405), (920, 440), (1000, 490), (1060, 540), (1100, 580)),
    low=_lip((230, 580), (300, 605), (370, 650), (450, 690), (550, 715), (664, 722), (780, 712), (880, 690), (960, 650), (1030, 610), (1100, 580)),
    seam=_lip((230, 580), (330, 560), (420, 545), (520, 543), (600, 548), (664, 550), (740, 545), (830, 540), (920, 543), (1010, 562), (1100, 580)),
)
EDGE, CREASE, SEAM, BORDER = 2, 4, 2, 7  # rings: edge of the lids and fold above it; where the lips meet and where they end


# outlines of the pictures: view, pixels with the skin on the right hand of the way, weight, how far it is moved out (the pictures' own camera stood nearer)
OUTLINES = [
    ("f3", [(280, 850), (290, 970), (300, 1057), (306, 1080), (315, 1117), (330, 1170), (350, 1223), (377, 1270), (402, 1297), (430, 1315), (470, 1354), (515, 1390), (573, 1412), (640, 1421), (700, 1420), (757, 1405), (803, 1378), (849, 1343), (903, 1298), (943, 1253), (973, 1203), (997, 1150), (1010, 1097), (1018, 1057), (1023, 983), (1030, 890)], 1.0, 10.5),
    ("tied", [(352, 632), (345, 650), (349, 685), (357, 725), (368, 775), (381, 830), (395, 855)], 1.0, 0.0),
    ("tied", [(972, 856), (990, 845), (1004, 793), (1017, 722), (1025, 655), (1020, 635)], 1.0, 0.0),
    ("side", [(755, 853), (800, 845), (845, 800), (870, 740), (873, 680), (855, 635), (825, 612)], 1.0, 0.0),
    ("tied", [(607, 774), (596, 791), (594, 813), (601, 831), (616, 838)], 0.8, 0.0),
    ("tied", [(737, 838), (750, 831), (756, 813), (756, 791), (750, 774)], 0.8, 0.0),
    ("t34", [(564, 836), (582, 818), (591, 793), (585, 764)], 0.8, 0.0),
    ("t34", [(461, 700), (443, 764), (430, 785), (427, 796), (433, 812), (450, 829)], 0.8, 0.0),
    ("l34", [(597, 833), (610, 817), (615, 793), (610, 767)], 0.8, 0.0),
    ("l34", [(483, 720), (470, 757), (456, 780), (453, 790), (463, 813), (480, 830)], 0.8, 0.0),
    ("tied", [(412, 850), (425, 900), (440, 940), (455, 975), (471, 1002), (494, 1027), (523, 1054), (551, 1084), (580, 1104), (616, 1117), (651, 1122), (687, 1123), (730, 1119), (766, 1108), (801, 1087), (830, 1066), (858, 1045), (887, 1013), (901, 998), (916, 977), (933, 927), (944, 884)], 1.0, 7.8),
    ("t34", [(364, 470), (352, 520), (343, 570)], 1.0, 0.0),
    ("t34", [(338, 685), (335, 725), (336, 764), (346, 807), (361, 857), (375, 907), (393, 964), (416, 1014), (442, 1064), (465, 1093), (489, 1109), (521, 1117), (571, 1119), (614, 1111), (657, 1101), (700, 1082), (743, 1050), (770, 1030)], 1.0, 0.0),
    ("l34", [(370, 510), (362, 560)], 1.0, 0.0),
    ("l34", [(351, 725), (349, 760), (350, 787), (360, 840), (373, 893), (387, 940), (400, 987), (421, 1027), (446, 1066), (467, 1090), (486, 1104), (517, 1113), (563, 1118), (603, 1116), (650, 1106), (697, 1090), (743, 1067), (783, 1037)], 1.0, 0.0),
    ("side", [(311, 450), (301, 479), (291, 514), (287, 548), (290, 570)], 1.0, 0.0),
    ("side", [(314, 618), (300, 657), (279, 700), (254, 739), (239, 761), (236, 779), (243, 804), (268, 816), (289, 825)], 1.0, 0.0),
    ("side", [(290, 828), (288, 843), (280, 864), (274, 879), (280, 900), (299, 918)], 1.0, 0.0),
    ("side", [(299, 920), (287, 936), (287, 954), (297, 966), (306, 984), (314, 1004), (313, 1036), (321, 1062), (341, 1084), (371, 1094), (407, 1099), (450, 1101), (489, 1102), (500, 1118), (529, 1157), (546, 1200)], 1.0, 0.0),
]
# points of the nose (the numbers are points of the body) and their pixels
NOSE = dict(
    tied={5054: (676, 801), 302: (676, 817), 307: (676, 826), 312: (676, 833), 317: (676, 840), 343: (676, 850), 7045: (722, 797), 7044: (718, 809), 7097: (744, 804), 7127: (732, 812), 7056: (743, 820), 7081: (749, 829), 7080: (744, 837), 7055: (735, 837), 7054: (714, 834), 7119: (738, 843), 7057: (750, 839), 7099: (754, 831), 7098: (756, 815), 11672: (757, 806), 11673: (758, 820), 7101: (757, 791), 7052: (755, 778), 7078: (690, 834), 7103: (694, 843)},
    t34={5054: (463, 799), 302: (467, 813), 307: (473, 825), 312: (480, 833), 317: (486, 841), 343: (488, 850), 7044: (518, 809), 7127: (538, 812), 7056: (554, 820), 7081: (564, 830), 7080: (568, 838), 7055: (553, 838), 7054: (535, 836), 7119: (566, 844), 7057: (579, 840), 7099: (577, 829), 7098: (580, 815), 11672: (582, 804), 7101: (583, 791), 7052: (585, 778)},
)
# the finder of marks fails from the side: mark, pixel in the right half of the tied-back picture, weight
SIDE = [("iris", (391, 639), 4), (263, (462, 648), 1), (291, (385, 930), 1), (358, (365, 785), 1), (2, (292, 830), 1), (4, (242, 770), 1), (1, (248, 785), 0.5), (152, (370, 1102), 0.4), (334, (380, 545), 1), (168, (300, 610), 1), (17, (292, 955), 0.6), (0, (282, 885), 0.6)]

# his left nostril: the points of its rim, two in the middle of its ground, two outside that the way must not take
RIM, GROUND, BESIDE = (7065, 7044, 7127, 7056, 7081, 7088, 7055, 7095, 7054, 7076, 7073, 7069), (7153, 7154), (7080, 7119)


def share(p):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    return s / s[-1]


def along(line, t):
    """Points at shares t of the length of a smooth line."""
    return np.stack([PchipInterpolator(share(line), line[:, k])(t) for k in range(line.shape[1])], -1)


def halves(p):
    """A closed loop of points (x, z) as two lists from the low to the high x: the upper and the lower half."""
    a, b, n = p[:, 0].argmin(), p[:, 0].argmax(), len(p)
    f, g = [(a + i) % n for i in range((b - a) % n + 1)], [(a - i) % n for i in range((a - b) % n + 1)]
    return (f, g) if p[f, 1].mean() > p[g, 1].mean() else (g, f)


def columns(quads, inner, outer, rings):
    """Rows of points that run from the edge of an opening out over the skin: [column, ring]. inner, outer: faces on both sides of the edge."""
    near = defaultdict(set)
    for f in quads:
        for i in range(4):
            near[f[i]].add(f[(i + 1) % 4])
            near[f[(i + 1) % 4]].add(f[i])
    hole = set(np.unique(inner))
    edge = hole & set(np.unique(outer))
    first = [min(edge)]
    while True:
        way = [q for q in sorted(near[first[-1]]) if q in edge and q not in first]
        if not way:
            break
        first.append(way[0])
    rows, seen = [[v] for v in first], set(first)
    for _ in range(rings):
        new = [[q for q in near[c[-1]] if q not in seen and q not in hole] for c in rows]
        for c, v in zip(rows, new):
            c.append(v[0])
        seen |= {v[0] for v in new}
    return np.array(rows)


def twins(raw, quads):
    """The point on the other half of the body for every point: found along the faces, as the bought-in body is only nearly even."""
    d, t = cKDTree(raw).query(raw * [-1, 1, 1])
    side = {(f[k], f[(k + 1) % 4]): i for i, f in enumerate(quads) for k in range(4)}
    out, seen = np.arange(len(raw)), set()
    for a, b in list(side):
        if max(d[a], d[b]) > 1e-4 or t[t[a]] != a or t[t[b]] != b:
            continue
        todo = [(a, b, t[a], t[b])]
        while todo:
            a, b, c, e = todo.pop()
            if (a, b) not in side or (e, c) not in side or side[a, b] in seen:
                continue
            f, h = list(quads[side[a, b]]), list(quads[side[e, c]])
            seen.add(side[a, b])
            k, j = f.index(a), h.index(c)
            for s in range(4):
                out[f[(k + s) % 4]] = h[(j - s) % 4]
            todo += [(f[(s + 1) % 4], f[s], out[f[(s + 1) % 4]], out[f[s]]) for s in range(4)]
    return out


def nostril(quads):
    """Points inside his left nostril and how many steps each lies from the middle of its ground."""
    near = defaultdict(list)
    for f in quads:
        for a, b in zip(f, np.roll(f, 1)):
            near[a].append(b), near[b].append(a)
    step, ring, k = {v: 0 for v in GROUND}, list(GROUND), 0
    while ring:
        k += 1
        ring = list(dict.fromkeys(w for v in ring for w in near[v] if w not in step and w not in RIM and w not in BESIDE))
        step.update({w: k for w in ring})
    return np.array(list(step)), np.array(list(step.values()))


def lid_targets(p, cols, ball, r):
    """Where the rings 0 to 6 round his left eye belong: (point, place, weight). The lids lie on the ball, with a fold above and a soft bag below."""
    soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    q = p - ball
    flat, out = q[:, [0, 2]] * 1000, {}
    up, low = halves(flat[cols[:, EDGE]])
    for half, line in ((up, UPPER), (low, LOWER)):
        top = half is up
        t = share(flat[cols[half, EDGE]])
        e, fold = along(line, t), along(FOLD, 0.04 + 0.92 * t)
        d = np.gradient(e, axis=0)
        n = np.stack([-d[:, 1], d[:, 0]], 1) * (1 if top else -1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        mid = soft(np.minimum(t, 1 - t) / 0.16)[:, None]  # calmer in both corners
        if top:
            f = fold - e
            n = n * 0.4 + f / np.linalg.norm(f, axis=1, keepdims=True) * 0.6
            rows = [(e + n * 0.9, -1.2, 30), (e + n * 0.05, 0.25, 30), (e, 1.25, 30), (e + f * 0.5, 1.6, 30), (fold, 1.45, 25), (fold + n * (0.35 + 0.25 * mid) - [0, 0.25], 2.6, 14), (fold + n * (1.2 + 0.9 * mid), 3.7, 7)]
        else:
            rows = [(e + n * 0.9, -1.2, 30), (e - n * 0.22, 0.15, 30), (e, 1.2, 30), (e + n, 1.7, 30), (e + n * (1.2 + 1.2 * mid), 2.3, 12), (e + n * (1.6 + 2.4 * mid), 2.8, 3), (e + n * (2.2 + 3.5 * mid), 3.0, 0.5)]
        for ring, (at, gap, w) in enumerate(rows):
            g, c = np.full(len(t), gap), 1 - mid[:, 0]
            if ring >= 2:  # the corners stand off the ball
                g = g * (1 - c) + np.maximum(g, np.where(t < 0.5, 2.2 + 0.35 * (ring - 2), 1.4 + 0.3 * (ring - 2))) * c
            y = -np.sqrt(np.maximum((r * 1000 + g) ** 2 - (at**2).sum(1), 1))
            for v, x in zip(cols[half, ring], ball + np.c_[at[:, 0], y, at[:, 1]] / 1000):
                out.setdefault(int(v), []).append((x, w))
    return [(v, np.mean([x for x, _ in L], 0), L[0][1]) for v, L in out.items()]


def lip_targets(p, cols):
    """(point, pixel in the picked face) for the border of the lips and the line between them."""
    flat, out = p[:, [0, 2]] * 1000, []
    for ring, a, b in ((BORDER, LIPS["up"], LIPS["low"]), (SEAM, LIPS["seam"] + [0, 0.9], LIPS["seam"] - [0, 0.9])):
        for half, line in zip(halves(flat[cols[:, ring]]), (a, b)):
            v = cols[half, ring]
            out += list(zip(v.tolist(), along(line, share(flat[v]))))
    return out


def eye_pairs(p, cols, ball, side, lines, pupil, scale):
    """Places of the head and the pixels of a picture that belong together: both lids and the fold. scale: pixels of one millimetre."""
    s = 1 if side == "L" else -1
    flat, X, m = (p - ball)[:, [0, 2]] * 1000 * [s, 1], [], []
    for half, name in zip(halves(flat[cols[:, EDGE]]), ("up", "low")):
        t = share(flat[cols[half, EDGE]])
        for ring, line, take in ((EDGE, name, t), (CREASE, "fold", 0.04 + 0.92 * t))[: 2 if name == "up" else 1]:
            X.append(p[cols[half, ring]])
            m.append(pupil + along(lines[line], take) * [s, -1] * scale)
    return np.concatenate(X), np.concatenate(m)


# ---- his eyes for eye.py: the close picture (eyes_close_2) traced at three times its size, in pixels made so small that MM of them are a millimetre ----
MM = 5.72
_SMALL = MM / 16.2


class Close:
    """The camera of the close picture, turned and moved until both pupils lie where they are on the head: metres to pixels."""

    q, c, mid = np.array([1.5454644, -0.0107432, -0.0082414, 0.0001915, 0.0373763, 1.2568973, 9.967298]), np.array([0.0001829, -0.0964901, 1.6023873]), np.array([1360.0, 765.0])
    turn, move = np.array([[1.015114, -0.004414], [0.004414, 1.015114]]), np.array([-11.013, -3.172])

    def __call__(self, x):
        from scipy.spatial.transform import Rotation

        y = (np.asarray(x) - self.c) @ Rotation.from_rotvec(self.q[:3]).as_matrix().T + self.q[3:6]
        return ((y[..., :2] / y[..., 2:] * np.exp(self.q[6]) + self.mid) @ self.turn.T + self.move) * _SMALL


def _close(x, y, *points):
    return [((x + a / 3) * _SMALL, (y + b / 3) * _SMALL) for a, b in points]


# from the outer corner to the inner one. up: edge of the upper lid, low: front edge of the lower lid, wet: where the white meets the lower lid, fold: the fold of the upper lid, pupil: middle of the iris
SEE = dict(
    R=dict(
        up=_close(519, 672, (300, 572), (345, 540), (395, 500), (445, 460), (500, 418), (560, 378), (625, 343), (700, 318), (780, 305), (860, 300), (930, 300), (1000, 303), (1080, 315), (1150, 336), (1210, 364), (1270, 402), (1330, 442), (1390, 485), (1450, 522), (1510, 560), (1562, 605), (1598, 652), (1612, 692)),
        low=_close(519, 672, (300, 572), (325, 625), (395, 675), (470, 716), (560, 747), (650, 766), (760, 775), (850, 775), (940, 765), (1030, 746), (1120, 725), (1210, 704), (1300, 690), (1400, 683), (1500, 683), (1612, 692)),
        wet=_close(519, 672, (325, 575), (380, 607), (440, 640), (510, 673), (590, 702), (680, 721), (770, 731), (860, 734), (950, 729), (1040, 715), (1130, 697), (1210, 681), (1290, 670), (1390, 668), (1480, 671), (1570, 672), (1604, 684)),
        fold=_close(519, 672, (95, 452), (180, 400), (260, 360), (340, 325), (440, 292), (540, 265), (640, 245), (760, 228), (880, 221), (1000, 224), (1110, 235), (1200, 255), (1280, 290), (1350, 340), (1420, 402), (1482, 462), (1540, 530), (1588, 598), (1615, 650)),
        pupil=_close(519, 672, (910, 445))[0],
    ),
    L=dict(
        up=_close(1597, 667, (1495, 570), (1455, 535), (1410, 500), (1365, 465), (1310, 425), (1250, 388), (1190, 355), (1120, 325), (1040, 305), (960, 297), (880, 295), (800, 299), (720, 313), (650, 333), (590, 362), (535, 398), (485, 438), (435, 477), (385, 508), (335, 535), (285, 566), (235, 608), (200, 648), (180, 682)),
        low=_close(1597, 667, (1495, 570), (1475, 622), (1410, 667), (1335, 702), (1240, 736), (1140, 755), (1040, 765), (940, 763), (840, 753), (740, 736), (640, 719), (540, 703), (440, 692), (340, 684), (250, 680), (180, 682)),
        wet=_close(1597, 667, (1472, 573), (1430, 592), (1370, 626), (1300, 659), (1230, 684), (1150, 704), (1060, 719), (960, 725), (870, 721), (780, 711), (690, 695), (600, 679), (520, 666), (430, 662), (340, 664), (250, 664), (190, 674)),
        fold=_close(1597, 667, (1700, 428), (1630, 385), (1550, 341), (1470, 300), (1380, 263), (1250, 233), (1100, 213), (930, 204), (800, 207), (680, 222), (590, 249), (500, 295), (420, 356), (350, 426), (285, 502), (228, 575), (180, 640)),
        pupil=_close(1597, 667, (897, 435))[0],
    ),
)
