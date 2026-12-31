"""30 random kept-out stretches as plain pictures with a metre scale, to read by eye before any answer is looked at.
usage: blind.py SEED OUTFOLDER"""
import json, random, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import map_coordinates
from kab import *
from answers import answers

def draw(r: dict, p: np.ndarray, C: np.ndarray, size: tuple[int, int] = (740, 600)) -> Image.Image:
    off = np.arange(-25, 25, 0.25); cum = lengths(p); q, _, left = samples(p, cum, r["frm"], r["to"], 0.25)
    pts = q[:, None] - left[:, None] * off[None, :, None]; px, py = pixel(pts[..., 0].ravel(), pts[..., 1].ravel())
    a = np.stack([map_coordinates(C[..., k], [py - 0.5, px - 0.5], order=1, mode="nearest").reshape(len(q), -1).T for k in range(3)], -1)
    im = Image.fromarray(a.clip(0, 255).astype("uint8")).resize(size); d = ImageDraw.Draw(im); f = size[1] / 50
    for m in range(-24, 25, 2):
        y = (m + 25) * f; d.line([(0, y), (14 if m % 10 else 26, y)], fill="yellow"); d.line([(size[0] - 14, y), (size[0], y)], fill="yellow")
        if m % 4 == 0: d.text((28, y - 5), str(m), fill="yellow")
    return im

if __name__ == "__main__":
    A = answers(); R = {r["id"]: r for r in json.load(open(W / "stretches.json"))}; P = {i: p for i, t, p in ways()}
    out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); random.seed(int(sys.argv[1]))
    ids = random.sample(sorted(i for i in json.load(open(W / "held_out.json")) if i in A), 30); json.dump(ids, open(out / "ids.json", "w"))
    C = np.asarray(Image.open(D / "bare.tif", formats=["TIFF"]).convert("RGB"), np.float32)
    for s in range(5):
        sheet = Image.new("RGB", (1510, 1840), "white")
        for n, i in enumerate(ids[s * 6:s * 6 + 6]):
            im = draw(R[i], P[R[i]["way"]], C); ImageDraw.Draw(im).text((330, 4), f"{s * 6 + n + 1}  sib l {R[i]['sib_l']} r {R[i]['sib_r']}", fill="cyan"); sheet.paste(im, ((n % 2) * 760, (n // 2) * 612))
        sheet.save(out / f"sheet{s + 1}.png")
