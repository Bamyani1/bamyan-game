"""Gives Laila's clothes their cloth: dye.py <body.npz> <dress.pkl> <out> --model <facing.py's> --pictures <approved> --scans <Poly Haven, CC0> [--only trousers,jacket,boots,cloth]

Wear, dirt and folds come from the approved pictures, threads from scans of real cloth, seams are drawn where the pieces have them.
The marks were read with the outline of the model laid over each picture: (x, y) on the model, then the same place in the picture, both as shown at `zoom` from the corner `at`."""
import argparse, os, pickle, sys
import bpy  # noqa: F401
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'jan')]
import cv2
import numpy as np
import cloth as C, facing, folds, jacket as J, pose, trousers as T, wear
from fall import soft_noise
from skin import linear, smooth, soft, spread, srgb

# picture: file, metres a pixel, column of the middle, row of the ground, (which way is right)
SHOT = {'b6': ('B6.jpg', .0012756, 416, 1460, 1), 'up': ('upper_front_t4.png', .000857, 512, 880 + .888 / .000857, 1), 'left': ('body_left_braid_t4.png', .0018045, 524, 1012, 1), 'back': ('body_back_braid_t4.png', .001952, 523, 977, -1)}
TROUSERS = {
    'front': ('b6', (200, 700), 2.2, [(476, 90, 490, 90), (476, 250, 490, 250), (478, 460, 497, 395), (330, 90, 335, 90), (620, 90, 640, 90), (153, 220, 155, 220), (150, 330, 148, 330), (147, 455, 140, 455), (797, 220, 835, 220), (801, 330, 828, 330), (805, 455, 842, 455), (183, 480, 207, 470), (182, 760, 215, 745), (157, 760, 165, 745), (135, 640, 138, 640), (767, 480, 780, 470), (769, 760, 755, 745), (797, 760, 828, 730), (818, 640, 855, 640),
        (463, 560, 470, 560), (440, 650, 440, 660), (415, 780, 410, 780), (418, 900, 397, 900), (423, 1040, 402, 1000), (420, 1190, 362, 1190), (408, 1240, 362, 1240), (370, 1315, 335, 1275), (491, 560, 523, 560), (517, 650, 555, 660), (537, 780, 588, 780), (535, 900, 592, 900), (530, 1040, 605, 1040), (532, 1190, 620, 1190), (540, 1225, 640, 1230), (585, 1315, 700, 1275),
        (163, 780, 165, 780), (155, 880, 155, 880), (143, 1000, 128, 985), (139, 1150, 110, 1130), (142, 1210, 87, 1200), (160, 1265, 100, 1250), (190, 1315, 150, 1272), (790, 780, 830, 780), (795, 900, 855, 900), (808, 1030, 880, 1030), (813, 1180, 890, 1170), (808, 1230, 920, 1225), (790, 1270, 903, 1268), (762, 1315, 850, 1275)],
        [[(0, 0), (350, 0), (335, 160), (170, 175), (165, 460), (0, 460)], [(330, 0), (650, 0), (650, 88), (330, 82)], [(640, 0), (968, 0), (968, 430), (815, 430), (815, 160), (650, 158)], [(120, 1262), (350, 1282), (350, 1320), (120, 1320)], [(690, 1276), (930, 1276), (930, 1320), (690, 1320)]]),
    'left': ('left', (420, 480), 2.6, [(80, 200, 105, 200), (88, 350, 108, 350), (93, 440, 113, 440), (127, 620, 158, 620), (152, 780, 205, 780), (163, 900, 213, 900), (160, 1000, 213, 955), (200, 1092, 262, 1062), (440, 100, 478, 130), (458, 260, 442, 260), (430, 370, 432, 370), (403, 470, 432, 470), (405, 600, 422, 590), (408, 680, 446, 660), (402, 830, 460, 830), (403, 1000, 470, 1040), (367, 1095, 410, 1112), (140, 373, 172, 373), (418, 375, 385, 350), (143, 455, 183, 455), (400, 455, 388, 425), (186, 620, 212, 612), (383, 620, 400, 600), (270, 500, 285, 495), (290, 800, 330, 800), (290, 1000, 345, 1010)],
        [[(0, 0), (572, 0), (572, 145), (500, 140), (330, 125), (268, 235), (262, 350), (130, 350), (130, 190), (165, 110), (0, 100)], [(150, 960), (235, 975), (262, 1062), (330, 1106), (430, 1118), (430, 1144), (150, 1144)]]),
    'back': ('back', (380, 480), 2.6, [(125, 190, 104, 190), (121, 290, 103, 290), (623, 190, 616, 190), (626, 300, 608, 300), (373, 100, 338, 100), (373, 200, 336, 200), (373, 345, 343, 310), (176, 440, 116, 440), (173, 585, 128, 520), (105, 440, 83, 430), (125, 585, 98, 550), (568, 435, 573, 430), (573, 585, 565, 520), (641, 440, 616, 430), (620, 585, 600, 550), (130, 600, 96, 600), (121, 740, 70, 740), (113, 840, 62, 840), (118, 940, 42, 930), (140, 1000, 53, 1010), (153, 1025, 118, 1040),
        (366, 440, 331, 440), (333, 570, 290, 570), (326, 680, 273, 690), (333, 830, 266, 830), (325, 940, 263, 930), (298, 1000, 233, 985), (286, 1025, 203, 1020), (383, 440, 373, 440), (413, 560, 413, 560), (420, 690, 428, 690), (416, 830, 421, 830), (421, 940, 438, 930), (443, 1000, 468, 985), (459, 1025, 493, 1020), (616, 600, 603, 600), (628, 740, 630, 740), (633, 840, 624, 850), (628, 940, 652, 930), (613, 1000, 650, 1000), (593, 1025, 608, 1035)],
        [[(0, 0), (728, 0), (728, 340), (590, 330), (618, 180), (530, 170), (525, 86), (100, 74), (100, 340), (0, 340)], [(60, 1036), (240, 1020), (240, 1092), (60, 1092)], [(470, 1022), (640, 1040), (640, 1092), (470, 1092)]])}
