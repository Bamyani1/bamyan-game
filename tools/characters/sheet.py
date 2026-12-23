"""Tile images into a labelled sheet: sheet.py out.png cols cellw cellh crop(l,t,r,b fractions|-) files..."""
import sys, os
from PIL import Image, ImageDraw
out, cols, w, h, crop, *files = sys.argv[1:]
cols, w, h = int(cols), int(w), int(h)
rows = -(-len(files) // cols)
S = Image.new('RGB', (cols * w, rows * h), (90, 95, 100)); d = ImageDraw.Draw(S)
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    if crop != '-':
        l, t, r, b = map(float, crop.split(',')); im = im.crop((int(l*im.width), int(t*im.height), int(r*im.width), int(b*im.height)))
    im.thumbnail((w, h)); x, y = i % cols * w, i // cols * h
    S.paste(im, (x + (w - im.width)//2, y), im)
    d.text((x + 3, y + 3), os.path.basename(f)[:-4], fill=(255, 255, 0))
S.save(out)
