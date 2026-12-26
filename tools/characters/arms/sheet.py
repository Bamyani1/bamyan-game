"""Puts the stills of look.mjs side by side: python3 sheet.py <folder> <out.jpg> <columns> <labels as json>"""
import glob, json, sys
from PIL import Image, ImageDraw

files, cols, names = sorted(glob.glob(sys.argv[1] + '/*.jpg')), int(sys.argv[3]), json.loads(sys.argv[4])
ims = [Image.open(f) for f in files]
w, h = ims[0].size
o = Image.new('RGB', (w * cols, h * -(-len(ims) // cols)))
for i, (m, n) in enumerate(zip(ims, names)):
    ImageDraw.Draw(m).text((6, 4), n, fill=(255, 255, 0))
    o.paste(m, (i % cols * w, i // cols * h))
o.save(sys.argv[2], quality=88)
