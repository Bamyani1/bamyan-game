"""A face of one's own on a head of the game: face.py <who> <head.json from take.mjs> <folder of its pictures> <out folder> [clothes.json that the scarf lies on]
The bones stay, so blinking and speech work as before. Places are in millimetres from the middle between the eyes, for eyes 62 mm apart: x to the left ear, y up, z to the nose; what stands at one side happens at both."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mesh import *; from sew import fine, cut; from scipy.ndimage import gaussian_filter as G; from scipy.spatial import cKDTree
who, src, pics, out = sys.argv[1:5]; base = os.path.basename(src)[:-5]; B = Body(src); eyes = (B.at['Bip01_LEye'] + B.at['Bip01_REye']) / 2; unitm = (B.at['Bip01_LEye'] - B.at['Bip01_REye'])[0] / 62
# x, y, z, how far it reaches, and where to: dx, dy, dz
FACE = dict(
    roya=[(0, -24, 20, 13, 0, 0, 1.6), (0, -8, 16, 9, 0, 0, 1.8), (6, -36, 15, 8, -.8, 0, .4), (47, -28, 0, 17, 1.6, 1.2, 1.6), (40, -62, -8, 20, -3.2, 1.0, 0), (24, -92, 10, 17, -3.0, .5, 0), (0, -96, 18, 14, 0, -1.6, 2.4), (32, 20, 6, 13, 0, 1.0, .8), (0, -66, 24, 10, 0, 0, -.4), (30, -48, 12, 12, -.8, 0, -1.2)],
    ali=[(0, -8, 22, 10, 0, 0, 3.4), (0, -20, 30, 9, 0, -.2, 2.2), (0, -40, 34, 9, 0, -2.2, -.6), (9, -42, 22, 8, -1.2, 0, 0), (50, -26, 2, 16, .6, 1.0, 1.4), (42, -56, 6, 18, -5.0, 0, -2.4), (56, -74, -26, 24, -6.5, 1.5, 0), (30, -100, 6, 22, -6.0, -2.5, 0), (0, -108, 20, 17, 0, -4.5, 3.0), (30, 16, 12, 13, 0, -1.0, 2.6), (0, 16, 20, 12, 0, 0, 1.2), (72, 10, -30, 30, -3.0, 0, 0), (0, 62, 0, 34, 0, 2.5, 0), (0, -68, 28, 12, 0, .4, -1.2), (76, -30, -58, 16, -2.5, 0, 0)])[who]
def shape(P):
    q = (P - eyes) / unitm; d = np.zeros_like(q); calm = sm(13, 25, np.minimum(np.linalg.norm(q - [31, 0, 2], axis=1), np.linalg.norm(q - [-31, 0, 2], axis=1)))
    for x, y, z, r, *to in FACE:
        for s in ((1, -1) if x else (1,)): d += np.exp(-((q - [x * s, y, z]) ** 2).sum(1) / r ** 2)[:, None] * np.array(to) * [s, 1, 1]
    return P + d * calm[:, None] * unitm
h = B.parts['head']; old = h.copy(); lab = h.charts(); bones = B.joints; ball = B.share(h, ['LEye', 'REye']) - B.share(h, ['Eyebrow', 'EyeBlink']); ball = np.array([ball[lab == l].mean() for l in lab]) > .9; new = shape(h.pos); w = h.weld()
turn = lambda p: (lambda a, b: unit(p.nor + a - b))(p.copy().smooth().nor, N0); N0 = h.copy().smooth().nor; h.pos = np.where(ball[:, None], h.pos, new); h.nor = turn(h)
# rounder: the normals of points at one place agree while the surface is divided
m = np.zeros((w.max() + 1, 3)); np.add.at(m, w, h.nor); true = h.nor.copy(); h.nor = unit(m[w]); a = h.keep(~ball[h.ix].all(1)); b = h.keep(ball[h.ix].all(1)); h = join(h.name, [fine(a), b]) if ball.any() else fine(a); others = [q for k, q in B.parts.items() if k != 'head']
for q in others: q.pos = shape(q.pos)
others = [fine(q) if q.name.startswith('w_') else q for q in others]
if len(sys.argv) > 5:  # the scarf lies on the jacket, not in it
    D = json.load(open(sys.argv[5])); C = [Part(q['name'], *[np.array(q[k]).reshape(-1, n) for k, n in KEYS]) for q in D['parts']]; body, coat = C[0], C[1]; coat = coat.keep((np.abs(coat.nor).sum(1) > 0)[coat.ix].all(1)); S = np.concatenate([body.pos, coat.pos]); SN = np.concatenate([body.nor, coat.nor]); use = (SN[:, 1] > -.6) & (np.abs(S[:, 1] - 1.1) < .4); S, SN = S[use], SN[use]; tree = cKDTree(S)
    P = h.pos.copy(); low = (P[:, 1] < 1.375) & (B.share(h, ['LEye', 'REye', 'Lip', 'Jaw', 'Mouth', 'Cheek']) < .02)
    for _ in range(10):
        Q = P[low]; d, i = tree.query(Q, k=6); wt = np.exp(-(d / .02) ** 2) + 1e-6; g = (((Q[:, None] - S[i]) * SN[i]).sum(2) * wt).sum(1) / wt.sum(1); n = unit((SN[i] * wt[..., None]).sum(1)); v = n * (np.clip(.011 - g, 0, .02) * (d[:, 0] < .06))[:, None]; dd, j = cKDTree(Q).query(Q, k=12); ww = np.exp(-(dd / .02) ** 2); P[low] = Q + (v[j] * ww[..., None]).sum(1) / ww.sum(1)[:, None]
    step = P - h.pos; scarf = np.where(h.pos[:, 1] < 1.5)[0]; tree = cKDTree(h.pos[scarf])
    for q in others: d, i = tree.query(q.pos, k=5); wt = np.exp(-(d / .012) ** 2) + 1e-5; q.pos = q.pos + (step[scarf[i]] * wt[..., None]).sum(1) / wt.sum(1)[:, None]; near = d[:, 0] < .02; q.si[near] = h.si[scarf[i[near, 0]]]; q.sw[near] = h.sw[scarf[i[near, 0]]]  # the border goes with the edge it is sewn to, also when she lifts her arms
    n0 = h.copy().smooth().nor; h.pos = P; h.nor = unit(h.nor + h.copy().smooth().nor - n0); print('scarf raised', np.linalg.norm(step, axis=1).max().round(4))
if who == 'ali':  # calm eyes: the upper lids a little lower, turned round the ball of the eye
    top = B.share(h, ['EyeBlinkTop'])
    for n in ('LEye', 'REye'): o = B.at['Bip01_' + n]; q = h.pos - o; t = .15 * top * (np.abs(q[:, 0]) < .03); y, z = q[:, 1].copy(), q[:, 2].copy(); q[:, 1] = y * np.cos(t) - z * np.sin(t); q[:, 2] = z * np.cos(t) + y * np.sin(t); h.pos = o + q
# --- pictures
N = 1024; c = load(f'{pics}/{base}_head_c.webp', N); orm = load(f'{pics}/{base}_head_orm.webp', N); lab0 = old.charts(); main = np.bincount(lab0[(B.share(old, ['Jaw', 'Lip', 'Cheek', 'Mouth']) > .3)]).argmax(); face = old.keep((lab0 == main)[old.ix].all(1)); q, on = raster(face, (face.pos - eyes) / unitm, N); q, away = spread(q, on); x, y, z = np.moveaxis(q, -1, 0); on = away < 6; ax = np.abs(x)
if who == 'ali':  # a grey patch was painted on the right side of the neck
    s = np.s_[540:700, 215:400]; k = G((np.hypot((np.mgrid[:N, :N][1] - 308) / 78, (np.mgrid[:N, :N][0] - 622) / 66) < 1).astype(np.float32), 7)[..., None]; c = c * (1 - k) + c[:, ::-1] * k; orm = orm * (1 - k) + orm[:, ::-1] * k
lin = c ** 2.2; lum = lin @ [.3, .59, .11]; r = lin[..., 0] / np.maximum(1e-4, lin[..., 2]); skin = (on & (lum > .05) & (r > 1.3) & (r < 9)).astype(np.float32); lips = np.exp(-((x / 27) ** 2 + ((y + 66) / 9.5) ** 2) ** 2); near_eye = np.exp(-(((ax - 31) / 21) ** 2 + (y / 11) ** 2) ** 2); nose = np.exp(-((x / 15) ** 2 + ((y + 42) / 9) ** 2) ** 2); keep = np.clip(np.maximum(np.maximum(lips, near_eye), nose), 0, 1) * (z > 0); m = skin * (1 - keep); m = np.clip(G(m, 2) * 2 - 1, 0, 1)
low = np.dstack([G(lin[..., k] * m, 13) for k in range(3)]) / (G(m, 13) + 1e-4)[..., None]; core = (m > .9) & (ax < 45) & (y < 40) & (y > -90) & (z > -20); mean = np.array([np.median(lin[..., k][core]) for k in range(3)]); deep = np.clip(low / mean, .5, 1.6); want = mean * (1 + .22 * (np.clip(G(deep.mean(2), 20), .7, 1.3) - 1))[..., None]; t = np.clip(want / np.maximum(low, 1e-3), .45, 2.2); lin = lin * (1 + (t - 1) * (G(m, 5) * .88)[..., None])
if who == 'roya':
    lin = np.where((on & (sm(40, 60, ax) * sm(.2, 0, G(m, 6)) > .5))[..., None], want, lin)
    brow = lambda s: 13.5 + s * 5.5 - 9.5 * np.clip(s - .62, 0, 1) ** 1.4 * 2.2; x0, x1, wide, dark = 12, 54, 3.0, .80; tint = np.array([.030, .019, .014]); g = lin @ [.3, .59, .11]; lin += ((lin * .35 + mean * [.80, .62, .60] * .65) - lin) * (.55 * lips * (z > 0))[..., None]; lin *= np.where(on[..., None], [.93, .88, .82], 1)
else: brow = lambda s: 11.5 + s * 5.5 - 8 * np.clip(s - .62, 0, 1) ** 1.4 * 2.2; x0, x1, wide, dark = 9, 55, 4.6, .82; tint = np.array([.022, .015, .011]); lin *= np.where(on[..., None], [.70, .635, .56], 1); lin += (lin.mean(2, keepdims=True) * [1.32, .92, .76] - lin) * (.35 * lips * (z > 0))[..., None]
rng = np.random.default_rng(5); s = (ax - x0) / (x1 - x0); line = brow(np.clip(s, 0, 1)); hair = np.zeros((N, N)); px = x * unitm
for side in (1, -1):
    for _ in range(330 if who == 'ali' else 260):  # single hairs, drawn as short bent strokes
        u = rng.random() ** .85; thick = wide * (.45 + .55 * sm(0, .15, u)) * (1 - .72 * sm(.45, 1, u)); a = np.array([x0 + u * (x1 - x0), brow(u) + (rng.random() * 2 - 1.1) * thick]); lean = np.radians(np.interp(u, [0, .2, .6, 1], [75, 42, 14, -16]) + rng.normal() * 9); L = rng.uniform(4, 7.5) * (1 - .25 * u); d = np.array([np.cos(lean), np.sin(lean)]); dx, dy = side * x - a[0], y - a[1]; near = (np.abs(dx) < 10) & (np.abs(dy) < 10) & (z > -12) & on; al = dx[near] * d[0] + dy[near] * d[1]; ac = -dx[near] * d[1] + dy[near] * d[0] + .025 * al ** 2; k = np.exp(-(ac / .42) ** 2) * sm(-.4, .6, al) * sm(L, L * .5, al); hair[near] = np.maximum(hair[near], k * rng.uniform(.6, 1))
under = np.exp(-((y - line) / wide) ** 2) * sm(-.05, .15, s) * sm(1.05, .75, s) * (z > -12) * on; k = np.clip(.35 * under + hair * dark, 0, .92)
if who == 'ali':  # an old thin scar through the outer end of the left brow
    a, b = np.array([43, 27.]), np.array([50, 7.]); d = (b - a) / np.linalg.norm(b - a); al = (x - a[0]) * d[0] + (y - a[1]) * d[1]; ac = np.abs(-(x - a[0]) * d[1] + (y - a[1]) * d[0] + 1.2 * np.sin(al / 7)); scar = sm(1.5, .5, ac) * sm(-1, 3, al) * sm(22, 17, al) * (z > -15) * on; k *= 1 - scar; lin += (mean * [.92, .74, .66] - lin) * (.55 * scar)[..., None]
lin = lin * (1 - k[..., None]) + tint * k[..., None]; orm[..., 1] = np.clip(np.where(on, np.maximum(orm[..., 1], .60) + .05, orm[..., 1]), 0, 1)
save(f'{out}/{who}_head_c.webp', np.clip(lin, 0, 1) ** (1 / 2.2), 90); save(f'{out}/{who}_head_orm.webp', orm, 86); Image.open(f'{pics}/{base}_head_n.webp').save(f'{out}/{who}_head_n.webp', quality=88, method=6); skinc = np.array([np.median((np.clip(lin, 0, 1) ** (1 / 2.2))[..., k][core]) for k in range(3)]) * 255; print('skin', skinc.round()); json.dump(skinc.tolist(), open(f'{out}/{who}_skin.json', 'w'))
if who == 'ali':
    from cap import cap, knit; hat = cap(h, B.joints.index('Bip01_Head'), 'x_hat'); hat.name = h.name.rsplit('_', 1)[0] + '_hat'; others.append(hat); knit(f'{out}/ali_hat'); save(f'{out}/ali_hat_orm.webp', np.ones((64, 64, 3)) * [1, .95, 0], 90)
name = {'roya': 'w_roya', 'ali': 'h_ali'}[who]; parts = [h] + others; more = {'head': dict(c=f'{out}/{who}_head_c.webp', n=f'{out}/{who}_head_n.webp', orm=f'{out}/{who}_head_orm.webp'), 'hat': dict(like=h.name, c=f'{out}/ali_hat_c.webp', n=f'{out}/ali_hat_n.webp', orm=f'{out}/ali_hat_orm.webp')}
for q in parts: k = q.name.split('.')[0].split('_')[-1]; q.more = {'like': q.name, **more.get(k, {})}; q.name = f'{name}_{k}'
write(f'{out}/{who}_head.json', parts); print([(q.name, len(q.ix)) for q in parts])
