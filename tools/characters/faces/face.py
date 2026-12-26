"""Another person's face on a head of the game: face.py <name> <folder of take.mjs dumps> <folder of the new people: raw/, tex/> <out folder>
All people of the library share one layout of the picture, so each point of our head finds its place on the other face through it. Bones, lids, hair and hats stay ours. Then `more` shapes the face further: places in millimetres from the middle between the eyes (x to the ear, y up, z to the nose; both sides), how far it reaches, and where to."""
import os, sys, glob; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'friends')); from mesh import *; from sew import fine; from scipy.ndimage import gaussian_filter as G, map_coordinates; from scipy.spatial import cKDTree
who, base_dir, new_dir, out = sys.argv[1:5]; FACES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces.json'))); R = FACES[who]; base = R['base']; N = 1024; woman = who[0] == 'w'
B = Body(f'{base_dir}/{base}.json'); eyes = (B.at['Bip01_LEye'] + B.at['Bip01_REye']) / 2; mm = (B.at['Bip01_LEye'] - B.at['Bip01_REye'])[0] / 62; h = B.parts['head']; lab = h.charts()
main = np.bincount(lab[B.share(h, ['Jaw', 'Lip', 'Cheek', 'Mouth']) > .3]).argmax(); face = lab == main; ball = B.share(h, ['LEye', 'REye']) - B.share(h, ['Eyebrow', 'EyeBlink']); ball = np.array([ball[lab == l].mean() for l in lab]) > .9
# --- the other face, laid out in the picture
d = np.load(glob.glob(f'{new_dir}/raw/{R["from"]}__*.npz')[0]); bones = json.load(open(f'{new_dir}/raw/{R["from"]}.json'))['bones']; turn_up = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1); V = turn_up(d['V']); e2 = [turn_up(np.array(bones['Bip01 ' + s + 'Eye'])) for s in 'LR']; mid2 = (e2[0] + e2[1]) / 2; mm2 = (e2[0] - e2[1])[0] / 62
T = d['T'][d['T'][:, 3] == [i for i, n in enumerate(d['mats']) if n.endswith('_head')][0]][:, :3]; uv = d['uv'].copy(); uv[:, 1] = 1 - uv[:, 1]; Q = (V[d['lv']] - mid2) / mm2
other = Part('x', Q, Q, uv, np.zeros((len(uv), 4)), np.zeros((len(uv), 4)), T); q, on = raster(other, Q, N); q, _ = spread(q, on); at = lambda m, u: np.stack([map_coordinates(m[..., k], [u[:, 1] * N - .5, u[:, 0] * N - .5], order=1, mode='nearest') for k in range(m.shape[2])], 1)
b = (h.pos - eyes) / mm; r = lambda u, v: np.hypot((u - .499) / .232, (v - .300) / np.where(v < .3, .235, .262)); keep = sm(1.0, .70, r(h.uv[:, 0], h.uv[:, 1])) * face; to = at(q, h.uv); step = (to - b) * keep[:, None]
near = np.linalg.norm(step, axis=1); print(who, 'moved: middle', near[keep > .5].mean().round(1), 'most', near.max().round(1), 'mm')
m = (h.weld()); s = np.zeros((m.max() + 1, 3)); c = np.zeros(m.max() + 1); np.add.at(s, m, step); np.add.at(c, m, 1.); step = (s / c[:, None])[m]
calm = lambda p: sm(12, 22, np.minimum(*[np.linalg.norm(p - [x, 0, 2], axis=1) for x in (31, -31)]))[:, None]
def shape(p):
    o = np.zeros_like(p)
    for x, y, z, far, *t in R.get('more', []):
        for g in ((1, -1) if x else (1,)): o += np.exp(-((p - [x * g, y, z]) ** 2).sum(1) / far ** 2)[:, None] * np.array(t) * [g, 1, 1]
    return o * calm(p)
p2 = b + step; step = np.where(ball[:, None], 0, step + shape(p2)); skin = cKDTree(b[face]); move = step[face]
def follow(p, reach=14.):  # what lies on the skin goes with it: scarf, hat, beard
    d, i = skin.query(p, k=8); w = np.exp(-(d / 9.) ** 2) + 1e-9; return (move[i] * w[..., None]).sum(1) / w.sum(1)[:, None] * sm(reach * 2.2, reach * .6, d[:, 0])[:, None]
