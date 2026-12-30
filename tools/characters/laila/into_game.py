"""Makes the light Laila of the game out of her clothes and her head, with the tools of Arman's export.py.

  into_game.py <work: body.npz, dress.pkl> <her face: body.npz, face3.npz> <head as painted> <head from sit.py> <out> --tex <pictures> [--libs <xatlas, embreex>] [--rig weights.default.json] [--again: only hair and braid are new]

The two heads are the same points, <name>.json with <name>.bin: before and after sit.py. Writes <out>/raw/laila.glb and laila_lod1.glb; ../jan/glb.mjs packs them."""
import json, os, pickle, sys
HERE = os.path.dirname(os.path.abspath(__file__)); AGAIN = '--again' in sys.argv; sys.argv = [x for x in sys.argv if x != '--again']; body, face, raw, sat, out = sys.argv[1:6]; sys.argv = ['export.py', face, out, *sys.argv[6:]]; sys.path[:0] = [HERE, os.path.join(HERE, '..', 'jan')]
import bpy  # noqa: F401
import cv2
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import export as E, head as heads, pose, poses, wear
from sit import whole
ease = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))
SIZE = .97  # the skeleton has the size of the clips; the game draws her this much smaller
CLOTH, SKIN, HARD, EYE = E.CLOTH, E.SKIN, E.HARD, E.EYE
E.BUDGET.clear(); E.BUDGET.update({
    'denim': (15000, 'cloth', 1, CLOTH, 1700), 'fleece': (2600, 'cloth', .9, CLOTH, 200), 'trousers': (9000, 'cloth', 1, CLOTH, 1100), 'sweater': (1600, 'cloth', .9, CLOTH, 200), 'hood': (3000, 'cloth', 1, CLOTH, 400), 'jersey': (500, 'cloth', .8, CLOTH, 0), 'hand': (4400, 'cloth', 2.6, SKIN, 300), 'eye': (1500, 'cloth', 2, EYE, 0),
    'bootleather': (3400, 'gear', 1.35, HARD, 420), 'bootpad': (500, 'gear', .9, HARD, 60), 'rubber': (1300, 'gear', .8, HARD, 200), 'brass': (700, 'gear', .8, HARD, 0), 'lace': (1500, 'gear', 1, HARD, 0), 'metal': (1000, 'gear', 1, HARD, 0), 'rope': (3000, 'gear', 1, CLOTH, 300), 'case': (208, 'gear', 1, HARD, 40), 'soft': (400, 'gear', .8, HARD, 0), 'lit': (60, 'gear', 1, HARD, 0),
    'skin': (0, 'head', 1, SKIN, 900), 'cap': (0, '', 1, HARD, 500)})
KEY = {('boots', 'leather'): 'bootleather', ('boots', 'dark'): 'bootpad', ('trousers', 'cotton'): 'trousers', ('gear', 'dark'): 'soft', ('gear', 'plastic'): 'case', ('sweater', 'jersey'): 'sweater'}
"""Where each picture of the hair lies in hers: x, y, width, height in a square of 2048."""
GAIN, TINT = 6, np.array([.156, .127, .107])  # black hair needs the finer steps of brighter colours: J_HER in src/actors/jan.ts takes the gain out again; the loose strands are painted in grey
SHEET = {'mass': ('mass_col.png', 0, 0, 2048, 512), 'hair': ('strands.png', 0, 512, 1024, 1024), 'braid': ('braid_col.png', 1024, 512, 768, 1024), 'lash': ('lash.png', 0, 1536, 1024, 352)}
E.taller = lambda P, N, W, names: (P, N); E.fuller = lambda P, N, W, names, pack: (P, N)  # her body has its measures already
tool = lambda p: np.c_[p[:, 0], -p[:, 2], p[:, 1]]


class Bundle:
    def __init__(self, path): self.j, self.b = json.load(open(path + '.json')), open(path + '.bin', 'rb').read()
    def __call__(self, g, a, wide=3): at, n = self.j[g][a]; x = np.frombuffer(self.b, '<u4' if a == 'index' else '<f4', n, at); return (x.reshape(-1, wide) if wide > 1 else x).astype(np.int64 if a == 'index' else float)


