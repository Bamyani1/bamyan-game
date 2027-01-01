#!/usr/bin/env python3
"""The picture of Kabul's pines: two boughs with their shoots, laid together from one scanned twig, and bark. Poly Haven, pine_tree_01 (CC0): pine_tree_01_twig_{diff,alpha}_2k.jpg, pine_tree_01_bark_diff_1k.jpg.
Usage (numpy, scipy, pillow): python -I tools/props/pine_tex.py <folder of the three pictures> [out.webp]"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, label

src = Path(sys.argv[1]); out = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[2] / "public/assets/nature/pine.webp"
S, rnd = 2, np.random.default_rng(4)                     # drawn at twice the size
W, H = 1024 * S, 1024 * S
diff = np.asarray(Image.open(src / "pine_diff.jpg").convert("RGB")).astype(float); mask = np.asarray(Image.open(src / "pine_alpha.jpg").convert("L"))
def twig(x0: int, y0: int, x1: int, y1: int, turn: float) -> Image.Image:
    """a twig that points to the right, its foot in the middle of the left edge; no dead needles: Kabul's pines are dark and grey-green"""
    c = diff[y0:y1, x0:x1].copy(); r, g, b = c[..., 0], c[..., 1], c[..., 2]; dead = np.clip((r - g + 4) / 26, 0, 1)[..., None] * (c.mean(-1, keepdims=True) > 52); lum = c.mean(-1, keepdims=True)
    c = c * (1 - dead) + lum * np.array([.84, 1.02, .66]) * .86 * dead; a = mask[y0:y1, x0:x1]; parts, _ = label(a > 40, np.ones((3, 3))); a = a * (parts == np.bincount(parts.ravel())[1:].argmax() + 1)   # what else lies on the sheet goes
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), a]).astype(np.uint8), "RGBA").rotate(turn, Image.Resampling.BICUBIC, expand=True)
A = twig(66, 80, 456, 905, -90); A = A.crop(A.getbbox()); B = twig(1330, 690, 1935, 1070, -17); B = B.crop(B.getbbox())
sheet = Image.new("RGBA", (W, H))
def lay(t: Image.Image, x: float, y: float, turn: float, long: float, light: float, fat: float) -> None:
    k = long / t.width; q = t.resize((max(1, int(long)), max(1, int(t.height * k * fat))), Image.Resampling.LANCZOS)
    if rnd.random() < .5: q = q.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    big = Image.new("RGBA", (2 * q.width, 2 * q.width)); big.paste(q, (q.width, q.width - q.height // 2)); big = big.rotate(-turn, Image.Resampling.BICUBIC)
    a = np.asarray(big).astype(float); a[..., :3] = np.clip(a[..., :3] * light, 0, 255); big = Image.fromarray(a.astype(np.uint8), "RGBA"); u, v = int(x - q.width), int(y - q.width)
    box = (max(0, -u), max(0, -v), min(big.width, W - u), min(big.height, H - v)); sheet.alpha_composite(big.crop(box), (u + box[0], v + box[1]))
for mid, n in ((256, 8), (768, 7)):
    m = mid * S; L = 690 * S
    for back in (1, 0):                                  # the shoots behind are darker
        for i in range(n - 3 * back):
            t = (i + rnd.random() * .6) / (n - 3 * back); s = 1 if (i + back) & 1 else -1
            lay(A if rnd.random() < .6 else B, 20 * S + t * .72 * L, m + np.sin(t * 5 + mid) * 10 * S, s * (66 - 34 * t + rnd.uniform(-9, 9)) * (.45 if back else 1), (262 - 80 * t) * rnd.uniform(.85, 1.1) * S, (.62 if back else 1) * rnd.uniform(.86, 1.12), .95)
    d = np.asarray(sheet).copy(); y, x = np.ogrid[:H, :W]; stick = (x < .74 * L) & (x > 2) & (abs(y - m - np.sin((x - 20 * S) / (.72 * L) * 5 + mid) * 10 * S) < (5 - 3.2 * x / L) * S); d[stick] = (70, 56, 42, 255); sheet = Image.fromarray(d, "RGBA")
    lay(A, .66 * L, m, 2, 225 * S, 1.05, 1.25)
d = np.asarray(sheet).copy()
for m in (256, 768): d[(m - 254) * S:(m - 250) * S] = 0; d[(m + 250) * S:(m + 254) * S] = 0
d[:, 694 * S:760 * S] = 0
sheet = Image.fromarray(d, "RGBA"); p = np.asarray(sheet).astype(float); al = p[..., 3:] / 255; pre = Image.fromarray(np.dstack([p[..., :3] * al, p[..., 3]]).clip(0, 255).astype(np.uint8), "RGBA").resize((W // S, H // S), Image.Resampling.BOX)
p = np.asarray(pre).astype(float); al = p[..., 3]; rgb = p[..., :3] / np.maximum(al, 1)[..., None] * 255; i = distance_transform_edt(al < 120, return_distances=False, return_indices=True); rgb = rgb[i[0], i[1]]
bark = np.asarray(Image.open(src / "bark.jpg").convert("RGB").resize((256, 1024), Image.Resampling.LANCZOS)).astype(float) * 1.25; rgb[:, 768:] = bark; al[:, 768:] = 255
Image.fromarray(np.dstack([rgb, al]).clip(0, 255).astype(np.uint8), "RGBA").save(out, quality=88, alpha_quality=90, method=6, exact=True); print(out, out.stat().st_size // 1000, "kB", "needles cover", round(float((al[:, :690] > 110).mean()), 2))
