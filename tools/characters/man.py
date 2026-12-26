"""What makes the hero read as a man and not as a boy. Run by man.mjs: python3 -I man.py <directory> head|body
Metres, bind pose; x to his left, y up, z to the nose."""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
DIR, WHAT = sys.argv[1:3]; h = json.load(open(f'{DIR}/in.json')); V = np.array(h['pos']).reshape(-1, 3); N = np.array(h['nor']).reshape(-1, 3); U = np.array(h['uv']).reshape(-1, 2); T = np.array(h['ix']).reshape(-1, 3); PIC = f'{DIR}/c.webp'
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def normals(V, T):
    _, same = np.unique(np.round(V0, 5), axis=0, return_inverse=True); same = same.ravel(); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); n = np.zeros((same.max() + 1, 3)); [np.add.at(n, same[T[:, k]], f) for k in range(3)]; return unit(n)[same]
def out(V, N, U, T, of=()): json.dump(dict(pos=np.round(V, 6).ravel().tolist(), nor=np.round(N, 4).ravel().tolist(), uv=np.round(U, 5).ravel().tolist(), ix=T.ravel().tolist(), of=list(map(int, of))), open(f'{DIR}/out.json', 'w'))
V0 = V.copy()
if WHAT == 'head':
    # where (both sides), how wide, which way (outward, up, forward), all in millimetres
    MOVES = [((62, 1556, 22), 17, (3.6, -1.0, 0)), ((46, 1536, 52), 16, (2.4, -.6, .6)), ((0, 1521, 104), 15, (0, -2.4, 2.6)), ((15, 1520, 102), 10, (1.6, -.6, .8)), ((46, 1578, 82), 13, (-1.8, 0, -.8)), ((22, 1645, 112), 10, (0, -1.0, 1.7)), ((0, 1622, 118), 8, (0, 0, 1.3)), ((58, 1602, 74), 12, (1.0, 0, .8))]
    p = V * 1000; p0 = p.copy()
    for (x, y, z), w, (a, b, c) in MOVES:
        for s in ((1, -1) if x else (0,)): k = np.exp(-((p0 - [x * s, y, z]) ** 2).sum(1) / (2 * w * w))[:, None]; p = p + k * [a * s, b, c]
    neck = sm(1528, 1500, p0[:, 1] + .30 * np.maximum(0, 40 - p0[:, 2]) - 8)[:, None]; mid = np.array([0, 0, 4.]); inside = (np.abs(p0[:, 0]) < 34) & (p0[:, 2] > 20) & (p0[:, 1] > 1530); neck[inside] = 0  # not the mouth
    p = p + (p0 - mid) * [.13, 0, .06] * neck; V = p / 1000; print('moved up to', round(float(np.linalg.norm(p - p0, axis=1).max()), 1), 'mm'); N = unit(N + normals(V, T) - normals(V0, T))
    subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'faces', 'hairs.py'), PIC, 'hero'], check=True); out(V, N, U, T); sys.exit()

im = Image.open(PIC).convert('RGB'); S = im.size[0]; a = (np.asarray(im).astype(np.float32) / 255) ** 2.2
e = np.r_[T[:, :2], T[:, 1:]]; _, part = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V), len(V))), False); of = part[T[:, 0]]
box = [(k, V[part == k], (of == k).sum()) for k in np.unique(of)]; soles = [k for k, v, _ in box if v[:, 1].max() < .03 and np.ptp(v[:, 2]) > .2]; uppers = [k for k, v, _ in box if v[:, 1].min() < .01 and .09 < v[:, 1].max() < .14 and np.ptp(v[:, 2]) > .2]; assert len(soles) == len(uppers) == 2, (soles, uppers)
def fill(k, val=None):
    """the picture of one part: which dots are its own, and val over them"""
    m = Image.new('L', (S, S)); g = ImageDraw.Draw(m); w = np.zeros((S, S), np.float32) if val is not None else None
    for t in T[of == k]:
        q = [tuple(U[i] * S) for i in t]; g.polygon(q, fill=255)
        if val is not None:
            c = np.array(q); x0, y0 = np.floor(c.min(0)).astype(int); x1, y1 = np.ceil(c.max(0)).astype(int) + 1; X, Y = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5); D = (c[1, 1] - c[2, 1]) * (c[0, 0] - c[2, 0]) + (c[2, 0] - c[1, 0]) * (c[0, 1] - c[2, 1])
            if abs(D) < 1e-6: continue
            u = ((c[1, 1] - c[2, 1]) * (X - c[2, 0]) + (c[2, 0] - c[1, 0]) * (Y - c[2, 1])) / D; v = ((c[2, 1] - c[0, 1]) * (X - c[2, 0]) + (c[0, 0] - c[2, 0]) * (Y - c[2, 1])) / D; on = (u > -.05) & (v > -.05) & (u + v < 1.05); w[y0:y1, x0:x1][on] = (u * val[t[0]] + v * val[t[1]] + (1 - u - v) * val[t[2]])[on]
    return np.asarray(m) > 0, w
