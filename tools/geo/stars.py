# The night sky from the photograph "The Milky Way panorama" (ESO/S. Brunier, eso0932a, CC BY 4.0): the glow of the Milky Way without its stars, and the stars as a list with their real places.
# python -I tools/geo/stars.py <eso0932a.jpg, 4000 x 2000> <public/assets/sky>      (numpy, scipy, pillow; half a minute)
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, map_coordinates, median_filter, percentile_filter, sum_labels, center_of_mass
Image.MAX_IMAGE_PIXELS = None
# the photograph is 3.7 degrees off the true lines of the Milky Way; found with 32 known stars. Then from the equator's lines to those of the Milky Way (J2000).
R = np.array([[.99797, .05642, -.02951], [-.05590, .99827, .01828], [.03049, -.01660, .99940]]); M = np.array([[-.054876, -.873437, -.483835], [.494109, -.444830, .746982], [-.867666, -.198076, .455984]])
PLANETS = [(1231, 1644, 60), (1849, 1181, 30)]          # Venus and Jupiter stood there that night
W, H, SPAN = 2048, 512, 45.                             # the strip: all the way round, 45 degrees to each side
FACE = 64                                               # the stars: a cube with 64 x 64 fields a side, one star in a field
im = np.asarray(Image.open(sys.argv[1]).convert("RGB")); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); h, w, _ = im.shape
a = (im / 255.) ** 2.2; Y, X = np.mgrid[0:h, 0:w]
for x, y, r in PLANETS:          # filled from around them
    s = (slice(y - 3 * r, y + 3 * r), slice(x - 3 * r, x + 3 * r)); keep = (np.hypot(X[s] - x, Y[s] - y) > r).astype(float); f = median_filter(a[s], (9, 9, 1)); n = gaussian_filter(keep, r / 2)
    a[s] = np.where(keep[..., None] > 0, a[s], np.stack([gaussian_filter(f[..., c] * keep, r / 2) / np.maximum(n, 1e-9) for c in range(3)], -1))
calm = np.stack([percentile_filter(a[..., c], 40, 7, mode="wrap") for c in range(3)], -1)
# ---- the glow
l, b = np.meshgrid((.5 - (np.arange(W) + .5) / W) * 2 * np.pi, np.radians(SPAN * (1 - 2 * (np.arange(H) + .5) / H))); g = np.stack([np.cos(b) * np.cos(l), np.cos(b) * np.sin(l), np.sin(b)], -1) @ R.T
u, v = ((.5 - np.arctan2(g[..., 1], g[..., 0]) / (2 * np.pi)) * w - .5) % w, (.5 - np.arcsin(g[..., 2]) / np.pi) * h - .5
s = np.stack([map_coordinates(gaussian_filter(.85 * calm[..., c] + .15 * np.minimum(a[..., c], 2.5 * calm[..., c]), .8, mode="wrap"), [v, u], order=1, mode="wrap") for c in range(3)], -1)
dark = np.median(s[np.abs(np.degrees(b)) > 38], 0); s = np.maximum(s - dark, 0) * np.clip((SPAN - np.abs(np.degrees(b))) / 14, 0, 1)[..., None]; s /= np.percentile(s, 99.97)
Image.fromarray((np.clip(s, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(out / "milkyway.webp", quality=88, method=6)
# ---- the stars
lum = (a - calm).clip(0).mean(-1); soft = calm.mean(-1); m = lum > .035 + 1.2 * soft; n, k = label(m); i = np.arange(1, k + 1); flux = sum_labels(lum, n, i); cy, cx = np.array(center_of_mass(lum, n, i)).T; col = np.stack([sum_labels(np.maximum(a[..., c] - calm[..., c], 0), n, i) for c in range(3)], -1)
bb = (.5 - (cy + .5) / h) * np.pi; ll = (.5 - (cx + .5) / w) * 2 * np.pi; flux *= np.cos(bb); ok = np.abs(np.degrees(bb)) < 84; p = np.stack([np.cos(bb) * np.cos(ll), np.cos(bb) * np.sin(ll), np.sin(bb)], -1) @ R @ M      # to right ascension 0 and the celestial pole
ok &= p[:, 2] > -.86; o = np.argsort(-flux * ok)[:5200]; o = o[ok[o]]; col = col[o] / np.maximum(col[o].max(1, keepdims=True), 1e-9); p, flux = p[o], flux[o]; mag = np.clip((-2.5 * np.log10(flux / flux[0]) - 1.) * 1.9, -1.5, 6.4)          # the photograph is brighter than its film could hold: so stretched, the known stars get about their true brightness
grid = np.zeros((6 * FACE, FACE, 4), np.uint8); lost = 0
for q, c, f in zip(p, col, mag):
    x = np.abs(q).argmax(); s_ = 0 if q[x] > 0 else 1; e = [q[(x + 1) % 3], q[(x + 2) % 3]] / np.abs(q[x]); t = (e * .5 + .5) * FACE; j = np.clip(t.astype(int), 0, FACE - 1); r = np.clip(t - j, .1, .9); cell = ((2 * x + s_) * FACE + j[1], j[0])
    if grid[cell][2]: lost += 1; continue
    grid[cell] = [r[0] * 255, r[1] * 255, max(1, round(255 * (1 - (f + 1.5) / 8))), np.clip(round(127 + 200 * (c[0] - c[2])), 0, 255)]
(out / "stars.bin").write_bytes(grid.tobytes()); print(len(p), "stars", lost, "too close to a brighter one; magnitudes", np.percentile(mag, [0, 1, 10, 50, 100]).round(1), "strip kB", (out / "milkyway.webp").stat().st_size // 1000)