def clothes(D):
    G = {}
    for part, d in D.items():
        for m, L in d.items():
            for x in L if m != 'flat' else []: G.setdefault('hood' if x.name == 'hood' else KEY.get((part, m), m), []).append(E.pieces({part: {m: [x]}}, {}))
    return {k: E.join([m for q in L for m in q.values()]) for k, L in G.items()}


def head(B0, B1, suit, T, line, D):
    """The painted head back in the resting pose, each point with its joints: the skin those of the free body under it, lids and lips with the joints of the face, the braid its own."""
    his = wear.Suit(f'{face}/body.npz'); E.face_weights(his); S = heads.Head(his, f'{face}/body.npz', f'{face}/face3.npz').skin(1)[0]; names, _, Q = poses.load(E.a.stand, E.a.aim, E.a.hard); near = cKDTree(E.gl(wear.bend(S.points, S.weights, Q['stand'])) * SIZE)
    d, i = near.query(B0('skin', 'position'), k=3); w = 1 / (d + 1e-5); W = {'skin': (S.weights[i] * w[..., None]).sum(1) / w.sum(1)[:, None]}; print('skin to the free body, mm: most', (d[:, 0].max() * 1e3).round(1), 'half', (np.median(d[:, 0]) * 1e3).round(2))
    n, top = len(suit.names), suit.names.index('Bip01_Head' if 'Bip01_Head' in suit.names else 'Head'); one = lambda k, m: np.tile(np.eye(n)[k], (m, 1)); side = lambda x: 'L' if x > 0 else 'R'; eye = [next(j for j, q in enumerate(suit.names) if q.endswith(s + 'Eye')) for s in 'LR']
    p = B0('eye', 'position'); W['eye'] = np.where(p[:, :1] > 0, one(eye[0], len(p)), one(eye[1], len(p)))
    p, f = B0('lash', 'position'), B0('lash', 'index'); e = np.r_[f[:, :2], f[:, 1:]]; part = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(p),) * 2))[1]; d, i = cKDTree(B0('skin', 'position')).query(p); W['lash'] = np.zeros((len(p), n))
    for k in np.unique(part): on = np.where(part == k)[0]; W['lash'][on] = W['skin'][i[on[d[on].argmin()]]]  # a lash goes with the lid that it grows from
    for g in ('mass', 'hair', 'braid'): W[g] = one(top, len(B0(g, 'position')))
    # lids and lashes close by the way that lids.py found for each point
    K = np.load(f'{face}/lids.npz'); col = lambda s, k: next(j for j, q in enumerate(suit.names) if q.endswith(f'{s}EyeBlink{k}')); every = [col(s, k) for s in 'LR' for k in ('Top', 'Bottom')]
    for g in ('skin', 'lash'):
        W[g][:, top] += W[g][:, every].sum(1); W[g][:, every] = 0; d, i = cKDTree(E.gl(wear.bend(K[g][:, :3], np.tile(np.eye(S.weights.shape[1])[his.names.index(suit.names[top])], (len(K[g]), 1)), Q['stand'])) * SIZE).query(B0(g, 'position')); print(g, 'points of the lids found', (d < 3e-4).sum(), 'of', len(K[g]))
        for v in np.where(d < 3e-4)[0]:
            up, low = np.minimum(K[g][i[v], 3:], 1); s = 'L' if B0(g, 'position')[v, 0] > 0 else 'R'; low = min(low, 1 - up); W[g][v] *= 1 - up - low; W[g][v, col(s, 'Top')], W[g][v, col(s, 'Bottom')] = up, low
    M = {}; m = np.linalg.inv(T[top][:3, :3])
    for g in W:
        if g not in B1.j: continue
        P, N = B1(g, 'position') / SIZE, B1(g, 'normal'); a, b = (wear.unbend(tool(P + N * k), W[g], T) for k in (0, 1e-3)); F = B1(g, 'index'); uv = B1(g, 'uv', 2); c = B1(g, 'color'); q = E.Mesh(a, F, E.unit(b - a), uv[F], W[g], c if g == 'eye' else np.ones((len(a), 3))); q.at, q.shade, q.flow = uv, B1(g, 'ao', 1), (c * 2 - 1) @ m.T; M[g] = q
    # the braid: along its line from one joint to the next
    knot = np.array(json.load(open(line))); knots = tool(knot / SIZE); rest = wear.unbend(knots, one(top, len(knots)), T); L = len(knots)
    # near its end it goes with the clothes that it lies on, as in src/actors/braid.ts: brought back to the resting pose by their joints
    cloth = [x for part in ('jacket', 'hood', 'sweater', 'gear') for m, q in D[part].items() if m != 'flat' for x in q]; C, CW = np.concatenate([wear.bend(x.points, x.weights, T) for x in cloth]), np.concatenate([x.weights[:, :n] for x in cloth]); d, i = cKDTree(C).query(knots, k=40); f = 1 / (d ** 2 + 1e-5)
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(knots, axis=0), axis=1))]; low = ease((along / along[-1] - .12) / .5); KW = one(top, L) * (1 - low)[:, None] + (CW[i] * (f / f.sum(1)[:, None])[..., None]).sum(1) * low[:, None]
    gl = lambda p: np.c_[p[:, 0], p[:, 2], -p[:, 1]]; X = np.linalg.inv(np.einsum('vb,bij->vij', KW, T)) @ T[top]; carry = lambda p, w, k: tool(np.einsum('vb,bij,vj->vi', w, X[:, :3], np.c_[gl(p), np.full(len(p), k)]))
    for g in ('braid', 'hair'):
        p = M[g].P; best, at = np.full(len(p), 9.), np.zeros(len(p))
        for s in range(L - 1): v = rest[s + 1] - rest[s]; t = np.clip(((p - rest[s]) @ v) / (v @ v), 0, 1); d = np.linalg.norm(p - rest[s] - (t if s < L - 2 else np.clip(((p - rest[s]) @ v) / (v @ v), 0, 3))[:, None] * v, axis=1); on = d < best; best[on], at[on] = d[on], (s + t)[on]
        a = np.clip(at - .5, 0, L - 2); lo = a.astype(int); w = np.zeros((len(p), L)); w[np.arange(len(p)), lo] = 1 - (a - lo); w[np.arange(len(p)), np.minimum(lo + 1, L - 1)] += a - lo; v = rest[1] - rest[0]; own = np.where(at < 1, np.clip((p - rest[0]) @ v / np.linalg.norm(v) / .03, 0, 1), 1) if g == 'braid' else whole(M[g].F, (best < .045) * (at > .35) * 1.); o = own[:, None]; M[g].P, M[g].N, M[g].flow = p * (1 - o) + carry(p, w, 1) * o, E.unit(M[g].N * (1 - o) + carry(M[g].N, w, 0) * o), E.unit(M[g].flow * (1 - o) + carry(M[g].flow, w, 0) * o); M[g].W = np.c_[M[g].W * (1 - own)[:, None], w * o]
    rest = carry(rest, np.eye(L), 1)
    for g in M: M[g].W = np.c_[M[g].W, np.zeros((len(M[g].P), n + L - M[g].W.shape[1]))]
    return M, rest


