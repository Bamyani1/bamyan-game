"""Wear for every wall and floor of a city, one picture out of photographed masks by ambientCG (CC0): red blotches and grime, green long soft rain runs,
blue a curtain of streaks that hangs from an edge (row 0) and thins out downwards, alpha stains and spots on floors.
python3 -I tools/props/wear.py <folder with the unpacked 1K-JPG sets> [sheet.png]    (numpy, scipy, Pillow 13; sources in docs/credits/wear.json)"""
import sys, glob
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

N = 1024
SRC = sys.argv[1]


def read(name, kind):
    f = glob.glob(f'{SRC}/**/{name}_1K-JPG_{kind}.jpg', recursive=True)
    return np.asarray(Image.open(f[0]).convert('L').resize((N, N), Image.LANCZOS), float) / 255


def span(x, lo, hi):
    a, b = np.percentile(x, [lo, hi])
    return np.clip((x - a) / (b - a), 0, 1)


def even(x, k, s=150):
    """Takes out large light and dark places, which would show that the picture repeats."""
    return x - k * gaussian_filter(x, s, mode='wrap')


def seamless(x, w=96):
    """Joins the left and the right edge, for pictures that do not repeat sideways."""
    t = np.linspace(0, 1, w)[None, :]
    y = x.copy()
    y[:, :w] = x[:, :w] * t + x[:, -w:][:, ::-1][:, ::-1] * (1 - t) * 0 + np.roll(x, w, 1)[:, :w] * (1 - t)
    return y


# red: grime in blotches, with smears in it
blotch = span(even(read('SurfaceImperfections014', 'Opacity'), 0.75), 2, 98) * 0.7 + span(even(read('SurfaceImperfections008', 'Opacity'), 0.8), 2, 98) * 0.3
blotch = span(blotch, 1, 99)
# green: runs as long as the picture, two sets side by side so that none is as wide as it
def streaks(name, shift):
    """The dense top of a photographed curtain, drawn out to the whole height: soft runs that go on from picture to picture."""
    x = np.roll(read(name, 'Opacity'), shift, 1)[30:286]
    x = np.asarray(Image.fromarray((x * 255).astype('uint8')).resize((N, N), Image.BICUBIC), float) / 255
    t = np.linspace(0, 1, 200)[:, None]
    x[:200] = x[:200] * t + np.roll(x, 200, 0)[:200] * (1 - t)  # the lower edge runs on into the upper one
    return span(even(seamless(x), 0.8, 60), 30, 99.5)


runs = np.maximum(streaks('Leaking003', 0), 0.85 * streaks('Leaking004', 433))
# blue: three photographed curtains, each shifted, the densest row on top
cur = [span(read(n, 'Opacity'), 5, 99.5) for n in ('Leaking003', 'Leaking004', 'Leaking001')]
curtain = np.maximum(np.maximum(cur[0], np.roll(cur[1], 370, 1) * 0.9), np.roll(cur[2], 690, 1) * 0.75)
curtain = seamless(curtain)
fade = np.clip((np.arange(N) / N - 0.86) / 0.12, 0, 1)[:, None]  # the last rows are empty, so the curtain ends before the picture starts again
curtain = curtain * (1 - fade)
# alpha: floors. Rings that water left, spat gum and splashes
stain = span(even(read('SurfaceImperfections001', 'Opacity'), 0.7), 45, 99.8)
some = np.clip((gaussian_filter(np.roll(blotch, 400, 0), 40, mode='wrap') - 0.44) * 9, 0, 1)  # gum lies where people stand about, not evenly
spots = np.maximum(read('ChewingGum002', 'Opacity') * 0.75 * some, span(read('SurfaceImperfections009', 'Opacity'), 75, 99.9) * 0.6)
floor = np.clip(np.maximum(stain, spots), 0, 1)

P = np.stack([blotch, runs, curtain, floor], -1)
Image.fromarray((P * 255 + 0.5).astype('uint8'), 'RGBA').save('public/assets/textures/wear.avif', quality=65, subsampling='4:4:4', speed=4, advanced={'tune': 'iq'})
print('means', [round(float(P[..., i].mean()), 3) for i in range(4)])
if len(sys.argv) > 2:
    Image.fromarray((np.concatenate([P[..., i] for i in range(4)], 1)[::2, ::2] * 255).astype('uint8')).save(sys.argv[2])
