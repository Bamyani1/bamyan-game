"""walls.py WORK OUT : scanned walls for the town (src/world/town/textures.worker.ts), as small as the town draws them. Fetches from Poly Haven into WORK, writes OUT/<name>_col|nor|arm.webp.
Rows stay as in the photo, green of the relief points up in the photo; the worker turns both."""
import sys, json, os, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
W, OUT = sys.argv[1:3]; S = 512; H = {"User-Agent": "props-fetch/1.0"}
# name: scan, how much stronger the relief is drawn, mean colour, how much of the scan's colour stays, the widest spots that stay (1 / part of the picture)
WALLS = {"brick": ("red_brick", 1.5, (172, 112, 80), 0.65, 14), "plaster": ("painted_plaster_wall", 2.6, (190, 188, 182), 0.4, 34), "concrete": ("concrete_wall_007", 2.2, (158, 153, 143), 0.6, 16)}
# pictures the pack has already, far bigger than the town reads them: name and new size
SMALLER = {"roof_mud": 512, "corrugated_metal": 1024, "painted_shutter": 1024}
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=120).read()
def scan(n, m):
    p = f"{W}/{n}_{m}.jpg"
    if not os.path.exists(p): open(p, "wb").write(get(json.loads(get("https://api.polyhaven.com/files/" + n))[m]["1k"]["jpg"]["url"]))
    return Image.open(p).convert("RGB")
def relief(im, k):
    a = np.asarray(im, float) / 127.5 - 1; a[..., :2] *= k; a /= np.linalg.norm(a, axis=-1, keepdims=True); return Image.fromarray(((a + 1) * 127.5).round().astype("u1"))
def even(im, mean, keep, wide):
    """Takes out light and dark places wider than a brick: they show as stripes where the picture repeats."""
    a = np.asarray(im, float); w = np.stack([gaussian_filter(a[..., c], im.width / wide, mode="wrap") for c in range(3)], -1); a = a / (w * 0.85 + w.mean((0, 1)) * 0.15); l = a.mean(-1, keepdims=True); d = l - 1; a = a - l; l = 1 + np.where(d < 0, d * 0.75, d)
    return Image.fromarray(((l + a * keep) * mean).clip(0, 255).round().astype("u1"))
def save(im, n, m, q): im.save(f"{OUT}/{n}_{m}.webp", quality=q, method=6); print(n, m, im.size, os.path.getsize(f"{OUT}/{n}_{m}.webp") // 1024, "KB")
os.makedirs(W, exist_ok=True)
for n, (s, k, mean, keep, wide) in WALLS.items():
    save(even(scan(s, "Diffuse"), mean, keep, wide).resize((S, S), 1), n, "col", 86); save(relief(scan(s, "nor_gl"), k).resize((S, S), 1), n, "nor", 88); save(scan(s, "arm").resize((S, S), 1), n, "arm", 80)
for n, s in SMALLER.items():
    for m, q in (("col", 88), ("nor", 90), ("arm", 85)):
        im = Image.open(f"{OUT}/{n}_{m}.webp").convert("RGB")
        if im.width > s: save(im.resize((s, s), 1), n, m, q)
