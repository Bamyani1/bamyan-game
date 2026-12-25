"""The hands of a man of 22: the thick hair on the back of the scanned hands thinned out, warmer knuckles, a hint of veins, clean nails. hands.py <body in> <body out>; both hands mirror each other in the 2048 picture."""
import sys, numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as G
im = Image.open(sys.argv[1]).convert('RGB'); assert im.size == (2048, 2048); full = np.asarray(im).copy(); rng = np.random.default_rng(5); X0, Y0, S = 1530, 1690, 1448 / 518; lum = lambda c: c @ np.array([.3, .59, .11], np.float32)
for flip in (False, True):
    box = full[Y0:2048, 2048 - 518:2048] if not flip else full[Y0:2048, :518][:, ::-1]; a = (box.astype(np.float32) / 255) ** 2.2; h, w = a.shape[:2]; y, x = np.mgrid[:h, :w] * S; at = lambda px, py, r: a[int(py / S) - r:int(py / S) + r, int(px / S) - r:int(px / S) + r].reshape(-1, 3)
    ref = np.median(np.concatenate([at(680, 590, 8), at(560, 570, 8), at(330, 390, 6)]), 0); dome = np.clip(1.35 - np.hypot((x - 650) / 330, (y - 310) / 235), 0, 1); m = np.clip(G(dome * dome * (3 - 2 * dome) * 1.25, 5), 0, 1) * np.clip((y - 150) / 20, 0, 1)
    l = lum(a); soft = np.dstack([G(a[..., c], 3) for c in range(3)]); fine = np.clip(l / np.maximum(lum(soft), .01), .5, 1.3); cloud = 1 + .30 * G(rng.normal(size=l.shape), 16) * 16 * .5; want = ref * (1 + .30 * (fine - 1))[..., None] * np.clip(cloud, .88, 1.1)[..., None] * np.array([1.0, .97, .95], np.float32)
    a += (want - a) * (m * .88)[..., None]
    v = Image.new('L', (w * 4, h * 4)); d = ImageDraw.Draw(v)  # veins between the sinews, and the thin hairs that stay near the wrist
    for pts in ([(560, 200), (585, 270), (560, 340), (590, 420), (575, 500)], [(585, 270), (640, 330), (660, 420), (650, 500)], [(760, 190), (735, 270), (745, 350), (720, 440), (725, 510)], [(735, 270), (690, 320), (660, 420)]): d.line([(p / S * 4, q / S * 4) for p, q in pts], fill=255, width=22, joint='curve')
    vein = G(np.asarray(v.resize((w, h), Image.BOX)).astype(np.float32) / 255, 2.2); a *= 1 - vein[..., None] * np.array([.17, .09, .05], np.float32); v = Image.new('L', (w * 4, h * 4)); d = ImageDraw.Draw(v)
    for _ in range(420):
        px, py = 800 + rng.normal(0, 90), 175 + abs(rng.normal(0, 110)); t = 1.9 + rng.normal(0, .3); n = rng.uniform(10, 24); d.line([(px / S * 4, py / S * 4), ((px + np.cos(t) * n) / S * 4, (py + np.sin(t) * n) / S * 4)], fill=int(rng.uniform(60, 150)), width=2)
    hair = np.asarray(v.resize((w, h), Image.BOX)).astype(np.float32) / 255; a *= 1 - hair[..., None] * .75
    for px, py, r in ((400, 660, 34), (545, 735, 32), (690, 710, 30), (810, 655, 26), (520, 515, 40), (610, 530, 40), (700, 520, 38), (780, 510, 34), (280, 475, 34)): a *= 1 + np.exp(-((x - px) ** 2 + (y - py) ** 2) / r ** 2)[..., None] * np.array([.02, -.10, -.12], np.float32)
    for px, py, rx, ry in ((243, 530, 30, 24), (303, 776, 26, 20), (512, 893, 25, 22), (692, 862, 25, 21), (842, 755, 20, 20)):
        e = np.hypot((x - px) / rx, (y - py) / ry); a += (np.array([.56, .34, .27], np.float32) - a) * (np.clip((1.05 - e) / .25, 0, 1) * .55)[..., None]; a *= 1 - (.30 * np.exp(-((e - 1.12) / .14) ** 2))[..., None]
    l = lum(a); g = a[..., 1] / np.maximum(a[..., 0], 1e-3); k = np.clip((l - .03) / .05, 0, 1) * np.clip((g - .30) / .08, 0, 1) * np.clip((.72 - g) / .08, 0, 1); a *= 1 + k[..., None] * np.array([-.03, .045, .24], np.float32)  # as paint.py does for the face
    out = (np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)
    if flip: full[Y0:2048, :518] = out[:, ::-1]
    else: full[Y0:2048, 2048 - 518:2048] = out
Image.fromarray(full).save(sys.argv[2], quality=90, method=6)
