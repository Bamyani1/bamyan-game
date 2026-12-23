"""Compose each character's texture set with PIL. python textures.py <workdir> [names]"""
import sys, os, glob, gc; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from cast import *
import facemath as fm
from facemath import matidx, charts
W = sys.argv[1]; NAMES = sys.argv[2:] or list(CAST)
RES = 2048; rng = np.random.default_rng(7)

def src(n): return np.load(f'{W}/uv/{n}.npz')
def tex(n, k, kind='color'):
    d = src(n); p = [str(m) for m in d['mats'] if str(m).split('.')[0].endswith(k)][0].split('_')[0]
    f = glob.glob(f'{W}/dl/tex/{n}/{p}_{k}_{kind}*.png')
    im = Image.open(f[0]); return im.convert('RGBA' if k == 'opacity' else 'RGB').resize((RES, RES), Image.LANCZOS)
def tris(n, k): d = src(n); return d['uv'][d['tl'][d['mat'] == matidx(d, k)]], d['tri'][d['mat'] == matidx(d, k)]
def raster(T, grow=10, blur=0):
    grow = grow * RES // 2048
    m = Image.new('L', (RES, RES)); dr = ImageDraw.Draw(m)
    for t in T: dr.polygon([(u * RES, (1 - v) * RES) for u, v in t], fill=255, outline=255)
    if grow // 2: m = m.filter(ImageFilter.BoxBlur(grow // 2)).point(lambda x: 255 if x else 0)      # constant-cost dilation
    if blur: m = m.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m, 'f4')[..., None] / 255
def inbox(T, *boxes):
    c = T.mean(1); y = 1 - c[:, 1]; r = np.zeros(len(T), bool)
    for a, b, e, f in boxes: r |= (c[:, 0] > a) & (c[:, 0] < e) & (y > b) & (y < f)
    return r
A = lambda im: np.asarray(im, 'f4')
lum = lambda a: a[..., :3] @ np.array([.299, .587, .114], 'f4')
def save(a, path, size):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a, 0, 255).astype('u1')); im.resize((size, size), Image.LANCZOS).save(path, compress_level=2)
def recolor(a, mask, col, contrast=1.0, floor=.05):
    """Keep the painted shading, replace the hue."""
    L = lum(a); med = np.median(L[mask[..., 0] > .9]); s = np.clip(L / med, floor, 1.35)[..., None] ** contrast
    return a * (1 - mask) + np.clip(np.array(col, float) * s, 0, 255) * mask

# ---------- faces ----------
def marks(n): return fm.marks(src(n))
tps = fm.tps
def facewarp(dst, s):
    a, b = marks(dst), marks(s); k = [g for g in a if g in b]; return tps(np.array([a[g][0] for g in k]), np.array([b[g][0] for g in k]), 1e-3)
def sample(im, uv):
    x = np.clip(uv[:, 0] * RES - .5, 0, RES - 1.01); y = np.clip((1 - uv[:, 1]) * RES - .5, 0, RES - 1.01); i, j = x.astype(int), y.astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]
    return im[j, i] * (1 - fx) * (1 - fy) + im[j, i + 1] * fx * (1 - fy) + im[j + 1, i] * (1 - fx) * fy + im[j + 1, i + 1] * fx * fy
def blendface(name, dst, s, w, imgs, simgs, keep_lower):
    m = marks(dst); f = facewarp(dst, s); eye = (m['LEyeBlinkTop'][0] + m['REyeBlinkTop'][0]) / 2; mouth = m['MBottomLip'][0]; half = abs(m['LOuterEyebrow'][0][0] - m['ROuterEyebrow'][0][0]) / 2
    c = np.array([eye[0], (eye[1] + (mouth[1] if not keep_lower else m['MNose'][0][1])) / 2]); ry = abs(eye[1] - c[1]) + half * (.62 if keep_lower else .72); rx = half * 1.22
    if not keep_lower: ry *= 1.02
    v, u = np.mgrid[0:RES, 0:RES].astype('f4'); uv = np.stack([(u + .5) / RES, 1 - (v + .5) / RES], -1)
    r = np.sqrt(((uv[..., 0] - c[0]) / rx) ** 2 + ((uv[..., 1] - c[1]) / ry) ** 2); k = np.clip((1.12 - r) / .34, 0, 1); k = k * k * (3 - 2 * k) * w; sel = k > 0; q = f(uv[sel]); out = []
    core = (r > .75) & (r < 1.0)
    for i, (d_, s_) in enumerate(zip(imgs, simgs)):
        S = np.zeros_like(d_); S[sel] = sample(s_, q)
        if i == 0:      # match skin tone where the patch meets the target
            g = np.median(d_[core], 0) / np.maximum(np.median(S[core], 0), 1); S = S * g
        out.append(d_ * (1 - k[..., None]) + S * k[..., None])
    return out

