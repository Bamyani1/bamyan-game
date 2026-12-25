"""fx_atlas.py SRC OUT.webp [LOOK.jpg]: one sheet for everything that shots and explosions draw (src/combat/fx.ts).
SRC: unpacked fx.tar (Unity Labs flipbooks, Kenney particles, Wikimedia flashes, TextureCan holes, Poly Haven ground; docs/credits/sangar_fx.json).
The numbers are data, not colours. Clouds and flames: R light and shade of the smoke, G heat, A how dense.
Holes: R tone, G height (128 = the wall), A how much of the wall they cover.
Rows from the top, 2048 x 2048:
     0  72 frames of 1/12 width: fire a, fire b, dust, 24 each          1024  32 frames of thin smoke, 128 wide
  1280  8 flames from the side, 256 x 128; 4 from the front, 256 wide   1536  burnt ground 512; 40 small ones, 10 in a row, 128 wide; 2 broken panes 256 wide
Small ones: mud 0-7, stone 8-13, earth 14-17, wood 18-23, metal 24-31, lumps 32-35, spray 36-37, splash 38-39."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, zoom

SRC, OUT = sys.argv[1], sys.argv[2]
N = 2048
sheet = np.zeros((N, N, 4), np.float32)
rng = np.random.default_rng(7)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
load = lambda f, mode='RGBA': np.asarray(Image.open(f'{SRC}/{f}').convert(mode), np.float32) / 255


def fit(a, w, h):
    """Resizes with premultiplied colours, so that no dark edge creeps in."""
    if a.ndim == 2:
        return np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, h), Image.LANCZOS))
    q = a.copy()
    q[..., :-1] *= a[..., -1:]
    q = np.dstack([fit(q[..., k], w, h) for k in range(a.shape[2])])
    q[..., :-1] /= np.maximum(q[..., -1:], 1e-3)
    return np.clip(q, 0, 1)


def put(a, x, y):
    h, w = a.shape[:2]
    sheet[y:y + h, x:x + w] = np.clip(a, 0, 1)


def noise(n, s, seed):
    """Soft noise that sums three sizes, 0..1."""
    r = np.random.default_rng(seed)
    a = sum(gf(r.standard_normal((n, n)), s / 2 ** k, mode='wrap') * (s / 2 ** k) * 0.55 ** k for k in range(3))
    return (a - a.min()) / np.ptp(a)


# ---- clouds and flames ----
def frames(f, cols, rows, take):
    a = load(f'unity-labs/png/{f}.png')
    H, W = a.shape[:2]
    cut = [a[int(i // cols * H / rows):int((i // cols + 1) * H / rows), int(i % cols * W / cols):int((i % cols + 1) * W / cols)] for i in take]
    h, w = min(c.shape[0] for c in cut), min(c.shape[1] for c in cut)
    cut = [c[:h, :w] for c in cut]
    ys, xs = np.where(np.max([c[..., 3] for c in cut], 0) > 0.02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    s, cy, cx = max(y1 - y0, x1 - x0), (y0 + y1) / 2, (x0 + x1) / 2
    y0, x0 = int(np.clip(cy - s / 2, 0, h - s)), int(np.clip(cx - s / 2, 0, w - s))
    return [c[y0:y0 + s, x0:x0 + s] for c in cut]


def cloud(c, bright, fire):
    r, g, b, a = np.moveaxis(c, -1, 0)
    lum = (r + g + b) / 3
    heat = lum * np.maximum(ss(0.06, 0.24, r - b), ss(0.45, 0.8, lum)) if fire else lum * 0
    return np.dstack([np.clip(lum / bright, 0, 1) * (1 - ss(0.1, 0.4, heat)) + 0.5 * ss(0.1, 0.4, heat), heat, a * 0, a])


def row(list_, cell, inner, x0, y0, per):
    for i, c in enumerate(list_):
        x, y = x0 + round(i % per * cell), y0 + round(i // per * cell)
        m = round((cell - inner) / 2)
        put(fit(c, inner, inner), x + m, y + m)


for k, (f, bright, fire) in enumerate([('Explosion00_5x5', 0.42, True), ('Explosion02_5x5', 0.36, True), ('Explosion01-light-nofire_5x5', 0.8, False)]):
    row([cloud(c, bright, fire) for c in frames(f, 5, 5, range(24))], N / 12, 154, 0, round(k * N / 6), 12)
row([cloud(c, 0.7, False) for c in frames('WispySmoke01_8x8', 8, 8, range(0, 64, 2))], 128, 114, 0, 1024, 16)


# ---- flames at the barrel ----
def flame(lum, seed, w=256, h=128):
    """lum: barrel at the left end. Torn a little by noise, so that it is a gas and not a drawing."""
    n = noise(max(w, h), 16, seed)[:h, :w]
    lum = np.clip(fit(lum, w, h), 0, 1)
    edge = np.minimum(np.minimum(np.arange(h), np.arange(h)[::-1])[:, None], np.minimum(np.arange(w), np.arange(w)[::-1])[None])
    a = np.clip(lum * (0.55 + 0.75 * n), 0, 1) * ss(0, 9, edge)
    return np.dstack([a * 0 + 0.5, np.clip(a ** 0.8, 0, 1), a * 0, a])


lumof = lambda a: a[..., :3].max(-1) * a[..., 3]
photo1, photo2 = lumof(load('wikimedia/Muzzle_flash_VFX.png'))[:, ::-1], lumof(load('wikimedia/Muzzle_flash_VFX_2.png'))[:, ::-1]


def trim(a):
    ys, xs = np.where(a > 0.08)
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def pad(a, wide):
    """Into a field twice as long as high, the barrel's end 5 % from the left; `wide`: how much of the height it fills."""
    a = trim(a)
    H, W = 256, 512
    h, w = int(H * wide), int(W * 0.9)
    o = np.zeros((H, W), np.float32)
    y = (H - h) // 2
    o[y:y + h, int(W * 0.05):int(W * 0.05) + w] = np.maximum(fit(a, w, h), 0)
    return o


