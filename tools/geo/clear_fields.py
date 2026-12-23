# Takes fields away from under the added houses and marks the ground around them as built up.
# uv run --with pillow --with numpy python -I tools/geo/clear_fields.py <public/data>
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; new = [b for b in json.load(open(D + "/buildings.json")) if b.get("m")]; A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).copy(); B = np.asarray(Image.open(D + "/splat_b.png").convert("RGB")).copy()
n = A.shape[0]; s = n / 4096; im = Image.new("L", (n, n)); d = ImageDraw.Draw(im)
for b in new: d.polygon([((x + 2048) * s, (z + 2048) * s) for x, z in zip(b["p"][::2], b["p"][1::2])], fill=255)
near = np.asarray(im.filter(ImageFilter.MaxFilter(2 * max(1, round(1.5 * s)) + 1)).filter(ImageFilter.GaussianBlur(.6 * s)), np.float32) / 255
wide = np.clip(np.asarray(im.filter(ImageFilter.GaussianBlur(5 * s)), np.float32) / 255 * 3.2, 0, 1)
A[..., 0] = np.minimum(A[..., 0], ((1 - near) * 255).astype(np.uint8)); B[..., 2] = np.maximum(B[..., 2], (wide * 255).astype(np.uint8))
Image.fromarray(A).save(D + "/splat_a.png"); Image.fromarray(B).save(D + "/splat_b.png"); print("houses", len(new), "raster", n)
