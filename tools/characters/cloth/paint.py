"""Jan's face, painted hair by hair: fuller brows, the short beard of a man of 22, clean skin round the eyes, eyes without painted windows in them. Places are pixels of the 2048 picture that all Rocketbox men share: paint.py <head in> <head out>"""
import sys, numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as G
im = Image.open(sys.argv[1]).convert('RGB'); assert im.size == (2048, 2048); a = (np.asarray(im).astype(np.float32) / 255) ** 2.2; rng = np.random.default_rng(22); y, x = np.mgrid[:2048, :2048].astype(np.float32); MID = 1022.; lum = lambda c: c @ np.array([.3, .59, .11], np.float32); bell = lambda cx, cy, rx, ry: np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) ** 2)
# brown stains at the inner corners of the eyes, grey ones at the corners of the mouth: the colour and most of the light of the skin around them
mean = np.median(a[600:760, 760:880].reshape(-1, 3), 0); l = lum(a); big = G(l, 14); soft = G(np.clip((a[..., 1] / np.maximum(a[..., 0], 1e-3) - .30) / .10, 0, 1), 2)  # not into the red behind the lids
for cx, cy, rx, ry, k, up in ((927, 566, 44, 30, .85, 1.0), (1117, 566, 44, 30, .85, 1.0), (905, 548, 60, 16, .6, .5), (1139, 548, 60, 16, .6, .5), (932, 828, 26, 18, .8, .8), (1130, 828, 26, 18, .8, .8), (975, 765, 60, 18, .5, .3), (1080, 765, 60, 18, .5, .3)):
    m = bell(cx, cy, rx, ry) * k * np.clip((l - .025) / .05, 0, 1) * soft; want = l * (1 + up * np.clip(lum(mean) * .82 / np.maximum(big, .01) - 1, 0, 1.2)); a += ((want / lum(mean))[..., None] * mean - a) * m[..., None]; l = lum(a)
# the hollow round the eyes was as brown as tea: nearer to the skin of the cheek, a little darker and less yellow
d = np.abs(x - MID); m = np.clip((d - 46) / 24, 0, 1) * np.clip((232 - d) / 40, 0, 1) * np.clip((y - 500) / 22, 0, 1) * np.clip((650 - y) / 60, 0, 1) * soft * np.clip((l - .02) / .04, 0, 1); m = G(m, 3); near = np.clip(np.maximum(l, .62 * big + .38 * l) * np.clip(lum(mean) * .80 / np.maximum(big, .01), 1, 1.55), 0, .5); hue = mean / lum(mean) * np.array([.97, 1.0, 1.12], np.float32); a += (near[..., None] * hue - a) * (m * .85)[..., None]
# the upper lid: bare skin with a thin dark edge; lashes painted on it became long streaks each time he shut his eyes
d = np.abs(x - MID); edge = np.interp(d, [80, 97, 111, 122, 146, 166, 178, 192], [572, 565, 560, 557, 554, 557, 565, 576]).astype(np.float32); on = np.clip((d - 82) / 8, 0, 1) * np.clip((190 - d) / 8, 0, 1); m = on * np.clip((edge + 3 - y) / 2, 0, 1) * np.clip((y - edge + 24) / 9, 0, 1)
want = mean * np.array([.80, .79, .84], np.float32); grain = 1 + .05 * G(rng.normal(size=l.shape).astype(np.float32), 1.2) * 4; a += (want * grain[..., None] - a) * m[..., None]; a *= 1 - (.72 * on * np.exp(-((y - edge - 1.5) / 2.2) ** 2))[..., None]
Z = 3
def hairs(box, items):  # strokes on a picture three times as fine: [(points, width, strength)]
    x0, y0, x1, y1 = box; q = Image.new('L', ((x1 - x0) * Z, (y1 - y0) * Z), 0); o = np.zeros((y1 - y0, x1 - x0), np.float32)
    for part in range(4):
        q.paste(0, (0, 0, *q.size)); d = ImageDraw.Draw(q)
        for pts, w, s in items[part::4]: d.line([((px - x0) * Z, (py - y0) * Z) for px, py in pts], fill=int(255 * s), width=max(1, round(w * Z)), joint='curve')
        o = 1 - (1 - o) * (1 - np.asarray(q.resize((x1 - x0, y1 - y0), Image.BOX)).astype(np.float32) / 255)
    f = np.zeros((2048, 2048), np.float32); f[y0:y1, x0:x1] = o; return f