SLEEVE_L = [(135, 200, 128, 205), (107, 250, 101, 320), (103, 400, 72, 480), (75, 500, 68, 560), (80, 550, 66, 620), (65, 660, 78, 690), (69, 700, 95, 737), (69, 745, 95, 770), (195, 320, 172, 310), (190, 430, 183, 430), (178, 540, 170, 560), (165, 640, 150, 650), (167, 705, 147, 728), (160, 755, 143, 770)]
FLIP = 325  # column of the middle of her back in the picture: the half without the rope serves both sides
turned = lambda L: [(700 - a, b, 2 * FLIP - c, d) for a, b, c, d in L]
BACK = [(192, 283, 165, 245), (350, 263, 325, 232), (160, 660, 165, 640), (160, 700, 163, 687), (350, 668, 325, 642), (350, 707, 325, 690), (190, 430, 184, 430), (195, 330, 175, 315), (178, 560, 172, 560), (135, 200, 128, 205)]
JACKET = {
    'front': ('up', (90, 60), 1.6, {
        0: [(572, 500, 583, 500), (560, 700, 570, 700), (535, 900, 550, 900), (507, 1130, 525, 1130), (497, 1312, 501, 1316), (537, 574, 535, 573), (516, 759, 517, 761), (496, 946, 504, 948), (473, 1125, 487, 1127), (489, 1274, 470, 1285), (353, 528, 312, 530), (495, 533, 478, 530), (420, 622, 385, 625), (350, 583, 303, 578), (492, 585, 462, 575), (420, 793, 388, 783), (370, 762, 345, 745), (475, 755, 443, 738), (323, 1243, 330, 1210), (318, 1325, 333, 1293), (495, 1237, 507, 1243), (312, 700, 337, 700), (312, 870, 335, 870), (320, 1080, 328, 1080), (260, 340, 258, 340), (352, 520, 302, 520), (370, 360, 378, 375),
            (768, 500, 768, 520), (778, 700, 780, 700), (790, 870, 795, 870), (815, 1080, 808, 1060), (850, 1240, 828, 1240), (866, 1304, 850, 1314), (802, 581, 815, 562), (814, 762, 830, 745), (837, 943, 838, 938), (872, 1114, 860, 1115), (870, 1264, 866, 1279), (828, 540, 862, 516), (970, 545, 1030, 530), (900, 632, 978, 613), (827, 592, 885, 570), (972, 593, 1050, 573), (897, 797, 968, 780), (843, 752, 905, 738), (1013, 700, 1003, 700), (1025, 1000, 1022, 1000), (1026, 1222, 1024, 1182), (1026, 1300, 1024, 1294), (868, 1224, 835, 1212), (1082, 342, 1082, 350), (975, 560, 1030, 525)],
        2: [(250, 330, 250, 337), (200, 430, 222, 430), (193, 600, 180, 600), (180, 740, 147, 740), (160, 820, 129, 825), (140, 920, 143, 920), (148, 1000, 124, 1000), (137, 1100, 116, 1100), (126, 1240, 124, 1220), (133, 1275, 145, 1335), (138, 1365, 172, 1438), (323, 1290, 312, 1343), (305, 1372, 320, 1416), (320, 1080, 328, 1050), (312, 870, 333, 870), (312, 700, 335, 700), (352, 520, 302, 520), (260, 340, 262, 340)],
        1: [(1088, 345, 1083, 347), (1138, 430, 1110, 430), (1146, 650, 1176, 650), (1170, 780, 1205, 800), (1188, 900, 1198, 900), (1205, 965, 1203, 965), (1190, 1030, 1209, 1045), (1212, 1120, 1220, 1150), (1220, 1250, 1220, 1250), (1212, 1290, 1198, 1345), (1207, 1385, 1176, 1438), (975, 560, 1030, 525), (1013, 700, 1003, 700), (1022, 870, 1020, 900), (1025, 1040, 1026, 1080), (1027, 1297, 1040, 1337), (1040, 1395, 1034, 1416)]}, []),
    'back': ('back', (340, 150), 1.9, {0: BACK + turned(BACK[:1] + BACK[2:4] + BACK[6:]), 1: SLEEVE_L, 2: turned(SLEEVE_L)}, [[(185, 60), (465, 60), (450, 150), (355, 208), (325, 208), (225, 150)]]),
    'left': ('left', (380, 150), 1.9, {
        1: [(290, 155, 318, 140), (215, 270, 262, 270), (240, 440, 252, 440), (210, 590, 232, 600), (165, 725, 199, 755), (250, 762, 289, 792), (178, 678, 207, 715), (275, 712, 309, 742), (365, 220, 395, 230), (355, 330, 398, 360), (375, 460, 387, 480), (350, 570, 359, 590), (305, 625, 329, 650)],
        0: [(125, 270, 142, 265), (112, 500, 120, 500), (115, 650, 100, 640), (120, 690, 94, 692), (403, 250, 435, 250), (420, 330, 455, 330), (428, 480, 458, 480), (428, 655, 453, 690), (428, 705, 448, 725)]}, [[(100, 0), (235, 60), (225, 215), (90, 215)]])}