# ---------- procedural cloth ----------
def noise(n, o=5, seed=0):
    r = np.random.default_rng(seed); a = np.zeros((n, n))
    for i in range(o):
        k = 2 ** (i + 2); g = r.random((k, k)); g = np.pad(g, ((0, 1), (0, 1)), 'wrap'); a += np.asarray(Image.fromarray((g * 255).astype('u1')).resize((n, n), Image.BICUBIC), float) / 255 / 2 ** i
    a -= a.min(); return a / a.max()
def h2n(h, s): gy, gx = np.gradient(h); gx, gy = -gx * s, gy * s; z = np.ones_like(h); l = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.stack([gx / l, gy / l, z / l], -1) * 127.5 + 127.5
def cloth(kind, col=(200, 200, 200), n=1024):
    """Tileable fabric: (colour, height). v runs across the folds."""
    y, x = np.mgrid[0:n, 0:n] / n; weave = .5 + .25 * (np.sin(x * 2 * np.pi * 128) * np.sin(y * 2 * np.pi * 128)); f = noise(n, 5, 3)
    if kind in ('check', 'darkcheck', 'browncheck'):
        k = 28; cx, cy = (x * k) % 1, (y * k) % 1; hound = ((cx < .5) ^ (cy < .5)) & (((cx + cy) * 4 % 1) < .62) | ((cx < .5) & (cy < .5)); a, b = ((214, 205, 184), (104, 92, 78)) if kind == 'check' else ((136, 112, 84), (74, 56, 42)) if kind == 'browncheck' else ((72, 68, 64), (28, 27, 29))
        stripe = np.zeros_like(x, bool)
        for p in (.06, .10, .90, .94): stripe |= abs(y - p) < .012
        m = (hound | stripe)[..., None]; m = np.asarray(Image.fromarray((m[..., 0] * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1.0)), float)[..., None] / 255; c = np.array(a) * (1 - m) + np.array(b) * m
    elif kind == 'wool': c = np.array((150, 126, 98)) * (.86 + .3 * f[..., None]); st = np.exp(-((abs(y - .5) - .43) / .02) ** 2)[..., None]; c = c * (1 - .55 * st)
    elif kind == 'patu':      # undyed wool; dark bands only near the two hems
        c = np.array(col) * (.80 + .30 * f[..., None]) * (.94 + .12 * noise(n, 7, 11)[..., None]); e = np.minimum(y, 1 - y); st = sum(np.exp(-((e - q) / w) ** 2) for q, w in ((.055, .006), (.075, .003), (.012, .010)))[..., None]; c = c * (1 - .5 * np.clip(st, 0, 1))
    elif kind == 'cream': c = np.array((214, 204, 182)) * (.90 + .18 * f[..., None]); st = np.exp(-((abs(y - .5) - .43) / .012) ** 2)[..., None]; c = c * (1 - .45 * st)
    elif kind == 'black': c = np.array((46, 44, 46)) * (.8 + .4 * f[..., None])
    else: c = np.array(col) * (.88 + .22 * f[..., None])
    c = c * (.90 + .2 * weave[..., None]); return c, weave * .35 + f * 6
