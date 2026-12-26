"""A full beard of thin cards on the head of h_beard, for Qader: strands.py <dump of h_beard, take.mjs> <out folder>
The painted beard comes off the skin down to a shadow, short hairs go on it (hairs.py), then cards of three lengths grow out of it. Far away the face itself takes the shape of the beard."""
import sys, os, subprocess; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'friends')); from mesh import *; from PIL import ImageDraw; from scipy.ndimage import gaussian_filter as G; from scipy.spatial import cKDTree
src, out = sys.argv[1:3]; who = 'h_qader'; base = src[:-5]; B = Body(src); h = B.parts['head']; eye = (B.at['Bip01_LEye'] + B.at['Bip01_REye']) / 2; mm = (B.at['Bip01_LEye'] - B.at['Bip01_REye'])[0] / 62; rng = np.random.default_rng(62); pic = lambda k: f'{out}/{who}_{k}.webp'
# --- the skin without the painted beard
a = load(f'{base}_head_c.webp', 1024) ** 2.2; Y, U = np.mgrid[:1024, :1024].astype(np.float32); d = np.abs(U - 511); l = a @ np.array([.3, .59, .11]); skin = np.median(a[300:380, 380:440].reshape(-1, 3), 0)
lip = ((d / 52) ** 2 + ((Y - 414.5) / 15) ** 2) ** .5; area = sm(368, 380, Y + 10 * sm(60, 20, d)) * sm(575, 540, Y) * sm(225, 190, d) * sm(.9, 1.1, lip); dark = G(sm(.75, .5, l / (skin @ [.3, .59, .11])) * area, 5); gone = np.clip(dark * 3, 0, 1); good = (1 - gone) * sm(1.0, 1.2, lip) * (l > .06)
fill = np.dstack([G(a[..., k] * good, 34) / (G(good, 34) + 1e-4) for k in range(3)]); fill = fill * .5 + skin * .5; grain = 1 + .10 * G(rng.normal(size=l.shape), 1.1); a += (fill * grain[..., None] - a) * gone[..., None]; save(pic('head_c'), a ** (1 / 2.2), 92); subprocess.run([sys.executable, f'{HERE}/hairs.py', pic('head_c'), who], check=True)
for k in ('n', 'orm'): Image.open(f'{base}_head_{k}.webp').save(pic(f'head_{k}'), quality=88, method=6)
# --- one picture with eight kinds of card: hairs side by side, each its own tone, tapering, with uneven ends
W = 1024; t = np.zeros((W, W, 4), np.float32); t[..., :3] = [.05, .036, .027]; Z = 3
for c in range(8):
    n, x0 = 17 + c % 4 * 3, c * 128
    for _ in range(n):
        q = Image.new('L', (128 * Z, W // 2), 0); p = ImageDraw.Draw(q); x = 64 + rng.normal(0, 21); lean, bend, end = rng.normal(0, 15), rng.normal(0, 11), rng.uniform(.55, 1); s = np.linspace(0, end, 14); xs = np.clip(x + lean * s + bend * s ** 2, 5, 123)
        for i in range(13): p.line([(xs[i] * Z, s[i] * W / 2), (xs[i + 1] * Z, s[i + 1] * W / 2)], fill=255, width=max(2, round(Z * 3.3 * (1 - .62 * s[i] / end))))
        m = np.asarray(q.resize((128, W), Image.BOX)).astype(np.float32) / 255; tone = np.array([.42, .38, .33]) * rng.uniform(.6, 1) if rng.random() < .05 else np.array([.048, .032, .023]) * rng.uniform(.3, 1.9); v = np.linspace(.75, 1.25, W)[:, None, None]; r = t[:, x0:x0 + 128]; r[..., :3] += (tone * v - r[..., :3]) * (m > .02)[..., None]; r[..., 3] = np.maximum(r[..., 3], m)
t[..., :3] **= 1 / 2.2; Image.fromarray((np.clip(t, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(pic('beard_c'), quality=90, method=6, exact=True)
# --- where they grow: places of the picture, as in hairs.py, found on the head
sys.argv = ['', pic('head_c'), who]; code = open(f'{HERE}/hairs.py').read(); code = code[code.index('MM, MID'):code.index('n = H[')].split('\n', 1)[1]; H = json.load(open(f'{HERE}/faces.json'))[who]['hairs']; env = dict(np=np, sm=sm, hi=H.get('high', 0) * 4.4, lo=H.get('low', 0) * 4.4); exec(code[code.index('def thick'):], env); thick = env['thick']
lab = h.charts(); face = np.isin(lab, np.unique(lab[(B.share(h, ['Jaw', 'Lip', 'Cheek', 'Mouth']) > .3)])); tri = h.ix[face[h.ix].all(1)]; P, N, UV = h.pos[tri], h.nor[tri], h.uv[tri] * 2048; uvm = UV.mean(1); ok = (uvm[:, 1] > 560) & (uvm[:, 1] < 1100) & (np.abs(uvm[:, 0] - 1022) < 430); P, N, UV, tri = P[ok], N[ok], UV[ok], tri[ok]
big = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); parts = dict(pos=[], nor=[], uv=[], si=[], sw=[], ix=[]); made = 0; taken = np.zeros((0, 3)); LIMIT = 2960
def card(k, w):
    """one card out of the skin: k the triangle, w the place in it"""
    global made, taken
    p, n, (u, v) = w @ P[k], unit(w @ N[k]), w @ UV[k]; d = abs(u - 1022); side = np.sign(u - 1022) or 1; q = (p - eye) / mm; g = thick(d, v); tash = v < 812 and d < 112
    if tash and v > 806 or v < 700: return  # the lip stays free, the sideburns are only painted
    chin = float(np.exp(-(d / 130) ** 2) * sm(870, 940, v)); long = (rng.uniform(7, 10) if tash else 7 + 9 * float(sm(320, 170, d)) + 14 * chin) * rng.uniform(.8, 1.15) * (.55 + .45 * min(1, g * 1.3)); wide = rng.uniform(5.5, 7.5) * (.75 if tash else 1)
    way = np.array([side * (.95 if d > 25 else .5), -.62, 0]) if tash else np.array([-side * .12 * float(sm(120, 260, d)), -1, .10 + .22 * float(sm(330, 200, d))]); way = way + rng.normal(0, .13, 3); way = unit(way - n * (way @ n)); lift = rng.uniform(.10, .30) if tash else rng.uniform(.12, .5) + .25 * chin; seg = 3 if long > 15 else 2 if long > 8 else 1; across = unit(np.cross(way, n)); turn = rng.normal(0, .5); across = unit(across * np.cos(turn) + n * np.sin(turn)); c = rng.integers(8); at = len(parts['pos']); near = tri[k][np.argmax(w)]; pt = p - n * .6 * mm; go = unit(way + n * lift * 1.6)
    for i in range(seg + 1):
        f = i / seg
        for s in (-1, 1): parts['pos'].append(pt + across * s * wide * mm * .5 * (1 - .25 * f)); parts['nor'].append(unit(n * .85 + across * s * .35 + go * .1)); parts['uv'].append([(c + .5 + s * .47) / 8, .01 + .98 * f]); parts['si'].append(h.si[near]); parts['sw'].append(h.sw[near])
        go = unit(go + np.array([0, -.35, 0]) * (0 if tash else 1) - n * .22 / seg); pt = pt + go * long * mm / seg
    for i in range(seg): o = at + i * 2; parts['ix'] += [[o, o + 2, o + 1], [o + 1, o + 2, o + 3]]
    made += seg * 2
weight = big * np.where((uvm[ok, 1] < 812) & (np.abs(uvm[ok, 0] - 1022) < 120), 7, 1); weight /= weight.sum(); tries = 0; roots = np.zeros((4000, 3)); m = 0
while made < LIMIT - 6 and tries < 60000:
    tries += 1; k = rng.choice(len(P), p=weight); r = np.sqrt(rng.random()), rng.random(); w = np.array([1 - r[0], r[0] * (1 - r[1]), r[0] * r[1]]); u, v = w @ UV[k]
    if rng.random() > thick(abs(u - 1022), v): continue
    q = w @ P[k]
    if m and np.linalg.norm(roots[:m] - q, axis=1).min() < (1.35 if v < 812 else 2.9) * mm * (.985 ** (tries / 60)): continue
    before = made; card(k, w)
    if made > before: roots[m] = q; m += 1
beard = Part(f'{who}_beard', *[np.array(parts[k]) for k in ('pos', 'nor', 'uv', 'si', 'sw', 'ix')], like='h_beard_beard', c=pic('beard_c')); print('cards', m, 'triangles', made, 'tries', tries)
hat = B.parts['hat']; hat.more = dict(like=hat.name); near = h.copy(like=h.name, c=pic('head_c'), n=pic('head_n'), orm=pic('head_orm')); near.name = f'{who}_head'; write(f'{out}/{who}.json', [near, hat, beard])
# --- far away: the face pushed out where the beard is, with the painted beard on it
o = load(f'{base}_head_c.webp', 1024) ** 2.2; k = (G(sm(.75, .5, l / (skin @ [.3, .59, .11])) * area, 2))[..., None]; o = o * (1 - k) + (o * np.array([1.9, 1.6, 1.4]) + .004) * k; save(pic('headfar_c'), o ** (1 / 2.2)); Image.open(pic('headfar_c')).resize((256, 256), Image.BOX).save(pic('headfar_cl'), quality=80, method=6)
far = h.copy(like=h.name, c=pic('headfar_c')); far.name = f'{who}_head'; g = thick(np.abs(h.uv[:, 0] * 2048 - 1022), h.uv[:, 1] * 2048) * face; chin = np.exp(-((h.uv[:, 0] * 2048 - 1022) / 150) ** 2) * sm(860, 950, h.uv[:, 1] * 2048); far.pos = h.pos + (h.nor * 5 + (h.nor * 5 + np.array([0, -9, 3])) * chin[:, None]) * mm * g[:, None]; i = far.weld() if False else h.weld(); s = np.zeros((i.max() + 1, 3)); c = np.zeros(i.max() + 1); np.add.at(s, i, far.pos); np.add.at(c, i, 1); far.pos = (s / c[:, None])[i]
hatfar = hat.copy(); Image.open(f'{base}_hat_c.webp').resize((256, 256), Image.BOX).save(pic('hat_cl'), quality=80, method=6); hatfar.more = dict(like=hat.name, c=pic('hat_c')); write(f'{out}/{who}_farsrc.json', [far, hatfar])
