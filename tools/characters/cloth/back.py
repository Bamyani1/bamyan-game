"""The back of a waistcoat, which the player sees all day: seams, a yoke, stitches along the edges and a strap with a buckle that gathers the cloth. back.py <open.mjs json> <material> <colour in> <normals in> <colour out> <normals out> [size]"""
import json, sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G, distance_transform_edt as far
L = next(l for l in json.load(open(sys.argv[1]))['L'] if l['mat'].endswith(sys.argv[2])); S = int(sys.argv[7]) if len(sys.argv) > 7 else Image.open(sys.argv[3]).size[0]; load = lambda p: np.asarray(Image.open(p).convert('RGB').resize((S, S), Image.BICUBIC)).astype(np.float32); P, N, U = (np.array(L[k]).reshape(-1, d) for k, d in (('pos', 3), ('nor', 3), ('uv', 2))); T = np.array(L['ix']).reshape(-1, 3)
M = np.zeros((S, S, 6), np.float32); on = np.zeros((S, S), bool)
for t in T:
    a, b, c = U[t] * S; lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)).astype(int), 0); hi = np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)).astype(int), S - 1); X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + .5, np.arange(lo[1], hi[1] + 1) + .5); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
    if abs(d) < 1e-9: continue
    p = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; q = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; r = 1 - p - q; m = (p >= -.02) & (q >= -.02) & (r >= -.02); w = np.stack([p[m], q[m], r[m]], 1); iy, ix = np.where(m); M[iy + lo[1], ix + lo[0]] = w @ np.c_[P[t], N[t]]; on[iy + lo[1], ix + lo[0]] = True
x, y, back = M[..., 0], M[..., 1], G((on & (M[..., 5] < .05)).astype(np.float32), 1.5); cell = np.median(np.abs(np.diff(y, axis=0))[on[1:] & on[:-1] & (back[1:] > .9)]); wide = np.median(np.abs(np.diff(x, axis=1))[on[:, 1:] & on[:, :-1] & (back[:, 1:] > .9)]); edge = far(on, sampling=(cell, wide)); hem, top = P[:, 1].min(), P[P[:, 2] < 0][:, 1].max(); half = np.abs(P[P[:, 2] < 0][:, 0]).max(); rng = np.random.default_rng(4); print(sys.argv[2], 'mm per point', round(float(cell * 1000), 2), round(float(wide * 1000), 2), 'half width', round(float(half), 3))
line = lambda d, w: np.exp(-(d / w) ** 2); step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); h = np.zeros((S, S), np.float32); shade = np.ones((S, S), np.float32); thread = np.zeros((S, S), np.float32)
def stitch(d, along, k=1.):  # small stitches: thread that dives in and out; on a coarse picture only a faint line
    global h; s = line(d, .0009) * k; on_ = step(-.2, .35, np.sin(along / .0036 * 2 * np.pi)) if cell < .0025 else .35; h -= .0004 * line(d, .0022) * k; h += .0004 * s * on_; np.maximum(thread, s * on_, out=thread)
