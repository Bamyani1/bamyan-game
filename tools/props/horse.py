"""The riding horse: python3 tools/props/horse.py <horse.glb> <public/assets/animals>
Body, mane and pictures: "Horse" by nikita, CC BY 4.0 (docs/credits/v3_animals.json), which stands with its neck turned and has no joints.
This gives it joints, stands it straight, makes both sides alike, lays saddle and bridle on it, and writes horse_ride.bin with its pictures.
Needs `pip install bpy numpy pillow scipy`. Metres; x to its left, y up, z to the nose."""
import sys, json, struct, io
import numpy as np, bpy
from PIL import Image
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
SRC, OUT = sys.argv[1:3]; GROW = 1.12; sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))

# ---- the source
raw = open(SRC, 'rb').read(); nj = struct.unpack('<I', raw[12:16])[0]; J0 = json.loads(raw[20:20 + nj]); BIN = raw[28 + nj:]; KIND = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}; WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
def acc(i):
    a = J0['accessors'][i]; v = J0['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); t = np.dtype(KIND[a['componentType']]); k = WIDE[a['type']]; st = v.get('byteStride') or t.itemsize * k
    return np.stack([np.frombuffer(BIN, t, k, o + st * r) for r in range(a['count'])]).astype(float if t.kind == 'f' else int)
def place(i, M, out):
    n = J0['nodes'][i]; M = M @ (np.array(n['matrix']).reshape(4, 4).T if 'matrix' in n else np.eye(4))
    if 'mesh' in n: out[n['mesh']] = M
    for c in n.get('children', []): place(c, M, out)
    return out
AT = place(J0['scenes'][0]['nodes'][0], np.eye(4), {})
def mesh(m): p = J0['meshes'][m]['primitives'][0]; P = acc(p['attributes']['POSITION']); return (np.c_[P, np.ones(len(P))] @ AT[m].T)[:, :3], acc(p['indices']).reshape(-1, 3), acc(p['attributes']['TEXCOORD_0'])
def image(i): v = J0['bufferViews'][J0['images'][i]['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(BIN[o:o + v['byteLength']]))
(BV, BT, BU), (HV, HT, HU) = mesh(0), mesh(1)
def spin(p, a): c, s = np.cos(a), np.sin(a); return np.c_[p[:, 0] * c - p[:, 2] * s, p[:, 1], p[:, 0] * s + p[:, 2] * c]
TURN, SHIFT, DOWN = 5.475473973702364, 0.15142720253939074, None  # the way it stands in the file
def front(p): q = spin(p, TURN) - [SHIFT, 0, 0]; return q
B0 = front(BV); FLIP = np.sign(B0[B0[:, 1].argmax(), 2] - B0[:, 2].mean()); DOWN = B0[:, 1].min()
def stand(p): q = front(p); return (q * [FLIP, 1, FLIP] if FLIP < 0 else q) - [0, DOWN, 0]
BV, HV = stand(BV), stand(HV); D, MIR = cKDTree(BU).query(BU * [-1, 1] + [1, 0]); PAIR = D < 0.003; m = (BV + BV[MIR]) / 2; z, y = BV[:, 2] * 4, BV[:, 1] * 4
s = PAIR & (z > .25) & (z < 1) & (y > .75) & (np.abs(BV - BV[MIR]).max(1) * 4 > .05); k = np.linalg.lstsq(np.c_[m[s][:, 2], np.ones(s.sum())], m[s][:, 0], rcond=None)[0]; a = np.arctan(k[0]); BV, HV = spin(BV - [k[1], 0, 0], a) * 4, spin(HV - [k[1], 0, 0], a) * 4

# ---- joints as it stands in the file: name, parent, place
SP = [('hips', None, (.012, 1.12, .16)), ('spine1', 'hips', (0, 1.13, .45)), ('spine2', 'spine1', (-.01, 1.12, .72)), ('chest', 'spine2', (.012, 1.10, .98)), ('neck1', 'chest', (.05, 1.13, 1.20)), ('neck2', 'neck1', (.105, 1.26, 1.33)), ('neck3', 'neck2', (.19, 1.39, 1.44)), ('head', 'neck3', (.285, 1.51, 1.53)),
      ('tail1', 'hips', (.012, 1.21, -.01)), ('tail2', 'tail1', (.02, 1.08, -.10)), ('tail3', 'tail2', (.025, .88, -.13)), ('tail4', 'tail3', (.03, .66, -.12)), ('tail5', 'tail4', (.03, .42, -.13))]
LEG = {'FL': ('chest', [('scap', (.10, 1.22, 1.02)), ('upper', (.17, .92, 1.24)), ('fore', (.165, .77, 1.115)), ('cannon', (.132, .40, 1.079)), ('past', (.127, .135, 1.05)), ('hoof', (.140, .058, 1.092))]),
       'FR': ('chest', [('scap', (-.06, 1.22, 1.05)), ('upper', (-.095, .92, 1.29)), ('fore', (-.10, .77, 1.205)), ('cannon', (-.068, .40, 1.212)), ('past', (-.068, .135, 1.222)), ('hoof', (-.072, .058, 1.264))]),
       'HL': ('hips', [('thigh', (.13, 1.05, .17)), ('shin', (.18, .80, .345)), ('cannon', (.145, .455, .085)), ('past', (.136, .135, .118)), ('hoof', (.145, .058, .160))]),
       'HR': ('hips', [('thigh', (-.105, 1.05, .16)), ('shin', (-.155, .80, .335)), ('cannon', (-.110, .455, .074)), ('past', (-.106, .135, .108)), ('hoof', (-.118, .058, .150))])}
JN = list(SP) + [('ear_L', 'head', None), ('ear_R', 'head', None)]
for l, (p, c) in LEG.items():
    for i, (n, q) in enumerate(c): JN.append((f'{l}_{n}', p if not i else f'{l}_{c[i - 1][0]}', q))
ID = {j[0]: i for i, j in enumerate(JN)}; PAR = [ID[j[1]] if j[1] else -1 for j in JN]
lat = lambda s: unit(np.mean([(v if v @ np.array([.4, 0, -.9 if s is not None else 0]) > 0 else -v) for v in (BV - BV[MIR])[s]], 0))
q = PAIR & (BV[:, 1] > 1.6) & (BV[:, 2] > 1.4); HL = lat(q); sd = (BV - np.array(SP[7][2])) @ HL; low = (BV[:, 1] > 1.58) & (BV[:, 1] < 1.62) & (BV[:, 2] > 1.4)
for n, g in (('ear_L', 1), ('ear_R', -1)): JN[ID[n]] = (n, 'head', tuple(BV[low & (sd * g > .02)].mean(0)))
P0 = np.array([j[2] for j in JN], float); TIP = {'head': (.56, 1.24, 1.65), 'tail5': (.03, .05, -.2), 'ear_L': P0[ID['ear_L']] + [0, .12, 0], 'ear_R': P0[ID['ear_R']] + [0, .12, 0]}
for l in LEG: TIP[f'{l}_hoof'] = P0[ID[f'{l}_hoof']] + [0, -.05, .07]

# ---- weights: Blender's own heat method on the body
bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context; key = np.unique(np.round(BV, 5), axis=0, return_index=True, return_inverse=True); WV, back = BV[key[1]], key[2].reshape(-1); toB = lambda p: (float(p[0]), -float(p[2]), float(p[1]))
def bmesh_of(V, T, name): me = bpy.data.meshes.new(name); T = np.array([t for t in T if len(set(t)) == 3]); me.from_pydata([toB(v) for v in V], [], [tuple(map(int, t)) for t in T]); me.update(); o = bpy.data.objects.new(name, me); C.collection.objects.link(o); return o
o = bmesh_of(WV, back[BT], 'body'); arm = bpy.data.objects.new('rig', bpy.data.armatures.new('rig')); C.collection.objects.link(arm); C.view_layer.objects.active = arm; arm.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); kids = {n: [j for j in JN if j[1] == n and not j[0].startswith(('tail1', 'ear')) and '_scap' not in j[0] and '_thigh' not in j[0]] for n in ID}
for n, p, q in JN: e = arm.data.edit_bones.new(n); e.head = toB(q); e.tail = toB(TIP[n] if n in TIP else kids[n][0][2])
for n, p, q in JN:
    if p: arm.data.edit_bones[n].parent = arm.data.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(True); C.view_layer.objects.active = arm; bpy.ops.object.parent_set(type='ARMATURE_AUTO'); W = np.zeros((len(WV), len(JN))); names = {g.index: ID[g.name] for g in o.vertex_groups if g.name in ID}
for v in o.data.vertices:
    for g in v.groups: W[v.index, names[g.group]] = g.weight
has = W.sum(1) > .2; print('weights', has.mean().round(3)); near = cKDTree(WV[has]).query(WV[~has])[1]; W[~has] = W[has][near]
x, y, z = WV.T; hd = sm(1.44, 1.50, z + (WV[:, 0] - .25) * .35) * (y > 1.2) * (sd[key[1]] * 0 + 1); ear = sm(1.60, 1.635, y) * hd
F = (WV[:, 2] > 1.2) & (WV[:, 0] > .2); H = ID['head']; fw = unit(np.array(TIP['head']) - P0[H]); al = (WV - P0[H]) @ fw; k = sm(.02, .10, al) * F; W *= (1 - k)[:, None]; W[:, H] += k  # the skull does not bend
for n, g in (('ear_L', 1), ('ear_R', -1)): k = sm(1.605, 1.64, y) * (z > 1.4) * (sd[key[1]] * g > 0); W *= (1 - k)[:, None]; W[:, ID[n]] += k
A = [[] for _ in WV]
for t in back[BT]:
    for i in range(3): A[t[i]] += [t[i - 1], t[i - 2]]
I = np.concatenate([np.full(len(a), i) for i, a in enumerate(A)]); K = np.concatenate([np.array(a, int) for a in A if a]); N = np.bincount(I, minlength=len(WV))[:, None]
for _ in range(3): s = np.zeros_like(W); np.add.at(s, I, W[K]); W = np.where(N > 0, .5 * W + .5 * s / np.maximum(1, N), W)
W /= W.sum(1, keepdims=True); BW = W[back]
# hair takes the joints of the skin it grows on, the tail those of its height
tree = cKDTree(WV); d, i = tree.query(HV, k=6); w = 1 / (d + .01); HW = (W[i] * w[..., None]).sum(1) / w.sum(1)[:, None]; TL = (HV[:, 2] < .12) & (HV[:, 1] < 1.36) & ~((HV[:, 1] < .3) & (np.abs(HV[:, 0] - .02) > .06) & (HV[:, 2] > -.02)); ty = P0[[ID[f'tail{i}'] for i in range(1, 6)], 1]
def tailw(yy, n):
    w = np.zeros((n, len(JN))); u = np.interp(-yy, -ty, np.arange(5.)); f = np.floor(u).astype(int); r = np.arange(n); w[r, ID['tail1'] + f] += 1 - (u - f); w[r, ID['tail1'] + np.minimum(4, f + 1)] += u - f; return w
HW[TL] = tailw(HV[TL, 1], TL.sum()); print('tail hair', TL.sum(), 'of', len(HV)); up = ~TL; HW[up][:, [ID['ear_L'], ID['ear_R']]] = 0
e = HW[up][:, [ID['ear_L'], ID['ear_R']]].sum(1); HW[np.ix_(up, [ID['ear_L'], ID['ear_R']])] = 0; HW[up, H] += e

# ---- straight: every joint of the trunk turns until left and right lie level, then the legs meet in the middle of both sides
def level(l): l = unit(l); ax = np.cross(l, [1, 0, 0]); s = np.linalg.norm(ax); return Rot.from_rotvec(ax / max(s, 1e-9) * np.arctan2(s, l[0]))
L = {'hips': (.999, 0, .045), 'spine1': (1, 0, .02), 'spine2': (1, 0, -.031), 'chest': (.984, 0, -.177), 'neck1': (.95, -.05, -.30), 'neck2': (.87, -.12, -.48), 'neck3': (.66, -.06, -.75), 'head': tuple(lat(PAIR & (BV[:, 0] > .3) & (BV[:, 2] > 1.45)))}; print('head', np.round(L['head'], 3))
R = [None] * len(JN); P1 = np.zeros_like(P0)
for i, (n, p, q) in enumerate(JN):
    R[i] = level(L[n]) if n in L else (Rot.identity() if n.startswith('tail') else R[PAR[i]]); P1[i] = [0, P0[i][1], P0[i][2]] if PAR[i] < 0 else P1[PAR[i]] + R[PAR[i]].apply(P0[i] - P0[PAR[i]])
for n in ('spine1', 'spine2', 'chest', 'neck1', 'neck2', 'neck3', 'head', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'): i = ID[n]; dx = P1[i][0]; P1[i:, 0] -= 0; P1[i][0] = 0
P1 = np.array([P1[i] for i in range(len(JN))])
for l in LEG:
    b = [ID[f'{l}_{n}'] for n, _ in LEG[l][1]]; par = PAR[b[0]]; P1[b[0]] = P1[par] + R[par].apply(P0[b[0]] - P0[par])
    for a, c in zip(b, b[1:]): P1[c] = P1[a] + R[par].apply(P0[c] - P0[a])
GOAL = P1.copy()
for a, b in (('FL', 'FR'), ('HL', 'HR')):
    for n, _ in LEG[a][1]: i, j = ID[f'{a}_{n}'], ID[f'{b}_{n}']; c = (P1[i] + P1[j] * [-1, 1, 1]) / 2; c[0] = max(c[0], {'F': .105, 'H': .115}[a[0]]) if n not in ('scap',) else .085; GOAL[i], GOAL[j] = c, c * [-1, 1, 1]
for l in LEG:
    b = [ID[f'{l}_{n}'] for n, _ in LEG[l][1]]; base = R[PAR[b[0]]]
    for a, c in zip(b, b[1:]):
        u, v = unit(base.apply(P0[c] - P0[a])), unit(GOAL[c] - GOAL[a]); ax = np.cross(u, v); s = np.linalg.norm(ax); R[a] = Rot.from_rotvec(ax / max(s, 1e-9) * np.arctan2(s, u @ v)) * base; 
    R[b[-1]] = base
    # hooves flat and pointing ahead
P1 = GOAL
def straight(V, W): return sum(W[:, [i]] * (R[i].apply(V - P0[i]) + P1[i]) for i in range(len(JN)))
def settle(V, G, hold):
    """The goal keeps its rough shape and gets back the fine shape of the source: where the two meet the skin stays smooth."""
    import scipy.sparse as sp, scipy.sparse.linalg as sl
    n = len(V); Lp = sp.diags(N[:, 0].astype(float)) - sp.csr_matrix((np.ones(len(I)), (I, K)), (n, n)); Lp = sp.diags(1 / np.maximum(1, N[:, 0])) @ Lp; RR = np.stack([r.as_matrix() for r in R]); M = np.einsum('vj,jab->vab', W, RR); u, _, w = np.linalg.svd(M); M = u @ w; d = np.einsum('vab,vb->va', M, Lp @ V); H = sp.diags(hold); A = (Lp.T @ Lp + H.T @ H).tocsc(); f = sl.factorized(A); return np.stack([f(Lp.T @ d[:, c] + hold ** 2 * G[:, c]) for c in range(3)], 1)
def halves(V, far):
    f = (V[MIR] * [-1, 1, 1] - V) / 2; good = PAIR & (np.linalg.norm(f, axis=1) < far); print('pairs', good.mean().round(3), 'moved', np.linalg.norm(f, axis=1)[good].mean().round(4)); d, i = cKDTree(V[good]).query(V, k=8); w = 1 / (d + .002) ** 2; g = (f[good][i] * w[..., None]).sum(1) / w.sum(1)[:, None]; g[good] = f[good]; s = np.zeros((len(WV), 3)); np.add.at(s, back, g); return (s / np.bincount(back)[:, None])[back], good
G0 = straight(BV, BW); HV = straight(HV, HW); f, good = halves(G0, .2); aim = np.zeros((len(WV), 3)); np.add.at(aim, back, G0 + f); aim /= np.bincount(back)[:, None]; loose = sm(1.0, 1.12, WV[:, 2]) * sm(.72, .86, WV[:, 1]) * (1 - sm(.0, .10, al)); hind = (1 - sm(.4, .5, WV[:, 2])) * sm(.62, .75, WV[:, 1]); hold = .6 - .52 * np.maximum(loose, hind * .8); NV = settle(WV, aim, hold)[back]; g, good = halves(NV, .2); NV = NV + g; fix = NV - G0; BV = G0
d, i = cKDTree(BV).query(HV, k=8); w = 1 / (d + .01); tw = lambda W: W[:, ID['tail1']:ID['tail5'] + 1].sum(1)[:, None]; HV = HV + (fix[i] * w[..., None]).sum(1) / w.sum(1)[:, None] * (1 - tw(HW)); BV = BV + fix * (1 - tw(BW))
swap = np.array([ID[n.replace('L_', '#').replace('R_', 'L_').replace('#', 'R_') if '_' in n and not n.startswith('ear') else {'ear_L': 'ear_R', 'ear_R': 'ear_L'}.get(n, n)] for n in ID]); BW = np.where(good[:, None], (BW + BW[MIR][:, swap]) / 2, BW); s = np.zeros((len(WV), len(JN))); np.add.at(s, back, BW); BW = (s / s.sum(1, keepdims=True))[back]
# the breast stays with the trunk when he lifts or turns his neck
for n in ('neck1', 'neck2', 'neck3', 'head'): k = (1 - sm(1.02, 1.30, BV[:, 1])) * (BV[:, 2] > .6) * (BV[:, 2] < 1.42) * BW[:, ID[n]]; BW[:, ID[n]] -= k; BW[:, ID['chest']] += k
P1 = (P1 + P1[swap] * [-1, 1, 1]) / 2; low = BV[:, 1].min(); BV, HV, P1 = [(p - [0, low, 0.62]) * GROW for p in (BV, HV, P1)]

# ---- hair swings: the lower end of each strip hangs on joints of its own, which a spring moves
NEW = [('mane1', 'neck1', (0, 1.50, .74)), ('mane2', 'neck2', (0, 1.69, .92)), ('mane3', 'neck3', (0, 1.84, 1.08)), ('lock', 'head', (0, 1.86, 1.17)), ('stir_L', 'spine2', (.20, 1.33, .15)), ('stir_R', 'spine2', (-.20, 1.33, .15))]
for n, p, q in NEW: ID[n] = len(JN); PAR.append(ID[p]); JN.append((n, p, q)); P1 = np.r_[P1, [q]]
wide = lambda W: np.pad(W, ((0, 0), (0, len(JN) - W.shape[1]))); BW, HW = wide(BW), wide(HW); par = list(range(len(HV)))
def root(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
_, weld = np.unique(np.round(HV, 5), axis=0, return_inverse=True); weld = weld.reshape(-1); first = {}
for i, w in enumerate(weld): par[root(i)] = root(first.setdefault(w, i))
for t in HT: par[root(t[1])] = root(t[0]); par[root(t[2])] = root(t[0])
isle = np.array([root(i) for i in range(len(HV))]); mane = (HV[:, 1] > 1.2) & (HV[:, 2] > .2); skin = cKDTree(BV); off = skin.query(HV)[0]; print('strips', len(np.unique(isle)))
# the mane was cut to stand up; it is grown and combed over to the right side of the neck, the forelock over the forehead
rng = np.random.default_rng(11); mid = np.abs(BV[:, 0]) < .012; cr = BV[mid & (BV[:, 1] > 1.2) & (BV[:, 2] > .25) & (BV[:, 2] < 1.3)]; e = np.linspace(.25, 1.3, 43); top_ = np.array([cr[np.abs(cr[:, 2] - z) < .03][:, 1].max() if (np.abs(cr[:, 2] - z) < .03).any() else np.nan for z in e]); top_ = np.interp(e, e[~np.isnan(top_)], top_[~np.isnan(top_)])
vn = np.zeros_like(BV); f = np.cross(BV[BT[:, 1]] - BV[BT[:, 0]], BV[BT[:, 2]] - BV[BT[:, 0]])
for k in range(3): np.add.at(vn, BT[:, k], f)
vn = unit(vn)
def on_skin(p): d, i = skin.query(p, k=10); w = 1 / (d + .004); w /= w.sum(); return (BV[i] * w[:, None]).sum(0), unit((vn[i] * w[:, None]).sum(0)[None])[0]
for r in np.unique(isle):
    q = isle == r
    if not mane[q].all(): continue
    v = HU[q, 1]; lo, hi = v < v.min() + .04, v > v.max() - .04; root = v.min() if off[q][lo].mean() < off[q][hi].mean() else v.max(); u = np.abs(v - root); u = u / max(1e-6, u.max()); z = HV[q][u < .1, 2].mean(); lock = z > 1.12; c = [P1[ID[f'mane{i}']][2] for i in (1, 2, 3)]; f = np.interp(z, c, [0, 1, 2.]); a = int(min(1, f))
    z = z if lock else z + rng.uniform(-.03, .03); side = -1 if rng.random() < .93 else 1; way = np.array([rng.uniform(-.5, .5), 0, 1.]) if lock else np.array([side, 0, rng.uniform(-.3, .0)]); L = rng.uniform(.13, .20) if lock else rng.uniform(.15, .25) * np.interp(z, [.4, .55, 1], [.55, 1, 1]); lift = rng.uniform(.004, .022); n = 26; p = np.array([rng.uniform(-.012, .012), np.interp(z, e, top_), min(z, 1.17) if lock else z]); G = []; w = []
    for i in range(n):
        x, nn = on_skin(p); t = i / (n - 1); G.append(x + nn * (.004 + lift * np.sin(np.pi * min(1, .12 + t * .75)) + .010 * t)); w.append(np.cross(nn, way)); d = way * np.exp(-t * L / .035) + np.array([0, -1.1, way[2] * .35]); d = d - nn * (d @ nn); p = x + d / np.linalg.norm(d) * L / (n - 1)
    G = np.array(G); across = HU[q, 0]; across = (across - across.mean()) / max(1e-6, np.ptp(across)); wd = rng.uniform(.035, .055); T_ = np.gradient(G, axis=0); w = np.cross(T_, np.cross(np.array(w), T_)); w = w / np.linalg.norm(w, axis=1, keepdims=True); k = u * (n - 1); at = lambda A: np.stack([np.interp(k, np.arange(n), A[:, j]) for j in range(3)], 1)
    HV[q] = at(G) + at(w) * (across * wd * (1 - .35 * u))[:, None]
    k = .6 * sm(.12, 1, u); top = HW[q][u < .25].mean(0); top[[ID['ear_L'], ID['ear_R']]] = 0; top /= top.sum(); n = np.zeros((q.sum(), len(JN)))
    if lock: n[:, ID['lock']] = 1
    else: n[:, ID['mane1'] + a] = 1 - (f - a); n[:, ID['mane1'] + a + 1] = f - a
    HW[q] = top * (1 - k)[:, None] + n * k[:, None]

# ---- saddle, blanket, girth, breast strap, bridle: laid on the skin
_, w0 = np.unique(np.round(BV, 5), axis=0, return_inverse=True); w0 = w0.reshape(-1)
def normals(V, T, weld=None):
    w = np.arange(len(V)) if weld is None else weld; n = np.zeros((w.max() + 1, 3)); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(n, w[T[:, k]], f)
    return unit(n)[w]
BN = normals(BV, BT, w0); rng = np.random.default_rng(3); ar = np.linalg.norm(np.cross(BV[BT[:, 1]] - BV[BT[:, 0]], BV[BT[:, 2]] - BV[BT[:, 0]]), axis=1); t = BT[rng.choice(len(BT), 260000, p=ar / ar.sum())]; g = rng.dirichlet((1, 1, 1), len(t))[..., None]; SK = (BV[t] * g).sum(1); SN = unit((BN[t] * g).sum(1)); SW = (BW[t] * g).sum(1); trunk = (SK[:, 1] > .72) & (SW[:, [i for n, i in ID.items() if n[:3] in ('FL_', 'FR_', 'HL_', 'HR_') and 'scap' not in n and 'upper' not in n and 'thigh' not in n]].sum(1) < .3); ST, SA = cKDTree(SK[trunk]), cKDTree(SK)
class Part:
    def __init__(s): s.V, s.T, s.U, s.W, s.N = [], [], [], [], []; s.n = 0
    def add(s, V, T, U, W, N=None):
        V = np.asarray(V, float); T = np.asarray(T, int); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); c = V[T].mean(1); k = (f * SN[SA.query(c)[1]]).sum() / np.linalg.norm(f, axis=1).sum(); k = k if abs(k) > .3 else ((c - V.mean(0)) * f).sum()  # the outer side is the one away from the skin
        if k < 0: T = T[:, ::-1]
        s.V.append(V); s.T.append(T + s.n); s.U.append(np.asarray(U, float)); s.W.append(W); s.N.append(normals(V, T) if N is None else N); s.n += len(V)
    def done(s): return map(np.concatenate, (s.V, s.T, s.U, s.W, s.N))
TK = Part(); SHEET = dict(rug=(0, 0, .5, 1), leather=(.5, 0, .75, .5), wool=(.75, 0, 1, .5), metal=(.5, .5, .75, 1), wood=(.75, .5, 1, 1))
def sheet(k, u, v): a, b, c, d = SHEET[k]; e = .006; return np.stack([a + e + (c - a - 2 * e) * np.clip(u, 0, 1), b + e + (d - b - 2 * e) * np.clip(v, 0, 1)], -1)
def grid(n, m): i = np.arange(n - 1)[:, None] * m + np.arange(m - 1)[None]; a = i.reshape(-1); return np.r_[np.c_[a, a + 1, a + m], np.c_[a + 1, a + m + 1, a + m]]
def fixed(n, bone): w = np.zeros((n, len(JN))); w[:, ID[bone]] = 1; return w
def cling(p, tree, idx, k=24): d, i = tree.query(p, k=k); w = 1 / (d + .004); w /= w.sum(1, keepdims=True); f = lambda A: (A[idx][i] * w[..., None]).sum(1); return f(SK), unit(f(SN)), f(SW)
ti, ai = np.where(trunk)[0], np.arange(len(SK))
def strap(path, w, lift, kind, body=False, closed=False, n=60, thick=.004, tile=6, bone=None):
    """A band along points near the skin."""
    q = np.array(path, float); q = np.r_[q, q[:1]] if closed else q; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; p = np.stack([np.interp(np.linspace(0, l[-1], n), l, q[:, c]) for c in range(3)], 1); p, nn, ww = cling(p, *((ST, ti) if body else (SA, ai)))
    for _ in range(3): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4; nn[1:-1] = unit(nn[:-2] + 2 * nn[1:-1] + nn[2:])
    if closed: p[0] = p[-1] = (p[1] + p[-2]) / 2; nn[0] = nn[-1] = unit(nn[1] + nn[-2]); ww[-1] = ww[0]
    d = unit(np.gradient(p, axis=0)); s = unit(np.cross(nn, d)); rows = [p + nn * (lift - thick) + s * w / 2, p + nn * lift + s * w / 2 * .92, p + nn * lift - s * w / 2 * .92, p + nn * (lift - thick) - s * w / 2]; V = np.stack(rows, 1).reshape(-1, 3); v = np.linspace(0, 1, n)[:, None]; u = np.array([0, .06, .94, 1])[None]; t = np.abs((v * tile) % 2 - 1); T = grid(n, 4)[:, ::-1]; TK.add(V, T, sheet(kind, u + 0 * v, t + 0 * u).reshape(-1, 2), np.repeat(ww if bone is None else fixed(n, bone), 4, 0)); return p, nn
def tube(path, r, kind, bone=None, k=7, W=None, tile=4):
    p = np.array(path, float); r = np.broadcast_to(r, len(p)); d = unit(np.gradient(p, axis=0)); a = np.cross(d, [0, 0, 1.]); a = np.where(np.linalg.norm(a, axis=1, keepdims=True) < .2, np.cross(d, [1., 0, 0]), a); a = unit(a)
    for i in range(1, len(p)): a[i] = unit(a[i - 1] - d[i] * (a[i - 1] @ d[i]))
    b = np.cross(d, a); f = np.linspace(0, 2 * np.pi, k + 1); V = (p[:, None] + (a[:, None] * np.cos(f)[None, :, None] + b[:, None] * np.sin(f)[None, :, None]) * r[:, None, None]).reshape(-1, 3); v = np.linspace(0, 1, len(p))[:, None]; TK.add(V, grid(len(p), k + 1), sheet(kind, np.abs(2 * f / (2 * np.pi) - 1)[None] + 0 * v, np.abs((v * tile) % 2 - 1) + 0 * f[None]).reshape(-1, 2), fixed(len(V), bone) if W is None else np.repeat(W, k + 1, 0))
def radius(z, th):
    """How far the skin is from the middle of the trunk, that way."""
    o = np.stack([0 * z, 0 * z + 1.12, z], -1); d = np.stack([np.sin(th), np.cos(th), 0 * z], -1); r = np.full(z.shape, .25)
    for _ in range(8): p, n, w = cling((o + d * r[..., None]).reshape(-1, 3), ST, ti, 12); r = .5 * r + .5 * ((p.reshape(o.shape) - o) * d).sum(-1)
    return r, o, d
def cloth(z0, z1, a, lift, kind, n=22, m=34, droop=.0):
    z, th = np.meshgrid(np.linspace(z0, z1, n), np.linspace(-a, a, m), indexing='ij'); r, o, d = radius(z, th); V = (o + d * (r + lift)[..., None]).reshape(-1, 3); w = cling(V, ST, ti)[2]; T = grid(n, m); u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij'); TK.add(V, T, sheet(kind, v, u).reshape(-1, 2), w); return V.reshape(n, m, 3), w.reshape(n, m, -1)
rug, rw = cloth(-.30, .40, 1.86, .016, 'rug')
for e in (0, -1):  # a fringe along both lower edges
    p, w = rug[:, e], rw[:, e]; n = 90; k = np.linspace(0, len(p) - 1, n); q = np.stack([np.interp(k, np.arange(len(p)), p[:, c]) for c in range(3)], 1); out = np.sign(q[:, :1]) * [[1, 0, 0]]; W2 = w[np.round(k).astype(int)]; b = .045 + .012 * rng.random((n, 1)); V = np.stack([q + [0, 0, -.003], q + [0, 0, .003], q - [0, 1, 0] * b + out * .006], 1).reshape(-1, 3); T = np.arange(3 * n).reshape(-1, 3); T = np.r_[T, T[:, ::-1]]; TK.add(V, T, sheet('wool', np.tile([.7, .8, .75], n), np.tile([.1, .1, .9], n)), np.repeat(W2, 3, 0), np.repeat(out + 0 * q, 3, 0))
def seat():
    """The saddle: a low wooden tree under leather, high in front and behind, with a flap on each side."""
    n, m = 30, 33; z, s = np.meshgrid(np.linspace(-.215, .325, n), np.linspace(-1, 1, m), indexing='ij'); f = (z + .215) / .54; back = 1 - sm(0, .22, f); fore = sm(.78, 1, f); half = .56 - .10 * back + .0 * f; th = s * (half + .62 * sm(.18, .4, f) * (1 - sm(.80, .97, f))); r, o, d = radius(z, th); r = (r + np.roll(r, 1, 0) * (f > .04) + r * (f <= .04)) / 2; c = np.clip(1 - (th / .46) ** 2, 0, 1); lift = .034 + .018 * c + c ** 1.2 * (.085 * sm(.30, 0, f) ** 1.3 + .10 * sm(.76, .97, f) ** 1.5) - .006 * (np.abs(s) > .97); lift = lift - .012 * sm(.55, 1, np.abs(th)); return o + d * (r + lift)[..., None], f, s
Sg, f, s = seat(); n, m = f.shape; TK.add(Sg.reshape(-1, 3), grid(n, m), sheet('leather', (s + 1) / 2, f).reshape(-1, 2), fixed(n * m, 'spine2'))
for e in ((0, slice(None)), (-1, slice(None)), (slice(None), 0), (slice(None), -1)):  # its thickness
    p = Sg[e]; q = p + (np.array([0, 1.12, 0]) * 1 + p * [0, 0, 1] - p) * .10; V = np.stack([p, q], 1).reshape(-1, 3); T = grid(len(p), 2); u = np.linspace(0, 1, len(p)); T = np.r_[T, T[:, ::-1]]; TK.add(V, T, sheet('leather', np.repeat(u, 2), np.tile([.0, .12], len(p))), fixed(len(V), 'spine2'), np.repeat(unit(p - [0, 1.12, 0] - p * [0, 0, 1]), 2, 0))
top = Sg[-2, m // 2]; tube([top + [0, -.03, -.005], top + [0, .02, .004], top + [0, .045, .008], top + [0, .062, .009], top + [0, .072, .009]], [.022, .017, .024, .022, .004], 'wood', 'spine2', 10)
pad, _ = np.meshgrid(np.linspace(.32, .74, 14), np.linspace(0, 1, 17), indexing='ij')  # a small thick rug on the seat
zz = -.215 + .54 * pad; th = (_ * 2 - 1) * .50; r, o, d = radius(zz, th); c = np.clip(1 - (th / .46) ** 2, 0, 1); V = (o + d * (r + .034 + .018 * c + c ** 1.2 * (.085 * sm(.30, 0, pad) ** 1.3 + .10 * sm(.76, .97, pad) ** 1.5) + .004 + .010 * np.sin(np.pi * np.clip(_, .02, .98)) ** .3)[..., None]); TK.add(V.reshape(-1, 3), grid(14, 17), sheet('rug', _ * .98, .3 + .4 * (pad - .32) / .42).reshape(-1, 2), fixed(14 * 17, 'spine2'))
ring = lambda z, y0, y1, w: [(w * np.sin(a), (y0 + y1) / 2 + (y1 - y0) / 2 * np.cos(a), z) for a in np.linspace(0, 2 * np.pi, 40)[:-1]]
strap([p for p in ring(.27, .78, 1.45, .33) if p[1] < 1.3], .085, .026, 'wool', True, n=54, thick=.008, tile=8)
strap([(sx * a, y, z) for sx, seq in ((1, 1), (-1, -1)) for a, y, z in ([(.24, 1.20, .33), (.28, 1.10, .50), (.26, 1.04, .66), (.18, 1.0, .82), (.06, .98, .88)][::seq])], .042, .014, 'wool', True, n=60, thick=.007, tile=14)
for x in np.linspace(-.17, .17, 7):  # tassels on the breast strap
    p, nn, ww = cling(np.array([[x, 1.0 - .02 * np.cos(x * 9), .86]]), ST, ti); p, nn = p[0], nn[0]; a = p + nn * .018; tube([a, a - [0, .012, 0], a - [0, .022, 0], a + nn * .004 - [0, .07, 0]], [.004, .010, .007, .013], 'wool', W=np.repeat(ww, 4, 0), k=6, tile=1)
strap([(0, 1.62, 1.44), (.10, 1.56, 1.40), (.09, 1.48, 1.30), (0, 1.44, 1.24), (-.09, 1.48, 1.30), (-.10, 1.56, 1.40)], .026, .007, 'leather', closed=True, n=40); 
for g in (1, -1):
    strap([(.085 * g, 1.46, 1.375), (.10 * g, 1.56, 1.31), (.12 * g, 1.66, 1.22), (.11 * g, 1.76, 1.15), (.05 * g, 1.85, 1.13), (0, 1.87, 1.13)], .022, .007, 'leather', n=34)
    c = cling(np.array([[.075 * g, 1.432, 1.40]]), SA, ai)[0][0] + [.012 * g, 0, 0]; a = np.linspace(0, 2 * np.pi, 19); tube(np.stack([0 * a + c[0], c[1] + .032 * np.sin(a), c[2] + .032 * np.cos(a)], 1), .0045, 'metal', 'head', 6); BIT = c
    strap([(.115 * g, 1.755, 1.155), (.10 * g, 1.765, 1.25), (.05 * g, 1.80, 1.30), (0, 1.80, 1.31)], .024, .008, 'wool', n=22)
    strap([(.10 * g, 1.77, 1.14), (.12 * g, 1.64, 1.06), (.08 * g, 1.53, 1.05), (0, 1.50, 1.06)], .014, .008, 'leather', n=24)
STIR = {}
for g, b in ((1, 'stir_L'), (-1, 'stir_R')):
    t = P1[ID[b]]; bot = np.array([.315 * g, .95, .17]); top2 = np.array([.225 * g, 1.31, .15]); p = np.linspace(0, 1, 16)[:, None]; mid = top2 + (bot - top2) * p + np.array([.05 * g, 0, 0]) * np.sin(np.pi * np.minimum(1, p * 1.1)) ** 1; s = .017; V = np.stack([mid + [0, 0, s], mid + [.004 * g, 0, 0], mid - [0, 0, s]], 1).reshape(-1, 3); T = grid(16, 3); T = np.r_[T, T[:, ::-1]]; TK.add(V, T, sheet('leather', np.tile([0, .5, 1.], 16), np.repeat(np.linspace(0, 1, 16), 3)), fixed(48, b), np.tile([g, 0, .0], (48, 1)))
    a = np.linspace(-.15, np.pi + .15, 17); R0 = .062; tube(np.stack([bot[0] + R0 * np.cos(a), bot[1] - .075 + .085 * np.sin(a), 0 * a + .17], 1), .0055, 'metal', b, 7); w = np.stack(np.meshgrid(np.linspace(-1, 1, 5), np.linspace(-1, 1, 5), indexing='ij'), -1).reshape(-1, 2)
    for y, fl in ((.004, 1), (-.004, -1)): TK.add(np.stack([bot[0] + w[:, 0] * .06, bot[1] - .092 + y - .006 * w[:, 0] ** 2 * 0, .17 + w[:, 1] * .028 * np.sqrt(np.clip(1.3 - w[:, 0] ** 2, .3, 1))], 1), grid(5, 5)[:, ::-fl], sheet('metal', (w[:, 0] + 1) / 2, (w[:, 1] + 1) / 2), fixed(25, b))
    STIR[b] = [bot[0], bot[1] - .088, .17]
KV, KT, KU, KW, KN = TK.done(); KW = np.array(KW, float)
for n in ('neck1', 'neck2', 'neck3', 'head'): k = (KV[:, 1] < 1.25) * (KV[:, 2] > .3) * (KV[:, 2] < 1.1) * KW[:, ID[n]]; KW[:, ID[n]] -= k; KW[:, ID['chest']] += k
# faces look outward
def outward(V, T, N): f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); bad = (f * N[T].sum(1)).sum(1) < 0; T = T.copy(); T[bad] = T[bad][:, ::-1]; return T
c = np.array([0, 1.12, 0]) + KV * [0, 0, 1]

# ---- light meshes
def light(V, T, U, W, ratio, name):
    o = bmesh_of(V, T, name); me = o.data; tt = [t for t in T if len(set(t)) == 3]; l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', U[np.array(tt).reshape(-1)].reshape(-1).astype(np.float32)); gs = [o.vertex_groups.new(name=n) for n in ID]
    for j in range(W.shape[1]):
        q = np.where(W[:, j] > .01)[0]
        for i in q: gs[j].add([int(i)], float(W[i, j]), 'REPLACE')
    C.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    if name != 'hair': m = o.modifiers.new('w', 'WELD'); m.merge_threshold = 1e-5; bpy.ops.object.modifier_apply(modifier='w')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = o.data; me.calc_loop_triangles(); L = np.array([t.loops[:] for t in me.loop_triangles]); vi = np.array([x.vertex_index for x in me.loops]); uv = np.array([x.uv[:] for x in me.uv_layers[0].data]); V2 = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices]); W2 = np.zeros((len(V2), len(JN)))
    for v in me.vertices:
        for g in v.groups: W2[v.index, g.group] = g.weight
    k, i, inv = np.unique(np.c_[vi, np.round(uv * 4096)].astype(int), axis=0, return_index=True, return_inverse=True); T2 = inv.reshape(-1)[L]; v = vi[i]; N2 = normals(V2, vi[L]); return V2[v], T2, uv[i], W2[v] / np.maximum(1e-6, W2[v].sum(1, keepdims=True)), N2[v]
# hair is lit as the body under it is, with a little of its own
d, i = skin.query(HV, k=4); hn = unit(BN[i].mean(1)); t5 = HW[:, ID['tail1']:ID['tail5'] + 1].sum(1) > .5; c = np.stack([0 * HV[:, 0], HV[:, 1], np.interp(HV[:, 1], [0, .9, 1.3], [-.92, -.88, -.76])], 1); hn[t5] = unit(unit(HV - c) + [0, .35, 0])[t5]; HN = hn
LODS = {'skin': (BV, BT, BU, BW, BN), 'hair': (HV, HT, HU, HW, HN), 'tack': (KV, KT, KU, KW, KN), 'skin_far': light(BV, BT, BU, BW, .24, 'skin'), 'hair_far': None, 'tack_far': light(KV, KT, KU, KW, .3, 'tack')}
keep = np.unique(isle); h2 = np.isin(isle, keep[rng.random(len(keep)) < .5]) | t5; V, T, U, W2, N2 = light(HV, HT[h2[HT].all(1)], HU, HW, .4, 'hair'); d, i = cKDTree(HV).query(V); LODS['hair_far'] = (V, T, U, W2, HN[i])
a, b, c = light(BV, BT, BU, BW, .10, 'skin'), light(KV, KT, KU, KW, .12, 'tack'), light(HV, HT, HU, HW, .12, 'hair'); n = 0; Q = [[], [], [], [], []]
for q in (a, b, c):
    for k in range(5): Q[k].append(q[k] + (n if k == 1 else 0))
    n += len(q[0])
LODS['shade'] = tuple(map(np.concatenate, Q)); 
# ---- write
blob, parts = b'', {}
def put(a, t): global blob; blob += b'\0' * (-len(blob) % 4); o = len(blob); b = np.ascontiguousarray(a.astype(t)); blob += b.tobytes(); return [o, b.size, str(b.dtype)]
tint = {}
for r in np.unique(isle): tint[r] = .82 + .26 * rng.random()
COL = np.array([tint[r] for r in isle])
for n, (V, T, U, W, N) in LODS.items():
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w /= w.sum(1, keepdims=True); w8 = np.floor(w * 255 + .5).astype(int); w8[:, 0] += 255 - w8.sum(1); parts[n] = dict(position=put(V, np.float32), normal=put(np.c_[N * 32767, 0 * N[:, 0]].round(), np.int16), uv=put(U, np.float32), skinIndex=put(i, np.uint8), skinWeight=put(w8, np.uint8), index=put(T, np.uint16 if len(V) < 65536 else np.uint32)); print(n, len(V), len(T))
    if n.startswith('hair'): c = COL if n == 'hair' else COL[cKDTree(HV).query(V)[1]]; parts[n]['color'] = put(np.c_[np.repeat(c[:, None] / 1.1, 3, 1), 0 * c + 1] * 255, np.uint8)
head = json.dumps(dict(bones=[[j[0], PAR[i], P1[i].round(4).tolist()] for i, j in enumerate(JN)], parts=parts, bit=BIT.round(4).tolist(), stirrup={k: np.round(v, 4).tolist() for k, v in STIR.items()}, seat=Sg[15, 16].round(4).tolist()), separators=(',', ':')).encode(); head += b' ' * (-(4 + len(head)) % 4); open(f'{OUT}/horse_ride.bin', 'wb').write(struct.pack('<I', len(head)) + head + blob); print('bytes', len(head) + len(blob))

# ---- pictures: three coats, hair in grey that takes the colour of each horse, cloth and leather
to8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); srgb = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.0; from scipy.ndimage import gaussian_filter, distance_transform_edt, zoom
A = np.asarray(image(0).convert('RGB')).astype(float) / 255; S = A.shape[0]; lum = A @ [.3, .59, .11]; yy, xx = np.mgrid[0:S, 0:S] / S; eye = (np.hypot(xx - .241, yy - .078) < .05)[..., None]; pale = (yy < .2) & (xx < .36) & (lum > .5)
def clouds(n, seed, soft=1.0): r = np.random.default_rng(seed); z = zoom(np.pad(r.random((n, n)), 1, 'wrap'), S / n, order=3)[:S + S // n, :S + S // n][S // n // 2:, S // n // 2:][:S, :S]; return np.clip((z - .5) * soft + .5, 0, 1)
hairs = gaussian_filter(np.random.default_rng(5).random((S, S)), (2.6, .7)); hairs = (hairs - hairs.mean()) / hairs.std(); body = np.clip((lum - .10) / .20, 0, 1.3)[..., None]
bay = np.clip(A * np.array([1.22, 1.16, 1.12]) + .012, 0, 1); spots = np.clip((gaussian_filter(np.random.default_rng(8).random((S, S)), 9) - .5) * 26 + .5, 0, 1)[..., None]
grey = srgb(0x3a3836) * (1 - np.clip(body, 0, 1)) + (srgb(0xa9a49c) * (1 - .24 * spots * (body > .5)) + .06 * (clouds(9, 2)[..., None] - .5)) * np.clip(body, 0, 1.12); dark = srgb(0x120d0b) * (1 - np.clip(body, 0, 1)) + srgb(0x43291b) * (.8 + .4 * clouds(8, 4)[..., None]) * np.clip(body, 0, 1.2)
for n, c in (('bay', bay), ('grey', grey), ('dark', dark)): c = np.where(eye | pale[..., None], A, c * (1 + .035 * hairs[..., None])); Image.fromarray(to8(c)).save(f'{OUT}/horse_{n}.webp', quality=88, method=6)
def bump(h, k): gy, gx = np.gradient(h); return to8(unit(np.stack([-gx * k, gy * k, np.ones_like(gx)], -1)) * .5 + .5)
Image.fromarray(bump(gaussian_filter(lum, .8) * 14 + hairs * .09, 1)).save(f'{OUT}/horse_n.webp', quality=84, method=6); g = np.asarray(image(1).convert('LA')).astype(float)[..., 1] / 255; ro = np.clip(.74 - .22 * g / max(.05, g.max()), .3, 1); ro[eye[..., 0]] = .12; Image.fromarray(to8(np.stack([0 * ro, ro, 0 * ro], -1))[::2, ::2]).save(f'{OUT}/horse_r.webp', quality=80)
h = np.asarray(image(2).convert('RGBA')).astype(float) / 255; l = h[..., :3] @ [.3, .59, .11]; al = h[..., 3]; i = distance_transform_edt(al < .4, return_distances=False, return_indices=True); l = l[i[0], i[1]]; l = np.clip(.72 + (l - np.median(l[al > .5])) * 6, .25, 1); Image.fromarray(np.dstack([to8(l)] * 3 + [to8(al)])).save(f'{OUT}/horse_h.webp', quality=88, method=6)
S = 512; r = np.random.default_rng(9); T = np.zeros((S, 2 * S, 3)); H = np.zeros((S, 2 * S)); R1 = np.full((S, 2 * S), .95); yy, xx = np.mgrid[0:S, 0:S] / S
def carpet():
    """Deep red ground, rows of eight-sided roses, borders of small stars, all in knots."""
    k = 128; y, x = np.mgrid[0:k, 0:k] / k; red, navy, sand, rust = map(srgb, (0x6d1b1c, 0x1b2034, 0xc9b48c, 0x9c4a27)); c = np.zeros((k, k, 3)) + red; u, v = (x * 6) % 1 - .5, (y * 4.0) % 1 - .5; o = np.maximum(np.maximum(np.abs(u), np.abs(v)), (np.abs(u) + np.abs(v)) * .72); c[o < .40] = navy; c[o < .35] = sand; c[o < .31] = red; c[(o < .20)] = rust; c[(np.abs(u) < .04) & (o < .31)] = navy; c[(np.abs(v) < .05) & (o < .31)] = navy; c[o < .08] = sand; s = np.abs((x * 6 + .5) % 1 - .5) + np.abs((y * 4 + .5) % 1 - .5); c[s < .12] = sand
    e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)); t = np.where(np.minimum(x, 1 - x) < np.minimum(y, 1 - y), y, x); c[e < .115] = navy; q = np.abs((t * 24) % 1 - .5) + np.abs(e - .07) * 22; c[(e < .115) & (q < .42)] = sand; c[(e < .115) & (q < .2)] = red; c[(e > .105) & (e < .118)] = sand; c[e < .025] = red; c *= (.86 + .24 * r.random((k, k)))[..., None]; return c.repeat(4, 0).repeat(4, 1)
