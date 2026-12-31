"""The pictures Neon sees, 20 in a folder: 100 m square, the stretch from left to right, metre ruler on the left.
usage: pics.py test | pics.py all [bare|leaves]"""
import json, math, shutil, sys
from PIL import Image, ImageDraw, ImageFont
from kab import *

Image.MAX_IMAGE_PIXELS = None
FONT = ImageFont.load_default(size=20)

def draw(src, x, z, dx, dz, out):
    px, py = (float(v) for v in pixel(x, z)); qx, qy = (float(v) for v in pixel(x + 40 * dx, z + 40 * dz))
    angle = math.degrees(math.atan2(-(qy - py), qx - px)); pad = 90; x0, y0 = int(px) - pad, int(py) - pad
    t = src.crop((x0, y0, x0 + 2 * pad, y0 + 2 * pad)); c = (px - x0, py - y0)
    t = t.rotate(-angle, resample=Image.BICUBIC, center=c).resize((1000, 1000), Image.LANCZOS, box=(c[0] - 50, c[1] - 50, c[0] + 50, c[1] + 50))
    im = Image.new("RGB", (1100, 1000), "white"); im.paste(t, (80, 0)); d = ImageDraw.Draw(im)
    for m in range(-50, 51, 2):
        y = min(max(500 + m * 10, 1), 998); big = m % 10 == 0
        d.line([(80 - (22 if big else 10), y), (79, y)], fill="black", width=2)
        if big: d.text((6, min(max(y - 11, 0), 976)), f"{m:+d}", fill="black", font=FONT)
    for ax, s in ((80, 1), (1080, -1)): d.polygon([(ax, 493), (ax + 18 * s, 500), (ax, 507)], fill=(255, 0, 0))
    im.save(out)

if __name__ == "__main__":
    mode, name = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "bare")
    src = Image.open(D / f"{name}.tif", formats=["TIFF"]).convert("RGB")
    if mode == "test":
        todo = []
        for c in json.load(open(S / "kit/roads/stretches.json")):
            back = Transformer.from_crs(32642, 4326, always_xy=True)
            (x0, z0), (x1, z1), (x, z) = (tuple(float(v) for v in game(*back.transform(*c[k]))) for k in ("a", "b", "mid"))
            n = math.hypot(x1 - x0, z1 - z0); todo.append((c["id"], x, z, (x1 - x0) / n, (z1 - z0) / n))
        parts = [(S / f"ask/test_{name}", todo)]
    else:
        rank = {"trunk": 0, "primary": 1, "secondary": 2, "tertiary": 3}
        R = [r for r in json.load(open(W / "stretches.json")) if not r.get("construction")]
        R.sort(key=lambda r: (rank[r["cls"].split("_")[0]], r["id"]))
        todo = [(r["id"], *r["at"], *r["heading"]) for r in R]
        parts = [(S / f"ask/{i // 20:03d}", todo[i:i + 20]) for i in range(0, len(todo), 20)]
    for d, rows in parts:
        shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
        json.dump({f"p{n:02d}": r[0] for n, r in enumerate(rows, 1)}, open(d / "names.json", "w"))
        for n, (i, x, z, dx, dz) in enumerate(rows, 1): draw(src, x, z, dx, dz, d / f"p{n:02d}.png")
    print(len(todo), "pictures in", len(parts), "folders")
