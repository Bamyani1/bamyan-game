"""Latif: stocky, a wide short jumper of rust-red wool with ribbed bands, straight jeans with oil on the knees."""

import numpy as np

# The sewn collar stood up to 18 mm off his neck in front and lay 15 mm inside it at the back: in the two finished files it runs round the neck 2 to 5 mm off the skin and moves with it (its weights are those of the skin beneath). Whoever sews him again has to do that again.
JUMPER = dict(hem=0.885, rib=0.065, waist=0.258, top=1.482, low=0.312, chest=0.322, neck=0.080, drop=0.062, shoulder=(0.245, 0.050), deep=0.240, collar=(0.205, 0.030))
JUMPER["sleeve"] = dict(cap=0.09, long=0.475, wide=0.222, end=0.130, cuff=0.110, band=0.070, gather=0.24, reach=0.455)

ARMPIT = 14  # how often the armpit is smoothed (dress.py)
CUFF_END, WRIST = 0.018, 2.7  # past the wrist; how square the end of the cuff is (dress.py)
OWN_SHOES = True
HIDDEN = 0.945  # jeans above this height may never be seen (marks.py)


def measures(tool, m):
    if tool == "body":
        m.LEAN = -0.45
        return
    import cut
    import layers
    import patterns as P
    from cloth import Fabric

    wool = Fabric(0.42, 8e-5, bias=0.05, thick=0.009, worn=0.05)
    band = Fabric(0.50, 2e-4, bias=0.05, thick=0.008)
    P.shirt = lambda h, joints: cut.top(h, joints, JUMPER, wool, band)
    P.LEGS.__init__(0.42, 6e-5, bias=0.012, thick=0.005, worn=0.05)
    P.TROUSERS.update(waist=0.99, ankle=0.066, rise=0.30, top=0.268, bottom=0.215, knee=0.232, extra=0.035)
    layers.OVER, layers.STRIP = {"trousers": ("shirt",)}, {"trousers": 0.10}
    if tool == "finish":
        finish(m)


def finish(m):
    import paint

    m.SHEETS, m.ORDER = {"a": ("shirt", "trousers")}, ("trousers", "shirt")
    m.THICK.update(shirt=0.0045, trousers=0.003)
    paint.SCANS.update(denim=("denim_fabric_03", 0.271))
    paint.PAINT.update(shirt=(jumper, "wool", 0.5, 0.25), trousers=(jeans, "denim", 0.8, 0.6))
    plain = paint.paint

    def oiled(garment, s, scans, shade):
        """Jeans of the workshop: oil rather than dust of the road; the game itself lays dust on everybody below the knee."""
        if garment == "trousers":
            s.at = s.at + [0, 1.0, 0]
        return plain(garment, s, scans, shade)

    paint.paint = oiled
    paint.DUST = np.array([0.20, 0.155, 0.10])


def jumper(s):
    from paint import noise, step

    s.base = np.array([0.128, 0.039, 0.024])
    ribbed = s.name.startswith(("cuff", "rib")) or s.name == "collar"
    s.crumple(0.0012, 0.08, 62, 0.6)
    x, y = s.x, s.y
    if ribbed:  # two stitches up, two down
        w = 0.5 + 0.5 * np.sin(2 * np.pi * x / 0.0115)
        s.high += 0.0016 * step(0.15, 0.75, w)
        s.colour *= (0.62 + 0.45 * step(0.1, 0.7, w))[:, None]
    else:  # columns of small arrows
        c = x / 0.0062
        v = np.abs(c % 1 - 0.5) * 2
        r = (y / 0.0050 + (1 - v) * 0.7) % 1
        groove = np.exp(-(((1 - v) / 0.20) ** 2))
        s.high += 0.0008 * (1 - groove) + 0.0004 * np.sin(2 * np.pi * r)
        s.colour *= (1 - 0.30 * groove - 0.14 * (r < 0.25))[:, None]
    s.colour *= (0.82 + 0.36 * noise(s.p, 0.06, 90))[:, None] * (0.94 + 0.12 * noise(s.p, 0.004, 91, 1))[:, None]
    # seams lie as soft furrows; wool is not stitched where one can see it
    for names, k in ((("sideL", "sideR"), 0.4), (("topL", "topR"), 0.4), (("armL", "armR", "top1", "top2"), 0.55), (("in1", "in2"), 0.4), (("hem", "end", "neck", "top" if s.name.startswith("cuff") else "t"), 0.5)):
        names = [n for n in names if n in s.lines]
        if names and not (s.name == "collar"):
            d, _ = s.side(*names)
            s.colour *= 1 - k * np.exp(-((d / 0.0022) ** 2))[:, None]
            s.high -= 0.0012 * np.exp(-((d / 0.003) ** 2))
    if s.name.startswith("sleeve"):
        # worn thin and felted at the elbows, oil at the ends
        s.dirt += 0.5 * np.exp(-(((s.y - 0.29) / 0.07) ** 2)) * noise(s.p, 0.05, 92) + 0.5 * step(0.40, 0.50, s.y) * noise(s.p, 0.05, 93)
    if s.name.startswith("cuff"):
        s.dirt += 0.45
    if s.name == "front":
        s.dirt += 0.55 * step(0.62, 0.85, noise(s.p, 0.10, 94)) * (s.y < 0.35)
    if s.name.startswith("rib"):
        s.dirt += 0.25 * noise(s.p, 0.06, 95)


