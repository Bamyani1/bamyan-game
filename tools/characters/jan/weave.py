"""Draws Jan's own cloth patterns: speckled wool, checked shemagh, hair strands, webbing, rope, zip. All drawn here, nothing copied.

python weave.py <out dir>
"""

import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


def save(path, a):
    Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).save(path, quality=92)


def tiled_noise(n, size, rng):
    """Even noise that repeats at the border."""
    f = np.fft.rfft2(rng.normal(size=(n, n)))
    k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None])
    a = np.fft.irfft2(f * np.exp(-((k * size) ** 2) * 2), s=(n, n))
    return a / a.std()


def wool(rng, n=1024):
    """0.22 m wide: brown-grey, flecked with lighter and darker hairs."""
    img = Image.new("RGB", (n, n), (92, 80, 70))
    d = ImageDraw.Draw(img, "RGBA")
    for count, tones, alpha in ((26000, ((58, 49, 43), (74, 63, 55), (108, 95, 83)), 120), (5200, ((150, 136, 118), (134, 116, 96), (168, 156, 140)), 130)):
        x, y, a, l = rng.uniform(0, n, count), rng.uniform(0, n, count), rng.uniform(0, 6.3, count), rng.uniform(5, 17, count)
        t = rng.integers(0, len(tones), count)
        for i in range(count):
            dx, dy = np.cos(a[i]) * l[i], np.sin(a[i]) * l[i]
            for ox in (0, -n) if x[i] + dx > n else (0,):
                for oy in (0, -n) if y[i] + dy > n else (0,):
                    d.line((x[i] + ox, y[i] + oy, x[i] + dx + ox, y[i] + dy + oy), fill=(*tones[t[i]], alpha), width=2)
    a = np.asarray(img.filter(ImageFilter.GaussianBlur(0.7))) / 255
    return a * (1 + 0.05 * tiled_noise(n, 60, rng))[..., None]


def tooth(u, v):
    """Hound's tooth on a unit square, 1 where dark."""
    x, y = np.floor((u % 1) * 8).astype(int), np.floor((v % 1) * 8).astype(int)
    warp, weft = (x % 8) < 4, (y % 8) < 4
    twill = ((x + y) % 4) < 2
    return np.where(twill, warp, weft).astype(float)


def threads(n, rng, per=3):
    y, x = np.mgrid[0:n, 0:n]
    return 1 + 0.10 * np.sin(2 * np.pi * x / per) * np.sin(2 * np.pi * y / per) + 0.05 * rng.normal(size=(n, n)) + 0.05 * tiled_noise(n, 30, rng)


def shemagh(rng, n=1024):
    light, dark = np.array([0.43, 0.425, 0.41]), np.array([0.13, 0.125, 0.125])
    y, x = np.mgrid[0:n, 0:n] / n
    weave = threads(n, rng)[..., None]
    mix = lambda m: light * (1 - m[..., None]) + dark * m[..., None]
    roll = mix(tooth(x * 6, y * 6) * 0.95)  # a tile of 0.10 m
    u, v = x * 0.20, y * 0.20  # metres from both edges
    line = lambda c, a, b: ((c > a) & (c < b)).astype(float)
    band = lambda c: np.clip(0.55 * line(c, 0.008, 0.0095) + 0.62 * line(c, 0.026, 0.046) + 0.5 * line(c, 0.0505, 0.052) + 0.5 * line(c, 0.055, 0.0565), 0, 1)
    a, b = band(u), band(v)
    m = 1 - (1 - a) * (1 - b)
    field = (u > 0.073) & (v > 0.073)
    m = np.where(field, tooth(u / 0.0166, v / 0.0166) * 0.95, m)
    return roll * weave, mix(m) * weave


def strands(rng, n=512):
    """Hair seen across a lock: fine lines of light and dark that wander a little."""
    x = np.arange(n)
    a = np.zeros((n, n))
    row = sum(rng.normal(size=n)[None].repeat(1, 0) for _ in range(1))[0]
    f = np.fft.rfft(row) * np.exp(-((np.fft.rfftfreq(n) * 4) ** 2))
    row = np.fft.irfft(f, n)
    row /= row.std()
    for j in range(n):
        a[j] = np.interp((x + 5 * np.sin(2 * np.pi * j / n) + 2 * np.sin(6 * np.pi * j / n)) % n, x, row)
    v = np.clip(0.55 + 0.30 * a, 0.12, 1.4)
    return np.stack([v, v * 0.97, v * 0.96], -1) * 0.7


