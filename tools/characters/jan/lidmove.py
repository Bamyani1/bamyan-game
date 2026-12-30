"""How his lids shut with the blink of the game: joints of the lids that move straight (face.ts), so every point gets one weight for the upper and one for the lower lid.
In the game F.shut = [DOWN, HANG, OUT] in metres (OUT, how far the lid comes forward, takes the place of the fixed 0.0035 there); a lower lid rises 1.6 mm at the full weight."""
import numpy as np
DOWN, HANG, OUT, RISE = 15., 2.9, 1.6, 1.6
soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
class Lids:
    def __init__(self, e, r):
        """e: eye.Eye, r: what eye.build made."""
        P = r['points'][:r['base']].reshape(r['rows'], r['n'], 3); U = r['UP']; self.r, self.P, self.U = r, P, U; order = lambda q: q[np.argsort(q[:, 0])]
        self.up, self.low, self.fold = order(P[3, :U + 1]), order(np.r_[P[1, U:], P[1, :1]]), order(P[10, :U + 1]); self.a, self.b = self.up[0, 0], self.up[-1, 0]; self.rows = np.interp(np.arange(r['rows'] + 1), [0, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15], [1, 1, .97, .84, .66, .46, .31, .24, .19, .12, .05, 0])   # above the fold little moves: the lid itself unrolls
        self.own = np.interp(np.arange(r['rows'] + 1), [2, 3, 10, 12.5], [0, 1, 1, 0])   # so much of a row belongs to the lid that a blink shows
    def z(self, l, x): return np.interp(x, l[:, 0], l[:, 2])
    def lift(self, x): return 1.1 * soft(np.minimum(x - self.a, self.b - x) / 6)
    def fall(self, x): o = self.z(self.up, x) - self.z(self.low, x); return np.maximum(o - self.lift(x) + .45 * soft(o / 2), 0) * (x > self.a) * (x < self.b)
    def patch(self):
        """Weights (upper, lower) of the points of the patch."""
        r, n, U = self.r, self.r['n'], self.U; E = self.P[3]; f = np.where(np.arange(n) <= U, self.fall(E[:, 0]), 0); up = np.zeros(len(r['points'])); low = np.zeros(len(r['points'])); g = np.outer(self.rows[:-1], f); up[:r['base']] = g.ravel()
        l = np.where(np.arange(n) >= U, self.lift(E[:, 0]), 0); l[0] = 0; low[:r['base']] = np.outer(np.interp(np.arange(r['rows']), [0, 3, 10, 14, 15], [1, 1, .5, .05, 0]), l).ravel(); return up / DOWN, low / RISE
    def lash(self, q, root):
        """Weights of the lashes: q points, root the place on the lid of every point (x, d, z). The tips go further than the roots, so the hairs hang when the eye is shut."""
        top = self.up_or(root); f = self.fall(root[:, 0]); long = np.linalg.norm(q - root, axis=1); return np.where(top, np.minimum(f + np.minimum(1.1 * long, 6.) * soft(f / 6), DOWN), 0) / DOWN, np.where(top, 0, self.lift(root[:, 0])) / RISE
    def up_or(self, root): return np.abs(root[:, 2] - self.z(self.up, root[:, 0])) < np.abs(root[:, 2] - self.z(self.low, root[:, 0]) + .8)
def shut(q, up, low, b):
    """The points (x, d, z in mm) with the eye shut by b, 0 to 1, moved as the game moves them."""
    q = q.copy(); q[:, 2] += -b * DOWN * up + b * RISE * low; q[:, 1] += b * OUT * up; return q
