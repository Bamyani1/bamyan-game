"""A knitted cap for a head: a round net over the skull with a turned-up brim, as a man wears it, low at the back and clear of the ears."""
from mesh import *; from scipy.ndimage import gaussian_filter as G
def edge(z): return np.interp(z, [-.10, -.05, 0, .05, .10, .13], [1.612, 1.630, 1.656, 1.674, 1.690, 1.692])  # height of its lower edge; hair.py knows the same line
def cap(head, bone, name, around=48, up=18):
    P = head.pos[(head.pos[:, 1] > 1.58) & (np.hypot(head.pos[:, 0], head.pos[:, 2] - .02) > .001)]; mid = np.array([0, 1.655, .012]); Q = P - mid; r = np.linalg.norm(Q, axis=1); D = Q / r[:, None]; ear = (np.abs(P[:, 0]) > .080) & (P[:, 1] < 1.66)
    D, r = D[~ear], r[~ear]; th = np.linspace(0, 2 * np.pi, around + 1); far = lambda d: (lambda w: (r * w).sum(1) / w.sum(1))(np.exp((d @ D.T - 1) / .012))
    def at(a, h):  # h 0 at the lower edge, 1 at the crown
        out = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); lo = mid + out * .09; tilt = np.arctan2(edge(lo[:, 2]) - mid[1], .095); e = tilt + (np.pi / 2 - tilt) * h; d = out * np.cos(e)[:, None]; d[:, 1] = np.sin(e); return d, far(d)
    def sheet(rows, uv0):
        pos, uv = [], []
        for d, v in rows: pos.append(d); uv.append(np.stack([th / (2 * np.pi), np.full(len(th), v)], 1))
        n = len(rows); m = len(th); q = np.arange(n * m).reshape(n, m); a, b, c, e = q[:-1, :-1].ravel(), q[:-1, 1:].ravel(), q[1:, :-1].ravel(), q[1:, 1:].ravel(); k = n * m
        p = Part(name, np.concatenate(pos), np.zeros((k, 3)), np.concatenate(uv) * [1, uv0[1] - uv0[0]] + [0, uv0[0]], np.tile([bone, 0, 0, 0], (k, 1)), np.tile([1., 0, 0, 0], (k, 1)), np.concatenate([np.stack([a, b, c], 1), np.stack([b, e, c], 1)])); return p.smooth()
    rows = []
    for h in np.linspace(0, 1, up): d, l = at(th, np.full(len(th), h)); slack = .0105 + .006 * np.sin(np.pi * min(1, h * 1.15)) + .005 * np.exp(-((h - .8) / .25) ** 2) * (d[:, 2] < 0) + .0014 * np.sin(5 * th + 4 * h) * h * (1 - h) * 4; rows.append((mid + d * (l + slack)[:, None], h))
    brim = []; H = .24
    for t in np.linspace(0, 1, 9):  # from under the edge outwards and up again
        h = np.clip((t - .25) / .6, 0, 1) * H * (1 + .10 * np.sin(3 * th + 1)); d, l = at(th, h); off = np.interp(t, [0, .12, .3, .8, .93, 1], [.004, .009, .0165, .0185, .016, .011]); low = -.002 * (t < .2); q = mid + d * (l + off)[:, None]; q[:, 1] += low; brim.append((q, t))
    a, b = sheet(rows, (0, .72)), sheet(brim, (.76, .98)); p = join(name, [a, b])
    if ((p.pos - mid) * p.nor).sum() < 0: p.ix = p.ix[:, ::-1]; p.smooth()
    return p
def knit(out, n=512, ribs=64):
    y, x = np.mgrid[:n, :n] / n; r = np.random.default_rng(4).random((n, n)); u = x * ribs; wide = np.abs(u % 1 - .5) * 2; loop = np.sin((y * 110 + np.where(u % 1 < .5, 0, .5) + wide * .5) * 2 * np.pi); h = (1 - wide ** 2) * .8 + loop * .28 * (1 - wide); fuzz = G(r, .8) - .5; col = np.array([.86, .84, .80]) * (.62 + .34 * (h - h.min()) / np.ptp(h) + .5 * fuzz + .10 * (noise((n, n), 40, 2) - .5))[..., None]
    save(out + '_c.webp', col, 84); save(out + '_n.webp', bumps(G(h, .6) * 1.6 + fuzz * 1.2, .9), 84)
