"""What a tailor and years of wear leave on the cloth, painted on the flat pattern.

Every function gets a Sheet: the texels of one piece with their place on the pattern in metres (x across, y along) and in space."""

import numpy as np
from cloth import noise
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

DUST = np.array([0.325, 0.245, 0.155])
SCANS = {"linen": ("rough_linen", 0.271), "wool": ("caban", 0.274)}


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def band(v, at, half, soft=0.0006):
    return 1 - step(half, half + soft, np.abs(v - at))


def spread(n):
    """Spreads noise, which stays near its middle, over 0 to 1."""
    return step(0.22, 0.78, n)


class Scan:
    """A photographed cloth: its shade round 1 and its slopes, at the size of our texels."""

    def __init__(self, folder, name, texel):
        file, self.wide = SCANS[name]
        n = max(64, round(self.wide / texel))
        load = lambda kind: np.asarray(Image.open(f"{folder}/{file}_{kind}.jpg").convert("RGB").resize((n, n), Image.LANCZOS), float) / 255
        grey = (load("Diffuse") ** 2.2) @ [0.21, 0.72, 0.07]
        grey /= gaussian_filter(grey, n / 6, mode="wrap")
        self.shade, slope = grey, load("nor_gl") * 2 - 1
        self.slope = -slope[..., :2] / np.maximum(slope[..., 2:], 0.3)

    def at(self, p):
        q = (p / self.wide % 1 * len(self.shade)).T[::-1]
        f = lambda a: map_coordinates(a, q, order=1, mode="grid-wrap")
        return f(self.shade), np.c_[f(self.slope[..., 0]), f(self.slope[..., 1])]