ken = [np.rot90(lumof(load(f'opengameart/kenney-particle/PNG/muzzle_0{i}.png')), -1) for i in (1, 2, 3, 5)]
sides = [pad(photo1, 0.72), pad(photo2, 0.42), pad(photo1[::-1], 0.6) ** 1.3, pad(photo2[::-1], 0.55) * (0.4 + 0.9 * noise(512, 30, 3)[:256])] + [pad(k, w) for k, w in zip(ken, (0.8, 0.62, 0.72, 0.7))]
for i, s in enumerate(sides):
    put(flame(s, 20 + i), i % 4 * 256, 1280 + i // 4 * 128)
for i, f in enumerate(('scorch_02', 'scorch_03', 'scorch_01', 'scorch_02')):
    a = lumof(load(f'opengameart/kenney-particle/PNG/{f}.png'))
    a = np.rot90(a, 1)[::-1] if i == 3 else a
    y, x = np.mgrid[-1:1:512j, -1:1:512j]
    an, r = np.arctan2(y, x), np.hypot(x, y)
    few = 0.35 + 0.65 * np.clip(np.cos(an * (3, 2, 2.5, 1.5)[i] + i) ** 2 * 1.4, 0, 1)  # a few long tongues, not a sun
    put(flame(np.clip(a * few * 1.2 + np.exp(-(r / 0.2) ** 2), 0, 1), 40 + i, 256, 256), 1024 + i * 256, 1280)


# ---- holes ----
S = 256
yy, xx = np.mgrid[-1:1:S * 1j, -1:1:S * 1j]
rough = gf(load('polyhaven/rough_plaster_broken_diff_1k.jpg', 'L'), 0.8)
rough = rough - gf(rough, 24)


def bay(k):
    x, y = (k * 211) % (1024 - S), (k * 367) % (1024 - S)
    q = np.rot90(rough[y:y + S, x:x + S], k % 4)
    return np.clip(q * 3, -0.5, 0.5)


def ragged(seed, amount, sharp=5, stretch=1.0):
    """Distance from the middle, 1 at a torn edge."""
    r = np.random.default_rng(seed)
    a = np.arctan2(yy * stretch, xx)
    e = 1 + amount * sum(r.normal() * np.cos(a * k + r.uniform(0, 6.3)) / k ** 0.6 for k in range(2, 2 + sharp)) * 0.6
    return np.hypot(xx, yy * stretch) / np.clip(e, 0.55, 1.6)


def baked(h, cover, tone, deep=1.0):
    """Adds the darkness of a hollow to the tone."""
    dark = np.clip(gf(h, 7) - h, 0, 1) * 3.2 + np.clip(0.5 - h, 0, 0.5) * 0.9 * deep
    edge = ss(1.0, 0.86, np.maximum(abs(xx), abs(yy)))
    return np.dstack([np.clip(tone * (1 - np.clip(dark, 0, 0.93)), 0, 1), np.clip(h, 0, 1), h * 0, np.clip(cover, 0, 1) * edge])


def crater(seed, hole, chip, dust, layers=0.0, ring=0.0):
    """A hole with a wide shallow break round it, as mud, plaster and stone give way."""
    q = bay(seed)
    d = ragged(seed, 0.12, 5) / hole
    c = ragged(seed + 50, 0.13, 6) / chip + 0.55 * (noise(S, 17, seed + 7) - 0.5) + 0.3 * (noise(S, 6, seed + 8) - 0.5)
    inside = ss(1.04, 0.95, c)
    step = np.round(c * 3 + q) / 3 if layers else c
    h = 0.5 - inside * (0.13 + 0.1 * (1 - np.clip(step, 0, 1)) + 0.26 * q) - ss(1.15, 0.7, d) * 0.3 + ring * np.exp(-((c - 1.12) / 0.16) ** 2) * 0.1
    grit = noise(S, 3, seed + 11) - 0.5
    lip = np.exp(-((c - 0.93) / 0.07) ** 2)
    tone = (0.66 + 0.8 * q + 0.7 * grit - 0.3 * lip * inside - 0.25 * ss(0.6, 0.15, c)) * (1 - 0.95 * ss(1.1, 0.8, d))
    h += grit * 0.12 * inside
    halo = dust * np.exp(-(np.maximum(c - 1, 0) / 0.3) ** 2) * ss(0.42, 0.75, 0.6 * noise(S, 14, seed) + 0.4 * noise(S, 3, seed + 12)) * 0.8
    return baked(h, np.maximum(inside, halo * (1 - inside)), tone)


def wood(seed):
    """Fibres torn out along the grain (up and down)."""
    r = np.random.default_rng(seed)
    grain = gf(r.standard_normal((S, S)), (26, 1.1))
    grain = np.clip(grain / np.abs(grain).max() * 1.4, -1, 1)
    d = np.hypot(xx, yy * 0.8) / (0.15 + 0.02 * r.normal())
    torn = np.hypot(xx / 0.24, yy / 0.62) + grain * 0.55
    inside = ss(1.05, 0.8, torn)
    h = 0.5 - inside * (0.1 + 0.12 * (grain * 0.5 + 0.5)) - ss(1.1, 0.75, d) * 0.4
    return baked(h, inside, (0.72 + 0.42 * grain) * (1 - 0.92 * ss(1.05, 0.75, d)))


def earth(seed):
    d = ragged(seed, 0.22, 6) / 0.42
    q = bay(seed + 9)
    h = 0.5 - ss(1.05, 0.1, d) * 0.4 + np.exp(-((d - 1.3) / 0.3) ** 2) * 0.16 + q * 0.2 * ss(2, 1, d)
    grit = noise(S, 3, seed + 11) - 0.5
    h += grit * 0.16
    return baked(h, ss(1.9, 1.35, d + q * 0.9 + grit * 1.1), 0.62 + 0.6 * q + 0.8 * grit - 0.3 * ss(0.8, 0.2, d), 0.7)


def metal(k):
    d = 'texturecan/imperfection_0003/imperfection_0003_'
    h = np.asarray(Image.open(f'{SRC}/{d}height_2k.png'), np.float32)
    h = (h - 16384) / 32768
    o, ao = load(d + 'opacity_2k.jpg', 'L'), load(d + 'ao_2k.jpg', 'L')
    cx, cy = [(180, 340), (580, 398), (640, 604), (1240, 294), (1090, 1120), (318, 1320), (1320, 1748), (1612, 1298)][k]
    w = np.s_[cy - 128:cy + 128, cx - 128:cx + 128]
    h, o, ao = h[w], o[w], ao[w]
    y, x = np.where(o < 0.5)
    sh = (int(128 - y.mean()), int(128 - x.mean()))
    h, o, ao = (np.roll(q, sh, (0, 1)) for q in (h, o, ao))
    hole = 1 - o
    far = ss(1.0, 0.45, np.hypot(xx, yy) + 0.25 * (noise(S, 9, k) - 0.5))
    bare = np.clip(ss(0.02, 0.12, h) + 0.75 * far ** 2 * ss(0.5, 0.62, noise(S, 6, k + 5) + 0.4 * far), 0, 1)
    return np.dstack([np.clip(ao * (0.55 + 0.5 * np.clip(h, 0, 1)) * (1 - hole), 0, 1), 0.5 + 0.5 * np.clip(h, 0, 1) - 0.5 * hole, h * 0, np.maximum(hole, bare) * ss(0.98, 0.86, np.hypot(xx, yy))])


def lump(seed):
    r = np.random.default_rng(seed)
    e = np.full((S, S), 9.0)
    cuts = 6 + seed % 3
    for i in range(cuts):
        a = (i + r.uniform(-0.3, 0.3)) / cuts * 6.283
        e = np.minimum(e, r.uniform(0.5, 0.82) - (xx * np.cos(a) + yy * np.sin(a)))
    q = bay(seed + 3)
    top = xx * r.normal() * 0.3 - yy * 0.35
    return np.dstack([np.clip(0.55 + top + q * 0.6 - 0.35 * ss(0.12, 0.0, e), 0.1, 1), e * 0 + 0.5, e * 0, ss(0, 0.025, e)])


def drops(a, seed):
    return np.dstack([np.clip(0.55 + 0.5 * bay(seed), 0, 1), a * 0, a * 0, a * ss(1, 0.88, np.hypot(xx, yy))])


def splash(seed):
    """A crown of water seen from the side: thin jets that break into drops."""
    r = np.random.default_rng(seed)
    a = np.zeros((S, S))
    v = (1 - yy) / 2
    for _ in range(26):
        x0, lean, top, w = r.normal() * 0.1, r.normal() * 0.42, r.uniform(0.35, 0.95), r.uniform(0.02, 0.05)
        x = x0 + lean * v * (1 + 0.4 * v)
        a = np.maximum(a, np.exp(-((xx - x) / (w * (1.25 - v))) ** 2) * ss(top, top * 0.6, v) * ss(0.02, 0.08, v))
    for _ in range(70):
        v0 = r.uniform(0.3, 0.95)
        a = np.maximum(a, ss(1, 0.4, np.hypot(xx - r.normal() * 0.42 * v0, (1 - yy) / 2 * 2 - v0 * 2) / r.uniform(0.015, 0.045)))
    a *= 0.55 + 0.6 * noise(S, 10, seed)
    return np.dstack([0.6 + 0.4 * noise(S, 6, seed + 1), a * 0, a * 0, np.clip(a, 0, 1)])


small = [crater(i, 0.13 + 0.03 * (i % 3), 0.42 + 0.06 * (i % 4), 0.5, layers=i % 2) for i in range(8)]
small += [crater(20 + i, 0.09, 0.36 + 0.07 * (i % 3), 0.75, layers=1) for i in range(6)]
small += [earth(40 + i) for i in range(4)] + [wood(60 + i) for i in range(6)] + [metal(i) for i in range(8)] + [lump(80 + i) for i in range(4)]
small += [drops(fit(lumof(load(f'opengameart/kenney-particle/PNG/dirt_0{i}.png')), S, S), 90 + i) for i in (1, 2)] + [splash(100), splash(101)]
for i, a in enumerate(small):
    put(fit(a, 128, 128), 512 + i % 10 * 128, 1536 + i // 10 * 128)


def pane(seed):
    """A small hole, a crushed ring, long cracks outward and a few that join them."""
    n = 512
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    r0 = np.random.default_rng(seed)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    c = np.zeros((n, n))
    ways = np.sort(r0.uniform(-np.pi, np.pi, 19))
    for w in ways:
        bend = w + 0.09 * np.sin(r * r0.uniform(5, 14) + r0.uniform(0, 6)) * r
        d = np.abs(np.angle(np.exp(1j * (a - bend)))) * r
        c = np.maximum(c, np.exp(-(d / (0.0032 + 0.004 * ss(0.5, 0.1, r))) ** 2) * ss(r0.uniform(0.4, 1.1), 0.2, r) * r0.uniform(0.25, 0.8))
    sector = np.searchsorted(ways, a) % len(ways)
    for q in (0.16, 0.3):
        at = q * (1 + 0.25 * r0.standard_normal(len(ways)))[sector]
        c = np.maximum(c, np.exp(-((r - at) / 0.0045) ** 2) * (r0.random(len(ways)) < 0.45)[sector] * 0.4)
    crushed = ss(0.17, 0.08, r + 0.05 * (noise(n, 8, seed) - 0.5)) * (0.45 + 0.75 * noise(n, 3, seed + 2))
    hole = ss(0.07, 0.055, r + 0.03 * (noise(n, 10, seed + 4) - 0.5))
    return np.dstack([np.clip(1 - hole, 0, 1), 0.5 + 0.3 * c - 0.4 * hole, c * 0, np.clip(np.maximum(np.maximum(c * 0.8, crushed), hole), 0, 1) * ss(1, 0.9, r)])


for i in range(2):
    put(fit(pane(120 + i), 256, 256), 1792, 1536 + i * 256)

# ---- burnt ground ----
y, x = np.mgrid[-1:1:1024j, -1:1:1024j]
r, a = np.hypot(x, y), np.arctan2(y, x)
b = load('polyhaven/burned_ground_01_diff_1k.jpg', 'L')
rays = zoom(gf(rng.standard_normal((1, 720)), (0, 5), mode='wrap'), (1, 1))[0]
rays = (rays / np.abs(rays).max())[((a + np.pi) / 6.2832 * 719).astype(int)]
r2 = r * (1 - 0.32 * rays * ss(0.15, 0.6, r))
cover = ss(0.95, 0.2, r2 + 0.3 * (noise(1024, 60, 8) - 0.5)) * (0.75 + 0.5 * noise(1024, 20, 9))
h = 0.5 - 0.3 * ss(0.32, 0.02, r) + 0.12 * np.exp(-((r - 0.36) / 0.08) ** 2) + (b - gf(b, 16)) * 0.5
put(fit(np.dstack([np.clip(b * 0.9 * (0.3 + 1.1 * ss(0.1, 0.9, r2)), 0, 1), np.clip(h, 0, 1), h * 0, np.clip(cover, 0, 1) * ss(1, 0.92, r)]), 512, 512), 0, 1536)

im = Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype('u1'))
im.save(OUT, quality=90, alpha_quality=92, method=6, exact=False)
if len(sys.argv) > 3:
    c = sheet[..., :3].copy()
    c[..., 2] = c[..., 0]
    Image.fromarray((np.clip(c * sheet[..., 3:] + np.array([0.25, 0.3, 0.4]) * (1 - sheet[..., 3:]), 0, 1) * 255).astype('u1')).save(sys.argv[3], quality=92)