ku, kv = np.abs(((xx * 128) % 1) - .5), np.abs(((yy * 128) % 1) - .5); T[:, :S] = carpet() * (1.05 - .35 * (ku + kv))[..., None] * (.9 + .2 * gaussian_filter(r.random((S, S)), 14)[..., None] / .5 * .5); H[:, :S] = 1.2 * (1 - ku - kv)
q = S // 2; n = lambda a, b: (lambda g: (g - g.mean()) / g.std())(gaussian_filter(r.random((q, q)), (a, b))); v = np.linspace(0, 1, q); edge = np.minimum(v, 1 - v)
def tile(x, y, c, h, ro): T[y:y + q, x:x + q] = c; H[y:y + q, x:x + q] = h; R1[y:y + q, x:x + q] = ro
g = n(1.2, 1.2) * .5 + n(5, 5) * .5; c = srgb(0x4a2c1a)[None, None] * (1 + .12 * g + .10 * n(18, 18))[..., None]; st = (np.abs(edge[None] - .06) < .008) & ((np.arange(q)[:, None] // 5) % 2 == 0); c[st] = srgb(0xb79a68); tile(S, 0, c, .25 * g + 1.2 * st, .58 + .06 * g)
w = (np.arange(q)[None] + np.arange(q)[:, None]) // 6 % 2; band = np.abs(v[None] - .5); c = np.where((band < .34)[..., None], srgb(0x7c1f1f), srgb(0x232a45)) * np.ones((q, q, 1)); zig = np.abs(np.abs(((np.arange(q)[:, None] / 32) % 1) - .5) * .6 - band) < .045; c[zig] = srgb(0xcdb887); tile(S + q, 0, c * (.82 + .2 * w + .06 * n(1, 1))[..., None], .5 * w, .96)
g = n(.6, 9); tile(S, q, srgb(0x8d8a84)[None, None] * (1 + .06 * g + .14 * n(12, 12))[..., None], .06 * g, .42 + .07 * n(7, 7)); g = n(14, .9); tile(S + q, q, srgb(0x5b3a20)[None, None] * (1 + .16 * g)[..., None], .2 * g, .55 + 0 * g)
Image.fromarray(to8(T)).save(f'{OUT}/horse_t.webp', quality=90, method=6); Image.fromarray(bump(gaussian_filter(H, .6), .9)).save(f'{OUT}/horse_tn.webp', quality=82, method=6); Image.fromarray(to8(np.stack([0 * R1, R1, 0 * R1], -1))[::2, ::2]).save(f'{OUT}/horse_tr.webp', quality=80)