KNIT = {
    'sweater': {'front': ('up', (90, 60), 1.6, [(600, 500, 600, 500), (740, 500, 740, 500), (560, 1100, 562, 1100), (800, 1100, 796, 1100), (670, 700, 670, 700), (670, 1240, 670, 1240)], [])},
    'hood': {'front': ('up', (90, 60), 1.6, [(480, 160, 470, 160), (890, 160, 880, 160), (550, 330, 550, 330), (790, 330, 790, 330), (672, 380, 670, 372), (672, 250, 672, 270), (430, 260, 450, 250), (920, 260, 900, 250)], []),
        'back': ('back', (340, 150), 1.9, [(202, 130, 198, 150), (499, 130, 464, 150), (345, 257, 314, 260), (345, 84, 318, 85), (240, 88, 226, 89), (450, 88, 438, 91), (235, 200, 222, 200), (465, 195, 430, 205), (345, 170, 318, 170)], [[(100, 0), (560, 0), (560, 78), (432, 78), (300, 74), (222, 80), (100, 90)]]),
        'left': ('left', (380, 150), 2.4, [(590, 250, 589, 250), (560, 60, 558, 60), (350, 120, 352, 118), (560, 272, 565, 300), (450, 40, 455, 46), (520, 160, 520, 160)], [[(60, 0), (520, 0), (515, 36), (455, 48), (350, 118), (250, 230), (60, 230)]])}}
SAND, DENIM, GREEN, RIB = (np.array(c) for c in ([.165, .119, .074], [.0140, .0140, .0148], [.0350, .0350, .0290], [.0150, .0150, .0105]))
unit = folds.unit

def shots(f, table, folder, reader, size=1500, **more):
    """Every view of a garment laid on it, and her left side turned round for her right one."""
    for view, (shot, (x0, y0), zoom, marks, away) in table.items():
        name, k, mid, ground, way = SHOT[shot]; im = cv2.imread(f'{folder}/{name}'); marks = marks if isinstance(marks, dict) else {0: marks}; back = np.median(np.r_[im[:20].reshape(-1, 3), im[:, :20].reshape(-1, 3)], 0)
        for q in away: im = cv2.fillPoly(im, [np.int32([(x / zoom + x0, y / zoom + y0) for x, y in q])], back.tolist())
        P = np.array([m[2:] for M in marks.values() for m in M]) / zoom + [x0, y0]; lo, hi = np.maximum(P.min(0) - 24, 0).astype(int), (P.max(0) + 24).astype(int)
        if shot == 'back' and isinstance(marks, dict) and len(marks) > 1:  # the rope hangs over the other half
            c = FLIP / zoom + x0; w = int(min(c, im.shape[1] - c)) - 1; c = int(round(c)); im[:, c:c + w] = im[:, c - w:c][:, ::-1]
        im = im[lo[1]:hi[1], lo[0]:hi[0], ::-1]; up = max(1, size / max(im.shape[:2])); im = np.ascontiguousarray(cv2.resize(im, None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)); n = reader(im, 512)
        put = {p: [((((a / zoom + x0) - mid) * k * way, (ground - (b / zoom + y0)) * k), (((c / zoom + x0) - lo[0]) * up, ((d / zoom + y0) - lo[1]) * up)) for a, b, c, d in M] for p, M in marks.items()}
        yield view, C.lay(f, im, view, put, back=back[::-1], faces=n, **more)
        if view == 'left': yield 'right', C.lay(f, im[:, ::-1].copy(), 'right', {(3 - p) % 3 if p else 0: [((-a, z), (im.shape[1] - 1 - x, y)) for (a, z), (x, y) in M] for p, M in put.items()}, back=back[::-1], faces=n[:, ::-1] * [-1, 1, 1], **more)