def skeleton(eyes, braid):
    """Her own 80 joints, those of the face moved to her eyes, and those of the braid under the head."""
    nodes, joints, _ = E.skeleton(eyes); B = np.load(f'{body}/body.npz', allow_pickle=True)['bind']; at = {x['name']: i for i, x in enumerate(nodes)}; parent = {c: i for i, x in enumerate(nodes) for c in x.get('children', [])}; top = at['Bip01_Head']; under = lambda i: i in parent and (parent[i] == top or under(parent[i])); W = {i: B[k].copy() for k, i in enumerate(joints)}
    old = [W[at[f'Bip01_{s}Eye']][:3, 3] for s in 'LR']; new = [E.gl(e[None])[0] for e in eyes]; k = np.linalg.norm(new[0] - new[1]) / np.linalg.norm(old[0] - old[1]); m0, m1 = (old[0] + old[1]) / 2, (new[0] + new[1]) / 2; M = {i: w.copy() for i, w in W.items()}; print('face joints times', round(k, 3), 'moved mm', ((m1 - m0) * 1e3).round(1))
    for i in joints:
        if under(i): M[i][:3, 3] = m1 + k * (W[i][:3, 3] - m0)
    for s, e in zip('LR', new): M[at[f'Bip01_{s}Eye']][:3, 3] = e
    for i in joints: nodes[i]['translation'] = ((np.linalg.inv(M[parent[i]]) if parent.get(i) in M else np.eye(4)) @ M[i])[:3, 3].tolist()
    from scipy.spatial.transform import Rotation
    inv = np.linalg.inv(M[top]); turn = Rotation.from_matrix(inv[:3, :3]).as_quat().tolist(); joints = list(joints); more = []
    for i, p in enumerate(E.gl(braid)): m = np.eye(4); m[:3, 3] = p; nodes.append(dict(name=f'braid_{i}', translation=(inv @ m)[:3, 3].tolist(), rotation=turn)); nodes[top].setdefault('children', []).append(len(nodes) - 1); joints.append(len(nodes) - 1); more.append(m)
    E.NAMES[:] = [nodes[i]['name'] for i in joints]; return nodes, joints, np.stack([M[i] for i in joints[:len(M)]] + more)


