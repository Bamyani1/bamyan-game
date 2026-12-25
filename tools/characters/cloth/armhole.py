"""The armholes of a waistcoat stood 2 to 4 cm off the shirt like stiff tubes: here they are laid onto the shoulder as he stands, and near the edge they follow the same bones as the shirt under them. armhole.py <pose.mjs json> <name> <out.json for skin.mjs>"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from base import *; from scipy.spatial import cKDTree
name = sys.argv[2]; o = load(sys.argv[1]); D = next(m for m in json.load(open(sys.argv[1]))['out'] if m['n'] == name + '_vest'); v, b, J = o[name + '_vest'], o[name + '_body'], o['J']; T = v['ix']; size = np.abs(J['Bip01_L_UpperArm'][0]) / .206
smooth = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1)); q = v['pos']; nor = np.array(D['nor']).reshape(len(q), -1)[:, :3]; y0 = min(np.array(m['pos'])[1::3].min() for m in json.load(open(sys.argv[1]))['out'] if '.0' not in m['n']); u = (max(np.array(m['pos'])[1::3].max() for m in json.load(open(sys.argv[1]))['out'] if '.0' not in m['n']) - y0) / 1.764
f = u * smooth((np.abs(q[:, 0]) / u - .12) / .07) * smooth(((q[:, 1] - y0) / u - 1.14) / .16); q = v['pos'] = q - nor * (.008 * f)[:, None] - np.outer(np.sign(q[:, 0]) * .02 * f, [1, 0, 0]); P = v['p'] = np.einsum('vij,vj->vi', v['S'][:, :3, :3], q) + v['S'][:, :3, 3]  # first in towards the neck: it ends on the shoulder, not on the arm
def dense(P, T, n=6):  # points on the triangles of the shirt, with normals and where they came from
    i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1)); k = i + j <= n; w = np.stack([n - i[k] - j[k], i[k], j[k]], 1) / n; N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); return np.einsum('kc,tcx->tkx', w, P[T]).reshape(-1, 3), np.repeat(N, len(w), 0), np.repeat(T, len(w), 0), np.tile(w, (len(T), 1))
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); q = b['p'][b['ix']].mean(1); near = (q[:, 1] > J['Bip01_L_UpperArm'][1] - .32 * size) & (q[:, 1] < J['Bip01_L_UpperArm'][1] + .16 * size); near &= b['bd'][b['ix']][..., 3].min(1) < .5; X, N, C, W = dense(b['p'], b['ix'][near]); tree = cKDTree(X)
weld = {}; ids = np.array([weld.setdefault(tuple(x), len(weld)) for x in v['pos'].round(4)]); first = np.unique(ids, return_index=True)[1]; n = len(first); Q = P[first]; E = np.unique(np.sort(np.concatenate([ids[T][:, [0, 1]], ids[T][:, [1, 2]], ids[T][:, [2, 0]]]), 1), axis=0)
def normals(P, F): f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); out = np.zeros_like(P); [np.add.at(out, F[:, k], f) for k in range(3)]; return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
k = np.zeros(n)
for s, g in (('L', 1), ('R', -1)):
    a = J[f'Bip01_{s}_UpperArm'] - [0, .06 * size, 0]; side = Q[:, 0] * g; ang = np.degrees(np.arctan2(Q[:, 1] - a[1], Q[:, 2] - a[2])); ang = np.where(ang < -90, ang + 360, ang); r = np.hypot(Q[:, 1] - a[1], Q[:, 2] - a[2]); ok = (side > .09 * size) & (r < .16 * size); slot = np.arange(-60, 241, 15.); edge = np.array([side[ok & (np.abs(ang - c) < 13)].max(initial=.12 * size) for c in slot])
    far = np.interp(ang, slot, edge) - side; k = np.maximum(k, ok * step(.075 * size, .012 * size, far) * step(-50, 0, ang) * step(230, 180, ang))
d, i = tree.query(Q); gap = ((Q - X[i]) * N[i]).sum(1); inner = np.full(n, .0); low = gap.copy()
for a_, b_ in E: low[a_] = min(low[a_], gap[b_]); low[b_] = min(low[b_], gap[a_])
want = np.where(gap - low > .005 * size, .0060, .0022) * size  # the outside of the edge, and its inside
move = -N[i] * (np.clip(gap - want, 0, .045 * size) * k)[:, None]
for _ in range(2):  # an even pull: no point of the edge jumps
    s = np.zeros_like(move); c = np.zeros(n); [(np.add.at(s, E[:, x], move[E[:, y]]), np.add.at(c, E[:, x], 1)) for x, y in ((0, 1), (1, 0))]; move += .5 * (s / np.maximum(c, 1)[:, None] - move) * (k > 0)[:, None]
new = Q + move; d, i = tree.query(new); g2 = ((new - X[i]) * N[i]).sum(1); new += N[i] * (np.clip(.002 * size - g2, 0, .02) * (k > .02))[:, None]
# bones: those of the shirt below, more so towards the edge
bm = np.array(D['bm']).reshape(-1, 4, 4).transpose(0, 2, 1); nb = len(bm); full = np.zeros((n, nb)); np.add.at(full, (np.arange(n)[:, None], v['si'][first]), v['sw'][first]); shirt = np.zeros((n, nb)); [np.add.at(shirt, (np.arange(n)[:, None], b['si'][C[i][:, c]]), b['sw'][C[i][:, c]] * W[i][:, c:c + 1]) for c in range(3)]
full += (shirt - full) * (.8 * step(0, .8, k))[:, None]; order = np.argsort(-full, 1)[:, :4]; sw = np.take_along_axis(full, order, 1); sw /= sw.sum(1, keepdims=True); M = lambda key: np.array(D[key]).reshape(4, 4).T
S = np.einsum('ij,vjk,kl->vil', M('world') @ M('inv'), (bm[order] * sw[..., None, None]).sum(1), M('bind')); pos = np.linalg.solve(S[:, :3, :3], (new - S[:, :3, 3])[..., None])[..., 0]
old, now = normals(v['pos'][first], ids[T]), normals(pos, ids[T]); on = np.where(k[ids] > 0)[0]
print(name, 'moved', len(on), 'points, most', round(float(np.linalg.norm(move, axis=1).max() * 1000)), 'mm; gap at the edge', round(float(np.median(gap[k > .9]) * 1000), 1), 'to', round(float(np.median(((new - X[i]) * N[i]).sum(1)[k > .9]) * 1000), 1), 'mm')
json.dump(dict(on=on.tolist(), old=old[ids[on]].round(5).ravel().tolist(), now=now[ids[on]].round(5).ravel().tolist(), pos=pos[ids[on]].round(6).ravel().tolist(), si=order[ids[on]].ravel().tolist(), sw=sw[ids[on]].round(5).ravel().tolist()), open(sys.argv[3], 'w'))