class Scan:
    """A piece of real cloth, laid over the flat picture again and again: how its colour goes up and down, and its threads as heights from about -1 to 1."""
    def __init__(self, folder, name, metres, flat, turn=False, across=None):
        n = max(8, int(round(metres * flat.metre))); S = flat.size; x = across if across is not None else np.arange(S)[None].repeat(S, 0); y = np.arange(S)[:, None].repeat(S, 1)
        if turn: x, y = y, x
        get = lambda k: cv2.resize(cv2.imread(f'{folder}/{name}_{k}.jpg').astype(np.float32) / 255, (n, n), interpolation=cv2.INTER_AREA)[np.int32(y) % n, np.int32(x) % n]
        c = np.log(np.maximum(linear(get('col')[..., ::-1]), 1e-3)); self.colour = (c - c.mean((0, 1))).astype(np.float32); h = get('disp')[..., 0]; h = h - cv2.GaussianBlur(h, (0, 0), .004 * flat.metre); self.high = np.clip(h / (h.std() * 2 + 1e-6), -1.5, 1.5)

class Seams:
    """Seams in the flat picture: the edge of the upper cloth, puckers beside it, and rows of single stitches."""
    def __init__(self, f, seed=3): n = f.size; self.f, self.high, self.thread, self.worn, self.rng = f, np.zeros((n, n), np.float32), np.zeros((n, n), np.float32), np.zeros((n, n), np.float32), np.random.default_rng(seed)
    def sew(self, d, s, on, rows=(.0025, .0075), edge=True, wear=1.0, step=.0031):
        """d: metres from the edge, positive on the upper cloth; s: metres along it."""
        d, s, on = np.float32(d), np.float32(s), on & self.f.on & (np.abs(d) < .03); r = self.rng.uniform(0, 99); wave = lambda k: np.sin(s / k + r + 2.2 * np.sin(s / k * .31 + r)) * (.55 + .45 * np.sin(s / k * .17 + 2 * r)) + .5 * np.sin(s / k * .43 + 3 * r)
        if edge: self.high += np.where(on, .0007 * soft((d + .0004) / .0008) * (1 - soft((d - max(rows, default=0) - .002) / .006)) - .0004 * np.exp(-((d + .0006) / .0007) ** 2), 0)
        self.high += np.where(on, .00020 * wave(.0024) * np.exp(-((d - .005) / .0075) ** 2), 0); self.worn = np.maximum(self.worn, np.where(on, wear * np.clip(.55 + .25 * wave(.0043), 0, 1) * np.maximum(.95 * np.exp(-((d - .0004) / .0013) ** 2), .50 * np.exp(-((d - .004) / .0050) ** 2)), 0))
        for q in rows:
            dash = soft((.40 - np.abs((s / step + q * 37) % 1 - .5)) / .10); line = np.exp(-(((d - q) / .00055) ** 2)) * dash * on; self.thread = np.maximum(self.thread, line); self.high += .00028 * line - .00020 * np.exp(-(((d - q) / .0011) ** 2)) * on

def finish(f, name, out, c, arrows, high, rough, quality=93):
    C.save(f'{out}/{name}_col.jpg', srgb(C.rim(f, c)), quality); C.save(f'{out}/{name}_nor.jpg', np.where(f.on[..., None], folds.relief(f, arrows, high), [.5, .5, 1.])); C.save(f'{out}/{name}_rough.jpg', np.repeat(np.float32(rough)[..., None], 3, 2), 88)

def heights(path, f, high, tall, shape): small = cv2.resize(C.rim(f, np.repeat(high[..., None], 3, 2), 20)[..., 0], shape, interpolation=cv2.INTER_AREA); cv2.imwrite(path, np.clip(small / tall * 65535 + 32768, 0, 65535).astype(np.uint16))

def sandy(c): lab = cv2.cvtColor(cv2.GaussianBlur(np.float32(srgb(np.clip(c, 0, 1))), (0, 0), 3), cv2.COLOR_RGB2LAB); return cv2.erode(np.float32(soft((lab[..., 0] - 30) / 8) * (1 - soft((lab[..., 1] - 10) / 4)) * soft((lab[..., 2] - 8) / 5)), np.ones((9, 9)))  # neither jacket nor hands nor ground