def embroidery(a, mask, name):
    """Printed or stitched motifs laid over the dress UVs."""
    im = Image.new('RGBA', (RES * 2, RES * 2)); d = ImageDraw.Draw(im); g = (74 if name == 'floral' else 88) * RES // 2048; pal = [(232, 214, 170), (226, 150, 60), (240, 238, 230), (60, 140, 120)] if name == 'embroidery' else [(214, 206, 190), (196, 120, 130), (150, 170, 200)]
    r = np.random.default_rng(4); S = RES * 2
    for iy in range(S // (g * 2)):
        for ix in range(S // (g * 2)):
            x = (ix + .5 * (iy % 2)) * g * 2 + r.integers(-6, 7); y = iy * g * 2 + r.integers(-6, 7); c = pal[r.integers(len(pal))]; R = g * (.17 if name == 'floral' else .20); t0 = r.random() * 6
            for k in range(5): t = t0 + k * 1.2566; X, Y = x + np.cos(t) * R, y + np.sin(t) * R; d.ellipse((X - R * .62, Y - R * .62, X + R * .62, Y + R * .62), fill=c + (215,))
            d.ellipse((x - R * .4, y - R * .4, x + R * .4, y + R * .4), fill=(230, 180, 70, 255)); d.line((x, y + R * 1.4, x + R, y + R * 2.6), fill=(110, 140, 90, 190), width=max(2, 5 * RES // 2048))
    m = A(im.resize((RES, RES), Image.LANCZOS)); al = m[..., 3:] / 255 * mask * .92; sh = np.clip(lum(a) / np.median(lum(a)[mask[..., 0] > .9]), .3, 1.3)[..., None]; return a * (1 - al) + m[..., :3] * sh * al
SKIN = lambda T: inbox(T, (0, .845, .25, 1), (.75, .845, 1, 1))

def build(name):
    global RES
    c = CAST[name]; RES = c.get('tex', 1024)      # NPCs are composed at their delivery size
    size = c.get('tex', 1024); out = f'{W}/tex/{name}'; os.makedirs(out, exist_ok=True); female = c['body'].startswith('F'); print('@@', name, flush=True)
    # body
    b, nb = A(tex(c['body'], 'body')), A(tex(c['body'], 'body', 'normal')); T, _ = tris(c['body'], 'body'); skin_t = np.array(c['skin'], float)
    if female: feet_hands = inbox(T, (0, 0, .33, .37), (.67, 0, 1, .37)) if c['body'] == F06 else inbox(T, (0, 0, .27, .33), (.73, 0, 1, .33))
    else: feet_hands = SKIN(T)
    if c['body'] == F10:      # whole charts only: the box alone clips the chest and misses the soles
        ch = fm.charts(T); bx = inbox(T, (0, 0, .31, .315), (.69, 0, 1, .315)); feet_hands = np.isin(ch, [k for k in np.unique(ch) if bx[ch == k].mean() > .97])
    shoe_t = fm.shoes(T) if not female else np.zeros(len(T), bool); fab = raster(T[~feet_hands & ~shoe_t], 70)
    hand = raster(T[feet_hands], 14); fab = fab * (1 - raster(T[feet_hands | shoe_t], 4))
    if c['cloth']:
        if c['body'] == W01:       # keep the jeans, recolour the shirt only
            fab = raster(T[inbox(T, (.3, 0, .7, .84), (0, .4, .28, .86), (.72, .4, 1, .86))], 40) * (1 - hand) * (1 - raster(T[inbox(T, (0, 0, .29, .4), (.71, 0, 1, .4))], 6))
        b = recolor(b, fab, c['cloth'], .9, .5 if c['body'] == F10 else .05)
    if c.get('trouser'): b = recolor(b, raster(T[inbox(T, (0, .63, .29, 1), (.71, .63, 1, 1))], 40) * (1 - raster(T[~inbox(T, (0, .63, .29, 1), (.71, .63, 1, 1))], 4)), c['trouser'], .9)
    if c.get('pattern'): b = embroidery(b, fab * (1 - raster(T[inbox(T, (0, .63, .29, 1), (.71, .63, 1, 1))], 12)) if c['body'] == F06 else fab, c['pattern'])
    if c.get('dark'): b = b * (1 - fab) + b * fab * c['dark']
    if name == 'police':
        # paint out flag, crest and shoulder boards with neighbouring cloth
        for x0, y0, x1, y1, dy in ((.095, .475, .195, .575, .11), (.80, .475, .90, .575, .11), (.38, .35, .455, .41, .07), (.545, .35, .62, .41, .07)):
            q = [int(v * RES) for v in (x0, y0, x1, y1)]; o = int(dy * RES); h, w = q[3] - q[1], q[2] - q[0]; yy, xx = np.mgrid[0:h, 0:w]; e = np.minimum.reduce([yy, xx, h - 1 - yy, w - 1 - xx]) / (.12 * min(h, w)); e = np.clip(e, 0, 1)[..., None]
            for I in (b, nb): p = I[q[1] + o:q[3] + o, q[0]:q[2]].copy(); I[q[1]:q[3], q[0]:q[2]] = I[q[1]:q[3], q[0]:q[2]] * (1 - e) + p * e
        b = recolor(b, raster(T[~feet_hands & ~shoe_t & (sample(lum(b)[..., None], T.mean(1))[:, 0] > 45)], 40) * (1 - raster(T[feet_hands | shoe_t], 4)), (92, 108, 120), .9)
    # hands (and bare feet) to the character's skin tone: use palm area as reference
    hm = hand[..., 0] > .95; ref = np.median(b[hm & (lum(b) > 90)], 0); b = b * (1 - hand) + np.clip(b * (skin_t * .97 / ref), 0, 255) * hand
    if c.get('shoes'):
        Ts, _ = tris(c['shoes'], 'body'); Ts = Ts[fm.shoes(Ts)]; k = raster(Ts, 16) * (1 - fab); sb, sn = A(tex(c['shoes'], 'body')), A(tex(c['shoes'], 'body', 'normal')); b = b * (1 - k) + sb * np.array(c.get('shoe_tint', (1, 1, 1))) * k; nb = nb * (1 - k) + sn * k
    elif shoe_t.any() and c['body'] == M15:
        k = raster(T[shoe_t], 14) * (1 - fab); warm = np.clip((b[..., :1] - b[..., 2:]) / 50 - .6, 0, 1) * k; b = b * (1 - warm) + np.clip(b * (skin_t * .9 / np.array([150, 105, 78])), 0, 255) * warm
    save(b, f'{out}/body_c.png', size); save(nb, f'{out}/body_n.png', size)
    if c.get('vest'):
        # cut from the tunic torso, so it reuses that chart: wool, stitched edges, welt pockets, buttons
        q = tuple(int(t * RES) for t in (.33, 0, .67, .93)); v = recolor(A(tex(M15, 'body')), np.ones((RES, RES, 1)), c['vest'], 1.3) * (.80 + .4 * noise(RES, 7, 5)[..., None]); hgt = np.zeros((RES, RES), 'f4'); im = Image.new('L', (RES, RES)); d = ImageDraw.Draw(im); st = Image.new('L', (RES, RES)); ds = ImageDraw.Draw(st); P = lambda *xy: [int(k * RES) for k in xy]
        for x0, x1, y in ((.395, .455, .775), (.545, .605, .775), (.548, .592, .665)): d.rounded_rectangle(P(x0, y, x1, y + .012), 6, fill=255); ds.rectangle(P(x0 - .003, y - .004, x1 + .003, y + .016), outline=255, width=3)
        for y in np.arange(.645, .86, .034): d.ellipse(P(.5125, y, .5205, y + .008), fill=255)
        L = np.asarray(im.filter(ImageFilter.GaussianBlur(2)), float) / 255; v = v * (1 - .35 * np.asarray(st, float)[..., None] / 255); v = v * (1 + .28 * L[..., None]); vn = A(tex(M15, 'body', 'normal')); vn[..., :2] += (h2n(L * 5 + np.sin(np.mgrid[0:RES, 0:RES][1] * 1.1) * .10, 1.0) - 127.5)[..., :2]
        vs = 1024 if name == 'hero' else 512; save(Image.fromarray(np.clip(v, 0, 255).astype('u1')).crop(q), f'{out}/vest_c.png', vs); save(Image.fromarray(np.clip(vn, 0, 255).astype('u1')).crop(q), f'{out}/vest_n.png', vs)
    del b, nb, fab, hand, hm; gc.collect()
    if c.get('ring'): Image.new('RGB', (16, 16), (196, 158, 84)).save(f'{out}/ring_c.png'); Image.new('RGB', (16, 16), (196, 158, 84)).save(f'{out}/ring_cl.png')
    # head
    hs = c['head']; h, nh, sp = A(tex(hs, 'head')), A(tex(hs, 'head', 'normal')), A(tex(hs, 'head', 'specular')); Th, _ = tris(hs, 'head')
    lab = charts(Th); nose0 = marks(hs)['MNose'][0]; face = lab == lab[np.argmin(((Th.mean(1) - nose0) ** 2).sum(1))]
    guts = inbox(Th, (0, .6, .15, 1), (.12, .8, .36, 1)) & (Th[:, :, 0].mean(1) < .36)
    if name == 'police': guts = inbox(Th, (0, .58, .13, 1), (.12, .85, .335, 1))
    if hs == W01: guts = inbox(Th, (0, .58, .12, 1), (.12, .6, .28, .78))
    if c.get('face'):
        s, gw, tw = c['face']; h, nh, sp = blendface(name, hs, s, tw, [h, nh, sp], [A(tex(s, 'head')), A(tex(s, 'head', 'normal')), A(tex(s, 'head', 'specular'))], keep_lower=not female and name != 'boy')
    if c.get('face') and not female:    # brown eyes from the donor (same chart in every head)
        e = A(tex(M09, 'head')); y, x = np.mgrid[0:RES, 0:RES] / RES; e_ok = x < .335; box = ((x > .19) & e_ok & (y > .86))[..., None]
        h = np.where(box, e, h)
    m = marks(hs); eye = (m['LEyeBlinkTop'][0] + m['REyeBlinkTop'][0]) / 2; nose = m['MNose'][0]; ch = [(m['LCheek'][0] + .0), m['RCheek'][0]]
    ref = np.median(np.concatenate([h[int((1 - p[1]) * RES) - 40:int((1 - p[1]) * RES) + 40, int(p[0] * RES) - 40:int(p[0] * RES) + 40].reshape(-1, 3) for p in ch]), 0); ref = np.array(c.get('head_ref', ref)); print('   cheek', ref.round())
    if hs == F06: ch = fm.charts(Th); guts = np.isin(ch, [k for k in np.unique(ch) if guts[ch == k].mean() > .95])      # whole charts, so no scarf is caught
    guts = guts & ~face; keep = raster(Th[guts], 14); hatmask = np.zeros_like(keep)
    if hs == M15: hatmask = raster(Th[inbox(Th, (.1, .64, .87, .78), (.7, .73, 1, 1))], 14)
    if hs == P01: hatmask = raster(Th[inbox(Th, (.13, .5, 1, 1)) & ~guts & ~face], 40) * (1 - raster(Th[face | guts], 4))
    sk = raster(Th[face & ~guts], 14) if female else np.ones_like(keep); sk = sk * (1 - keep) * (1 - hatmask); h = h * (1 - sk) + np.clip(h * (skin_t / ref), 0, 255) * sk
    h = h * (1 - .20 * keep)          # calm the eye whites
    if name == 'police': h = recolor(h, hatmask, (92, 108, 120), .9)
    if c.get('scarf'): sm = raster(Th[~face & ~guts], 60) * (1 - raster(Th[face | guts], 4)); h = recolor(h, sm, c['scarf'], 1.0)
    if c.get('hair_dark'): L = lum(h)[..., None]; k = np.clip((95 - L) / 40, 0, 1) * (1 - keep); h = h * (1 - .45 * k)
    if c.get('grey'):      # salt-and-pepper beard, brows and hair; nostrils and eyes stay dark
        L = lum(h); Lb = np.asarray(Image.fromarray(np.clip(L, 0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(3 * RES / 1024)), 'f4'); yy, xx = np.mgrid[0:RES, 0:RES].astype('f4') / RES
        m = np.clip((78 - Lb) / 30, 0, 1) * (1 - keep[..., 0]) * np.where(yy < .30, .45, 1.0) * (1 - ((abs(xx - .5) < .035) & (yy > .355) & (yy < .393))) * (yy < .62); g = np.clip(58 + (L - Lb) * 4 + Lb * 1.5, 20, 205)[..., None] * np.array([1.06, .98, .88], 'f4')
        h = h + (g - h) * (m * c['grey'])[..., None]
    hair = (np.clip((75 - np.asarray(Image.fromarray(np.clip(lum(h), 0, 255).astype('u1')).filter(ImageFilter.GaussianBlur(6 * RES / 2048)), 'f4')) / 30, 0, 1) * (1 - keep[..., 0])); nh[..., :2] = 127.5 + (nh[..., :2] - 127.5) * (1 - .6 * hair[..., None])      # calmer hair: no glint along the scalp seam
    if name == 'hero': h = h * (1 + .55 * hair[..., None])      # lets the strands read in sunlight
    save(h, f'{out}/head_c.png', size); save(nh, f'{out}/head_n.png', size)
    rough = np.clip(.80 - 1.1 * lum(sp) / 255, .32, .92); rough = np.maximum(rough, .78 * hair); rough = np.where(keep[..., 0] > .5, np.minimum(rough, .45), rough); save(np.stack([np.full_like(rough, 255), rough * 255, np.zeros_like(rough)], -1), f'{out}/head_orm.png', 1024 if name == 'hero' else 512)
    if any('opacity' in str(x) for x in src(hs)['mats']):
        o = A(tex(hs, 'opacity')); al = o[..., 3]; rgb = Image.fromarray(o[..., :3].astype('u1')); R = o[..., :3].copy(); w = (al > 60).astype(float)
        for r in (4, 12, 40):     # bleed hair colour outwards so mip levels keep no light fringe
            wb = np.asarray(Image.fromarray((w * 255).astype('u1')).filter(ImageFilter.GaussianBlur(r)), 'f4')[..., None] / 255; cb = np.stack([np.asarray(Image.fromarray((o[..., i] * w).astype('u1')).filter(ImageFilter.GaussianBlur(r)), 'f4') for i in range(3)], -1) / np.maximum(wb, .02)
            R = np.where((R.sum(-1, keepdims=True) == 0) | (al[..., None] <= 60) & (r == 4), np.where(wb > .02, cb, R), R)
        if c.get('scarf') and hs == F06:
            yy, xx = np.mgrid[0:RES, 0:RES].astype('f4') / RES      # both fringe strips become plain scarf cloth with a straight stitched hem
            for y0, y1, x1 in ((0, .425, .636), (.445, .90, .872)):
                q = (yy >= y0) & (yy < y1) & (xx < x1); f = (yy - (y0 + .02)) / .375; sh = (.97 - .22 * (abs(f - .30) < .012) - .12 * (f > .36))[..., None]; R = np.where(q[..., None], np.array(c['scarf'], 'f4') * sh, R); al = np.where(q, np.where(f < .40, 255, 0), al)
        if name == 'hero': R = R * 1.5
        save(np.dstack([np.clip(R, 0, 255), al]), f'{out}/opacity_c.png', 1024 if name == 'hero' else 512)
    # accessories
    for key, kind, col in (('cowl', c.get('cowl'), None), ('shawl', c.get('shawl'), c.get('shawl_col')), ('mask', c.get('mask'), None), ('hat', c.get('hat') if c.get('hat') in ('turban', 'pakol', 'woolcap') else None, c.get('hat_col'))):
        if kind == 'turban':
            n = 1024; y, x = np.mgrid[0:n, 0:n] / n; v = np.clip(((1 - y) * 15 - 1) / 14, 0, 1) if False else np.clip((y * 15 - 1) / 14, 0, 1); ph = fm.turban_phase(2 * np.pi * x, v) % 1; r = 1 - abs(ph * 2 - 1) ** 2.2; k = np.asarray(Image.fromarray((noise(n, 6, 9) * 255).astype('u1')).resize((n * 5, n), Image.BICUBIC).crop((0, 0, n, n)), float) / 255
            fine = np.sin(2 * np.pi * (ph * 5 + 2.2 * k)); cc = np.array(col, float) * (.34 + .58 * r ** .6 + .05 * fine + .12 * (k - .5))[..., None]; hh = r * 9 + fine * 2.2; s = 512; f = lambda a: np.flipud(a); save(cc, f'{out}/hat_c.png', s); save(h2n(hh, 1.0), f'{out}/hat_n.png', s); continue
        if kind: cc, hh = cloth(kind, col); s = 1024 if name == 'hero' else 512; save(cc, f'{out}/{key}_c.png', s); save(h2n(hh, 1.1), f'{out}/{key}_n.png', s)
    if c.get('hat') == 'cap':
        cp = A(tex(M15, 'head')); cn = tex(M15, 'head', 'normal'); q = tuple(int(t * RES) for t in (.10, .64, 1, 1)); tint = {'boy': (.85, .5, .42), 'man_b': (.9, .9, .95)}[name]
        save(Image.fromarray(np.clip(cp * tint, 0, 255).astype('u1')).crop(q), f'{out}/cap_c.png', 512); save(cn.crop(q), f'{out}/cap_n.png', 512)
    if name == 'police': save(A(tex(P01, 'equipment')), f'{out}/equipment_c.png', 512)
    for f in glob.glob(f'{out}/*_c.png'):
        k = os.path.basename(f)[:-6]
        if k != 'opacity': Image.open(f).resize((512, 512) if k in ('body', 'head') else (128, 128), Image.LANCZOS).save(f'{out}/{k}_cl.png')
if __name__ == '__main__':
    for n in NAMES: build(n); gc.collect()
