"""Kaka Qurban: a long white shirt that falls wide, white trousers that end above the sandals, an old grey waistcoat that hangs open."""

import numpy as np


def measures(tool, m):
    if tool == "body":
        m.LEAN = 0.15
        return
    import layers
    import patterns as P

    P.SHIRT.update(hem=0.47, low=0.45, slit=0.34, shoulder=(0.212, 0.056), chest=0.31)
    P.TROUSERS.update(ankle=0.095, bottom=0.17, knee=0.285, extra=0.06)
    P.VEST.update(hem=0.80, gap=0.034, shoulder=(0.158, 0.056), chest=0.272, low=0.315, v=0.33, neck=0.09)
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
    paint.SHIRT = np.array([0.60, 0.565, 0.49])
    paint.TROUSERS = np.array([0.56, 0.525, 0.45])
    paint.VEST = np.array([0.128, 0.118, 0.113])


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
    sole = (suv[:, 1] > 0.73) & (suv[:, 1] < 0.856) & ((np.abs(suv[:, 0] - 0.272) < 0.025) | (np.abs(suv[:, 0] - 0.728) < 0.025))
    shoe = (suv[:, 1] > 0.86) & (suv[:, 0] > 0.217) & (suv[:, 0] < 0.785)
    out = [(d.hand & side(d.pos, s), 1.4, a, pic("c_plain", "n"), mean(b) / mean(a), here) for s in (1, -1)]
    out += [(on & side(spos, s), k, b, pic("elder_man", "n"), np.ones(3), his) for on, k in ((shoe, 1.85), (sole, 1.5)) for s in (1, -1)]
    return out