rng = np.random.default_rng(4); NP, NN, NU, NT, OF = [], [], [], [], []; count = len(V); V = V.copy(); K = 56; lin = lambda *c: (np.array(c) / 255) ** 2.2
for k in soles:
    up = min(uppers, key=lambda q: abs(V[part == q][:, 0].mean() - V[part == k][:, 0].mean())); q = V[T[of == up]]; body = np.concatenate([q[:, 0] * i + q[:, 1] * j + q[:, 2] * (1 - i - j) for i in np.linspace(0, 1, 7) for j in np.linspace(0, 1, 7) if i + j < 1.01]); t = T[of == k]; ed = np.sort(np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]], 1); uq, c = np.unique(ed, axis=0, return_counts=True); rim = uq[c == 1]; nxt = {}
    for i, j in rim: nxt.setdefault(i, []).append(j); nxt.setdefault(j, []).append(i)
    loop = [rim[0, 0]]; prev = -1
    while True:
        s = [q for q in nxt[loop[-1]] if q != prev]; prev = loop[-1]
        if s[0] == loop[0]: break
        loop.append(s[0])
    loop = np.array(loop); P = V[loop]; area = np.sum(P[:, 0] * np.roll(P[:, 2], -1) - np.roll(P[:, 0], -1) * P[:, 2]); loop = loop if area > 0 else loop[::-1]
    P = V[np.r_[loop, loop[0]]]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; at = np.linspace(0, d[-1], K, endpoint=False); get = lambda Q: np.stack([np.interp(at, d, Q[:, c]) for c in range(Q.shape[1])], 1); B = get(P); BU = get(U[np.r_[loop, loop[0]]]); src = loop[np.searchsorted(d, at, 'right').clip(1, len(loop)) - 1]
    tan = np.roll(B, -1, 0) - np.roll(B, 1, 0); n = unit(np.stack([tan[:, 2], 0 * at, -tan[:, 0]], 1)); heel = sm(.02, -.03, B[:, 2]); tall = .015 + .008 * heel; r = B - (B * n).sum(1, keepdims=True) * n; ext = np.zeros(K)
    for i in range(K): w = body - B[i]; near = (np.abs(w @ unit(tan[i] * [1, 0, 1])) < .012) & (w[:, 1] < tall[i] + .006) & (w @ n[i] > -.03); ext[i] = max(0, (w[near] @ n[i]).max()) if near.any() else 0
    ext = np.array([np.convolve(np.r_[ext, ext, ext], [.25, .5, .25], 'same')[K:2 * K]]).max(0); y = np.array([0, 1, 0]); tu = unit(np.roll(BU, -1, 0) - np.roll(BU, 1, 0)); inn = np.stack([-tu[:, 1], tu[:, 0]], 1); inn *= np.sign(((U[part == k].mean(0) - BU) * inn).sum()) / S
    # foot of the wall, belly, upper edge, back into the leather
    rings = [B + n * (ext * .5 + .001)[:, None], B + n * (ext + .0042)[:, None] + y * .0035, B + n * (ext + .0040)[:, None] + y * tall[:, None], B + n * (ext + .0026)[:, None] + y * (tall + .0022)[:, None], B + n * (ext - .006)[:, None] + y * (tall + .0012)[:, None]]; nr = [unit(n - y * .9), unit(n - y * .15), unit(n + y * .35), unit(n * .4 + y), unit(n * .1 + y)]; inset = [1, 3, 13, 15, 17]
    for q, m, g in zip(rings, nr, inset): NP.append(q); NN.append(m); NU.append(BU + inn * g); OF.extend(src)
    j = np.arange(K); j1 = (j + 1) % K
    for q in range(len(rings) - 1): o = count + q * K; NT += [np.stack([o + j, o + K + j, o + j1], 1), np.stack([o + j1, o + K + j, o + K + j1], 1)]
    count += len(rings) * K
    # under the foot the sole reaches out to the wall
    V[loop] += unit(np.stack([np.interp(np.arange(len(loop)), np.arange(len(loop)), n[np.minimum(K - 1, np.searchsorted(at, d[:-1]).clip(0, K - 1)), c]) for c in range(3)], 1)) * .001
    on, zz = fill(k, V[:, 2]); _, xx = fill(k, V[:, 0]); from_edge = distance_transform_edt(on); dirt = gaussian_filter(rng.random((S, S)).astype(np.float32), 5); dirt = (dirt - dirt[on].mean()) / dirt[on].std()
    rubber = lin(58, 48, 40) * (1 + .15 * dirt[..., None]); welt = np.exp(-((from_edge - 14.5) / 2.2) ** 4)[..., None]; rubber = rubber + (lin(150, 122, 86) - rubber) * welt
    bars = .55 + .45 * (np.sin(zz * 2 * np.pi / .011) > -.2); tread = lin(74, 63, 52) * (bars * (1 + .12 * dirt))[..., None]; c = np.where((from_edge < 18)[..., None], rubber, tread); a[on] = c[on]
    near = distance_transform_edt(~on, return_indices=True); ring = (near[0] > 0) & (near[0] < 4); a[ring] = a[near[1][0][ring], near[1][1][ring]]  # no brown from beside it in the far steps
    # leather: worn light where it stands out, dusty towards the ground
    on, high = fill(up, V[:, 1] - np.interp(V[:, 2], np.sort(B[:, 2]), B[np.argsort(B[:, 2]), 1])); _, zz = fill(up, V[:, 2]); q = a[on]; l = a @ np.array([.3, .59, .11], np.float32); soft = gaussian_filter(np.where(on, l, 0), 9) / np.maximum(.05, gaussian_filter(on.astype(np.float32), 9)); rel = np.clip(l / np.maximum(1e-4, soft), .3, 1.7)[on]
    q = q * (1.1 * rel ** .85)[:, None]; dust = sm(.045, .012, high[on]) * (.16 + .06 * np.clip(dirt[on], -2, 2)) + .08 * sm(.11, .17, zz[on]) * (1 - sm(.05, .02, high[on])); q = q + (lin(156, 136, 108) - q) * np.clip(dust, 0, .6)[:, None]; a[on] = q
V, N, U, T = np.r_[V, np.concatenate(NP)], np.r_[N, np.concatenate(NN)], np.r_[U, np.concatenate(NU)], np.r_[T, np.concatenate(NT)]
Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)).save(PIC, quality=90, method=6); out(V, N, U, T, OF)
