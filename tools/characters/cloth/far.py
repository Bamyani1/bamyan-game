"""The light body of a person takes over what was painted on the near one: the change between two pictures of the near one, or that picture itself. far.py <far in> <near before, or -> <near after> <far out>"""
import sys, numpy as np; from PIL import Image
f = Image.open(sys.argv[1]).convert('RGB'); load = lambda p: (np.asarray(Image.open(p).convert('RGB').resize(f.size, Image.BOX)).astype(np.float32) / 255) ** 2.2; b = load(sys.argv[3])
if sys.argv[2] != '-': b = (np.asarray(f).astype(np.float32) / 255) ** 2.2 * np.clip((b + .004) / (load(sys.argv[2]) + .004), .3, 2.2)
Image.fromarray((np.clip(b, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(sys.argv[4], quality=84, method=6)