def trousers(D, a, reader, size=2048):
    """Sand cotton twill with worn and dirty places; seams at the side, over the knees and round the pockets."""
    P, F, U = D['trousers']['cotton'][0].cut; f = C.Flat(P, F, U, size); px = f.metre; got = dict(shots(f, TROUSERS, a.pictures, reader)); x, y, z = (f.P[..., k] for k in range(3)); W = {k: w * sandy(c) for k, (c, w, _) in got.items()}
    column = (np.where(np.arange(size) < size / 2, np.arange(size), size - np.arange(size)) + .5)[None].repeat(size, 0) / size; column = (column - .012) / .476 * (T.ARC + T.INNER) - T.INNER / 2; side = np.maximum(W['left'] * (x > .02), W['right'] * (x < -.02)); own = soft((np.abs(column - 25.7) - 9.4) / -.8) * soft((z - .524) / .01) * soft((.712 - z) / .01)
    W['front'], W['back'] = (W[k] * (1 - own * soft(side / .2)) for k in ('front', 'back')); main = np.maximum(W['front'], W['back'])
    for k, s in (('left', 1), ('right', -1)): W[k] = W[k] * (x * s > .02) * np.maximum(own, 1 - soft(main / .5))
    keys = list(got); weave = Scan(a.scans, 'denim_fabric_05', .20, f); rng = np.random.default_rng(4); fresh = .9 * C.cloud(size, 46, 12)[..., None] * .16 + np.zeros((size, size, 3), np.float32)
    c, h, _ = C.even(f, [got[k][0] for k in keys], [W[k] for k in keys], np.zeros_like(f.part), [SAND], wide=.10, fold=.60, broad=.55, grain=1.25, fresh=fresh); arrows, sure = folds.steep(f, [got[k][2] for k in keys], [W[k] for k in keys]); sure = sure * soft((T.WAIST - .045 - z) / .02)
    S = Seams(f); per = np.hypot(*(np.gradient(f.P[..., k], axis=1) for k in (0, 1))) / np.maximum(np.gradient(column, axis=1), 1e-6); per = np.clip(cv2.GaussianBlur(np.float32(np.abs(per)), (0, 0), 9), .002, .02); along = column * per; pocket = own > .02
    S.sew((column - 24) * per, z, ~pocket & (z < .95), (.0025, .0085)); S.sew((column + 7.8) * per, z, z < .74, (.0025,)); S.sew(z - (.548 - .020 * np.cos(column / 48 * 2 * np.pi)), along, ~pocket, (.003, .009)); S.sew(z - (.462 - .016 * np.cos(column / 48 * 2 * np.pi)), along, np.abs(column - 24) > 3, (.003, .009)); S.sew(z - T.HEM - .024, along, z > 0, (.003,))
    S.sew((column - 38) * per * np.where(z > .81, 1, 9), z, (column > 30) & (z > .81) & (z < .93), (.003, .008)); S.sew(z - .812, along, (column > 38) & (column < 46.5), (.003, .008)); S.sew((46.5 - column) * per, z, (column > 40) & (z > .812) & (z < .93), (.003, .008)); fly = (x > 0) & (y < 0) & (z > .815); S.sew(.036 * np.sqrt(np.clip((z - .815) / .03, 0, 1)) - x, z, fly & (x < .05), (.003, .008))
    for lo, hi, l, r in ((.530, .640, 17.0, 34.5), (.640, .702, 16.7, 34.9)):  # edges of the cargo pockets and of their flaps
        here = (column > l - 1) & (column < r + 1) & (z > lo - .004) & (z < hi); S.sew(np.minimum(np.minimum(column - l, r - column) * per, z - lo), np.where(z - lo < np.minimum(column - l, r - column) * per, along, z), here, (.003, .0085), edge=False)
    high, arrows = folds.risen(f, P, F, U, arrows, sure * (1 - .8 * own), 2); high = high * np.interp(z, [.20, .215, .80, .90], [.3, 1., 1., .4]); heights(a.relief + '/trousers.png', f, high, T.TALL, (512, 1024))
    grey = c.mean(2, keepdims=True); c = grey * (SAND / SAND.mean()) * .72 + c * .28; c = c * (1 - np.array([.30, .32, .34]) * soft((.60 - z) / .40)[..., None]); dust = soft((.36 - z) / .16) * np.clip(.55 + .8 * C.cloud(size, 40, 9), 0, 1) * .35; c = c * (1 - dust[..., None]) + np.array([.100, .073, .048]) * dust[..., None]; mean = c.mean(2, keepdims=True); c = c * np.exp(.55 * weave.colour.mean(2, keepdims=True))
    c = c * (1 + .28 * S.worn[..., None]) * (1 - .22 * (S.high < -.0002)[..., None]); c = c * (1 - .65 * S.thread[..., None]) + np.array([.26, .20, .13]) * .65 * S.thread[..., None]
    finish(f, 'trousers', a.out, np.clip(c, 0, .75), arrows, .00011 * weave.high + S.high, .90 - .06 * soft(h) + 0 * mean[..., 0])