class Sheet:
    def __init__(self, name, p, at, normal, lines, texel):
        self.name, self.p, self.x, self.y = name, p, p[:, 0], p[:, 1]
        self.at, self.normal, self.lines, self.texel = at, normal, lines, texel
        self.high = np.zeros(len(p))  # thickness in metres, from which the slopes come
        self.colour = np.ones((len(p), 3))
        self.dirt = np.zeros(len(p))

    def side(self, *names):
        """Distance to sides of the piece and the way along them."""
        best, along, past = np.full(len(self.p), 9.0), np.zeros(len(self.p)), 0
        for name in names:
            q = self.lines[name]
            s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
            t = np.arange(0, s[-1], 0.0005)
            fine = np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]
            d, i = cKDTree(fine).query(self.p, distance_upper_bound=0.12)
            near = d < best
            best[near], along[near] = d[near], t[np.minimum(i[near], len(t) - 1)] + past
            past += s[-1]
        return best, along

    def line(self, a, b):
        """Distance to a straight line on the pattern, the way along it, and whether beside it."""
        a, b = np.array(a, float), np.array(b, float)
        d = (b - a) / np.linalg.norm(b - a)
        q = self.p - a
        t = q @ d
        return q[:, 0] * d[1] - q[:, 1] * d[0], t, (t >= 0) & (t <= np.linalg.norm(b - a))

    def stitches(self, d, at, along, on=1.0, tone=1.18):
        """A row of stitches: the thread lies in a small groove which it draws together."""
        half = max(0.0006, self.texel * 0.6)
        row = band(d, at, half, self.texel) * on
        thread = row * (np.sin(along * 2 * np.pi / 0.0042) > -0.35)
        self.high -= 0.0005 * np.exp(-(((d - at) / 0.0022) ** 2)) * on
        self.high += 0.0004 * thread
        self.colour *= 1 + (np.array([tone, tone, tone * 0.98]) - 1) * thread[:, None] - 0.20 * (row - thread)[:, None]

    def pucker(self, d, along, wide=0.016, deep=0.0011, seed=1):
        """Along a seam the cloth is drawn together in small uneven waves."""
        w = noise(np.c_[along, 0 * along], 0.013, seed, 2) - 0.5
        self.high += deep * w * np.exp(-((d / wide) ** 2)) * 1.6

    def crumple(self, deep, size=0.045, seed=60, where=1.0):
        """Sharp little creases of washed and worn cloth."""
        q = self.p + 0.35 * size * np.c_[noise(self.p, size * 1.6, seed) - 0.5, noise(self.p, size * 1.6, seed + 9) - 0.5] * 2
        for k in range(3):
            ridge = 1 - np.abs(2 * noise(q * [1, 0.8], size / 1.7**k, seed + 20 + k, 1) - 1) / 0.85
            ridge = np.clip(ridge, 0, 1) ** 1.6 * where * (0.25 + 0.75 * noise(self.p, 0.15, seed + 30 + k))
            self.high += deep / 1.8**k * ridge
            self.colour *= 1 + 0.10 * (ridge - 0.3)[:, None]

    def seam(self, *names, stitch=0.006, on=1.0, seed=1, dark=0.45):
        d, s = self.side(*names)
        self.colour *= 1 - dark * (np.exp(-((d / 0.0013) ** 2)) * on)[:, None]
        self.high += 0.0008 * step(0.0, 0.0018, d) * (1 - step(0.007, 0.0085, d)) * on
        self.pucker(d, s, seed=seed)
        if stitch:
            self.stitches(d, stitch, s, on)
        return d, s

    def hem(self, *names, wide=0.018, rows=1, seed=2):
        """The edge turned in twice and sewn down: thicker, worn pale at the very edge."""
        d, s = self.side(*names)
        self.high += 0.0010 * (1 - step(wide - 0.001, wide + 0.0012, d))
        self.colour *= 1 - 0.14 * band(d, wide + 0.001, 0.001, 0.0012)[:, None]
        self.pucker(d - wide, s, 0.02, 0.0014, seed)
        for r in range(rows):
            self.stitches(d, wide - 0.0025 - r * 0.006, s)
        self.colour *= 1 + 0.12 * (np.exp(-((d / 0.0022) ** 2)) * noise(self.p, 0.02, seed + 5))[:, None]
        return d, s

    def patch(self, x0, x1, y0, y1, high=0.0011, stitch=0.0025, round_=0.0):
        """A second layer of cloth sewn on, such as a placket or the welt of a pocket."""
        qx, qy = np.abs(self.x - (x0 + x1) / 2) - (x1 - x0) / 2 + round_, np.abs(self.y - (y0 + y1) / 2) - (y1 - y0) / 2 + round_
        d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - round_
        self.high += high * (1 - step(-0.0012, 0.0004, d))
        self.colour *= 1 - 0.38 * np.exp(-(((d - 0.0008) / 0.0013) ** 2))[:, None]
        if stitch:
            self.stitches(-d, stitch, self.x + self.y)
        return d

    def folds(self, across, along, wide, long, deep, on=1.0, seed=90):
        """Soft folds: light on the ridge, shade in the valley. across, along: metres; wide, long: the size of one fold."""
        n = noise(np.c_[across, along * wide / long], wide, seed, 2)
        ridge = (spread(n) - 0.5) * on
        self.high += 1.5 * deep * ridge
        self.colour *= (1 + 0.95 * ridge)[:, None]

    def button(self, x, y, r=0.0062, tone=(0.32, 0.25, 0.18)):
        d = np.hypot(self.x - x, self.y - y)
        on = 1 - step(r - 0.0006, r + 0.0006, d)
        self.colour = self.colour * (1 - on[:, None]) + np.array(tone) / self.base * on[:, None]
        self.high += 0.0016 * on - 0.0006 * (1 - step(r * 0.55, r * 0.7, d))
        self.colour *= 1 - 0.55 * np.exp(-(((d - r - 0.0008) / 0.0016) ** 2))[:, None]
        for a in (-1, 1):
            for b in (-1, 1):
                self.colour *= 1 - 0.7 * (np.hypot(self.x - x - a * r * 0.24, self.y - y - b * r * 0.24) < 0.0008)[:, None]


SHIRT = np.array([0.350, 0.315, 0.240])
TROUSERS = np.array([0.325, 0.285, 0.212])
VEST = np.array([0.068, 0.050, 0.038])
SCARF = np.array([0.41, 0.365, 0.295])