def roots(im, H):
    """The painted beginning of her hair over the forehead: the grey shine of the photo between the hairs becomes skin, and under the first strands it is dark, or she looks grey-haired from some way off."""
    a = (im / 255.) ** 2.2; n = len(a); on = np.zeros((n, n), np.float32); x0, x1, y0, y1 = (round(k * n) for k in (.265, .735, .765, .90)); on[y0:y1, x0:x1] = 1; on = cv2.GaussianBlur(on, (0, 0), n * .008)[..., None]
    L = a @ [.21, .72, .07]; S = np.median(a[round(.70 * n):round(.74 * n), round(.45 * n):round(.55 * n)].reshape(-1, 3), 0); top = S @ [.21, .72, .07]; grey = ease((a[..., 2] / np.maximum(a[..., 0], .002) - S[2] / S[0] - .06) / .30)
    grey = cv2.GaussianBlur(grey, (0, 0), n / 700)[..., None]; k = np.minimum(L / top, 1.15)[..., None]; hue = S * ease(k / .7) + top * np.array([1.12, .98, .88]) * (1 - ease(k / .7)); a = a + (hue * k ** 1.55 - a) * on * grey
    # how far each spot of the skin is from the hair over it
    b = np.stack(np.meshgrid(*[np.arange(9) / 8] * 2), -1).reshape(-1, 2); b = b[b.sum(1) <= 1]; b = np.c_[b, 1 - b.sum(1)]; spread = lambda m, x: np.einsum('kc,fci->fki', b, x).reshape(-1, x.shape[-1]); m, s = H['mass'], H['skin']
    own = np.array(Image.open(E.found('mass_col.png')).convert('RGBA'))[..., 3]; q = spread(m, m.uv); q = own[(q[:, 1] % 1 * (own.shape[0] - 1)).astype(int), (q[:, 0] % 1 * (own.shape[1] - 1)).astype(int)] > 110; hair = cKDTree(spread(m, m.P[m.F])[q])
    uv = s.uv.mean(1); f = (uv[:, 1] > .72) & (uv[:, 1] < .95) & (abs(uv[:, 0] - .5) < .3); u, p = spread(s, s.uv[f]), spread(s, s.P[s.F[f]]); d = hair.query(p)[0]; z = 512; i = (u * z).astype(int).clip(0, z - 1); D, C = np.zeros((z, z)), np.zeros((z, z)); np.add.at(D, (i[:, 1], i[:, 0]), ease((.0070 - d) / .0050) * ease((.225 - abs(u[:, 0] - .5)) / .07)); np.add.at(C, (i[:, 1], i[:, 0]), 1)
    D, C = (cv2.GaussianBlur(x, (0, 0), 1.6) for x in (D / np.maximum(C, 1), (C > 0) * 1.)); D = cv2.resize(D / np.maximum(C, .05), (n, n), interpolation=cv2.INTER_CUBIC).clip(0, 1)[..., None]; print('skin to the hair over it, mm', np.percentile(d * 1e3, [5, 25, 50, 75]).round(1))
    return np.round((a * (1 - .85 * D) + np.array([.0095, .0080, .0070]) * .85 * D).clip(0, 1) ** (1 / 2.2) * 255).astype(np.uint8)