def jacket(D, a, reader, size=2048):
    """Black washed denim: pale where it rubs, grey double stitching, white specks."""
    p, col = D['jacket']['flat']; suit, stand = wear.Suit(a.body), pose.own(a.body); cut = p.cut; Q = cut.points; N0 = Q.shape[0]; P = wear.bend(Q, cut.weights, stand); f = C.Flat(P, cut.faces, cut.uv, size, cut.part); px = f.metre; wide = J.WIDE; R, G = (spread(f.tri, v, f.who, f.a, f.b) for v in (Q, cut.rest)); trunk = f.part == 0; arm = f.part > 0
    solid = [(wear.bend(x.points, x.weights, stand), x.faces) for x in [col] + D['hood']['flat']]; got = {}
    for k, (c, w, n) in shots(f, JACKET, a.pictures, reader, block=solid): got[k] = [c, w * soft((.115 - cv2.GaussianBlur(c.max(2), (0, 0), 3)) / .03) * (1 - soft((f.N[..., 2] - .66) / .16)), n]  # neither fleece nor the ground
    x, z, out_ = f.P[..., 0], f.P[..., 2], np.abs(f.P[..., 0]); keys = list(got); best = np.maximum(got['front'][1], got['back'][1])
    for k in ('left', 'right'): got[k][1] = got[k][1] * (1 - soft(best / .30)) * np.where(trunk, 1, (f.part == (1 if k == 'left' else 2)))
    X, Y = ((np.arange(size) + .5)[None].repeat(size, 0) / size * wide), ((np.arange(size) + .5)[:, None].repeat(size, 1) / size * wide); t = X - .035 - np.where(X > .61, .585, 0); g = (Y - .745) / .052 - np.pi / 2; end = J.round_arm(cut.rest[(cut.sleeve > .6) & (Q[:, 0] > 0)], suit, 'L', 1)[1].max(); ring = Y - .745
    S = Seams(f, 5); hole = np.zeros((size, size), np.float32); rx, ry, rz = R[..., 0], R[..., 1], R[..., 2]; ahead, behind = trunk & (ry < .03), trunk & (ry > .02); O = J.OPEN[::-1]; HEM, BAND = J.HEM, J.BAND; body = (rz > HEM + BAND + .001)
    for s, k in ((-1, 1), (1, 2)):
        on = ahead & (rx * s > -.02); e = (rx - np.interp(rz, O[:, 0], O[:, k])) * s; S.sew(e, rz, on & body, (.0035,), edge=False); S.sew(.036 - e, rz, on & body & (rz < 1.40), (.0025, .0080)); m = s * .1265; u = (rx - m) * s; half = .0345; tip = 1.302 - (.046 - .020 * np.clip(np.abs(u) / half, 0, 1) ** 1.2); flap = on & (np.abs(u) < half + .002) & (rz > tip - .002) & (rz < 1.304)
        S.sew(np.minimum((rz - tip) * .88, half - np.abs(u)), np.where((rz - tip) * .88 < half - np.abs(u), rx, rz), flap, (.0030, .0078), edge=False); S.sew(rz - 1.305, rx, on & (e > .002), (.0028, .0078))
        lo = np.interp(np.abs(u), [0, .006, .0265], [1.166, 1.166, 1.186]); inside = np.minimum((rz - lo) * .8, .0267 - np.abs(u)); S.sew(inside, np.where((rz - lo) * .8 < .0267 - np.abs(u), rx, rz), on & ~flap & (inside > -.001) & (rz < 1.285), (.0030, .0085), edge=False)
        for a0, a1, way in ((-.020, -.006, 1), (.026, .032, -1)): S.sew((u - np.interp(rz, [HEM + BAND, 1.18], [a1, a0])) * way, rz, on & body & (rz < lo - .001), (.0028, .0085))
        turn = np.arctan2(rx, -(ry - .01)); c = s * np.interp(rz, [1., 1.125], [1.02, 1.16]); r = np.hypot(rx, ry - .01); q = np.minimum((.07 - np.abs(turn - c)) * r, np.minimum(rz - 1., 1.125 - rz)); S.sew(q, np.where((.07 - np.abs(turn - c)) * r < np.minimum(rz - 1., 1.125 - rz), rz, rx), trunk & (q > -.001), (.0028,), edge=False)
        A, way, flat = J.armhole(suit, 'L' if s > 0 else 'R', s); off = (G - A - way * .012) @ flat; far = np.hypot((G - A)[..., 1], (G - A)[..., 2]); hole = np.maximum(hole, np.exp(-(off / .016) ** 2) * (rx * s > .05) * (far < .14)); round_ = np.arctan2((G - A)[..., 1], (G - A)[..., 2]) * cv2.GaussianBlur(far, (0, 0), 25); S.sew(-off - .0035, round_, arm & (rx * s > .08) | trunk & (rx * s > .08) & (rz > A[2] - .028) & (far < .13), (.0030, .0085)); S.sew((np.abs(rx) - np.interp(rz, [.93, 1.33], [.108, .121])) * -1, rz, behind & (rx * s > 0) & body & (rz < 1.336), (.0028, .0085))
    S.sew(rz - (1.342 - .018 * (np.abs(rx) / .168) ** 2) - .002, rx, behind, (.0035, .0090)); level = np.minimum(rz - HEM, HEM + BAND - rz); S.sew(level, X, trunk, (.0035,), edge=False, wear=1.3); S.sew((g - .30) * .052, t, arm & (t < end - J.CUFF) & (t > .03), (.0028, .0085)); S.sew(np.minimum(t - end + J.CUFF, end - t), ring, arm, (.0035,), edge=False, wear=1.3)
    weave = Scan(a.scans, 'denim_fabric_06', .20, f, turn=True); rough_ = Scan(a.scans, 'denim_fabric_03', .23, f); weights = [got[k][1] for k in keys]; c, h, _ = C.even(f, [got[k][0] for k in keys], weights, np.zeros_like(f.part), [DENIM], wide=.06, fold=.75, broad=.60, grain=.60, fresh=.22 * C.cloud(size, 40, 7)[..., None] + np.zeros((size, size, 3), np.float32), top=.6); grey = c.mean(2, keepdims=True); c = grey * (DENIM / DENIM.mean()) * .9 + c * .1
    arrows, sure = folds.steep(f, [got[k][2] for k in keys], weights, broad=.05); own = np.clip(S.worn * 2.2, 0, 1); flat_ = ahead & (np.abs(np.abs(rx) - .127) < .046) & (rz > 1.16) & (rz < 1.31) | trunk & (rz < HEM + BAND + .004) | arm & (t > end - J.CUFF - .004) | ahead & (rz > 1.375); high, arrows = folds.risen(f, Q, cut.faces, cut.uv, arrows, sure * (1 - .85 * flat_) * (1 - .5 * own) * (1 - .85 * hole), 1); heights(a.relief + '/jacket.png', f, high, J.TALL, (1024, 1024))
    rng = np.random.default_rng(8); spots = np.zeros((size, size), np.float32)
    for many, big in ((900, .0005), (130, .0009), (16, .0015)):
        for q, b in zip(rng.uniform(0, size, (many, 2)), rng.uniform(.4, 1, many)): r = big * px * rng.uniform(.6, 1.3); cv2.ellipse(spots, tuple(np.int32(q * 16)), (max(6, int(r * 16)), max(5, int(r * rng.uniform(5, 14)))), rng.uniform(0, 180), 0, 360, float(b), -1, cv2.LINE_AA, 4)
    tops = soft(cv2.GaussianBlur(np.float32(high), (0, 0), .002 * px) / .006) * .25; worn = np.clip(S.worn * .75 + tops * np.clip(.5 + .8 * C.cloud(size, 30, 6), 0, 1), 0, 1) * (.75 + .25 * np.clip(rough_.high, -1, 1)); c = c * np.exp(.5 * weave.colour.mean(2, keepdims=True) + .35 * rough_.colour.mean(2, keepdims=True)); worn = worn[..., None]
    c = c * (1 - .62 * worn) + np.array([.074, .074, .079]) * .62 * worn; k = .75 * S.thread[..., None]; c = c * (1 - k) + np.array([.105, .103, .097]) * k; k = .40 * spots[..., None]; c = c * (1 - k) + .26 * k; finish(f, 'jacket', a.out, c, arrows, .00016 * rough_.high + S.high, .93 - .05 * worn[..., 0])