def bent(px, py, ang, long, curl, n=5):
    p = [(px, py)]
    for i in range(n): p.append((p[-1][0] + np.cos(ang) * long / n, p[-1][1] + np.sin(ang) * long / n)); ang += curl / n
    return p
# brows: near the nose the hairs stand up, further out they lie down along the arch; upper and lower ones lean to its middle
D = np.array([42, 70, 104, 142, 182, 216, 240]); C = np.array([517, 513, 506, 500, 508, 524, 540]); H = np.array([11, 14, 14.5, 13, 10.5, 8, 5]); items = []
for side in (-1, 1):
    for _ in range(520):
        d = 40 + 200 * rng.random() ** 1.05; c, h = np.interp(d, D, C), np.interp(d, D, H); v = np.clip(rng.normal(0, .55), -1.2, 1.2); t = np.clip((d - 40) / 150, 0, 1); slope = np.interp(d, [40, 104, 142, 200, 240], [-.12, -.2, .1, .5, .65]); ang = slope - (1 - t) ** 2 * (1.15 + .25 * rng.random()) - v * .45 * t + rng.normal(0, .12); long = np.interp(d, [40, 80, 160, 240], [19, 28, 30, 17]) * (.7 + .5 * rng.random())
        p = bent(0, 0, ang, long, .25 * t + rng.normal(0, .15)); back = long * .4; items.append(([(MID + side * (d - np.cos(ang) * back + q), c + v * h * 1.05 - np.sin(ang) * back + r) for q, r in p], .40 + .3 * rng.random(), (.18 + .5 * rng.random()) * np.clip((d - 34) / 26, .25, 1)))
brow = hairs((740, 420, 1310, 610), items)
# a young beard: moustache, chin and jaw, more hairs than one sees and none of them long
def dots(n, place, long, s): return [(bent(MID + side * dx, py, ang, long * (.6 + .8 * rng.random()), rng.normal(0, .3), 3), .5, s * (.4 + .8 * rng.random())) for dx, py, ang, side in (place() for _ in range(n))]
def lip(): d = 5 + 100 * rng.random() ** .85; return d, 774 + .30 * max(0, d - 34) + rng.normal(0, 8), .9 - .5 * d / 98 + rng.normal(0, .2), rng.choice([-1, 1])
def chin(): d = abs(rng.normal(0, 38)); return d, 936 + rng.normal(0, 24) - .10 * d, 1.4 + rng.normal(0, .35), rng.choice([-1, 1])
def soul(): return abs(rng.normal(0, 9)), 893 + rng.normal(0, 9), 1.5 + rng.normal(0, .25), rng.choice([-1, 1])
def jaw(): d = 60 + 250 * rng.random(); return d, 965 - .34 * max(0, d - 90) + rng.normal(0, 26), 1.1 + rng.normal(0, .35), rng.choice([-1, 1])
# the edge of the hair at forehead and temples: torn spots out, then short hairs that get fewer towards the skin, as after a barber's visit
from scipy.ndimage import label, distance_transform_edt as far
box = (slice(120, 760), slice(520, 1524)); b = G(lum(a), 3)[box] < .055; X, Y = x[box], y[box]; b[(np.abs(X - MID) < 290) & (Y > 420) | (np.abs(X - MID) < 456) & (Y > 636)] = False; k, _ = label(b); own = np.isin(k, [k[60, 60], k[60, -60]]) & b; own = G(own.astype(np.float32), 15) > .52; out, (iy, ix) = far(~own, return_indices=True); rim = np.clip(1 - out / 34, 0, 1)
part = a[box]; bare = np.clip((out - 26) / 10, 0, 1) * (lum(part) > .10); wide = [G(bare, 26)] + [G(part[..., c] * bare, 26) for c in range(3)]; fill = np.dstack(wide[1:]) / np.maximum(wide[0], 1e-4)[..., None]; have = np.clip(wide[0] / .02, 0, 1) * ((np.abs(X - MID) < 458) | (Y < 560)) * (~own); drop = np.clip(G(((lum(part) < .10) & (Y > 600) & (np.abs(X - MID) > 340) & (np.abs(X - MID) < 458)).astype(np.float32), 5) * 4, 0, 1); put = np.maximum(np.clip(1.6 - out / 26, 0, 1), drop) * have; part += (fill * (1 + .10 * G(rng.normal(size=X.shape).astype(np.float32), 1.1))[..., None] - part) * (put * .9)[..., None]; a[box] = part
cand = np.argwhere((out > 0) & (out < 40) & (have > .5)); cand = cand[rng.permutation(len(cand))[:26000]]; items = []
for v, u in cand:
    q = out[v, u]
    if rng.random() > .62 * np.exp(-q / 12): continue
    ang = np.arctan2(v - iy[v, u], u - ix[v, u]); down = np.arctan2(1, .25 * np.sign(MID - X[v, u])); t = .55 if Y[v, u] > 330 else .15; ang = np.arctan2((1 - t) * np.sin(ang) + t * np.sin(down), (1 - t) * np.cos(ang) + t * np.cos(down)) + rng.normal(0, .35); long = (5 + 13 * np.exp(-q / 9)) * (.6 + .8 * rng.random()); items.append((bent(X[v, u] - np.cos(ang) * long * .5, Y[v, u] - np.sin(ang) * long * .5, ang, long, rng.normal(0, .4), 3), .7, (.35 + .6 * rng.random()) * np.exp(-q / 26)))
