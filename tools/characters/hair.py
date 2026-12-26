"""Hair of the heroes, grown in thin strips over the hair that is painted on the head. Run by hair.mjs: python3 -I hair.py <directory> <style>
Lengths in metres; x to his left, y up, z to the nose. The way of drawing it is that of the wolf (tools/props/wolf.py): soft edges, the lower strips first."""
import json, sys
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt
DIR, STYLE = sys.argv[1:3]; rng = np.random.default_rng(11)
# top, side, back, nape: how long. sweep: where the front goes (-1 to his right). up: how far the front stands. curl: radius of the curls. n: strips. clump: strips in a lock and how close they stand. wild: how uneven the lengths are. tone: how light
S = {'hero': dict(top=.043, side=.010, back=.019, nape=.007, sweep=-.95, up=.42, curl=0, n=2100, w=.0050, flat=.8, whorl=90, clump=(15, 1.5), wild=.7, tone=1.05),
     'h_ali': dict(top=.020, side=.016, back=.016, nape=.008, sweep=.55, up=.10, curl=.003, n=1900, w=.0046, flat=.75, cap=((-.10, -.05, 0, .05, .10, .13), (1.612, 1.630, 1.656, 1.674, 1.690, 1.692))),
     'h_short': dict(top=.034, side=.012, back=.016, nape=.009, sweep=.35, up=.75, curl=0, n=1050, w=.0062),
     'h_curly': dict(top=.05, side=.034, back=.036, nape=.026, sweep=.3, up=.45, curl=.0055, n=640, w=.0098)}[STYLE]
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def noise(p, seed):
    T = np.random.default_rng(seed).random((32, 32, 32)); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for c in range(8): o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = (i + o) & 31; r = r + T[q[..., 0], q[..., 1], q[..., 2]] * np.prod(np.where(o, f, 1 - f), -1)
    return r