def leafy(c): lab = cv2.cvtColor(cv2.GaussianBlur(np.float32(srgb(np.clip(c, 0, 1))), (0, 0), 3), cv2.COLOR_RGB2LAB); return cv2.erode(np.float32(soft((lab[..., 2] - 1.5) / 2.5) * (1 - soft((lab[..., 1] - 2) / 3)) * (1 - soft((lab[..., 0] - 48) / 10))), np.ones((9, 9)))  # neither fleece nor denim nor skin

def knit(D, a, reader):
    """Heather sweater and its hood: loops from the scan, folds from the pictures, a ribbed edge and the seams of the hood."""
    stand = pose.own(a.body)
    for name, p, wide, size in (('sweater', D['sweater']['jersey'][0], 1.10, 2048), ('hood', D['hood']['flat'][0], .92, 2048)):
        P = wear.bend(p.points, p.weights, stand); f = C.Flat(P, p.faces, [u / wide for u in p.uv], size); got = {k: (c, w * leafy(c), n) for k, (c, w, n) in shots(f, KNIT[name], a.pictures, reader)}; keys = list(got); W = [got[k][1] for k in keys]; low = spread(f.tri, p.points, f.who, f.a, f.b)[..., 2] < .972 if name == 'sweater' else f.on & False
        c, h, _ = C.even(f, [got[k][0] for k in keys], W, np.int32(low), [GREEN, RIB], wide=.05, fold=.30, broad=.25, grain=.10, fresh=np.zeros((size, size, 3), np.float32), top=.4); l = c.mean(2, keepdims=True); c = np.where(low[..., None], c, .25 * c + .75 * l * np.array(GREEN) / np.mean(GREEN)); arrows, sure = folds.steep(f, [got[k][2] for k in keys], W, broad=.06); loops = Scan(a.scans, 'jogging_melange', .27 / wide * 1. * wide, f); S = Seams(f, 7); X, Y = np.meshgrid(*[(np.arange(size) + .5) / size * wide] * 2)
        if name == 'hood': v = p.rim / (p.shape[0] - 1) * .36; S.sew(Y - v - .024, X, Y > .02, (-.0030, .0030), wear=0); S.sew(X - .46, Y, Y > v, (-.0030, .0030), wear=0)
        ribs = np.abs(np.sin(np.pi * X / .0052)) ** .7; high = .00016 * loops.high * ~low + S.high + low * (.0011 * ribs + .00008 * loops.high); c = np.where(low[..., None], c * (.45 + .75 * ribs[..., None]), c * np.exp(1.1 * loops.colour.mean(2, keepdims=True))) * (1 - .25 * S.thread[..., None]); finish(f, name, a.out, c, arrows * (sure * (1 - .7 * low))[..., None], high, .95 + 0 * h)