red = (a[..., 1] < .36 * a[..., 0]) & (np.abs(y - 580) < 40)
for side in (-1, 1):  # lower lashes, longer towards the temple
    for q in np.linspace(.08, 1, 26):
        d = 92 + 88 * q + rng.normal(0, 1.2); col = np.where(red[540:620, int(MID + side * d)])[0]
        if len(col): ang = 1.45 - 1.0 * q + rng.normal(0, .12); items.append(([(MID + side * qx, qy) for qx, qy in bent(d, 540 + col.max() + 1, ang, (6 + 7 * q) * rng.uniform(.75, 1.15), -.5, 4)], .8, .62))
line = hairs((500, 100, 1544, 780), items); print(len(items), 'hairs at the edge')
beard = hairs((640, 640, 1410, 1100), dots(900, lip, 8, .34) + dots(1000, chin, 6, .32) + dots(110, soul, 7, .4) + dots(3200, jaw, 5, .22))
dark = np.array([.016, .010, .007], np.float32); shade = np.clip(G(brow, 5) * .55, 0, 1); a *= 1 - (shade * .30)[..., None]; a += (dark - a) * (brow * .94)[..., None]; a += (dark - a) * (line * .92)[..., None]; a *= 1 - (np.clip(G(beard, 4), 0, 1) * .5)[..., None] * np.array([1, .92, .85], np.float32); a += (dark * 1.6 - a) * (beard * .8)[..., None]
# the ball of the eye: iris with fibres and a dark rim, white without lashes, windows and shade
ex, ey, R = 539.3, 1909., 35.; r = np.hypot(x - ex, y - ey) / R; th = np.arctan2(y - ey, x - ex); f = np.zeros_like(r); near = r < 3.6; T = th[near]; Q = r[near]
for k in range(60): n = rng.integers(9, 70); f[near] += np.cos(n * T + rng.random() * 6.28 + rng.normal(0, 1.5) * Q) / 60 ** .5
s = lambda p, q, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1)); L = .070 + .036 * f + .032 * np.exp(-((r - .52) / .10) ** 2) + .02 * s(.4, .9, r); L = np.clip(L, .03, .15) * (1 - .82 * s(.80, 1.0, r)); L = L * s(.30, .37, r) + .003; iris = L[..., None] * np.array([1.25, .95, .6], np.float32)
vein = np.clip(G(rng.random((2048, 2048)).astype(np.float32)[near.any(1)][:, near.any(0)], (1.2, 5)) - .53, 0, 1); V = np.zeros_like(r); V[np.ix_(near.any(1), near.any(0))] = vein * 14; white = np.array([.31, .285, .27], np.float32) * (1 - .18 * s(1.6, 3.2, r))[..., None] * (1 - V[..., None] * s(1.4, 2.6, r)[..., None] * np.array([.10, .35, .35], np.float32)); white *= 1 - (.35 * np.exp(-((r - 1.03) / .09) ** 2))[..., None]
ball = iris + (white - iris) * s(.95, 1.06, r)[..., None]; ball *= (1 - .55 * s(.1, 1.25, (ey - y) / R))[..., None]; a += (ball - a) * (1 - s(2.7, 3.3, r))[..., None]
Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(sys.argv[2], quality=91, method=6); print('brow', brow.max().round(2), 'beard', beard.max().round(2))