def jeans(s):
    from paint import noise, step

    s.base = np.array([0.060, 0.092, 0.150])
    front = s.name.startswith("F")
    s.crumple(0.0013, 0.05, 61, 0.35 + 0.9 * np.exp(-(((s.y - 0.47) / 0.10) ** 2)))
    thread = 1.9
    for names, on in ((("out1", "out2"), 1), (("in",), 1), (("rise",), 1)):
        d, a = s.seam(*names, stitch=0, seed=21)
        for at in (0.004, 0.010):
            s.stitches(d, at, a, on, tone=thread)
    s.hem("hem", wide=0.016, seed=24)
    # washed out where the leg bulges, pale edges of the creases, dark along the seams
    middle = np.exp(-(((s.x - 0.12) / 0.075) ** 2))
    fade = middle * (0.75 * np.exp(-(((s.y - 0.66) / 0.15) ** 2)) + 0.85 * np.exp(-(((s.y - 0.46) / 0.08) ** 2)) if front else 0.5 * np.exp(-(((s.y - 0.70) / 0.14) ** 2)))
    s.colour *= 1 + (np.array([1.5, 1.15, 0.8]) * fade[:, None]) * (0.7 + 0.5 * noise(s.p, 0.05, 25))[:, None]
    s.colour *= (0.85 + 0.30 * noise(s.p * [1, 0.35], 0.02, 26))[:, None]
    if front:
        k = np.exp(-(((s.y - 0.48) / 0.085) ** 2) - ((s.x - 0.115) / 0.080) ** 2)
        blot = step(0.25, 0.75, noise(s.p, 0.045, 27 if s.name[-1] == "L" else 37, 3)) * k
        wipe = step(0.55, 0.75, noise(s.p * [1, 0.5], 0.05, 28)) * np.exp(-(((s.y - 0.72) / 0.12) ** 2)) * 0.6
        oil = np.clip(0.75 * blot + 0.7 * wipe + 0.25 * k, 0, 0.85)[:, None]
        s.colour = s.colour * (1 - oil) + np.array([0.022, 0.019, 0.016]) / s.base * oil
    s.dirt += 0.35 * np.exp(-s.y / 0.08) * (0.4 + 0.6 * noise(s.p, 0.05, 75))
    s.colour *= 0.80


def rim(x, tris):
    import layers

    return layers.rim_of(len(x), tris)


def limbs(d):
    """Hands and shoes of c_plain; the shoes of dark, oily leather."""
    from PIL import Image

    pic = lambda k: Image.open(f"{d.os.path.dirname(d.today)}/c_plain_body_{k}.webp").convert("RGB")
    c, n, here = pic("c"), pic("n"), (d.pos, d.nor, d.uv, d.ix, d.W, 1024)
    side = lambda s: d.pos[:, 0] * s > 0
    sole = d.foot & (d.uv[:, 1] < 0.856)
    laces = d.foot & (d.uv[:, 0] > 0.30) & (d.uv[:, 0] < 0.32) & (d.uv[:, 1] > 0.90) & (d.uv[:, 1] < 0.915) & (d.group("Calf") > 0.1)
    shoe = d.foot & ~sole & ~laces
    out = [(d.hand & side(s), 1.4, c, n, np.ones(3), here) for s in (1, -1)]
    return out + [(on & side(s), k, c, n, np.array(t), here) for on, k, t in ((shoe, 1.75, (0.62, 0.52, 0.45)), (sole, 1.4, (0.6, 0.55, 0.5))) for s in (1, -1)]