rest = ~face & ~ball; step[rest] = follow(b[rest]); turn = lambda p, n0: unit(p.nor + p.copy().smooth().nor - n0); n0 = h.copy().smooth().nor; h.pos = h.pos + step * mm; h.nor = turn(h, n0)
others = [v for k, v in B.parts.items() if k != 'head']
for o in others: n0 = o.copy().smooth().nor; o.pos = o.pos + follow((o.pos - eyes) / mm) * mm; o.nor = turn(o, n0)
# --- pictures: the new face inside, our own head around it, both in one skin colour
raw = lambda b: os.path.join(os.environ['WORK'], 'ao', f'unp_{b}.webp')  # as it was before paint.py, when there is one
lin = lambda f, n=N: load(f, n) ** 2.2; A = lin(raw(base) if os.path.exists(raw(base)) else f'{base_dir}/{base}_head_c.webp'); X = lin(f'{new_dir}/tex/{R["from"]}_c.png'); Y, U = np.mgrid[:N, :N] / N + .5 / N; rr = r(U, Y)
cheek = lambda a: np.median(a[300:380, 380:440].reshape(-1, 3), 0); want = np.array(R['skin'], float) / 255; want = want ** 2.2; lum = lambda a: a @ [.3, .59, .11]; A *= want / cheek(A); X *= want / cheek(X)
if woman or R.get('bare'):  # strands of the other one's hair over brow and cheeks: skin instead
    l = lum(X) / lum(want); hair = (l < .42 + .22 * sm(.13, .16, np.abs(U - .5))) & (rr > .36) & (Y < (.5 if woman else .27)); hair = np.clip(G(hair.astype(float), 7) * 3.2, 0, 1); hair *= 1 - sm(.122, .108, np.abs(U - .5)) * sm(.225, .24, Y) * sm(.5, .49, Y); good = (1 - hair) * (rr < 1) * (l > .5); fill = np.dstack([G(X[..., k] * good, 26) / (G(good, 26) + 1e-3) for k in range(3)]); grain = lum(A) / np.maximum(1e-4, G(lum(A), 6)); X = X * (1 - hair[..., None]) + fill * np.clip(grain, .8, 1.2)[..., None] * hair[..., None]
k = sm(.98, .66, rr * (1 + R.get('brow', 0) * np.maximum(sm(.27, .22, Y), sm(.13, .17, np.abs(U - .5)) * sm(.34, .29, Y))))[..., None]; low = lambda a: np.dstack([G(a[..., i], 40) for i in range(3)]); a = A * (1 - k) + X * k
if R.get('beard'):  # the grey beard of the old neighbour, on another chin
    Z = lin(raw('h_old') if os.path.exists(raw('h_old')) else f'{base_dir}/h_old_head_c.webp'); Z *= want / cheek(Z); u, v = np.abs(U - .499), Y; m = sm(.350, .372, v + .012 * sm(.05, .02, u)) * sm(.185, .150, u) * sm(.545, .50, v); m = np.maximum(m, sm(.30, .345, v) * sm(.125, .15, u) * sm(.195, .175, u) * sm(.545, .50, v)); lips = np.exp(-(((U - .499) / .07) ** 2 + ((Y - .4035) / .0145) ** 2) ** 2); m *= 1 - lips; white = R['beard'][1]; l = lum(Z); l = np.clip((l / (G(l, 12) + 1e-3) - 1) * 1.7 + 1, .25, 2.2) * (G(l, 12) / lum(want)) ** .4; Z = Z + (l[..., None] * np.array([.300, .272, .235]) - Z) * white * sm(0, .5, m)[..., None]; a = a + (Z - a) * (G(m, 3) * R['beard'][0])[..., None]