def seam(d, along, k=1.): global h, shade; h -= .0011 * line(d, .0011) * k; h += .0006 * line(d - .0045, .004) * k; shade *= 1 - .45 * line(d, .0014) * k; stitch(d - .0072, along, k)
yoke = top - .115 + .018 * (x / half) ** 2; under = step(.002, -.002, y - yoke)
seam(np.abs(x), y, under); seam(yoke - y, x)
for s in (-1, 1): seam((x * s) - half * (.46 + .20 * step(hem + .15, top - .1, y)), y, under)
# the strap at the waist, two ends and a buckle; the cloth gathers towards it
sy = hem + (top - hem) * .30; ends = np.abs(x); w = .0125 - .003 * step(half * .7, .02, ends); on_strap = step(w + .0009, w - .0009, np.abs(y - sy)) * step(half * .80, half * .78, ends); tail = step(.0085, .0072, np.abs(y - sy + .004)) * step(-.075, -.0735, x) * step(-.01, -.012, x); on_strap = np.maximum(on_strap, tail)
for k in range(9): q = (k - 4) / 4; bend = q * half * .75 * (1 + 1.1 * np.abs(y - sy)); h += .0011 * line(x - bend - .004 * np.sin(k * 2.1), .0065) * np.exp(-np.abs(y - sy) / .055) * (1 - on_strap)
h = G(h, .6) * (1 - on_strap) + on_strap * .0022; stitch(np.where(on_strap > .5, np.abs(np.abs(y - sy) - w + .0032), 1.), x); shade *= 1 - .40 * np.clip(G(on_strap, 5) - on_strap, 0, 1) * 1.6; shade *= 1 - .12 * on_strap
bx, by = np.abs(x) - .017, np.abs(y - sy) - .0165; ring = np.maximum(bx, by); metal = step(.0008, -.0004, ring) * step(-.0046, -.0034, ring); pin = step(.0016, .0008, np.abs(y - sy)) * step(.0165, .0155, np.abs(x)); metal = np.maximum(metal, pin); h += metal * .0022
stitch(np.where(back > .5, y - hem - .017, 1.), x); keep = back; h *= keep; shade = 1 + (shade - 1) * keep; thread *= keep; metal = metal * keep; stitch(edge - .0075, x + y, step(.0, .004, edge))
# horn buttons where pale smudges were, and stitches round the pockets
front = on & (M[..., 5] > .05); c0 = (load(sys.argv[3]) / 255) ** 2.2; n0 = load(sys.argv[4]) / 127.5 - 1; horn = np.zeros((S, S), np.float32); hole = np.zeros((S, S), np.float32)
soft = G(np.where(on, c0.mean(-1), 0), 40) / np.maximum(G(on.astype(np.float32), 40), .05); c0 *= np.clip(1.10 * soft / np.maximum(c0.mean(-1), 1e-4), .5, 1)[..., None] ** np.where(front, .85, 0)[..., None]  # the pockets were pale patches
for by in ((1.224, 1.1576, 1.081, 1.0078, .9118) if 'hero' in sys.argv[2] else ()):
    r = np.where(front, np.hypot(x - .0335, y - by), 1.); old = step(.019, .013, r); ring = ((r > .019) & (r < .030)).astype(np.float32)
    for pic in (c0, n0): pic += ((pic * ring[..., None]).sum((0, 1)) / ring.sum() - pic) * old[..., None]
    b = step(.0092, .0084, r); horn = np.maximum(horn, b); h += b * (.0016 + .0007 * line(r - .0072, .0013)); shade *= 1 - .5 * step(.0135, .0088, r) * (1 - b); hole = np.maximum(hole, sum(line(np.hypot(x - .0335 - sx * .0021, y - by - sy_ * .0021), .0011) for sx in (-1, 1) for sy_ in (-1, 1)) * b)
calm = G(on.astype(np.float32), 5 * S / 512); n0 += (np.dstack([G(np.where(on, n0[..., k], 0), 5 * S / 512) for k in range(3)]) / np.maximum(calm, .05)[..., None] - n0) * (back * on)[..., None] * .85  # the baked back has ribs as from corrugated iron
gy, gx = np.gradient(G(h, .5)); gy /= cell; gx /= wide; n = n0; n = np.dstack([n[..., 0] / np.maximum(n[..., 2], .3) - np.clip(gx, -.8, .8), n[..., 1] / np.maximum(n[..., 2], .3) + np.clip(gy, -.8, .8), np.ones((S, S))]); n /= np.linalg.norm(n, axis=2, keepdims=True)
c = c0; c *= shade[..., None]; c *= 1 + ((.55 if np.median(load(sys.argv[3])[on]) < 60 else .15) * on_strap * keep * (S <= 512))[..., None]; c *= 1 + (thread * .55)[..., None]; c += (np.array([.20, .15, .075]) * (.8 + .4 * G(rng.normal(size=(S, S)), 2) * 3)[..., None] - c) * metal[..., None]
c += (np.array([.012, .0075, .005]) * (1 + .5 * G(rng.normal(size=(S, S)), (1, 3)) * 3)[..., None] - c) * horn[..., None]; c *= 1 - .8 * np.clip(hole, 0, 1)[..., None]
Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(sys.argv[5], quality=90, method=6); Image.fromarray(np.clip((n + 1) * 127.5 + .5, 0, 255).astype(np.uint8)).save(sys.argv[6], quality=88, method=6)