def shirt(s):
    s.base = SHIRT
    s.crumple(0.0014, 0.06)
    if s.name in ("front", "back"):
        s.seam("sideL", "slitL", "sideR", "slitR", seed=3, dark=0.15)
        s.seam("topL", "topR", stitch=0.005, seed=4)
        s.seam("armL", "armR", seed=5)
        s.seam("neck", stitch=0.0, seed=6)
        s.hem("hem", wide=0.022, seed=7)
        side, _ = s.side("sideL", "sideR", "slitL", "slitR")
        # the pocket in the side seam: a slit held with a bar at both ends
        for y in (0.335, 0.475):
            on = band(s.y, y, 0.0012) * (side < 0.014)
            s.colour *= 1 - 0.35 * on[:, None]
            s.high += 0.0008 * on
    if s.name == "front":
        top = s.lines["neck"][:, 1].min()
        s.patch(-0.017, 0.017, top - 0.36, top + 0.02)
        s.patch(-0.017, 0.017, top - 0.36, top - 0.325, high=0.0003)
        for k in range(4):
            s.button(0, top - 0.03 - 0.085 * k)
        s.patch(0.075, 0.190, top - 0.30, top - 0.165, round_=0.008)
        s.stitches(s.y, top - 0.185, s.x, band(s.x, 0.1325, 0.056))
        s.dirt += 0.25 * np.exp(-(((s.y - 0.16) / 0.14) ** 2)) * noise(s.p, 0.12, 71)
    if s.name in ("front", "back"):
        skirt = 1 - step(0.02, 0.34, s.y)
        s.folds(s.x, s.y, 0.095, 0.60, 0.006, 0.4 * (1 - step(0.25, 0.42, s.y)), 91)
        s.dirt += 0.55 * skirt * step(0.45, 0.8, noise(s.p, 0.09, 80)) + 0.30 * np.exp(-s.side("hem")[0] / 0.012) * noise(s.p, 0.04, 81)
    if s.name == "back":
        s.dirt += 0.40 * np.exp(-(((s.y - 0.17) / 0.13) ** 2) - (s.x / 0.24) ** 2) * noise(s.p, 0.10, 72)
    if s.name.startswith("sleeve"):
        s.crumple(0.0020, 0.045, 64, np.exp(-(((s.y - 0.29) / 0.10) ** 2)))
        s.seam("in1", "in2", seed=9)
        # it bunches round the elbow and falls in long folds to the cuff
        elbow = np.exp(-(((s.y - 0.27) / 0.075) ** 2))
        s.folds(s.y + 0.25 * np.abs(s.x), s.x, 0.034, 0.13, 0.009, elbow, 92)
        s.folds(s.x / np.interp(s.y, [0, 0.475], [1.3, 0.65]), s.y, 0.032, 0.20, 0.007, step(0.30, 0.42, s.y) + 0.7 * (1 - step(0.06, 0.20, s.y)), 93)
        s.seam("top1", "top2", stitch=0, seed=10)
        d, a = s.seam("end", stitch=0, seed=11)
        gather = noise(np.c_[a, 0 * a], 0.011, 12, 2) - 0.5
        s.high += 0.0032 * gather * np.exp(-d / 0.03)
        s.dirt += 0.30 * np.exp(-(((s.y - 0.27) / 0.09) ** 2)) * noise(s.p, 0.06, 73) + 0.45 * np.exp(-d / 0.05)
    if s.name.startswith("cuff"):
        s.seam("top", stitch=0.004, seed=13)
        s.hem("b", wide=0.007, seed=14)
        s.dirt += 0.55
    if s.name == "collar":
        s.seam("b", stitch=0.004, seed=15)
        s.hem("t", wide=0.006, seed=16)
        s.dirt += 0.45


def trousers(s):
    s.base = TROUSERS
    # long folds that gather at the ankle, and short ones behind the knee
    s.folds(s.x / np.interp(s.y, [0, 0.27, 0.54], [0.55, 0.8, 1.2]), s.y, 0.042, 0.42, 0.011, 1 - 0.75 * step(0.30, 0.62, s.y), 94)
    s.folds(s.y - 0.3 * s.x, s.x, 0.05, 0.16, 0.008, np.exp(-(((s.y - 0.13) / 0.06) ** 2)) + (0.9 if s.name.startswith("B") else 0.4) * np.exp(-(((s.y - 0.47) / 0.08) ** 2)), 95)
    s.crumple(0.0030, 0.10, 61, 0.55 + 0.9 * np.exp(-(((s.y - 0.47) / 0.12) ** 2)))
    s.seam("out1", "out2", stitch=0.007, seed=21)
    s.seam("in", stitch=0.007, seed=22)
    s.seam("rise", stitch=0.007, seed=23)
    s.hem("hem", wide=0.030, rows=3, seed=24)
    knee = np.exp(-(((s.y - 0.47) / 0.10) ** 2) - ((s.x - 0.15) / 0.10) ** 2)
    if s.name.startswith("F"):
        s.dirt += 0.75 * knee * (0.35 + 0.65 * noise(s.p, 0.05, 74))
        s.colour *= 1 + 0.10 * knee[:, None]
    hem = np.exp(-s.y / 0.11)
    s.dirt += 1.5 * hem * (0.35 + 0.65 * noise(s.p, 0.05, 75))