def strips(f, H):
    """Mass, strands, braid and lashes in one picture, with the way of the hairs in the points."""
    im = np.zeros((2048, 2048, 4), np.uint8); L, U, C = [], [], []
    for g, (name, x, y, w, h) in SHEET.items():
        a = np.array(Image.open(E.found(name)).convert('RGBA')).astype(np.float32); a[..., :3] *= a[..., 3:] / 255; a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); c = (a[..., :3] / np.maximum(a[..., 3:], 1)).clip(0, 1); c = (c ** 2.2 * GAIN * (TINT if g == 'hair' else 1)).clip(0, 1) ** (1 / 2.2) * 255; own = a[..., 3] > 60; a[..., :3] = np.where(own[..., None], c, np.median(c[own], 0)); im[y:y + h, x:x + w] = a.clip(0, 255); m = H[g]; uv = np.clip(m.at, 0, 1); U.append((uv * [w - 3, h - 3] + [x + 1.5, y + 1.5]) / 2048)
        flow = E.gl(m.flow) if g != 'lash' else np.tile([0, 0, 1.], (len(m.P), 1)); C.append(np.c_[flow * .5 + .5, m.shade if g != 'lash' else np.full(len(m.P), .12)]); L.append(E.Mesh(m.P, m.F, m.N, np.zeros((len(m.F), 3, 2)), m.W))
    m = E.join(L); mat = f.material('laila_hair', f.picture(im, 86, True), alphaMode='MASK', alphaCutoff=.4, doubleSided=True); Image.fromarray(im).save(f'{out}/raw/hair.png'); return f.part(m, mat, np.concatenate(U), dict(COLOR_1=np.round(np.concatenate(C).clip(0, 1) * 255)))


def cling(x, cloth, names, stands, r=.0055, n=8, WAY=.008):
    """The rope goes with the cloth it lies on, and so far out that the cloth does not come through it in any of the poses."""
    C, W = np.concatenate([q.points for q in cloth]), np.concatenate([q.weights for q in cloth]); at, k = [], 0
    for q in cloth: at += [np.asarray(f)[[0, 1, 2]] + k for f in q.faces]; k += len(q.points)
    at = np.array(at); arm = [j for j, q in enumerate(names) if 'arm' in q.lower()]
    c = x.points.reshape(-1, n, 3); mid = c.mean(1); near = cKDTree(C).query(mid, k=400); f = np.exp(-(near[0] / .022) ** 2) + 1e-9; w = np.einsum('vk,vkb->vb', f / f.sum(1)[:, None], W[near[1]]); w[:, arm] = 0; w /= w.sum(1)[:, None]
    along = lambda a, wide: np.stack([np.convolve(np.pad(q, 40, 'edge'), wide, 'same')[40:-40] for q in a.T], 1); g = np.exp(-(np.arange(-24, 25) / 8.) ** 2); w = along(w, g / g.sum()); own = x.weights.reshape(-1, n, W.shape[1])[:, 0]; w = own * .15 + w * .85; move = np.zeros_like(mid); g = np.exp(-(np.arange(-12, 13) / 4.) ** 2); g /= g.sum()
    for step in range(14):
        worst = []
        for T in stands:
            P, Q = wear.bend(C, W, T), wear.bend(mid + move, w, T); N = np.zeros_like(P); m = np.cross(P[at[:, 1]] - P[at[:, 0]], P[at[:, 2]] - P[at[:, 0]])
            for j in range(3): np.add.at(N, at[:, j], m)
            N = E.unit(N); d, i = cKDTree(P).query(Q, k=12); out = np.where(d < d[:, :1] + .004, np.einsum('vkj,vkj->vk', Q[:, None] - P[i], N[i]), np.nan); need = np.clip(r + .0012 - np.nanmedian(out, 1), 0, .004); worst.append((need > .0025).sum())
            turn = np.linalg.inv(np.einsum('vb,bij->vij', w, T)[:, :3, :3]); move += along(np.einsum('vij,vj->vi', turn, N[i[:, 0]]) * need[:, None], g) * .5
        d, i = cKDTree(mid).query(mid, k=60); k = np.exp(-(d / .022) ** 2); k[(mid[i, 1] > .0) != (mid[:, None, 1] > .0)] *= .02; move = (move[i] * (k / k.sum(1)[:, None])[..., None]).sum(1)  # the loops stay side by side
        move *= np.minimum(1, WAY / np.maximum(np.linalg.norm(move, axis=1), 1e-9))[:, None]
    print('rope: points under the cloth in each pose', worst, 'of', len(mid), 'moved mm, most', (np.linalg.norm(move, axis=1).max() * 1e3).round(1)); x.points = (c + move[:, None]).reshape(-1, 3); x.weights = np.repeat(w, n, 0)


