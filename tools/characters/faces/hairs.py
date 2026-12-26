"""A beard painted hair by hair on the finished picture of a head: hairs.py <head picture> <name>, asked for by `hairs` in faces.json:
long (mm), n (how many), shade (skin under them, 0..1), tone (colour, linear), white (share of grey ones), low and high (how far the edge moves, mm), k (strength of one hair), brow (how much darker the brows get).
Places are dots of the 2048 picture all people of the library share, 4.4 to a millimetre."""
import sys, os, json, numpy as np; from PIL import Image, ImageDraw; from scipy.ndimage import gaussian_filter as G
f, who = sys.argv[1:3]; H = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces.json')))[who]['hairs']; MM, MID, Z = 4.4, 1022., 3
rng = np.random.default_rng(sum(map(ord, who))); im = Image.open(f).convert('RGB'); size = im.size; a = (np.asarray(im.resize((2048, 2048), Image.BICUBIC)).astype(np.float32) / 255) ** 2.2
sm = lambda p, q, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1)); hi, lo = H.get('high', 0) * MM, H.get('low', 0) * MM
def thick(d, y):
    """how many hairs grow here, 0..1; d is the way from the middle"""
    top = np.interp(d, [0, 14, 60, 104, 135, 180, 240, 300, 345, 400], [768, 758, 752, 778, 822, 834, 812, 762, 650, 560]) - hi * sm(70, 150, d); end = np.interp(d, [0, 90, 170, 260, 330, 400], [1030, 1022, 990, 930, 850, 740]) + lo
    o = sm(-14, 40, y - top) * sm(-10, 46, end - y) * sm(412, 380, d) * (1 - .35 * np.exp(-((d - 150) / 34) ** 2 - ((y - 850) / 40) ** 2))
    lip = ((d / 118) ** 2 + ((y - 829) / 33) ** 2) ** .5; o *= sm(.94, 1.12, lip); bare = np.exp(-((d - 58) / 26) ** 2 - ((y - 884) / 16) ** 2); return o * (1 - .8 * bare)
n = H['n']; d = rng.uniform(0, 412, n * 3); y = rng.uniform(560, 1080, n * 3); on = rng.random(n * 3) < thick(d, y) * np.where((y < 815) & (d < 112), 1, .75); d, y = d[on][:n], y[on][:n]; layers = [Image.new('L', (900 * Z, 620 * Z), 0) for _ in range(6)]; pens = [ImageDraw.Draw(q) for q in layers]; X0, Y0 = 572, 520
for i, (p, q) in enumerate(zip(d, y)):
    s = rng.choice([-1, 1]); lip = q < 815 and p < 112; ang = (.95 - .5 * p / 100 if lip else np.interp(p, [0, 90, 240, 340, 400], [1.5, 1.75, 1.95, 1.8, 1.6])) + rng.normal(0, .24); long = H['long'] * MM * rng.uniform(.55, 1.15) * (.62 if p > 330 else .8 if lip else 1); pts = [(p, q)]; bend = rng.normal(0, .3)
    for _ in range(4): pts.append((pts[-1][0] + np.cos(ang) * long / 4, pts[-1][1] + np.sin(ang) * long / 4)); ang += bend / 4
    if lip and pts[-1][1] > 806: continue
    pens[5 if rng.random() < H.get('white', 0) else i % 5].line([((MID + s * u - X0) * Z, (v - Y0) * Z) for u, v in pts], fill=int(255 * rng.uniform(.45, 1) * H.get('k', 1)), width=2)
if H.get('brow'):  # brows as dark as the beard: what is darker than the skin around it gets darker still
    v, u = np.mgrid[440:590, 740:1304].astype(np.float32); q = a[440:590, 740:1304]; l = q @ np.array([.3, .59, .11], np.float32); w = sm(34, 60, np.abs(u - MID)) * sm(262, 230, np.abs(u - MID)) * sm(440, 465, v) * sm(556, 540, v); q *= np.clip(G(l, 1) / (G(l, 34) * .94), .2, 1)[..., None] ** (H['brow'] * w[..., None])
box = np.s_[Y0:Y0 + 620, X0:X0 + 900]; yy, xx = np.mgrid[Y0:Y0 + 620, X0:X0 + 900].astype(np.float32); grow = G(thick(np.abs(xx - MID), yy), 7); q = a[box]; q *= 1 - (grow * H.get('shade', .3))[..., None] * np.array([.92, .97, 1], np.float32); tone = np.array(H['tone'], np.float32)
for i, l in enumerate(layers): m = np.asarray(l.resize((900, 620), Image.BOX)).astype(np.float32)[..., None] / 255; c = np.array([.34, .31, .27], np.float32) if i == 5 else tone * (.45 + .4 * i); q += (c - q) * np.clip(m, 0, 1)
Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).resize(size, Image.LANCZOS).save(f, quality=92, method=6)