def vest(s):
    s.base = VEST
    s.crumple(0.0015, 0.09, 62)
    s.seam("sideL", "sideR", stitch=0, seed=31) if s.name == "vback" else s.seam("side" + s.name[-1], stitch=0, seed=31)
    edges = [k for k in s.lines if k.startswith(("hem", "arm", "neck", "v", "middle", "round"))]
    s.seam(*[k for k in s.lines if k.startswith("top")], stitch=0.005, seed=32)
    d, a = s.side(*edges)
    s.high += 0.0012 * step(0.0, 0.004, d) * (1 - step(0.010, 0.012, d))
    s.stitches(d, 0.009, a, tone=1.5)
    s.pucker(d - 0.009, a, 0.012, 0.0009, 33)
    worn = np.exp(-((d / 0.0035) ** 2)) * (0.25 + 0.75 * noise(s.p, 0.03, 34))
    s.colour *= 1 + 0.95 * worn[:, None]
    if s.name == "vback":
        # centre seam, two long shaping seams, and the strap with its buckle
        for x0, bend in ((0, 0), (0.135, 1), (-0.135, 1)):
            line = x0 * (1 - 0.16 * bend * np.exp(-(((s.y - 0.22) / 0.16) ** 2)))
            d = s.x - line
            s.colour *= 1 - 0.40 * np.exp(-((d / 0.0014) ** 2))[:, None]
            s.high -= 0.0012 * np.exp(-((d / 0.0022) ** 2))
            s.pucker(d, s.y, 0.018, 0.0014, 35)
            s.stitches(np.abs(d), 0.005, s.y, tone=1.35)
        # the back under it: a hollow along the spine, two shoulder blades, and creases that run in to the strap
        x, blade = np.abs(s.x), np.exp(-(((np.abs(s.x) - 0.085) / 0.05) ** 2) - ((s.y - 0.43) / 0.075) ** 2)
        spine = np.exp(-((s.x / 0.024) ** 2)) * step(0.10, 0.22, s.y) * (1 - step(0.38, 0.52, s.y))
        under = np.exp(-(((x - 0.085) / 0.055) ** 2) - ((s.y - 0.335 + 0.25 * (x - 0.085)) / 0.035) ** 2)
        crease = np.sin((s.y - 0.21) / (0.035 + 0.35 * x) * 2.2 + 3 * noise(s.p, 0.10, 36)) * step(0.02, 0.07, x) * np.exp(-(((s.y - 0.21) / 0.09) ** 2))
        s.high += 0.011 * blade - 0.007 * spine + 0.0022 * crease
        s.colour *= (1 - 0.30 * spine - 0.24 * under + 0.16 * blade + 0.10 * crease)[:, None]
        y = 0.215 - 0.016 * np.cos(np.clip(np.abs(s.x) / 0.13, 0, 1) * np.pi / 2)
        half = np.interp(np.abs(s.x), [0, 0.13], [0.0125, 0.017])
        on = np.abs(s.x) < 0.135
        d = np.abs(s.y - y) - half
        s.high += on * 0.0024 * (1 - step(-0.0014, 0.0004, d))
        s.colour *= 1 - 0.60 * (np.exp(-(((d - 0.0012) / 0.0022) ** 2)) * on)[:, None]
        s.stitches(-d, 0.003, s.x, on, tone=1.5)
        s.colour *= 1 + 0.5 * (np.exp(-((d / 0.0015) ** 2)) * on * noise(s.p, 0.02, 36))[:, None]
        # the cloth is drawn towards the strap
        s.high += 0.004 * (noise(np.c_[s.y * 2.2, 0 * s.y + np.sign(s.x)], 0.05, 37, 2) - 0.5) * np.exp(-(((s.y - y) / 0.05) ** 2)) * (d > 0) * np.exp(-((s.x / 0.16) ** 2))
        bx, by = np.abs(s.x) - 0.017, np.abs(s.y - y) - 0.0185
        ring = np.maximum(bx, by)
        metal = band(ring, -0.0018, 0.0018) + band(s.x, 0.002, 0.0012) * (by < 0)
        metal = np.clip(metal, 0, 1)
        s.colour = s.colour * (1 - metal[:, None]) + np.array([0.30, 0.26, 0.19]) / s.base * metal[:, None]
        s.high += 0.0022 * metal
        s.colour *= 1 - 0.55 * np.exp(-(((ring - 0.001) / 0.0025) ** 2))[:, None] * (1 - metal[:, None])
        s.dirt += 0.35 * np.exp(-(((s.y - 0.52) / 0.13) ** 2)) * noise(s.p, 0.10, 76)
    else:
        side = 1 if s.name[-1] == "L" else -1
        x = s.x * side
        slope = (x - 0.155) * 0.16
        keep = s.y.copy(), s.x.copy()
        s.y, s.x = keep[0] - slope, x
        d = s.patch(0.088, 0.222, 0.135, 0.158, high=0.0022, stitch=0.003)
        s.colour *= 1 - 0.55 * (np.exp(-(((s.y - 0.1595) / 0.0016) ** 2)) * band(s.x, 0.155, 0.066))[:, None]
        s.high -= 0.0016 * np.exp(-(((s.y - 0.12) / 0.03) ** 2) - ((s.x - 0.155) / 0.06) ** 2)
        s.dirt += 0.5 * np.exp(-(((s.y - 0.15) / 0.02) ** 2)) * band(s.x, 0.155, 0.07, 0.01)
        if side > 0:
            s.patch(0.098, 0.190, 0.372, 0.390, high=0.0018, stitch=0.003)
        s.y, s.x = keep
        for k in range(4):
            y = 0.045 + k * 0.085
            if side < 0:
                hole = band(s.y, y, 0.0009) * band(x, 0.030, 0.008)
                s.colour *= 1 - 0.6 * hole[:, None]
                s.stitches(np.hypot(np.maximum(np.abs(x - 0.030) - 0.008, 0), s.y - y), 0.002, s.x + s.y, tone=1.5)
            else:
                s.button(0.030, y, 0.0085, (0.055, 0.04, 0.03))
        s.dirt += 0.35 * np.exp(-((s.y / 0.05) ** 2)) * noise(s.p, 0.06, 77)
    s.dirt += 0.22 * noise(s.p, 0.16, 78) ** 2


