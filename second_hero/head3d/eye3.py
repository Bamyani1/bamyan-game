"""Laila's eyes, built anew inside the ninth ring round the old ones: lids with an edge of real thickness, a fold where the photo has it, the pink corner at the nose, an eyeball of real size.
The heights of lids and corners follow the scanned eye of ICT-FaceKit (MIT licence, github.com/USC-ICT/ICT-FaceKit), everything seen from the front follows the photo (trace3.py).
Lengths are millimetres round the middle of the eyeball: x away from the nose, d towards the viewer, z up; `px` are pixels of f3.png."""
import numpy as np, lines, skin
from collections import defaultdict
from scipy.interpolate import PchipInterpolator, RBFInterpolator, CubicSpline
from almond import seen, STRENGTH
R, BULGE, IRIS = 12.0, 1.35, 5.72      # radius of the white, how far the clear front stands out, radius of the iris
UP, LOW = 52, 60                       # columns along the upper and the lower lid
soft = lambda x: (lambda y: y * y * (3 - 2 * y))(np.clip(x, 0, 1))
def ball(x, z):
    """How far the eyeball reaches at this place, with its clear front."""
    r2 = x * x + z * z; r = np.sqrt(r2); return np.sqrt(np.maximum(R * R - r2, 0)) + BULGE * (1 - soft((r - .5) / 6.6))
def smooth(line, t):
    q = np.asarray(line, float); s = lines.share(q); return np.stack([PchipInterpolator(s, q[:, k])(t) for k in (0, 1)], 1)
class Eye:
    def __init__(self, H, p, k, cam):
        """H: skin.Head, p: its points after the rounding, k: L or R, cam: metres to pixels of the photo."""
        self.k, self.s, self.cam, self.H, self.p = k, 1 if k == 'L' else -1, cam, H, p; T = self.T = seen(k); c0, r0 = H.ball[k]
        self.c = self.at(np.array([T['pupil']]), np.array([c0[1] * 1000 - r0 * 1000 - .55]))[0]; self.c[1] += R + BULGE   # the front of the eye stays where it was
        self.c /= 1000; self.old = p[H.lid[k]]                          # [column, ring]
    def at(self, px, y):
        """Where the ray of a pixel meets the depth y (mm, backwards): mm in the axes of the tools."""
        q = np.zeros((len(px), 3)); q[:, 1] = y; q[:, 2] = 1637; q[:, 0] = 29 * self.s
        for _ in range(4):
            f = self.cam(q / 1000); e = 1e-1; J = np.stack([(self.cam((q + d) / 1000) - f) / e for d in (np.array([e, 0, 0]), np.array([0, 0, e]))], -1); q[:, [0, 2]] += np.linalg.solve(J, (px - f)[..., None])[..., 0]
        return q
    def own(self, m):
        """mm of the tools to x, d, z of this eye."""
        q = np.asarray(m) - self.c * 1000; return np.stack([q[..., 0] * self.s, -q[..., 1], q[..., 2]], -1)
    def back(self, q): q = np.asarray(q); return np.stack([q[..., 0] * self.s, -q[..., 1], q[..., 2]], -1) + self.c * 1000
    def put(self, px, d):
        """x, d, z for pixels at given heights d."""
        return self.own(self.at(np.asarray(px, float), self.c[1] * 1000 - np.asarray(d, float)))
    def flat(self, px): return self.put(px, np.full(len(px), 11.))[:, [0, 2]]      # mm in the plane of the face

# how far the front edge of the lids stands forward, by the place between the corners (from the scan)
LIP_UP = np.array([(11.7, 5.6), (11, 7.0), (10, 8.8), (9, 9.9), (8, 10.9), (6.8, 11.8), (5.4, 12.6), (3.9, 13.2), (2.4, 13.6), (1, 13.75), (-.1, 13.75), (-1.4, 13.6), (-2.7, 13.3), (-4, 12.8), (-5.4, 12.2), (-6.7, 11.6), (-8.5, 11.05), (-10.5, 10.75), (-12.5, 10.8), (-14.2, 11.1)])[::-1]
LIP_LOW = np.array([(11.7, 5.6), (11, 6.5), (10, 7.9), (9, 8.9), (7.9, 9.7), (6.6, 10.5), (5.1, 11.3), (3.9, 11.8), (2.4, 12.2), (1, 12.4), (-.5, 12.45), (-2, 12.3), (-3.3, 12.1), (-4.5, 11.8), (-6.4, 11.3), (-8, 11.0), (-10, 10.8), (-12.5, 10.85), (-14.2, 11.1)])[::-1]
BAY = np.array([(-14.4, 10.3), (-13.4, 9.75), (-12.3, 9.55), (-11.4, 9.2), (-10.6, 8.4), (-9.9, 7.4), (-9.0, 6.6)])      # ground of the pink corner
BAG = np.array([(15.6, -2.2), (15.0, -4.6), (13.2, -7.4), (10.4, -9.6), (6.6, -11.2), (2.0, -12.0), (-2.6, -11.8), (-7.0, -10.9), (-10.8, -9.7), (-13.6, -8.2), (-14.7, -6.2)])   # the lower half of the second ring, below the lower lid
along = lambda T, x: PchipInterpolator(T[:, 0], T[:, 1])(np.clip(x, T[0, 0], T[-1, 0]))
SKIN_IN = [0., .05, .16, .36, .58, .78, .92, 1.]                         # from the edge of the lid to the fold
SKIN_OUT = [.10, .24, .46, .72]                                          # from the fold to the old skin


