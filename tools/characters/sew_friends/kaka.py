"""Kaka Qurban: a long white shirt that falls wide, white trousers that end above the sandals, an old grey waistcoat that hangs open."""

import numpy as np


def measures(tool, m):
    if tool == "body":
        m.LEAN = 0.15
        return
    import layers
    import patterns as P

    import cut

    shirt = dict(hem=0.514, tail=0.03, top=1.485, low=0.45, ahead=0.04, chest=0.285, slit=0.27, neck=0.078, shoulder=(0.194, 0.045), deep=0.255, collar=(0.21, 0.034), sleeve=dict(cap=0.08, wide=0.20, long=0.497, reach=0.477, cuff=0.124))
    P.shirt = lambda h, joints: cut.top(h, joints, shirt, P.COTTON, P.CUFF)
    P.TROUSERS.update(ankle=0.10, bottom=0.185, knee=0.28, extra=0.03)
    P.VEST.update(hem=0.83, gap=0.034, shoulder=(0.148, 0.053), chest=0.262, low=0.315, v=0.33, neck=0.084)
    P.COTTON.worn = 0.055
    sewn = P.vest

    def vest(h, joints):
        g = sewn(h, joints)
        g.knots = []  # no button is closed
        return g

    P.vest = vest
    layers.OVER = {"shirt": ("vest",), "trousers": ("shirt",)}
    # The shirt stays whole under the waistcoat: in the cold months the game sews his jacket from it. The trousers show through the slits.
    layers.STRIP = {"shirt": 9, "trousers": 0.36}
    if tool == "finish":
        finish(m)


def finish(m):
    import paint

    m.SHEETS = {"a": ("shirt", "trousers"), "b": ("vest",)}
    m.ORDER = ("trousers", "shirt", "vest")
    plain = paint.paint

    def calm(garment, s, scans, shade):
        """On white cloth painted folds and uneven washing look like stains: most of that is left to the light."""
        c = plain(garment, s, scans, shade)
        return c if garment == "vest" else s.base * (c / s.base) ** 0.62

    paint.paint = calm
    paint.SHIRT = np.array([0.60, 0.565, 0.49])
    paint.TROUSERS = np.array([0.56, 0.525, 0.45])
    paint.VEST = np.array([0.128, 0.118, 0.113])


INSIDE = 0.093  # his legs under the shirt: the game keeps the hanging shirt 11.6 cm away from the middle of the thigh
BUTTON = 0.030  # from the edge, as paint.py draws them
ARMPIT = 14  # how often the armpit is smoothed (dress.py)
FREE_NECK = True  # his collar stands free of the neck as it was sewn (dress.py)
CUFF_END, WRIST = 0.015, 2.7  # past the wrist; how square the end of his cuff is (dress.py)
SLITS = True  # his shirt hangs free (dress.py)
OWN_SHOES = False  # he wears the sandals of elder_man, not the shoes of c_plain that his trousers were sewn round
HIDDEN = 0.88  # trousers above this height may never be seen (marks.py)


def rim(x, tris):
    import layers

    return layers.rim_of(len(x), tris)


def limbs(d):
    """The finer hands of c_plain in the colour of his own, and his own sandals: (which points, how much larger in the picture, picture, relief, tone, where from)."""
    from PIL import Image

    own = d.json.load(open(d.os.path.dirname(d.today) + "/elder_man.json"))
    q = next(p for p in own["parts"] if p["name"] == "elder_man_body")
    pic = lambda f, k: Image.open(f"{d.os.path.dirname(d.today)}/{f}_body_{k}.webp").convert("RGB")
    a, b = pic("c_plain", "c"), pic("elder_man", "c")
    mean = lambda im: np.median(np.asarray(im, float)[880:1010, 20:215].reshape(-1, 3), 0)
    here = d.pos, d.nor, d.uv, d.ix, d.W, 1024
    spos, snor, suv, six, sW = d.numbers(q)
    his = spos, snor, suv, six, sW, 1024
    side = lambda v, s: v[:, 0] * s > 0
    foot = sW[:, [i for i, n in enumerate(d.J) if "Foot" in n or "Toe" in n]].sum(1) > 0.2
    sole = foot & (suv[:, 1] < 0.8565) & (suv[:, 1] > 0.73)
    shoe = foot & (suv[:, 1] > 0.86)
    out = [(d.hand & side(d.pos, s), 1.4, a, pic("c_plain", "n"), mean(b) / mean(a), here) for s in (1, -1)]
    out += [(on & side(spos, s), k, b, pic("elder_man", "n"), np.ones(3), his) for on, k in ((shoe, 1.85), (sole, 1.5)) for s in (1, -1)]
    return out


def sewn_on(d):
    """What has a thickness of its own: (sheet, garment, piece, outline on the pattern, height in metres)."""
    disc = lambda x, y, r=0.0066, n=10: [(x + r * np.cos(a), y + r * np.sin(a)) for a in np.arange(n) * 2 * np.pi / n]
    out = []
    for S, side in (("L", 1), ("R", -1)):
        slope = lambda x: (x - 0.155) * 0.16
        rows = [(0.088, 0.222, 0.135, 0.158)] + ([(0.098, 0.190, 0.372, 0.390)] if side > 0 else [])
        for x0, x1, y0, y1 in rows:
            xs = np.linspace(x0, x1, 7)
            edge = [(x, y0 + slope(x)) for x in xs] + [(x, y1 + slope(x)) for x in xs[::-1]]
            out.append(("b", "vest", "vfront" + S, [(x * side, y) for x, y in edge][::side], 0.0038))
    out += [("b", "vest", "vfrontL", disc(BUTTON, 0.045 + k * 0.085, 0.0085), 0.0045) for k in range(4)]
    neck = d.P["shirt_flat"][d.P["shirt_piece"] == 0]
    top = neck[np.abs(neck[:, 0]) < 0.004, 1].max()
    return out + [("a", "shirt", "front", disc(0, top - 0.03 - 0.085 * k), 0.0028) for k in range(4)]
