"""Pictures for sewn things: cloth, seams, leather, a radio. All drawn here, nothing taken from elsewhere."""
from mesh import *
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as E
class Sheet:
    """colour (as light, 0..1), height in dots and shade of one picture, drawn by the place of each dot on the body"""
    def __init__(s, size, skins, tone):
        s.n = size; s.col = np.ones((size, size, 3), np.float32) * tone; s.h = np.zeros((size, size), np.float32); s.sh = np.ones((size, size), np.float32); q = join('q', skins); a, on = raster(q, np.c_[q.pos, q.nor], size); a, d = spread(a, on); s.p, s.nr, s.on = a[..., :3], a[..., 3:], on; s.near = d < 10
    def line(s, d, wide, deep, dark, where=None):
        """a seam where d = 0, in metres"""
        k = np.exp(-(d / wide) ** 2) * (1 if where is None else where); s.h -= deep * k; s.sh *= 1 - dark * k
    def stitch(s, d, along, where=None): k = np.exp(-(d / .0011) ** 2) * (np.sin(along * 2 * np.pi / .006) > -.3) * (1 if where is None else where); s.h += .5 * k; s.col = s.col * (1 - .35 * k[..., None]) + np.array([.55, .5, .4]) * .35 * k[..., None]
    def weave(s, cell=2.2, high=.35, seed=3):
        y, x = np.mgrid[:s.n, :s.n]; t = np.sin((x + y) * np.pi / cell) * .5; r = np.random.default_rng(seed).random((s.n, s.n)) - .5; s.h += high * (t + G(r, .7) * 2); s.sh *= 1 + .05 * t + .10 * G(r, .8)
    def wear(s, amount=.10, seed=5): b = noise((s.n, s.n), s.n // 9, seed) * .6 + noise((s.n, s.n), s.n // 32, seed + 1) * .4; s.sh *= 1 + amount * 2 * (b - .5)
    def tile(s, box, col, height, shade=None):
        """a finished little picture at a place of its own"""
        x, y, w, h = (np.array(box) * s.n).round().astype(int); s.col[y:y + h, x:x + w] = col; s.h[y:y + h, x:x + w] = height; s.sh[y:y + h, x:x + w] = 1 if shade is None else shade; s.near[y:y + h, x:x + w] = True
    def out(s, f, folds=None, strength=1.6):
        """colour and normal picture; folds: slopes (x, y) of the cloth below"""
        n = bumps(s.h, strength) * 2 - 1; sl = n[..., :2] / n[..., 2:]
        if folds is not None: sl = sl + folds
        cav = np.clip((G(s.h, 3) - s.h) * .06, -.05, .16); c = np.clip(s.col * (s.sh - cav)[..., None], 0, 1); return save(f + '_c.webp', c, 86), save(f + '_n.webp', unit(np.dstack([sl, np.ones(sl.shape[:2])])) * .5 + .5, 88)
size_of = lambda box, n: (np.array(box[2:]) * n).round().astype(int)
def leather(box, n, tone, flap=None, seed=1):
    """a satchel seen from the front: flap, strap with buckle, stitched edges"""
    w, h = size_of(box, n); y, x = np.mgrid[:h, :w]; u, v = x / w, y / h * 1.333; r = noise((h, w), max(3, w // 60), seed); b = noise((h, w), max(6, w // 4), seed + 1); H = r * .5; S = .85 + .22 * b + .08 * r; c = np.ones((h, w, 3)) * tone
    if flap:
        front = v < 1; edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); low = flap + .06 * np.cos((u - .5) * np.pi); on = front & (v < low); H += 5 * sm(-.01, .01, low - v) * front; S *= 1 - .45 * np.exp(-((v - low - .015) / .02) ** 2) * front * (v > low); st = np.exp(-((edge - .05) / .008) ** 2) * front * (np.sin((u + v) * 150) > -.3); S *= 1 + .5 * st; st = np.exp(-((low - v - .035) / .008) ** 2) * on * (np.sin(u * 150) > -.3); S *= 1 + .5 * st; band = (abs(u - .5) < .055) & front & (v > flap * .45) & (v < low + .16); H += 5 * band; S *= np.where(band, .82, 1); ring = band & (abs(v - low - .045) < .035); hole = ring & (abs(v - low - .045) < .018) & (abs(u - .5) < .03); c[ring & ~hole] = [.52, .46, .34]; S = np.where(ring & ~hole, 1, S); S *= 1 + .3 * np.exp(-(edge / .03) ** 2) * front
    return c, H, S
def radio(box, n):
    w, h = size_of(box, n); y, x = np.mgrid[:h, :w]; u, v = x / w, y / h * 1.333; c = np.ones((h, w, 3)) * [.10, .105, .10]; H = np.random.default_rng(2).random((h, w)) * .6; S = np.ones((h, w)); f = v < 1; g = f & (v > .5) & (v < .92) & (abs(u - .5) < .36); H -= 3 * g * (np.sin(v * 95) > 0); S *= np.where(g & (np.sin(v * 95) > 0), .45, 1); d = f & (v > .14) & (v < .30) & (abs(u - .5) < .32); c[d] = [.30, .36, .24]; H -= 3 * d; k = f & (v > .35) & (v < .45) & (np.sin(u * 28) > .1) & (abs(u - .5) < .36); H += 3 * k; c[k] = [.17, .17, .165]; e = np.minimum(np.minimum(u, 1 - u), np.minimum(v, abs(1 - v))); S *= 1 + 1.2 * np.exp(-(e / .02) ** 2) * f; return c, H, S
def webbing(box, n, tone): w, h = size_of(box, n); y, x = np.mgrid[:h, :w]; H = 1.2 * np.sin(x * 2.1) * np.sin(y * 1.3); e = abs(x / w - .5); return np.ones((h, w, 3)) * tone, H + 2 * sm(.5, .42, e), (.85 + .1 * np.sin(y * 1.3)) * (1 - .4 * sm(.40, .46, e))