def unseen(G, stands):
    """Drops what nobody ever sees, in any of the poses."""
    far = E.around(22, 3); keys = [k for k in G if k != 'eye']

    def count(T):
        P = {k: wear.bend(G[k].P, G[k].W[:, :len(T)], T) for k in keys}; s = E.scene(np.concatenate([P[k][G[k].F] for k in keys])); free = {}
        for k in keys:
            n = E.normals(P[k], G[k].F); free[k] = np.zeros(len(n))
            for side in (1, -1):
                for d in far: d = np.where((n @ d * side)[:, None] > 0, d, -d); on = np.abs((n * d).sum(1)) > .1; hit = s.run((P[k] + n * side * .0012).astype(np.float32)[on], d.astype(np.float32)[on], query='OCCLUDED'); free[k][np.where(on)[0][hit < 0]] += 1
        return free
    each = E.side_by_side(count, stands)
    for k in keys:
        f, z = sum(q[k] for q in each), G[k].P[:, 2]
        if k == 'trousers': f[(z > .33) & (z < .97)] = 9
        if k == 'sweater': f[(z < 1.0) & (G[k].P[:, 1] < .05)] = 9
        G[k] = G[k].keep((f[G[k].F] >= (3 if k in ('denim', 'fleece', 'hood') else 1)).any(1))
    return G