def normal_map(h, strong):
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strong, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strong
    m = np.stack([-dx, dy, np.full_like(h, 2.0)], -1)
    return m / np.linalg.norm(m, axis=2, keepdims=True)


def creases(rng, weave, times, strong, n=1024):
    """Worn cloth: sharp little ridges in two leaning directions, over the weave of a free texture."""
    fy, fx = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
    h = np.zeros((n, n))
    for lean, long, wide, much in ((0.70, 95, 22, 1.0), (-0.75, 85, 19, 0.9), (0.30, 70, 24, 0.5)):
        a, b = fx * np.cos(lean) + fy * np.sin(lean), -fx * np.sin(lean) + fy * np.cos(lean)
        q = np.fft.irfft2(np.fft.rfft2(rng.normal(size=(n, n))) * np.exp(-2 * ((a * long) ** 2 + (b * wide) ** 2)), s=(n, n))
        q /= q.std()
        h += much * np.clip(1 - np.abs(q) * 1.1, 0, 1) ** 2 * np.clip(0.4 + 0.5 * tiled_noise(n, 90, rng), 0, 1.3)
    big = normal_map(h, strong)
    w = np.asarray(Image.open(weave).convert("RGB").resize((n // times, n // times), Image.LANCZOS)) / 255 * 2 - 1
    w = np.tile(w, (times, times, 1))
    w = np.pad(w, ((0, n - len(w)), (0, n - len(w)), (0, 0)), "wrap")
    m = np.stack([big[..., 0] + w[..., 0], big[..., 1] + w[..., 1], big[..., 2]], -1)
    return m / np.linalg.norm(m, axis=2, keepdims=True) * 0.5 + 0.5


def pores(rng, n=512):
    """Fine skin as a normal map: pores and the net of tiny lines between them."""
    h = 0.6 * tiled_noise(n, 5, rng) + 0.5 * tiled_noise(n, 2.2, rng)
    dots = tiled_noise(n, 3.2, rng)
    h -= 1.6 * np.clip(dots - 1.3, 0, 2)
    dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.9, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.9
    m = np.stack([-dx, -dy, np.full_like(h, 2.0)], -1)
    return m / np.linalg.norm(m, axis=2, keepdims=True) * 0.5 + 0.5


def main(out):
    rng = np.random.default_rng(22)
    save(f"{out}/skin_nor.jpg", pores(rng))
    save(f"{out}/worn_nor.jpg", creases(rng, f"{out}/canvas_nor.jpg", 5, 2.4))
    save(f"{out}/soft_nor.jpg", creases(rng, f"{out}/jersey_nor.jpg", 2, 2.6))
    save(f"{out}/wool_col.jpg", wool(rng))
    roll, front = shemagh(rng)
    save(f"{out}/roll_col.jpg", roll)
    save(f"{out}/front_col.jpg", front)
    save(f"{out}/hair_col.jpg", strands(rng))
    y, x = np.mgrid[0:256, 0:256] / 256
    rib = 0.72 + 0.20 * np.sin(2 * np.pi * y * 16) + 0.08 * np.sin(2 * np.pi * x * 24)
    save(f"{out}/webbing_col.jpg", np.repeat(rib[..., None], 3, 2))
    teeth = np.where((np.abs(x - 0.5) < 0.3) & ((y * 16 % 1) < 0.55), 0.9, 0.25)
    save(f"{out}/zip_col.jpg", np.repeat(teeth[..., None], 3, 2))
    twist = 0.72 + 0.25 * np.sin(2 * np.pi * (x * 6 + y * 6)) + 0.1 * np.sin(2 * np.pi * (x * 6 - y * 6))
    fleck = ((x * 3 + y * 3) % 1 < 0.10)[..., None] * np.array([-0.15, -0.35, -0.2])
    save(f"{out}/rope_col.jpg", np.repeat(twist[..., None], 3, 2) + fleck)


if __name__ == "__main__":
    main(*sys.argv[1:])
