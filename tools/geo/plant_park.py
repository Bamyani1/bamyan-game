# Lawns and trees for the town park (town/sites.ts 'park'). Runs once, stops if already done.
# uv run --with pillow --with numpy python -I tools/geo/plant_park.py <public/data>
import sys
import numpy as np
from PIL import Image
X0, Z0, W, D = -306.0, 1452.0, 34.0, 30.0  # west end of the front fence, size; the park lies north of it
BEDS = [(W * .24, -7), (W * .76, -7), (W * .24, -D + 7), (W * .76, -D + 7)]
P = sys.argv[1]; T = np.fromfile(P + "/trees.bin", "<f4").reshape(-1, 6)
inside = lambda x, z, m: (x > X0 - m) & (x < X0 + W + m) & (z < Z0 + m) & (z > Z0 - D - m)
if inside(T[:, 0], T[:, 2], 2).sum() > 20: sys.exit("park already planted")
A = np.asarray(Image.open(P + "/splat_a.png").convert("RGB")).copy(); B = np.asarray(Image.open(P + "/splat_b.png").convert("RGB")).copy()
for M, bands in ((A, (0,)), (B, (0, 1))):
    n = M.shape[0]; s = n / 4096; r0, r1 = int((Z0 - D - 4 + 2048) * s), int((Z0 + 4 + 2048) * s); c0, c1 = int((X0 - 4 + 2048) * s), int((X0 + W + 4 + 2048) * s)
    z, x = np.mgrid[r0:r1, c0:c1] / s - 2048; x, z = x - X0, z - Z0
    gap = np.minimum.reduce([x - .9, W - .9 - x, -z - .9, z + D - .9, np.abs(x - W / 2) - 2.6, np.abs(z + D / 2) - 2.4, np.hypot(x - W / 2, z + D / 2) - 5.6] + [(np.hypot((x - a) / 3.5, (z - b) / 3) - 1) * 3 for a, b in BEDS])
    lawn = np.clip(gap / 1.2 + .5, 0, 1)
    if bands == (0,): M[r0:r1, c0:c1, 0] = np.maximum(M[r0:r1, c0:c1, 0] * (gap < -3), lawn * 255).astype(np.uint8)
    else: q = M[r0:r1, c0:c1]; q[..., 0] = np.where(gap > -2, 120, q[..., 0]); q[..., 1] = np.where(gap > -2, np.clip(gap / 6 + .3, 0, 1) * 255, q[..., 1]).astype(np.uint8)
    print("pixels per metre", s)
R = np.random.default_rng(5); new = []
def tree(x, z, kind, scale): new.append((X0 + x + R.uniform(-.25, .25), 0, Z0 + z + R.uniform(-.25, .25), kind, scale * R.uniform(.88, 1.1), R.uniform(0, 6.283)))
for i in range(14): tree(1.6 + i * (W - 3.2) / 13, -D + 1.5, 0, .85)
for i in range(1, 10): tree(1.5, -D + 1.5 + i * 2.6, 0, .8); tree(W - 1.5, -D + 1.5 + i * 2.6, 0, .8) if i not in (5,) else None
for a, b in BEDS: tree(a, b, 2, .8)
for a, b in ((12.2, -9.6), (21.8, -20.4)): tree(a, b, 1, .75)
np.concatenate([T, np.array(new, "<f4")]).astype("<f4").tofile(P + "/trees.bin"); Image.fromarray(A).save(P + "/splat_a.png"); Image.fromarray(B).save(P + "/splat_b.png"); print("trees added", len(new))
