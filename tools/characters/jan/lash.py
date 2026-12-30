"""The lashes: the picture of the hairs (lash.png) and the thin sheets that carry them, rooted on the edge of the lids."""
import numpy as np, cv2
W, ROWS = 2048, dict(up=[(0, 168), (168, 168), (336, 168)], low=[(504, 100), (604, 100)]); H = 704
def picture(dst, seed=7):
    rng = np.random.default_rng(seed); z = 2; A = np.zeros((H * z, W * z), np.float32)
    def hair(x, y0, h, lean, long, thick, bend):
        t = np.linspace(0, 1, 15); xs = x + lean * t + bend * t * t; ys = y0 + 5 + (h - 10) * long * t; w = thick * (1 - .86 * t ** 1.4)
        q = np.r_[np.c_[xs - w / 2, ys], np.c_[xs + w / 2, ys][::-1]]; cv2.fillPoly(A, [np.round(q * z * 16).astype(np.int32)], 1., cv2.LINE_AA, 4)
    for side, rows in ROWS.items():
        for y0, h in rows:
            up = side == 'up'; many = 118 if up else 34; x = (np.arange(many) + rng.uniform(.1, .9, many)) / many * W; tuft = np.round(x / W * (22 if up else 12) + rng.normal(0, .12)) / (22 if up else 12) * W
            for a, b in zip(x, tuft):
                f = np.interp(a / W, [0, .22, .5, .8, 1], [1., 1., .85, .75, .6]) if up else np.interp(a / W, [0, .3, .7, 1], [1.1, 1.3, .95, .6])   # dense and strong outside, thin and few towards the nose
                if rng.random() > .45 + .55 * f: continue
                pull = (b - a) * rng.uniform(.2, .7) * (1 if up else .35); hair(a, y0, h, pull * .4 + rng.normal(0, 5), rng.uniform(.62, 1.) if rng.random() < .8 else rng.uniform(.3, .6), f * (rng.uniform(7.0, 10.5) if up else rng.uniform(3.2, 5.6)), pull * .6 + rng.normal(0, 6 if up else 3))
    for r in ROWS.values():
        for y0, h in r: A[y0 * z:(y0 + h) * z] *= np.linspace(1, .6, h * z)[:, None]
    along = np.interp(np.arange(W * z) / (W * z), [0, .06, .75, 1], [.6, 1, 1, .35])
    for y0, h in ROWS['up']:  # the roots stand so close that they are one dark line
        deep = np.arange(h * z)[:, None] / (h * z) / (.20 * along + .02); A[y0 * z:(y0 + h) * z] = np.maximum(A[y0 * z:(y0 + h) * z], np.clip((1 - deep) / .45, 0, .97))
    a = cv2.resize(A, (W, H), interpolation=cv2.INTER_AREA).clip(0, 1); im = np.dstack([np.full((H, W, 3), (27, 32, 44), np.uint8), (a * 255).astype(np.uint8)]); cv2.imwrite(dst, im)
def sheets(e, r):
    """Points (x, d, z), faces, uv, places on the lid of all sheets of one eye. e: eye.Eye, r: what eye.build made."""
    n, U = r['n'], r['UP']; P = r['points'][:r['base']].reshape(r['rows'], n, 3); E = P[3] * .75 + P[2] * .25; pts, fs, uv, base = [], [], [], []; k = 0
    for side, rows in ROWS.items():
        up = side == 'up'; root = E[1:U - 5] if up else E[np.r_[np.arange(n - 1, U + 8, -1)]]; t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(root, axis=0), axis=1))]; t /= t[-1]; m = len(root); V = np.linspace(0, 1, 7 if up else 4)   # t: from the outer corner to the nose
        nx, nd = root[:, 0], np.sqrt(np.maximum(144 - root[:, 0] ** 2, 9)); ln = np.hypot(nx, nd); nx, nd = nx / ln, nd / ln
        for i, (y0, hh) in enumerate(rows):
            if up: long = np.interp(t, [0, .10, .30, .55, .8, 1], [5.6, 6.2, 5.4, 4.6, 3.6, 2.2]) * (1, .9, .78)[i]; rise = (.50, .66, .30)[i] * np.interp(t, [0, .35], [.25, 1]); sink = (.12, .02, .22)[i]; side_ = np.interp(t, [0, .3, .6, 1], [.62, .30, .02, -.20])   # outside they lie flat, sweep out and hang a little
            else: long = np.interp(t, [0, .15, .45, .8, 1], [3.0, 4.2, 4.0, 3.0, 1.8]) * (1, .8)[i]; rise = np.full(m, (-.30, -.42)[i]); sink = (.42, .55)[i]; side_ = np.interp(t, [0, .3, .6, 1], [.34, .24, .05, -.12])
            for v in V:
                fwd = v * (.92 - .20 * v) if up else v * (.75 - .1 * v); z = -sink * v + (rise + sink * .4) * v ** 2 * 1.15; lat = side_ * v
                pts.append(np.c_[root[:, 0] + long * (nx * fwd + lat), root[:, 1] + long * nd * fwd, root[:, 2] + long * z]); base.append(root); uv.append(np.c_[t, np.full(m, (y0 + 2 + (hh - 4) * v) / H)])
            for a in range(len(V) - 1): fs += [[k + a * m + j, k + a * m + j + 1, k + (a + 1) * m + j + 1, k + (a + 1) * m + j] for j in range(m - 1)]
            k += len(V) * m
    # the dark line of the roots lies on the lid like a narrow ribbon and moves with its edge, so a blink cannot stretch it
    j = np.arange(1, U - 3); way = P[3:12, j]; s = np.r_[np.zeros((1, len(j))), np.cumsum(np.linalg.norm(np.diff(way, axis=0), axis=2), 0)]; root = E[j]; t = np.linspace(0, 1, len(j)); high = 1.75 * np.interp(t, [0, .12, .7, 1], [.7, 1, .9, .35])
    nx, nd = root[:, 0], np.sqrt(np.maximum(144 - root[:, 0] ** 2, 9)); ln = np.hypot(nx, nd)
    for v in np.linspace(0, 1, 5):
        at = np.stack([[np.interp(min(v * h, s[-1, c]), s[:, c], way[:, c, a]) for a in range(3)] for c, h in enumerate(high)]); pts.append(at + np.c_[nx / ln, nd / ln, np.zeros(len(j))] * .14); base.append(root); uv.append(np.c_[t, np.full(len(j), (2 + 40 * v) / H)])
    m = len(j); fs += [[k + a * m + c, k + a * m + c + 1, k + (a + 1) * m + c + 1, k + (a + 1) * m + c] for a in range(4) for c in range(m - 1)]
    return np.concatenate(pts), fs, np.concatenate(uv), np.concatenate(base)
