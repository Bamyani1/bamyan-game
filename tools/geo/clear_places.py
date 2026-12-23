# Takes fields away under places that are not houses (fuel stations, park). Safe to run again.
# uv run --with pillow --with numpy python -I tools/geo/clear_places.py <public/data>
import sys
import numpy as np
from PIL import Image
PLACES = [(-829, 266, 17), (-823, 266, 17), (-699, 192, 17), (1608, -250, 17), (1425, -400, 17)]  # x, z, radius
D = sys.argv[1]; A = np.asarray(Image.open(D + "/splat_a.png").convert("RGB")).copy(); n = A.shape[0]; s = n / 4096
Z, X = np.mgrid[0:n, 0:n] / s - 2048
for x, z, r in PLACES:
    d = np.hypot(X - x, Z - z) + 1.5 * np.sin(np.arctan2(Z - z, X - x) * 5); k = np.clip((d - r) / 2 + .5, 0, 1); before = (A[..., 0][d < r] > 90).mean(); A[..., 0] = np.minimum(A[..., 0], (k * 255).astype(np.uint8)); print(x, z, "field share before %.2f" % before)
Image.fromarray(A).save(D + "/splat_a.png")