def build(e, piece, ring9, normal):
    """New skin round one eye. piece, normal: the finer skin of the head; ring9: its points on the ninth ring, starting at the outer corner, first along the upper half, two for a column.
    Returns points (mm of the tools), faces, the pixel that each point is painted from, marks (row numbers) and what else needs to know."""
    T, n = e.T, UP + LOW; b = e.own(piece[ring9] * 1000); Bpx = e.cam(piece[ring9])
    half = np.r_[np.arange(0, UP + 1, 2) // 2, np.arange(2, LOW, 2) // 2 + UP // 2]; assert len(ring9) == n // 2
    def shares(m, ids):
        q = Bpx[ids % len(Bpx)]; s = lines.share(q); return .55 * np.linspace(0, 1, m + 1) + .45 * np.interp(np.linspace(0, 1, m + 1), np.linspace(0, 1, len(s)), s)
    tu, tl = shares(UP, np.arange(0, UP // 2 + 1)), shares(LOW, np.arange(UP // 2, UP // 2 + LOW // 2 + 1))[:]
    tl = 1 - tl[::-1]                                                    # the lower lines also run from the outer corner inwards
    join = lambda a, c: np.r_[a, c[::-1][1:-1]]                           # upper lid out to in, lower lid in to out
    E = join(smooth(T['up'], tu), smooth(T['low'], tl)); foldU = smooth(T['fold'], tu)
    toP = lambda q: e.cam(e.back(np.c_[q[:, 0], np.full(len(q), 11.), q[:, 1]]) / 1000)
    ends = e.flat(np.array([T['fold'][0], T['fold'][-1]], float)); bag = BAG.copy(); w = np.linspace(0, 1, len(bag))[:, None]; bag += (ends[0] + [.35, -1.4] - bag[0]) * (1 - w) ** 3 + (ends[1] + [-.4, -1.8] - bag[-1]) * w ** 3; bag = np.r_[ends[:1], bag, ends[1:]]
    foldL = smooth(toP(bag), tl); F = join(foldU, foldL)
    Bn = np.zeros((n, 2)); Bn[::2] = Bpx; Bn[1::2] = (Bpx + np.roll(Bpx, -1, 0)) / 2
    fE, fF = e.flat(E), e.flat(F); upper = np.arange(n) <= UP
    lip = np.where(upper, along(LIP_UP, fE[:, 0]), along(LIP_LOW, fE[:, 0]))
    if STRENGTH: old = e.flat(join(*(smooth(seen(e.k, 0)[a], t_) for a, t_ in (('up', tu), ('low', tl))))); lip = lip + .6 * np.maximum(ball(fE[:, 0], fE[:, 1]) - ball(old[:, 0], old[:, 1]), 0) * soft((10.5 - np.abs(fE[:, 0])) / 3)   # a lid that lies lower lies on a rounder place of the ball
    # the height of the skin as one smooth sheet through the lids and the face around
    q = e.own(piece * 1000); front = (q[:, 1] > -6) & (-normal[:, 1] > .30) & (np.abs(q[:, 0]) < 26) & (np.abs(q[:, 2] + 2) < 28); far = np.min(np.linalg.norm(q[:, None, [0, 2]] - np.r_[fF, b[:, [0, 2]]][None], axis=-1), 1)
    import matplotlib.path as mp
    out = front & ~mp.Path(b[:, [0, 2]]).contains_points(q[:, [0, 2]]) & (far < 7); out[ring9] = True
    C, D = [q[out][:, [0, 2]]], [q[out][:, 1]]
    k = np.arange(0, n, 2); C.append(fE[k]); D.append(lip[k])
    up = np.arange(2, UP - 1, 2); mid = soft(np.minimum(tu[up], 1 - tu[up]) / .2)
    for u, h in ((.45, .28), (.8, .22)): C.append(fE[up] * (1 - u) + fF[up] * u); D.append(lip[up] + h * mid - .9 * u * soft((fE[up, 0] - 6) / 6) - 0 * mid)
    lo = np.arange(UP + 4, n - 3, 2); x = fE[lo, 0]; C.append(fE[lo] * .75 + fF[lo] * .25); D.append(lip[lo] + .12 - .35 * soft((x - 6) / 6))
    C, D = np.concatenate(C), np.concatenate(D); _, one = np.unique(np.round(C, 2), axis=0, return_index=True); sheet = RBFInterpolator(C[one], D[one], kernel='thin_plate_spline', smoothing=.02, neighbors=160)
    rows, px = [], []
    strong = np.r_[soft(np.minimum(tu / .16, (1 - tu) / .12)), np.zeros(LOW - 1)]          # the fold runs out at both ends
    def height(P, s):
        f = e.flat(P); d = sheet(f); return d + strong * (-.34 * np.exp(-(s / .46) ** 2) + (.30 + .40 * STRENGTH) * np.exp(-((s - 1.0 - .3 * STRENGTH) / (.75 + .5 * STRENGTH)) ** 2) * (s > 0) + .10 * np.exp(-((s + .9) / .6) ** 2))
    L1 = np.linalg.norm(fF - fE, axis=1)
    for u in SKIN_IN: P = E + (F - E) * u; rows.append(e.put(P, height(P, -(1 - u) * L1) - (.16 if u == 0 else 0))); px.append(P)
    L2 = np.linalg.norm(e.flat(Bn) - fF, axis=1)
    for u in SKIN_OUT: P = F + (Bn - F) * u; rows.append(e.put(P, height(P, u * L2))); px.append(P)
    # inside: the edge of the lid, then under it
    mm = 5.72; W = join(np.zeros((UP + 1, 2)), smooth(np.r_[[T['low'][0]], T['wet'], [T['low'][-1]]], tl)); inner = soft((-7.2 - fE[:, 0]) / 2.6)
    down = np.array([0, 1.]) * mm; open_ = np.abs(np.interp(E[:, 0], *(np.array(T['low'], float)[np.argsort(np.array(T['low'])[:, 0])].T)) - np.interp(E[:, 0], *(np.array(T['up'], float)[np.argsort(np.array(T['up'])[:, 0])].T))) / mm
    W[:UP + 1] = E[:UP + 1] + down * (-.10 + .62 * inner[:UP + 1, None]) * soft(open_[:UP + 1, None] / 1.2 + .1)
    W[[0, UP]] = E[[0, UP]] + [[1.2 * -e.s, 0], [1.6 * e.s, -.6]]
    if STRENGTH: x_ = e.flat(W)[:, 0]; W[:, 0] -= np.maximum(x_ - 6, 0) * max(1 - 4.9 / (x_.max() - 6), 0) * e.s * mm   # beyond the ball there is no white: the wet edge of the lids covers that corner
    def ground(f):
        d = ball(f[:, 0], f[:, 1]); x = f[:, 0] - np.minimum(.20 * (f[:, 1] + 3.0) ** 2, 1.3); k = soft((-9.35 - x) / 2.3); bay = along(BAY, x) + .55 * np.exp(-((x + 12.1) / 1.15) ** 2 - ((f[:, 1] + 4.4) / 1.1) ** 2); near = ball(np.maximum(f[:, 0], -9.9), np.maximum(f[:, 1], -5.0))
        return np.where(x < -8.2, (1 - k) * near + k * bay - .9 * soft((x + 9.55) / .7), d + .04)
    fW = e.flat(W); gW = ground(fW); gW = np.where(fE[:, 0] < -8.2, gW, ball(fW[:, 0], fW[:, 1]) + .05); gW = np.minimum(gW, lip - .35)
    gW[0] = min(lip[0] - .5, 5.2); M = E * .45 + W * .55; ri = [e.put(M, gW * .5 + lip * .5 + .06), e.put(W, gW)]
    sign = np.where(upper, 1., -1.); deepf = np.c_[fW[:, 0] * .97, fW[:, 1] + sign * 2.4]; deep = np.c_[deepf[:, 0], np.sqrt(np.maximum(R * R - (deepf ** 2).sum(1), 4)) - .05, deepf[:, 1]]; deep[UP] = ri[1][UP] - [.2, .9, 0]; deep[0] = [min(ri[1][0, 0] - 1.2, 10.6), 3.6, ri[1][0, 2]]   # behind the ball, so that no gap shows from the side
    inset = lambda h: E + np.where(upper[:, None], down, -down) * np.minimum(h, .30 * open_)[:, None]
    pM = np.where(upper[:, None], inset(.35), M); pW = np.where(upper[:, None] & (inner[:, None] < .5), inset(.75), W); pD = pW + np.where(upper[:, None], down, -down) * np.minimum(1.2, .16 * open_)[:, None]
    rows = [deep, ri[1], ri[0]] + rows; px = [pD, pW, pM] + px; NR = len(rows)
    P = np.stack([*rows]); X = np.stack(px); pts, pix = P.reshape(-1, 3), X.reshape(-1, 2); at = lambda r, j: r * n + j % n; faces = []
    for r in range(NR - 1):
        for j in range(n): faces.append([at(r, j), at(r, j + 1), at(r + 1, j + 1), at(r + 1, j)])
    base = NR * n                                                         # the points of the old skin follow
    for i in range(n // 2): a, c = base + i, base + (i + 1) % (n // 2); r = NR - 1; faces += [[at(r, 2 * i), at(r, 2 * i + 1), a], [at(r, 2 * i + 1), c, a], [at(r, 2 * i + 1), at(r, 2 * i + 2), c]]
    # the pink corner: a small ground between both lids
    K = max(k for k in range(1, 40) if fE[UP - k, 0] < -8.0 and fE[UP + k, 0] < -8.0); S = 10; fill, fpx, start = [], [], base + n // 2; idx = {}
    for k in range(1, K + 1):
        a, c = W[UP - k], W[UP + k]
        for i in range(S + 1):
            if i in (0, S): idx[k, i] = at(1, UP - k if i == 0 else UP + k); continue
            idx[k, i] = start + len(fill); u = i / S; q_ = a * (1 - u) + c * u; fill.append(q_); 
    fill = np.array(fill); ff = e.flat(fill); u_ = np.tile(np.arange(1, S) / S, K); gf = ground(ff); ga = np.repeat(gW[UP - np.arange(1, K + 1)], S - 1); gc = np.repeat(gW[UP + np.arange(1, K + 1)], S - 1); fp = e.put(fill, gf)
    for i in range(S): faces.append([at(1, UP), idx[1, i], idx[1, i + 1]])
    for k in range(1, K):
        for i in range(S): faces.append([idx[k, i], idx[k + 1, i], idx[k + 1, i + 1], idx[k, i + 1]])
    return dict(points=np.r_[pts, e.own(piece[ring9] * 1000), fp], px=np.r_[pix, Bpx, fill], faces=faces, n=n, rows=NR, base=base, start=start, E=E, F=F, W=W, B=Bn, lip=lip, K=K, UP=UP, tu=tu, tl=tl, strong=strong)


def globe(fine=1):
    """The eyeball: points (x, d, z), faces, and for every point the angle from the middle of the pupil and the angle round it."""
    n = (24, 48, 72)[fine]; a = np.r_[np.linspace(0, .62, (8, 15, 26)[fine]), np.linspace(.62, 1.5, (6, 13, 20)[fine])[1:]]; b = np.linspace(0, 2 * np.pi, n, endpoint=False)
    A, Bq = np.repeat(a, n), np.tile(b, len(a)); r = R * np.sin(A); d = R * np.cos(A) + BULGE * (1 - soft((r - .5) / 6.6)) * (A < 1.5)
    f = [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(1, len(a) - 1) for j in range(n)] + [[0, n + j, n + (j + 1) % n] for j in range(n)]
    return np.c_[r * np.cos(Bq), d, r * np.sin(Bq)], f, np.c_[A, Bq]


def out(q):
    """Which way the eyeball looks at its points (x, d, z)."""
    r = np.hypot(q[:, 0], q[:, 2]); h = lambda x: np.sqrt(np.maximum(R * R - x * x, 1e-3)) + BULGE * (1 - soft((x - .5) / 6.6)); g = (h(r + .02) - h(np.maximum(r - .02, 0))) / (r + .02 - np.maximum(r - .02, 0)); n = np.c_[-g * q[:, 0] / np.maximum(r, 1e-6), np.ones(len(q)), -g * q[:, 2] / np.maximum(r, 1e-6)]
    n = np.where((r < 10.8)[:, None], n, np.c_[q[:, 0], q[:, 1], q[:, 2]]); return n / np.linalg.norm(n, axis=1, keepdims=True)
def shade(e, r, q):
    """What the lids and lashes keep from the eyeball: a soft shade under the upper lid, little below, warmer at both corners. A factor for every point."""
    f = e.flat(r['E']); up, low, W = f[:UP + 1], np.r_[f[UP:], f[:1]], e.flat(r['W']); z = lambda l: np.interp(q[:, 0], np.sort(l[:, 0]), l[np.argsort(l[:, 0]), 1]); u, l = z(up) - q[:, 2], q[:, 2] - z(np.r_[W[UP + 1:], ])
    s = (1 - .86 * soft(1 - (u - .15) / 2.7)) * (1 - .20 * soft(1 - l / 1.0)); a = soft((-7.6 - q[:, 0]) / 2.0); b = soft((q[:, 0] - 7.6) / 3.4); s = s * (1 - .08 * a - .08 * b)
    return s.clip(.05, 1)[:, None] * (1 - np.array([.10, .44, .50]) * a[:, None]) * (1 - np.array([.04, .30, .33]) * b[:, None])
