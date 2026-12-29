"""Dirt for all vehicles, one picture out of three photographed ones by ambientCG (CC0): red dust, green rain runs, blue splashes. python3 tools/props/dirt.py <folder with the unpacked SurfaceImperfections003, 008 and 009, 2K-JPG>"""
import sys, glob
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
N = 1024
def mask(k, lo, hi, flat=0):
    x = np.asarray(Image.open(glob.glob(f'{sys.argv[1]}/**/SurfaceImperfections{k}_2K-JPG_Opacity.jpg', recursive=True)[0]).convert('L').resize((N, N), Image.LANCZOS), float) / 255
    if flat: x = x - flat * gaussian_filter(x, 170, mode='wrap')  # large light and dark places would show that it repeats
    a, b = np.percentile(x, [lo, hi]); return np.clip((x - a) / (b - a), 0, 1)
P = np.stack([mask('008', 1, 99, .6), mask('003', 3, 99, .7), mask('009', 8, 99) ** .8], -1)
Image.fromarray((P * 255 + .5).astype('uint8')).save('public/assets/vehicles/dirt.webp', quality=86, method=6, use_sharp_yuv=True)
print([round(float(P[..., i].mean()), 3) for i in range(3)])