h = json.load(open(f'{DIR}/head.json')); V = np.array(h['pos']).reshape(-1, 3); UV = np.array(h['uv']).reshape(-1, 2); T = np.array(h['ix']).reshape(-1, 3)
im = np.asarray(Image.open(f'{DIR}/skin').convert('L')).astype(np.float32); im = gaussian_filter(im, im.shape[0] / 300); H, W = im.shape
key = np.round(V, 5); _, same = np.unique(key, axis=0, return_inverse=True); same = same.ravel(); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.zeros((same.max() + 1, 3)); [np.add.at(N, same[T[:, k]], fn) for k in range(3)]; N = unit(N)[same]
# roots, more where the hair is long
c = V[T].mean(1); A = np.linalg.norm(fn, axis=1) / 2; m = 60000; t = rng.choice(len(T), m, p=A / A.sum()); a, b = rng.random(m), rng.random(m); s = a + b > 1; a[s], b[s] = 1 - a[s], 1 - b[s]; g = np.stack([1 - a - b, a, b], -1)[..., None]
P, Nn, uv = (V[T[t]] * g).sum(1), unit((N[T[t]] * g).sum(1)), (UV[T[t]] * g).sum(1); L = im[np.clip((uv[:, 1] * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)]
ok = (L < 62) & (uv[:, 1] < .56) & ((P[:, 2] < (.080 if 'flat' in S else .062)) | (P[:, 1] > 1.685)) & (P[:, 1] > 1.515); print('hair covers', round(float(ok.mean()), 2))
if 'flat' in S: near = cKDTree(P); ok &= np.array([ok[j].mean() for j in near.query(P, 40)[1]]) > .5; ear = (np.abs(P[:, 0]) > .066) & (np.abs(P[:, 1] - 1.612) < .034) & (np.abs(P[:, 2] - .004) < .021); ok &= ~ear  # nothing grows in the dark of an ear
if 'cap' in S: ok &= P[:, 1] < np.interp(P[:, 2], *S['cap']) + .008  # none under a cap
P, Nn = P[ok], Nn[ok]; hair = cKDTree(P); skin = cKDTree(V)
face = cKDTree(((V[T[t]] * g).sum(1))[~ok & (L > 75)]); edge = lambda p: face.query(p)[0]  # how far from the bare skin
TOP = V[:, 1].max(); CROWN = np.array([.012 * np.sign(-S['sweep']), TOP, -.05])
def zone(p): back = sm(.0, -.06, p[:, 2]); up = sm(1.655, TOP - .012, p[:, 1]); low = sm(1.60, 1.54, p[:, 1]); front = sm(.045, .095, p[:, 2]) * sm(1.66, 1.69, p[:, 1]); return back, up, low, front
def length(p):
    back, up, low, front = zone(p); l = S['side'] * (1 - back) + S['back'] * back; l = l * (1 - low) + S['nape'] * low; return (l * (1 - up) + S['top'] * up) * (.45 + .55 * sm(0, .02, edge(p)) + (.12 if 'flat' in S else .4) * front) * (1 - .35 * sm(.02, .05, p[:, 2]) * sm(1.70, 1.67, p[:, 1]) * ('flat' in S)) * (1 - .4 * sm(.018, .004, edge(p)) * sm(1.71, 1.69, p[:, 1]) * ('flat' in S))
def flow(p, n):
    back, up, low, front = zone(p); r = p - CROWN; r[:, 1] = 0; r = unit(r); f = r * (.35 + .65 * up)[:, None]; f[:, 1] -= 1 - .8 * up; f[:, 2] -= .45 * (1 - back) * (1 - up)
    f[:, 0] += S['sweep'] * up * (.35 + .9 * front) * 1.3; f[:, 2] -= front * 1.15; f[:, 1] += front * S['up'] * 1.2
    f = f + 1.1 * (np.stack([noise(p * 55 + 9, k) for k in (1, 2, 3)], -1) - .5); return unit(f - (f * n).sum(-1, keepdims=True) * n)
l0 = length(P); w = 1 / np.maximum(.012, l0) ** .7; i = []; rest = rng.permutation(len(P)); taken = np.full(len(P), False)
# roots spread evenly: each keeps its distance from the others
gap = np.sqrt(hair.n / m * A.sum() / S['n']) * .78
for q in rest:
    if taken[q]: continue
    i.append(q); taken[hair.query_ball_point(P[q], gap)] = True
i = np.array(i); p, n = P[i], Nn[i]; k = len(i); f = flow(p.copy(), n); wild = S.get('wild', .4); L0 = length(p) * (.95 - wild / 2 + wild * rng.random(k)); back, up, low, front = zone(p); print(k, 'strips, length', np.round(np.percentile(L0, [5, 50, 95]), 3), 'gap', round(float(gap), 4))
if 'whorl' in S:  # every strip leaves the crown, so the skull showed there: short ones lie across it, a little turned
    e = np.random.default_rng(5); d = np.linalg.norm((P - CROWN)[:, [0, 2]], axis=1); j = np.where((d > .004) & (d < .022) & (P[:, 1] > CROWN[1] - .02))[0]; j = e.choice(j, min(len(j), S['whorl']), False); r = CROWN - P[j]; r[:, 1] = 0; r = unit(r); r = r * .82 + np.stack([r[:, 2], r[:, 1], -r[:, 0]], -1) * .57; r = unit(r - (r * Nn[j]).sum(1, keepdims=True) * Nn[j])
    own = np.r_[np.zeros(k), np.ones(len(j))][:, None]; p, n, f = np.r_[p, P[j]], np.r_[n, Nn[j]], np.r_[f, r]; L0 = np.r_[L0, .034 + .012 * e.random(len(j))]; k = len(p); back, up, low, front = zone(p)
else: own = np.zeros((k, 1))
lift = (.16 + .2 * rng.random(k)) * S.get('flat', 1) + .35 * front * S['up'] + .10 * up; high = S.get('flat', 1) * (.0016 + .005 * rng.random(k) * sm(.008, .03, L0)) * (1 + .7 * up); rows = 6 if S['curl'] else 4; bend = lambda v: np.interp(np.linspace(0, 1, rows), np.linspace(0, 1, 4), v); line = [p - n * .002]; q = line[0]; dirs = []
for r in range(1, rows):
    u = r / (rows - 1); _, j = skin.query(q); nn = unit(N[j] + n * .6); fl = flow(q.copy(), nn) * .55 * (1 - own) + f * (.45 + .55 * own); tilt = lift * (1.25 - 1.5 * u); step = unit(fl * np.cos(tilt)[:, None] + nn * np.sin(tilt)[:, None]); q = q + step * (L0 / (rows - 1))[:, None]
    dist, j = skin.query(q); s = ((q - V[j]) * N[j]).sum(1); need = high * (.35 + .65 * np.sin(u * 2.6)); q = q + N[j] * np.maximum(0, need - s)[:, None]; line.append(q); dirs.append(step)
line = np.stack(line, 1)
# locks: tips that stand together lean to each other
cl = cKDTree(line[rng.permutation(k)[:max(60, k // S.get('clump', (9, 1))[0])], 2]); _, j = cl.query(line[:, 2]); mid = np.stack([np.stack([np.bincount(j, line[:, r, c], cl.n) / np.maximum(1, np.bincount(j, minlength=cl.n)) for c in range(3)], -1)[j] for r in range(rows)], 1); pull = bend([0, .1, .26, .42])[None, :, None] * (.6 + .6 * rng.random(k))[:, None, None]; line = line + (mid - line) * pull * S.get('clump', (9, 1))[1]
if S['curl']:
    ph = rng.random(k) * 6.28; tw = np.cross(f, n); e = np.linspace(0, 1, rows)[None] * 5.2 + ph[:, None]; k1 = S['curl'] * bend([0, .8, 1, .9])[None] * (.35 + .65 * sm(.02, .04, L0))[:, None]; line = line + (tw[:, None] * np.cos(e)[..., None] + n[:, None] * np.sin(e)[..., None] * .7 + n[:, None] * .4) * k1[..., None]
tan = unit(np.gradient(line, axis=1)); roll = (rng.random(k) - .5) * .7; nr = unit(np.stack([N[skin.query(line[:, r])[1]] for r in range(rows)], 1) + n[:, None] * .5); side = unit(np.cross(tan, nr)); side = unit(side * np.cos(roll)[:, None, None] + nr * np.sin(roll)[:, None, None]); wd = S['w'] * (.75 + .5 * rng.random(k)) * (.6 + .4 * sm(.01, .03, L0))
shape = bend([.85, 1, .97, .75]); a = line - side * (wd[:, None] * shape)[..., None]; b = line + side * (wd[:, None] * shape)[..., None]; pos = np.stack([a, b], 2); nor = np.stack([unit(nr - side * .32), unit(nr + side * .32)], 2)
rim = edge(p); lock = np.where(rim < .007, rng.integers(5, 8, k), np.where((rim < .018) | (rng.random(k) < .3), rng.integers(3, 7, k), rng.integers(0, 5, k))); u0 = (lock / 8 + .004)[:, None, None] + np.array([0, .117])[None, None]; vv = (1 - np.linspace(.01, .99, rows))[None, :, None]; tex = np.stack(np.broadcast_arrays(u0, vv), -1) * np.ones((k, rows, 2, 1))
# what lies nearer the crown lies on top
o = np.argsort(-np.linalg.norm((p - CROWN) * [1, 1.3, 1], axis=1) + .02 * front); pos, nor, tex = pos[o], nor[o], tex[o]; ix = np.concatenate([np.array([[0, 1, 2], [2, 1, 3]]) + 2 * r for r in range(rows - 1)]); ix = (ix[None] + (np.arange(k) * rows * 2)[:, None, None]).ravel()
# eyelashes: small fans of single hairs along the edge of the lids; every point knows between which two points of the lid it stands
lp, ln, lu, li, bind = [], [], [], [], []
def lashes(w, sx, low):
    e = np.where((np.array(w) > .2) & (V[:, 0] * sx > 0))[0]; e = e[np.argsort(V[e, 0] * sx)]; keep = []
    for v in e:
        if keep and abs(V[v, 0] - V[keep[-1], 0]) < .0022: keep[-1] = max(keep[-1], v, key=lambda q: V[q, 2])
        else: keep.append(v)
    M = V[keep]; ball = np.array([M[:, 0].mean(), M[:, 1].mean() - (-.003 if low else .003), M[:, 2].max() - .0183]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(M, axis=0), axis=1))]; k = 9 if low else 17
    for q in np.linspace(.10, .97, k):
        s = np.clip(q + rng.normal(0, .012), 0, 1) * d[-1]; i = min(len(d) - 2, np.searchsorted(d, s, 'right') - 1); t = float((s - d[i]) / (d[i + 1] - d[i])); r = M[i] * (1 - t) + M[i + 1] * t; along = unit(M[i + 1] - M[i]); g = unit(r - ball); fan = (q - .42) * 1.1; up = np.array([0, -1. if low else 1., 0]); long = (.0042 if low else .0066 + .0032 * np.sin(np.pi * min(1, q * .75 + .1))) * rng.uniform(.88, 1.12); wide = .0019 if low else .0023
        a = unit(g + along * fan + up * (.25 if low else -.05)); b = unit(g * .8 + along * fan * 1.2 + up * (.7 if low else .95)); line = [r - g * .0004, r + a * long * .5, r + a * long * .5 + b * long * .5]; o = sum(len(x) for x in lp); u = (rng.integers(6, 8) / 8 + .004) + np.array([0, .117])[:: rng.choice([-1, 1])]
        for z, c in enumerate(line):
            for side in (0, 1): lp.append([c + along * wide * (side * 2 - 1) * (1 + .25 * z)]); ln.append([g]); lu.append([[u[side], .99 - .30 - .33 * z]]); bind.append([int(keep[i]), int(keep[i + 1]), t])
        li.extend([o + 0, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5])
if max(h['top']) > .2:
    for sx in (-1, 1): lashes(h['top'], sx, False)  # the lower ones are painted: from two steps away they became loose dots
    n0 = pos.reshape(-1, 3).shape[0]; pos = np.concatenate([pos.reshape(-1, 3), np.concatenate(lp)]); nor = np.concatenate([nor.reshape(-1, 3), np.concatenate(ln)]); tex = np.concatenate([tex.reshape(-1, 2), np.concatenate(lu)]); ix = np.concatenate([ix, np.array(li) + n0]); print(len(li) // 3, 'triangles of lashes')
json.dump(dict(bind=bind, pos=np.round(pos.reshape(-1, 3), 5).ravel().tolist(), nor=np.round(nor.reshape(-1, 3), 3).ravel().tolist(), uv=np.round(tex.reshape(-1, 2), 4).ravel().tolist(), ix=ix.tolist()), open(f'{DIR}/hair.json', 'w')); print(len(ix) // 3, 'triangles')

def locks(N=8, w=128, h=512):
    """Eight strips of hair, root below, tips above, each split into thin locks with gaps between them: the first ones close, the last ones a few loose hairs for the edge at the forehead."""
    al = np.zeros((h, w * N)); li = np.zeros((h, w * N)); yy = np.arange(h); ss = lambda x: x * x * (3 - 2 * x)
    for q in range(N):
        parts, cnt, wide = [(9, 14, 1.0), (8, 15, 1.0), (9, 13, 1.0), (8, 13, .95), (8, 9, .95), (7, 9, .95), (9, 3, 1.0), (8, 3, 1.0)][q]; cx = (np.arange(parts) + .5) / parts
        for g in rng.permutation(parts):
            c0 = w * (.5 + (cx[g] - .5) * .9 * wide) + rng.normal() * 3; end = h * (.60 + .39 * rng.random()); lean = (rng.random() - .5) * 40; tone = .45 + 1.0 * rng.random(); sp = w / parts * .62
            for s in range(cnt):
                o = (rng.random() + rng.random() - 1) * sp; tip = end * (.72 + .28 * rng.random() ** .5); t = yy / tip; x = c0 + o * (1 - .82 * np.clip(t, 0, 1) ** 1.3) + lean * t * t + 1.6 * np.sin(yy / h * (3 + 4 * rng.random()) + 6.28 * rng.random()); r = 1.05 * np.clip(1 - t, 0, 1) ** .5 + .35; br = tone * (.65 + .7 * rng.random()); shade = br * (.35 + .65 * ss(np.clip(yy / (h * .4), 0, 1)))
                for dx in range(-3, 4):
                    X = np.round(x).astype(int) + dx; e = np.clip(r - np.abs(X - x) + .5, 0, 1) * np.clip(yy / 20, 0, 1) * (1 - .35 * np.clip(t, 0, 1)) * (t < 1) * (X >= 2) * (X < w - 2); X = np.clip(X, 0, w - 1) + q * w; m = e > al[yy, X] * .98; li[yy[m], X[m]] = shade[m]; al[yy, X] = np.maximum(al[yy, X], e)
    near = distance_transform_edt(al <= 0, return_distances=False, return_indices=True); li = li[near[0], near[1]]; al = np.clip((al - .1) / .5, 0, 1); col = np.array([26, 20, 17.])[None, None] * li[..., None] * 1.15 * S.get('tone', 1); return np.dstack([np.clip(col, 0, 255), al * 255]).round().astype(np.uint8)[::-1]
Image.fromarray(locks()).save(f'{DIR}/hair.webp', quality=86, method=6, alpha_quality=88)