n1, n2 = load(f'{base_dir}/{base}_head_n.webp', N) * 2 - 1, load(f'{new_dir}/tex/{R["from"]}_n.png', N) * 2 - 1; inside = np.s_[260:470, 380:640]; sign = np.sign((n1[inside][..., 1] * n2[inside][..., 1]).sum()); n2[..., 1] *= sign; n = n1 * (1 - k) + n2 * k
if R.get('old'):  # the lines of an old face, light and shade of them, without the beard
    o = R['old']; L = lum(lin(f'{new_dir}/tex/{o[0]}_c.png')); line = np.clip(np.log((L + .004) / (G(L, 9) + .004)), -.7, .35); w = k[..., 0] * o[1] * (1 - np.exp(-(((np.abs(U - .5) - .068) / .045) ** 2 + ((Y - .285) / .026) ** 2) ** 2)) * (1 - np.exp(-(((U - .5) / .075) ** 2 + ((Y - .40) / .035) ** 2) ** 2)); a = a * np.exp(line * w)[..., None]; n3 = load(f'{new_dir}/tex/{o[0]}_n.png', N) * 2 - 1; n3[..., 1] *= sign; n[..., :2] += n3[..., :2] * w[..., None] * 1.2
n = unit(n); orm = load(f'{base_dir}/{base}_head_orm.webp'); os.makedirs(out, exist_ok=True); f = lambda k: f'{out}/{who}_head_{k}.webp'
if R.get('grey'):  # hair and beard of the picture go grey
    g = R['grey']; l = lum(a); dark = sm(.34, .16, l / lum(want)) * (np.abs(U - .5) < .5) * (1 - np.exp(-(((np.abs(U - .5) - .066) / .036) ** 2 + ((Y - .287) / .017) ** 2) ** 2)) * (1 - np.exp(-(((U - .5) / .05) ** 2 + ((Y - .362) / .012) ** 2) ** 2)) * raster(Part('x', h.pos, h.nor, h.uv, h.si, h.sw, h.ix[face[h.ix].all(1)]), h.pos, N)[1]; dark = G(dark, 2.5); s = lum(a) / np.maximum(1e-4, G(l, 3)); a += (np.array([.34, .305, .255]) * g * np.clip(s, .5, 1.7)[..., None] - a) * (dark * (.8 - .3 * np.exp(-(((np.abs(U - .5) - .07) / .07) ** 2 + ((Y - .25) / .025) ** 2) ** 2)))[..., None]
save(f('c'), np.clip(a, 0, 1) ** (1 / 2.2), 92); save(f('n'), n * .5 + .5, 88); Image.open(f'{base_dir}/{base}_head_orm.webp').save(f('orm'), quality=88, method=6)
parts = [h] + others
wear = {}
if R.get('strips'):  # strands of a white beard, darker at the roots
    t = np.asarray(Image.open(f'{base_dir}/{base}_beard_c.webp').convert('RGBA')).astype(np.float32) / 255; l = t[..., :3] ** 2.2 @ [.3, .59, .11]; l = l / np.percentile(l[t[..., 3] > .5], 90); root = sm(.30, .02, np.mgrid[:len(t), :t.shape[1]][0] / len(t))[..., None]
    c = np.array([1., .91, .79]) * R['strips'] * np.clip(.05 + 1.05 * l, 0, 1.15)[..., None] * (1 - root * [.28, .40, .50]); wear['beard'] = np.dstack([c ** (1 / 2.2), t[..., 3]])
if R.get('hat'): wear['hat'] = load(f'{base_dir}/{base}_hat_c.webp') * np.array(R['hat']) ** (1 / 2.2)  # the same cloth in another colour
for k, t in wear.items(): Image.fromarray((np.clip(t, 0, 1) * 255).astype(np.uint8)).save(f'{out}/{who}_{k}_c.webp', quality=90, method=6)
for o in parts: kind = o.name.split('.')[0].split('_')[-1]; o.more = dict(like=o.name, **(dict(c=f('c'), n=f('n'), orm=f('orm')) if kind == 'head' else dict(c=f'{out}/{who}_{kind}_c.webp') if kind in wear else {})); o.name = o.name if R.get('to') and kind in ('cap', 'hat') else f'{who}_{kind}'
write(f'{out}/{who}.json', parts); print([(o.name, len(o.ix)) for o in parts])