def boots(D, a, reader):
    """Red-brown boots from the pictures of one boot: from both sides and from behind."""
    tmp = a.out + '/boot_pictures'; os.makedirs(tmp, exist_ok=True)
    for k in ('outer', 'inner', 'back'): cv2.imwrite(f'{tmp}/{k}.jpg', cv2.imread(f'{a.pictures}/boot_{k}_t4.png'), [cv2.IMWRITE_JPEG_QUALITY, 97])
    sheet = np.zeros((1024, 1024, 3), np.uint8); sheet[720:900, 430:660] = cv2.resize(cv2.imread(f'{tmp}/outer.jpg')[455:541, 205:315], (230, 180), interpolation=cv2.INTER_CUBIC); cv2.imwrite(f'{tmp}/boot_angled_1.jpg', sheet); q = .000416; spots = [(x, z) for x in (0, .05, .1, .16, .22, .28, .31) for z in (0, .03, .06, .1, .15, .2, .25)]
    def marks(place, moved): base = [((x, z), place(x, z)) for x, z in spots]; return {0: base, 1: base[:0] + [((x, z), place(x, z)) for x in (.02, .1, .17, .25, .30) for z in (.01, .04)] + moved}
    O, I = (lambda x, z: (148 + (x + .001) / q, 838 - z / .00039)), (lambda x, z: (1024 - 148 + (x - .001) / q, 838 - z / .00039)); B = lambda y, z: (512 + y / q, 838 - z / .00039)
    C.BOOT = {'front': ('outer', (0, 0, 1024, 1024), marks(O, [((-.0085, .045), (149, 721)), ((-.0085, .002), (151, 818)), ((.3135, .045), (890, 733))])), 'back': ('inner', (0, 0, 1024, 1024), {k: [((-x, z), I(-x, z)) for (x, z), _ in M] for k, M in marks(O, []).items()}), 'right': ('back', (0, 0, 1024, 1024), {k: [((y, z), B(y, z)) for y in (-.045, 0, .045) for z in (.005, .05, .1, .15, .2, .25)] for k in (0, 1)})}
    lay = C.shots; away = [('outer', 242, 328, 34, (72, 0)), ('outer', 238, 366, 20, (60, 0)), ('outer', 170, 345, 30, (45, -20)), ('inner', 799, 339, 34, (-72, 0)), ('inner', 804, 377, 20, (-60, 0)), ('back', 512, 290, 30, (-66, 0)), ('back', 512, 328, 22, (-60, 0))]
    C.shots = lambda *k, **m: lay(*k, away=away, **m); C.HIDE = [np.array([.080, .0415, .0290]), np.array([.0085, .0088, .0085]), np.array([.050, .036, .025])]; points, faces, uv, part = D['boots']['flat']; C.boot(points, faces, uv, np.array(part), tmp, a.out, reader)

def cloth(D, a, reader=None, n=1024):
    """Pieces of cloth that repeat without a seam: heather cords, fleece and rope."""
    read = lambda name, k: cv2.imread(f'{a.scans}/{name}_{k}.jpg').astype(np.float32) / 255; small = lambda im: cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA); keep = lambda name, col, nor, rough: (C.save(f'{a.out}/{name}_col.jpg', srgb(col)), C.save(f'{a.out}/{name}_nor.jpg', nor[..., ::-1] if nor.ndim == 3 else nor), C.save(f'{a.out}/{name}_rough.jpg', np.repeat(rough[..., None], 3, 2), 88))
    tone = lambda name, goal, much: (lambda c: goal * np.exp(much * (c - c.mean((0, 1)))))(np.log(np.maximum(linear(small(read(name, 'col'))[..., ::-1]).mean(2, keepdims=True), 1e-3)))
    keep('jersey', tone('jogging_melange', GREEN, 1.5), small(read('jogging_melange', 'nor')), small(read('jogging_melange', 'rough'))[..., 0] * 0 + .95); c = linear(small(read('curly_teddy_natural', 'col'))[..., ::-1]); keep('fleece', c * np.array([.62, .53, .405]) / c.mean((0, 1)), small(read('curly_teddy_natural', 'nor')), np.full((n, n), .96, np.float32))
    y, x = np.mgrid[0:n, 0:n] / n; rng = np.random.default_rng(2); fuzz = cv2.GaussianBlur(rng.normal(size=(n, n)).astype(np.float32), (0, 0), 1.5) * 3; way = lambda h, k: (lambda v: v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5)(np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k, np.ones_like(h)], -1))[..., ::-1]
    k = 6; u = (x * k + y * k) % 1; strand = np.sqrt(np.clip(1 - (2 * u - 1) ** 2, 0, 1)); yarn = np.abs(np.sin(np.pi * ((x - y * .5) * 22))); pick = ((np.floor(x * k + y * k) % 6) == 0); h = strand + .18 * yarn + .05 * fuzz; c = np.where(pick[..., None], [.200, .155, .098], [.255, .205, .135]) * (.35 + .55 * strand + .18 * yarn + .06 * fuzz)[..., None]; keep('rope', c, way(np.float32(h), 6), np.full((n, n), .9, np.float32))

if __name__ == '__main__':
    q = argparse.ArgumentParser(); q.add_argument('body'); q.add_argument('dress'); q.add_argument('out'); q.add_argument('--model', required=True); q.add_argument('--pictures', required=True); q.add_argument('--scans', required=True); q.add_argument('--relief', default=HERE); q.add_argument('--only', default='trousers,jacket,knit,boots,cloth'); a = q.parse_args(); os.makedirs(a.out, exist_ok=True); os.makedirs(a.relief, exist_ok=True)
    D = pickle.load(open(a.dress, 'rb')); reader = facing.Reader(a.model) if a.only != 'cloth' else None; [globals()[k](D, a, reader) for k in a.only.split(',')]