def bake(G, H, look):
    """Fewer triangles, and one set of pictures for the head, the cloth and the gear."""
    E.tuck(G['sweater'], G['denim'], .006, .030); E.tuck(G['trousers'], G['sweater']); G['skin'], G['eye'] = H['skin'], H['eye']; G = unseen(G, [pose.own(f'{body}/body.npz', k) for k in ('stand', 'aim_game', 'crouch', 'climb', 'sprint', 'reach')]); E.said('seen', {k: len(m.F) for k, m in G.items()})
    light = {k: E.thin(m, E.BUDGET[k][0] * E.a.detail) if len(m.F) > E.BUDGET[k][0] else m for k, m in G.items() if k != 'skin'}; light['skin'] = G['skin']; E.said('light', {k: len(m.F) for k, m in light.items()}, sum(len(m.F) for m in light.values()), 'and hair', sum(len(H[g].F) for g in SHEET))
    baker, sheets = E.Baker(G, look, E.a.tex), {}
    for sheet in ('head', 'cloth', 'gear'):
        keys = [k for k in light if E.BUDGET[k][1] == sheet]; n = E.SIZE[sheet]
        if sheet == 'head': m = light['skin']; q = np.unique(np.c_[m.F.ravel(), np.round(m.uv.reshape(-1, 2) * 16384)].astype(np.int64), axis=0, return_index=True, return_inverse=True); i = q[1]; laid, per = [(m.F.ravel()[i], q[2].reshape(-1, 3), m.uv.reshape(-1, 2)[i])], n / .75
        else: laid, per = E.unwrap([(light[k], E.BUDGET[k][2]) for k in keys], n)
        L, U, kind = [], [], []
        for k, (v, F, uv) in zip(keys, laid): m = light[k]; L.append(E.Mesh(m.P[v], F, m.N[v], None, m.W[v])); U.append(uv); kind.append(np.full(len(v), E.BUDGET[k][3]))
        im = E.atlas(baker, [(k, q, uv[q.F]) for k, q, uv in zip(keys, L, U)], n, per, sheet == 'cloth')
        if sheet == 'head': im[0] = np.array(Image.open(E.found('face_col.jpg')).convert('RGB').resize((n, n), Image.LANCZOS))
        for q in L: q.uv = np.zeros((len(q.F), 3, 2))
        m = E.join(L); uv = np.concatenate(U); E.said('baked', sheet)
        if sheet == 'gear': im[2] = cv2.resize(im[2], (n // 2, n // 2), interpolation=cv2.INTER_AREA)
        for q, name in zip(im, ('col', 'nor', 'orm')): Image.fromarray(q).save(f'{out}/raw/{sheet}_{name}.png')
        z = np.zeros((len(m.P), 4)); z[:, 0] = np.concatenate(kind); z[:, 3] = 255
        z[:, 1] = np.concatenate([np.full(len(v), 2 if k == 'trousers' else 0) for k, (v, _, _) in zip(keys, laid)]); sheets[sheet] = (m, uv, z, im)
    return G, sheets


def main():
    look = json.load(open(f'{HERE}/look.json')); look['cap'] = dict(c=0x15110f, rough=.8); D = pickle.load(open(f'{body}/dress.pkl', 'rb')); suit = wear.Suit(f'{body}/body.npz'); stand = pose.own(f'{body}/body.npz', 'stand'); D['skin'] = dict(hand=[heads.Head(suit, f'{body}/body.npz', f'{face}/face3.npz').skin(0)[1]])
    cling(D['gear']['rope'][0], D['jacket']['denim'] + D['jacket']['fleece'], suit.names, [pose.own(f'{body}/body.npz', k) for k in ('stand', 'aim_game', 'crouch', 'climb', 'sprint', 'reach')])
    H, braid = head(Bundle(raw), Bundle(sat), suit, stand, sat + '_line.json', D); eyes = []
    for s in (1, -1): p = H['eye'].P; p = p[(p[:, 0] * s > 0)]; p = p[p[:, 1] > p[:, 1].min() + .004]; eyes.append(np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p * p).sum(1), rcond=None)[0][:3])
    rest = skeleton(eyes, braid); E.said('eyes at', np.round(eyes, 4).tolist()); G = clothes(D)
    for m in G.values(): m.W = np.c_[m.W, np.zeros((len(m.P), len(braid)))]
    store = f'{out}/baked.pkl'
    if AGAIN: G, sheets = pickle.load(open(store, 'rb'))
    else: G, sheets = bake(G, H, look); pickle.dump((G, sheets), open(store, 'wb'))
    f, parts = E.File(), []
    sheets['head'][3][0] = roots(sheets['head'][3][0], H)
    for sheet, (m, uv, z, im) in sheets.items(): parts.append(f.part(m, f.material('laila_' + sheet, f.picture(im[0], 88), f.picture(im[1], 90), f.picture(im[2], 84), **({} if sheet == 'head' else dict(doubleSided=True))), uv, dict(COLOR_1=z)))
    parts.append(strips(f, H)); print('near', f.write(f'{out}/raw/laila.glb', 'laila', parts, rest), 'triangles'); far(G, H, rest, look)


def far(G, H, rest, look):
    """One mesh and one small picture for her far away."""
    G = dict(G, cap=E.join([E.Mesh(H[g].P, H[g].F, H[g].N, H[g].uv, H[g].W) for g in ('mass', 'braid')])); L = {k: E.thin(m, E.BUDGET[k][4]) for k, m in G.items() if E.BUDGET[k][4]}; n = E.SIZE['far']; laid, per = E.unwrap([(m, 1.6 if k == 'skin' else 1) for k, m in L.items()], n); M, U, kind = [], [], []; f, baker = E.File(), E.Baker(G, look, E.a.tex)
    for (k, m), (v, F, uv) in zip(L.items(), laid): M.append(E.Mesh(m.P[v], F, m.N[v], np.zeros((len(F), 3, 2)), m.W[v])); U.append(uv); kind.append(np.full(len(v), E.BUDGET[k][3]))
    im = E.atlas(baker, [(k, m, uv[m.F]) for k, m, uv in zip(L, M, U)], n, per); shade = im[2][:, :, :1] / 255.; mat = f.material('laila_far', f.picture(E.byte(im[0] / 255. * (.55 + .45 * shade)), 82), doubleSided=True); m = E.join(M); z = np.zeros((len(m.P), 4)); z[:, 0] = np.concatenate(kind); z[:, 3] = 255
    print('far', f.write(f'{out}/raw/laila_lod1.glb', 'laila_lod1', [f.part(m, mat, np.concatenate(U), dict(COLOR_1=z))], rest), 'triangles'); E.said('done')


if __name__ == '__main__': os.makedirs(f'{out}/raw', exist_ok=True); main()