def scarf(s):
    """A woven check of thin dark threads in pale cotton, with a dark band near both ends."""
    s.base = SCARF
    s.crumple(0.0016, 0.03, 63)
    long = s.lines["b"][:, 1].max()
    end = np.minimum(s.y, long - s.y)
    edge = np.minimum(s.x, s.lines["a"][:, 0].max() - s.x)
    wave = lambda v: 0.0012 * (noise(np.c_[v, 0 * v], 0.03, 41, 2) - 0.5)
    lines = 0
    for v, w in ((s.x, s.y), (s.y, s.x)):
        q = (v + wave(w)) % 0.0095
        lines = lines + band(q, 0.0047, 0.0014, 0.0010)
    bars = band(end, 0.075, 0.010) + band(end, 0.110, 0.004) + band(end, 0.048, 0.004) + band(edge, 0.012, 0.003)
    ink = np.clip(0.50 * lines + 0.72 * bars, 0, 0.92)
    ink *= 0.75 + 0.25 * noise(s.p, 0.05, 42)
    s.colour *= 1 - ink[:, None] * np.array([0.84, 0.88, 0.90])
    s.hem("a", "c", wide=0.008, seed=43)
    s.hem("b", "d", wide=0.005, seed=44)
    s.dirt += 0.25 * noise(s.p, 0.12, 79)


PAINT = dict(shirt=(shirt, "linen", 1.0, 0.8), trousers=(trousers, "linen", 1.0, 0.8), vest=(vest, "wool", 1.0, 0.9), scarf=(scarf, "linen", 0.8, 0.7))


def paint(garment, s, scans, shade):
    """Colour (linear) of every texel, and leaves the relief in s.high and s.slope. shade: how open the place is, 0 to 1."""
    work, scan, strong, relief = PAINT[garment]
    work(s)
    weave, slope = scans[scan].at(s.p)
    s.slope = slope * relief
    c = s.base * s.colour * (1 + strong * (weave - 1))[:, None]
    # uneven washing, sun on the shoulders, and slubs
    c *= (0.78 + 0.44 * noise(s.p, 0.20, 51))[:, None] * (0.95 + 0.10 * noise(s.p * [1, 6], 0.03, 52))[:, None]
    up = np.clip(s.normal[:, 1], 0, 1) * step(1.15, 1.45, s.at[:, 1])
    c = c * (1 + 0.22 * up)[:, None] + 0.012 * up[:, None]
    # grime where hands and neck touch, dust from below and on what faces up
    low = 1 - step(0.05, 0.75, s.at[:, 1])
    grime = np.clip(s.dirt, 0, 1) * 0.72
    c *= 1 - grime[:, None] * np.array([0.52, 0.60, 0.70])
    dust = np.clip(0.95 * low * (0.35 + 0.95 * noise(s.p, 0.07, 53)) + 0.20 * up * noise(s.p, 0.09, 54) + 0.07 * noise(s.p, 0.14, 55), 0, 0.8)
    if garment == "vest":
        c, dust = c * 0.72, dust * 0.6 + 0.03
    c = c * (1 - dust[:, None]) + DUST * 0.82 * dust[:, None]
    return np.clip(c * (0.52 + 0.48 * shade[:, None] ** np.array([1.0, 1.1, 1.2])), 0.002, 0.9)
