"""Gorgak the wolf: python3 tools/props/wolf.py <wolf.glb> <public/assets/animals>
Body: "Fully Rigged IK/FK Wolf" by stephenmmichie, CC BY 4.0 (docs/credits/v3_animals.json). It comes without any colour or fur.
This gives it our joints and size, paints the coat into one picture, grows the fur as thin strips of hair, and writes wolf.bin with its pictures.
python3 tools/props/wolf.py --again <public/assets/animals> grows only the hair anew, from the skin in wolf.bin; the model and bpy are not needed.
Needs `pip install bpy numpy pillow scipy`. All lengths here are the units of the source model, S makes them metres."""
import sys, json, struct, math
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter
AGAIN = sys.argv[1] == '--again'; SRC, OUT = sys.argv[1:3]; S = 0.0039; UP, FWD = 2.4, 15.0; rng = np.random.default_rng(7)

# ---- joints: name, parent, place (x left, y up, z to the nose)
J = [('hips', -1, (0, 178, -62)), ('spine1', 0, (0, 183, -34)), ('spine2', 1, (0, 184, 2)), ('chest', 2, (0, 182, 46)), ('neck1', 3, (0, 180, 92)), ('neck2', 4, (0, 198, 112)), ('head', 5, (0, 218, 130)),
     ('jaw', 6, (0, 197, 139)), ('tongue1', 7, (0, 200, 145)), ('tongue2', 8, (0, 188, 157)), ('muzzle', 6, (0, 213, 153)), ('ear_L', 6, (18, 235, 133)), ('ear_R', 6, (-18, 235, 133)), ('lid_L', 6, (10, 218.4, 151)), ('lid_R', 6, (-10, 218.4, 151)),
     ('tail1', 0, (0, 194, -93)), ('tail2', 15, (0, 194, -124)), ('tail3', 16, (0, 194, -155)), ('tail4', 17, (0, 194, -186)), ('tail5', 18, (0, 194, -210))]
for s, k in (('L', 1), ('R', -1)):
    b = len(J); J += [(f'F{s}_scap', 3, (14 * k, 186, 58)), (f'F{s}_upper', b, (20.7 * k, 141, 84)), (f'F{s}_fore', b + 1, (22 * k, 104, 69)), (f'F{s}_past', b + 2, (19.2 * k, 35.8, 63)), (f'F{s}_paw', b + 3, (21.4 * k, 9.5, 67))]
for s, k in (('L', 1), ('R', -1)):
    b = len(J); J += [(f'H{s}_thigh', 0, (24 * k, 156, -70)), (f'H{s}_shin', b, (25 * k, 107, -60)), (f'H{s}_hock', b + 1, (22 * k, 52.4, -106)), (f'H{s}_paw', b + 2, (25.9 * k, 6, -96))]
ID = {j[0]: i for i, j in enumerate(J)}
MAP = {'COG_Jnt_01': 'hips', 'Spine_1_Jnt_02': 'spine1', 'Spint_2_Jnt_03': 'spine2', 'Spine_3_Jnt_04': 'chest', 'Spine_4_Jnt_05': 'neck1', 'Head_Jnt_06': 'head', 'Lower_Jaw_1_Jnt_015': 'jaw', 'Upper_Jaw_1_Jnt_011': 'muzzle', 'L_Upper_Jaw_Mouth_Jnt_014': 'muzzle', 'R_Upper_Jaw_Mouth_Jnt_013': 'muzzle', 'L_Ear_1_Jnt_09': 'ear_L', 'R_Ear_1_Jnt_07': 'ear_R', 'Tounge_1_Jnt_017': 'tongue1', 'Tounge_2_Jnt_018': 'tongue1', 'Tounge_3_Jnt_019': 'tongue2', 'Tounge_4_Jnt_020': 'tongue2', 'R_Back_Leg_2_IK_Jnt_052': 'HR_shin'}
for i, n in enumerate(('069', '070', '071', '072', '073')): MAP[f'Tail_{i + 1}_Jnt_{n}'] = f'tail{i + 1}'
for s, f, h in (('R', '022 023 024 025', '046 047 048 049'), ('L', '034 035 036 037', '058 059 060 061')):
    for n, k, d in zip(f.split(), ('Leg_1', 'Leg_2', 'Leg_3', 'Paw'), ('upper', 'fore', 'past', 'paw')): MAP[f'{s}_Front_{k}_RK_Jnt_{n}'] = f'F{s}_{d}'
    for n, k, d in zip(h.split(), ('Leg_1', 'Leg_2', 'Leg_3', 'Paw'), ('thigh', 'shin', 'hock', 'paw')): MAP[f'{s}_Back_{k}_RK_Jnt_{n}'] = f'H{s}_{d}'

sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
mix = lambda a, b, t: a + (b - a) * np.asarray(t)[..., None]
srgb = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.0
def noise(p, seed=0):
    """Smooth 3D noise, 0..1, one cell for each unit."""
    T = np.random.default_rng(seed).random((32, 32, 32)); i = np.floor(p).astype(int); f = p - i; f = f * f * (3 - 2 * f); r = 0
    for c in range(8):
        o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1]); q = (i + o) & 31; r = r + T[q[..., 0], q[..., 1], q[..., 2]] * np.prod(np.where(o, f, 1 - f), -1)
    return r

# ---- the source: corners with place, picture place and joints
if not AGAIN:
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
def part(name, fine=0, keep=1.0):
    o = bpy.data.objects[name]; o = o.copy(); o.data = o.data.copy(); bpy.context.scene.collection.objects.link(o); o.parent = None; o.modifiers.clear(); o.animation_data_clear(); bpy.context.view_layer.objects.active = o; o.select_set(True)
    m = o.modifiers.new('w', 'WELD'); m.merge_threshold = 0.004; bpy.ops.object.modifier_apply(modifier='w')
    if fine:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.tris_convert_to_quads(uvs=True); bpy.ops.object.mode_set(mode='OBJECT'); m = o.modifiers.new('s', 'SUBSURF'); m.levels = fine; m.boundary_smooth = 'PRESERVE_CORNERS'; bpy.ops.object.modifier_apply(modifier='s')
    if keep < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = keep; bpy.ops.object.modifier_apply(modifier='d')
    o.select_set(False); me = o.data; me.calc_loop_triangles(); V = np.array([(v.co.x, v.co.z, -v.co.y) for v in me.vertices]); W = np.zeros((len(V), len(J)))
    for v in me.vertices:
        for g in v.groups:
            n = MAP.get(o.vertex_groups[g.group].name)
            if n: W[v.index, ID[n]] += g.weight
    uv = np.array([l.uv[:] for l in me.uv_layers[0].data]); T = np.array([t.vertices[:] for t in me.loop_triangles]); L = np.array([t.loops[:] for t in me.loop_triangles]); return V, W, T, uv[L]
def normals(V, T): n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(n, T[:, k], f) for k in range(3)]; return unit(n)
def weigh(V, W):
    """One neck joint becomes two, the eyelids get their own."""
    n1 = W[:, ID['neck1']].copy(); a = np.array([180, 92]); d = np.array([38, 38]); t = ((V[:, 1:] - a) @ d) / (d @ d); k = sm(0.2, 0.75, t); W[:, ID['neck1']] = n1 * (1 - k); W[:, ID['neck2']] += n1 * k
    j = W[:, ID['jaw']].copy(); k = sm(0.03, 0.6, j) * (V[:, 2] > 140); k = np.maximum(j, k * W.sum(1)); rest = W.sum(1) - j; W *= np.where(rest > 1e-6, (W.sum(1) - k) / np.maximum(1e-6, rest), 1)[:, None]; W[:, ID['jaw']] = k  # the corner of the mouth shuts with the jaw
    for s, q in (('L', 1), ('R', -1)):
        r = np.hypot((V[:, 0] * q - 10) / 1.25, V[:, 1] - 219.6); k = (1 - sm(2.2, 5.5, r)) * sm(217.9, 219.4, V[:, 1]) * (V[:, 0] * q > 0) * (V[:, 2] > 148); k = np.minimum(k, W[:, ID['head']] + W[:, ID['muzzle']]); W *= (1 - k)[:, None]; W[:, ID[f'lid_{s}']] += k
    return W / np.maximum(1e-6, W.sum(1, keepdims=True))

ATLAS = (2048, 1024)  # body left, face right; mouth and eyes lie in the empty part of the face sheet
def sheet(uv, kind):
    u, v = uv[..., 0] % 1.0 if kind != 'body' and kind != 'face' else uv[..., 0], uv[..., 1]
    if kind == 'body': return np.stack([u * 0.5, 1 - v], -1)
    if kind == 'face': return np.stack([0.5 + u * 0.5, 1 - v], -1)
    if kind == 'eye': return np.stack([0.5 + 0.5 * (0.74 + 0.2 * u), 0.08 + 0.2 * v], -1)
    x = {'upper': 0.535, 'lower': 0.535, 'tongue': 0.60}[kind]; y = {'upper': 0.05, 'lower': 0.29, 'tongue': 0.72}[kind]; w, h = {'upper': (0.17, 0.2), 'lower': (0.17, 0.2), 'tongue': (0.09, 0.2)}[kind]; return np.stack([0.5 + 0.5 * (x + w * np.clip(uv[..., 0] % 1.0, 0, 1)), y + h * np.clip(v, 0, 1)], -1)

# ---- where the hair lies and which colour it has
AX = np.array([(-105, 172), (-50, 162), (0, 160), (60, 162), (105, 188), (128, 212)], float)  # the middle of the trunk from behind to the head: z, y
def dorsal(p):
    """-1 belly .. 1 back, along the bent trunk; and how far along, 0..1."""
    q = p[..., [2, 1]]; best = np.full(p.shape[:-1], 1e9); d = np.zeros(p.shape[:-1])
    for a, b in zip(AX[:-1], AX[1:]):
        e = b - a; t = np.clip(((q - a) @ e) / (e @ e), 0, 1); r = q - (a + t[..., None] * e); l = np.hypot(r[..., 0], r[..., 1]); s = np.sign(e[0] * r[..., 1] - e[1] * r[..., 0]); m = l < best; best = np.where(m, l, best); d = np.where(m, s * l, d)
    return d / 42
NOSE = np.array([0, 197, 186.0]); EYE = np.array([10, 218.5, 154.5])
def zones(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; head = sm(120, 146, z + (y - 205) * 0.35); tail = sm(-90, -104, z) * sm(165, 176, y); at = np.maximum(np.maximum(sm(36, 54, z) * (1 - sm(98, 112, z)), sm(-34, -52, z)), 1 - sm(92, 106, y)); leg = (1 - sm(76, 142, y)) * at * (1 - sm(100, 116, y) * (1 - sm(4, 14, x))) * (1 - head) * (1 - tail); return x, y, z, head, tail, leg
def ears(p): return sm(223, 243, p[..., 1]) * sm(9, 14, np.abs(p[..., 0])) * sm(119, 126, p[..., 2])
def flow(p, n):
    x, y, z, head, tail, leg = zones(p); sgn = np.sign(p[..., 0]); f = np.zeros_like(p) + np.array([0, -0.34, -1.0]); f = mix(f, np.stack([0 * x, 0 * x - 1, 0 * x - 0.12], -1), leg); neck = sm(80, 118, z) * (1 - head); f = mix(f, np.stack([0.12 * sgn, 0 * x - 0.75, 0 * x - 0.75], -1), neck * 0.8)
    away = unit(p - NOSE - np.array([0, 4, 6.0])) + np.stack([sgn * 0.25, 0 * x + 0.10, 0 * x], -1); f = mix(f, away, head); ear = ears(p); f = mix(f, np.stack([0.15 * sgn, 0 * x + 1, 0 * x], -1), ear); f = mix(f, np.stack([0 * x, 0 * x - 0.12, 0 * x - 1], -1), tail)
    f = f + 0.35 * (np.stack([noise(p * 0.07, s) for s in (11, 12, 13)], -1) - 0.5); return unit(f - (f * n).sum(-1, keepdims=True) * n)
BLACK, DARK, GREY, WARM, TAN, CREAM, WHITE = map(srgb, (0x1d1b1b, 0x2f2b29, 0x77706a, 0x9a8a74, 0x9c7f58, 0xc4b398, 0xd8cebc))
def coat(p, n):
    """Colour of the lower hair, and how dark the tips are."""
    x, y, z, head, tail, leg = zones(p); d = dorsal(p) + 0.22 * (noise(p * 0.10, 1) - 0.5) + 0.16 * (noise(p * 0.3, 2) - 0.5); c = mix(CREAM, WARM, sm(-0.6, 0.15, d)); c = mix(c, GREY, sm(0.05, 0.8, d) * 0.8); tip = 0.22 * sm(-0.5, 0.1, d) + 0.85 * sm(0.15, 0.8, d)
    c = mix(c, WHITE, sm(60, 100, z) * (1 - sm(-0.8, 0.05, d)) * 0.8); band = np.exp(-(((z - 52 + (y - 180) * 0.25) / 13) ** 2)) * sm(0.0, 0.6, d); c = mix(c, CREAM, band * 0.4); tip = np.clip(tip + 0.45 * np.exp(-(((z - 88 + (y - 190) * 0.2) / 16) ** 2)) * sm(0.05, 0.7, d) - band * 0.25, 0, 1)
    out = sm(-0.1, 0.5, n[..., 0] * np.sign(p[..., 0])); lc = mix(CREAM, TAN, out * sm(10, 80, y) * 0.65); lc = mix(lc, WARM, out * sm(60, 130, y) * 0.6); lc = mix(lc, WHITE, 0.15 * (1 - sm(8, 60, y))); c = mix(c, lc, leg); tip = tip * (1 - leg)
    streak = leg * np.exp(-((x - 21) / 5.0) ** 2) * sm(0.2, 0.7, n[..., 2]) * sm(38, 60, y) * (z > 0); c = mix(c, DARK, streak * 0.3)
    tt = sm(-110, -205, z); top = sm(-0.1, 0.8, n[..., 1]); tc = mix(mix(CREAM, TAN, 0.45), GREY, top * 0.85); tc = mix(tc, DARK, np.exp(-(((z + 128) / 9) ** 2)) * top * 0.8); tc = mix(tc, BLACK, sm(-188, -206, z + 7 * (noise(p * 0.2, 5) - 0.5))); c = mix(c, tc, tail); tip = tip * (1 - tail) + tail * np.clip(0.35 + 0.5 * top + tt * 0.2, 0, 1)
    # face: grey bridge and brow, pale cheeks and chin, pale spots over the eyes, a dark line from the inner corner of the eye
    side = sm(3.5, 9.5, x) * sm(-0.1, 0.5, n[..., 0] * np.sign(p[..., 0])); jn = (noise(p * 0.35, 3) - 0.5); low = 1 - sm(203, 214, y + jn * 2.5 - np.clip(z - 150, -20, 40) * -0.12); f = mix(mix(GREY, TAN, 0.32), GREY, sm(214, 232, y)); f = mix(f, mix(TAN, DARK, 0.2), 0.6 * sm(150, 160, z) * (1 - side)); ft = 0.7 * sm(208, 228, y)
    white = np.clip(low * np.maximum(side, sm(0.2, -0.3, n[..., 1])) + 0.85 * sm(12, 24, x) * (1 - sm(204, 230, y + jn * 3)), 0, 1); f = mix(f, WHITE, white); ft = ft * (1 - white); r = lambda c, a: np.exp(-(((x - c[0]) / a[0]) ** 2 + ((y - c[1]) / a[1]) ** 2 + ((z - c[2]) / a[2]) ** 2))
    f = mix(f, CREAM, 0.75 * r((8.5, 225.5, 150), (3.6, 2.4, 9))); f = mix(f, DARK, 0.65 * r((14.5, 221.5, 149), (5, 2.0, 7))); f = mix(f, CREAM, 0.6 * r((12.5, 213.5, 152), (5, 2.2, 8))); f = mix(f, DARK, 0.5 * r((7.0, 213.5, 157), (1.6, 3.6, 5)))
    f = mix(f, BLACK, 0.95 * np.exp(-((np.linalg.norm((np.stack([x, y, z], -1) - EYE) / np.array([1.35, 1.0, 1.4]), axis=-1) / 2.9) ** 4))); ear = ears(p); inner = sm(0.15, 0.55, n[..., 2]); f = mix(f, mix(mix(TAN, DARK, 0.25), mix(CREAM, WARM, 0.35), inner), ear); f = mix(f, DARK, ear * (1 - inner) * sm(243, 254, y) * 0.8); ft = ft * (1 - ear)
    return mix(c, f, head), tip * (1 - head) + ft * head
def tufts(p, n):
    """Three longer tufts inside each ear, at its inner edge."""
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; return sm(0.1, 0.5, n[..., 2]) * sum(np.exp(-(((x - a) / 2.2) ** 2 + ((y - b) / 3) ** 2)) for a, b in ((13, 237), (15, 243), (17.5, 249)))
def seam(p):
    """1 where hair begins that falls over the line where face and neck are joined, all round the neck."""
    global JOIN
    if JOIN is None:
        _, i = np.unique(np.round(FV, 1), axis=0, return_inverse=True); i = i.reshape(-1); E = np.sort(i[np.concatenate([FT[:, [0, 1]], FT[:, [1, 2]], FT[:, [2, 0]]])], 1); e, n = np.unique(E, axis=0, return_counts=True); on = np.isin(i, e[n == 1]) & (FV[:, 2] < 140); JOIN = cKDTree(FV[on]); print('join', on.sum(), 'points', FV[on].min(0).round(), FV[on].max(0).round())
    return np.exp(-(JOIN.query(p + np.array([0, 0, -4.0]))[0] / 6) ** 2)
JOIN = None
def length(p, n):
    """Length of the hair in units; 0 where nothing grows."""
    x, y, z, head, tail, leg = zones(p); d = dorsal(p); l = 12 + 4 * sm(0.1, 0.8, d) + 7 * sm(5, 42, z) * (1 - sm(56, 104, z)) + 2 * sm(-60, -95, z) + 3 * sm(-0.4, -0.9, d); limb = leg * (1 - sm(96, 136, y)); l = l * (1 - limb) + limb * (7 + 5 * sm(14, 104, y)) * (1 - 0.45 * sm(16, 6, y)); l = l + 5 * leg * sm(0.1, 0.7, -n[..., 2]) * sm(40, 100, y) * np.where(z > 0, 1, 0.6); l = l * (1 - tail) + tail * (17 - 6 * sm(-108, -92, z) - 3 * sm(-200, -228, z))
    cheek = sm(17, 26, x) * (1 - sm(222, 236, y)); f = 1.9 + 4.5 * sm(160, 134, z) + 9 * cheek * sm(160, 142, z) + 6 * sm(140, 128, z); f = f * (1 - 0.3 * np.exp(-((y - 231) / 5) ** 2) * sm(8, 14, x)); ear = ears(p); f = f * (1 - ear) + ear * (2.8 + 3 * sm(0.2, 0.6, n[..., 2]) + 7 * tufts(p, n)) * (1 - 0.75 * sm(240, 253, y)); l = l * (1 - 0.55 * sm(84, 116, z) * sm(204, 230, y)); return l * (1 - head) + f * head

# ---- skin
if not AGAIN:
    FV, FW, FT, FU = part('Object_19', 1); BV, BW, BT, BU = part('Object_20'); PV = {}
def nose(p): x = np.abs(p[..., 0]); return sm(0, 1.6, p[..., 2] - 176.6 - np.maximum(0, 199 - p[..., 1]) * 0.9 + np.maximum(0, x - 4.5) * -1.2 + 0.5 * (noise(p * 0.8, 9) - 0.5))
def islands(T, U):
    """Numbers the pieces of the picture sheet."""
    k = {}; par = []
    def f(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    ids = np.zeros(U.shape[:2], int)
    for t in range(len(T)):
        for c in range(3):
            q = (round(U[t, c, 0], 4), round(U[t, c, 1], 4))
            if q not in k: k[q] = len(par); par.append(len(par))
            ids[t, c] = k[q]
        a, b, c = (f(i) for i in ids[t]); par[b] = a; par[f(c)] = a
    return np.array([f(i) for i in ids[:, 0]])
def smooth(V, T, n):
    A = [set() for _ in V]
    for a, b, c in T: A[a] |= {b, c}; A[b] |= {a, c}; A[c] |= {a, b}
    I = np.concatenate([np.full(len(s), i) for i, s in enumerate(A)]); K = np.concatenate([np.array(list(s), int) for s in A if s]); m = np.bincount(I, minlength=len(V))[:, None]; Q = V.copy()
    for _ in range(n): q = np.zeros_like(Q); np.add.at(q, I, Q[K]); Q = q / np.maximum(1, m)
    return Q
if not AGAIN:
    FW, BW = weigh(FV, FW), weigh(BV, BW); FN, BN = normals(FV, FT), normals(BV, BT); t = cKDTree(BV); d, i = t.query(FV); m = d < 0.35; a = unit(FN[m] + BN[i[m]]); FN[m] = a; BN[i[m]] = a; FW[m] = BW[i[m]]
    def rim(T): e, n = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0, return_counts=True); return e[n == 1]
    E = rim(BT); a, d = BV[E[:, 0]], BV[E[:, 1]] - BV[E[:, 0]]
    for i in np.unique(rim(FT)):  # the finer edge of the face is laid on the edge of the neck, or the sky shows through behind the ears
        t = np.clip(((FV[i] - a) * d).sum(1) / np.maximum(1e-9, (d * d).sum(1)), 0, 1); r = np.linalg.norm(a + t[:, None] * d - FV[i], axis=1); k = r.argmin(); q = t[k]
        if r[k] < 3: FV[i] = a[k] + q * d[k]; FN[i] = unit(BN[E[k, 0]] * (1 - q) + BN[E[k, 1]] * q); FW[i] = BW[E[k, 0]] * (1 - q) + BW[E[k, 1]] * q
    def area(a, b): return np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])
    e, g = BV[BT[:, 1:]] - BV[BT[:, :1]], BU[:, 1:] - BU[:, :1]; k = area(g[:, 0], g[:, 1]) / np.maximum(1e-9, np.linalg.norm(np.cross(e[:, 0], e[:, 1]), axis=1)); bad = np.where((k < 0.12 * np.median(k)) & (np.linalg.norm(e, axis=2).max(1) > 6))[0]; print('without a place in the picture', len(bad), BV[BT[bad]].mean(1).round().tolist())
    for t in bad:  # a few corners of the source share one point of the picture: they take the places their neighbours use
        c = [[BU[q, m] for q, m in zip(*np.where(BT == v)) if q not in bad] for v in BT[t]]
        if all(c): BU[t] = min(((a, b, d) for a in c[0] for b in c[1] for d in c[2]), key=lambda z: np.ptp(np.array(z), 0).sum())
else:
    # skin and joints as they lie in wolf.bin; only the hair is grown again
    BIN = open(f'{OUT}/wolf.bin', 'rb').read(); n = struct.unpack('<I', BIN[:4])[0]; OLD = json.loads(BIN[4:4 + n]); PARTS = {k: {a: np.frombuffer(BIN, t, c, 4 + n + o) for a, (o, c, t) in q.items()} for k, q in OLD['parts'].items()}
    a = PARTS['skin']; V = a['position'].reshape(-1, 3) / S - np.array([0, UP, FWD]); N = unit(a['normal'].reshape(-1, 4)[:, :3] / 32767.0); U = a['uv'].reshape(-1, 2).astype(float); T = a['index'].reshape(-1, 3).astype(int); Wt = np.zeros((len(V), len(J)))
    for k in range(4): np.add.at(Wt, (np.arange(len(V)), a['skinIndex'].reshape(-1, 4)[:, k]), a['skinWeight'].reshape(-1, 4)[:, k] / 255.0)
    ends = np.where(np.maximum.accumulate(T.max(1))[:-1] < np.minimum.accumulate(T.min(1)[::-1])[::-1][1:])[0] + 1; nb, nf = ends[:2]; print('triangles: body', nb, 'face', nf - nb, 'mouth and eyes', len(T) - nf)  # the parts lie one after the other and share no corner
    BV = FV = V; BN = FN = N; BW = FW = Wt; BT, FT = T[:nb], T[nb:nf]; FU = (U[FT] - np.array([0.5, 0])) * np.array([2, 1])
fi = islands(FT, FU); inside = np.zeros(len(FT), bool)
for r in np.unique(fi):
    q = fi == r; c = FV[FT[q]].reshape(-1, 3); inside[q] = c[:, 1].max() < 210 and FU[q][..., 0].max() < 0.36
W, H = ATLAS; img = np.zeros((H, W, 3)); hgt = np.full((H, W), 0.5); rough = np.full((H, W), 0.86); got = np.zeros((H, W), bool)
def raster(U, *A):
    """Fills the picture with what the corners carry: pixels, then each carried thing at every pixel."""
    P = U * np.array([W, H]) - 0.5; xs, ys, R = [], [], [[] for _ in A]
    for t in range(len(P)):
        a, b, c = P[t]; lo = np.maximum(0, np.floor(P[t].min(0) - 0.6)).astype(int); hi = np.minimum([W - 1, H - 1], np.ceil(P[t].max(0) + 0.6)).astype(int); D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-9 or (hi < lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; m = (v >= -0.02) & (w >= -0.02) & (v + w <= 1.02); v, w = v[m], w[m]; xs.append(X[m]); ys.append(Y[m])
        for r, q in zip(R, A): r.append(q[t, 0] * (1 - v - w)[:, None] + q[t, 1] * v[:, None] + q[t, 2] * w[:, None])
    return np.concatenate(xs), np.concatenate(ys), *[np.concatenate(r) for r in R]
def strokes(p, f, cell, reach, seed):
    r = 0; K = np.linspace(-1, 1, 11)
    for k in K: r = r + noise((p + f * k * reach) / cell, seed) * (1 - abs(k) * 0.6)
    r = r / sum(1 - abs(k) * 0.6 for k in K); return np.clip((r - 0.5) * 3.4 + 0.5, 0, 1)
def fur_skin(V, N, T, U, kind, sel=None):
    sel = np.ones(len(T), bool) if sel is None else sel; half = (V[T][..., 0].mean(1) >= -1e-6) & sel; x, y, p, n = raster(sheet(U[half], kind), V[T[half]], N[T[half]]); n = unit(n); f = flow(p, n); c, tip = coat(p, n); fine = kind == 'face'; h = 0.62 * strokes(p, f, 0.45 if fine else 0.6, 1.8 if fine else 3, 21) + 0.38 * strokes(p, f, 0.8 if fine else 1.2, 2.6 if fine else 5, 22); dark = tip * (0.35 + 0.5 * strokes(p, f, 0.6 if fine else 1.0, 2.2 if fine else 5, 23)); c = mix(c, DARK, dark * 0.75); c = c * (0.75 + 0.24 * h)[:, None]
    r = np.full(len(p), 0.86)
    if fine:
        k = nose(p); c = mix(c, srgb(0x1a1819) * (0.8 + 0.5 * noise(p * 1.6, 31))[:, None], k); h = h * (1 - k) + k * (0.35 + 0.5 * noise(p * 1.5, 32)); r = r - 0.42 * k
        lip = lips(p); c = mix(c, srgb(0x231e1f), lip); r = r - 0.35 * lip; e = np.linalg.norm((np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1) - EYE) / np.array([1.3, 1.0, 1.6]), axis=-1); r = r - 0.35 * (1 - sm(2.4, 3.4, e))
    else: c = mix(c, c * 0.9, sm(4.5, 12, length(p, n))); pad = sm(0.55, 0.8, -n[:, 1]) * (1 - sm(4, 8, p[:, 1])); c = mix(c, srgb(0x2b2624), pad); claw = (1 - sm(2.0, 3.5, np.minimum(np.abs(p[:, 2] - 88), 9))) * 0; r = r - 0.1 * claw
    img[y, x] = c; hgt[y, x] = h; rough[y, x] = r; got[y, x] = True
INNER = cKDTree(FV[FT[inside]].reshape(-1, 3))
def lips(p): d, _ = INNER.query(p); return (1 - sm(0.4, 1.0, d + 0.5 * (noise(p * 0.9, 8) - 0.5)))
if not AGAIN:
    g = BU[:, 1:] - BU[:, :1]; k = area(g[:, 0], g[:, 1]) / np.maximum(1e-9, np.linalg.norm(np.cross(e[:, 0], e[:, 1]), axis=1)); fur_skin(BV, BN, BT, BU, 'body', k < 4 * np.median(k))  # a few tiny corners behind the ears are spread over the shoulder's place
    fur_skin(FV, FN, FT, FU, 'face', ~inside)
    x, y, p = raster(sheet(FU[inside], 'face'), FV[FT[inside]]); img[y, x] = mix(srgb(0x6d3a3a), srgb(0x3a2224), noise(p * 0.5, 6)); hgt[y, x] = noise(p * 1.2, 7); rough[y, x] = 0.38; got[y, x] = True
    MOUTH = []
    for name, kind in (('Object_11', 'upper'), ('Object_7', 'lower'), ('Object_17', 'tongue')):
        V, Wt, T, U = part(name); N = normals(V, T); Wt = weigh(V, Wt); MOUTH.append((V, Wt, T, U, N, kind)); q = smooth(V, T, 10); out = ((V - q) * N).sum(1); tooth = sm(0.9, 1.7, np.linalg.norm(V - q, axis=1)) * (kind != 'tongue'); x, y, p, k = raster(sheet(U, kind), V[T], tooth[T][..., None]); k = sm(0.3, 0.6, k[:, 0]); gum = mix(srgb(0x8c4a48), srgb(0x3f2526), sm(0.45, 0.7, noise(p * 0.35, 4))) if kind != 'tongue' else mix(srgb(0xb0605f), srgb(0x9c4f52), noise(p * 1.4, 4)); c = mix(gum, mix(srgb(0xe2d6bc), srgb(0xb79f78), noise(p * 0.4, 14) * 0.5), k); img[y, x] = c; hgt[y, x] = 0.5 + 0.25 * (noise(p * 2.2, 15) - 0.5) * (1 - k); rough[y, x] = 0.34 - 0.08 * k; got[y, x] = True
    EV, EW, ET, EU = [], [], [], []; n0 = 0
    for name in ('Object_13', 'Object_15'):
        V, Wt, T, U = part(name); sgn = np.sign(V[:, 0].mean()); c = V.mean(0); u = np.stack([(V[:, 0] - c[0]) / 5.6 + 0.5, (V[:, 1] - c[1]) / 5.6 + 0.5], -1); EV.append(V); w = np.zeros_like(Wt); w[:, ID['head']] = 1; EW.append(w); ET.append(T + n0); EU.append(u[T]); n0 += len(V)
    EV, EW, ET, EU = map(np.concatenate, (EV, EW, ET, EU)); EN = unit(np.array([0, 0, 1.0]) + 0.16 * (EV - np.where(EV[:, :1] > 0, 1, -1) * np.array([10.2, 0, 0]) - np.array([0, 218.3, 154])) * np.array([1, 1, 0]) + np.sign(EV[:, :1]) * np.array([0.35, 0, 0]))
    yy, xx = np.mgrid[0:H, 0:W]; uu, vv = (((xx + 0.5) / W - 0.5) * 2 - 0.74) / 0.2, ((yy + 0.5) / H - 0.08) / 0.2; q = (np.abs(uu - 0.5) < 0.6) & (np.abs(vv - 0.5) < 0.6); r = np.hypot(uu - 0.5, vv - 0.5) * 5.6; a = np.arctan2(vv - 0.5, uu - 0.5)
    ray = noise(np.stack([a * 9, r * 0.8, 0 * r], -1), 41); iris = mix(mix(srgb(0xb98834), srgb(0x7a4e1c), ray), srgb(0x3b2310), sm(1.7, 2.15, r)); iris = mix(iris, srgb(0xd9b45e), 0.45 * np.exp(-((r - 1.0) / 0.3) ** 2)); eye = mix(iris, srgb(0x050404), 1 - sm(0.62, 0.78, r)); eye = mix(eye, srgb(0x2a1a14), sm(2.05, 2.3, r)); img[q] = eye[q]; hgt[q] = 0.5; rough[q] = 0.08; got |= q
    # colours run on past the edges of the pieces, so that no seam shows when the picture is seen small
    i = distance_transform_edt(~got, return_distances=False, return_indices=True); img, hgt, rough = img[i[0], i[1]], hgt[i[0], i[1]], rough[i[0], i[1]]
    gy, gx = np.gradient(gaussian_filter(hgt, 0.6)); nm = unit(np.stack([-gx * 1.5, gy * 1.5, np.ones_like(gx)], -1))
to8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
if not AGAIN:
    Image.fromarray(to8(img)).save(f'{OUT}/wolf_a.webp', quality=90, method=6); Image.fromarray(to8(nm * 0.5 + 0.5)).save(f'{OUT}/wolf_n.webp', quality=88, method=6); Image.fromarray(to8(np.stack([np.zeros_like(rough), rough, np.zeros_like(rough)], -1))[::2, ::2]).save(f'{OUT}/wolf_r.webp', quality=80)

# ---- hair: a picture with eight locks, root at the bottom, and strips that carry them
def locks(N=8, w=128, h=256):
    a = np.zeros((h, w * N)); l = np.zeros((h, w * N)); yy = np.arange(h)
    for k in range(N):
        n = [44, 36, 50, 32, 40, 34, 28, 46][k]; ticked = k < 4  # the first four have dark guard hairs among the pale ones
        for s in range(n):
            x0 = w * (0.5 + 0.44 * (rng.random() + rng.random() - 1)); start = h * 0.22 * rng.random() ** 2 * abs(x0 / w - 0.5) * 2.2; tip = h * (0.5 + 0.49 * rng.random()) if s else h * 0.99; bend = (rng.random() - 0.5) * 26; gather = 0.1 + 0.4 * rng.random(); t = yy / tip; x = x0 + (w / 2 - x0) * gather * t ** 1.6 + bend * t * t; r = 1.5 * np.clip(1 - t, 0, 1) ** 0.6 + 0.35; br = 0.8 + 0.2 * rng.random(); g = ticked and rng.random() < 0.34; shade = br * (1 - (0.55 * sm(0.35, 0.8, t) if g else 0 * t))
            for dx in range(-5, 6):
                X = np.round(x).astype(int) + dx; e = np.clip(r - np.abs(X - x) + 0.5, 0, 1) * sm(-0.02, 0.36, yy / h) * (1 - 0.45 * t) * (t < 1) * (yy >= start) * (X >= 2) * (X < w - 2); X = np.clip(X, 0, w - 1) + k * w; m = e > a[yy, X] * 1.0; l[yy[m], X[m]] = shade[m]; a[yy, X] = np.maximum(a[yy, X], e)
    l = np.where(a > 0, l, 0); i = distance_transform_edt(a <= 0, return_distances=False, return_indices=True); l = l[i[0], i[1]]; return np.dstack([to8(l)] * 3 + [to8(a)])[::-1]
if not AGAIN: Image.fromarray(locks()).save(f'{OUT}/wolf_f.webp', lossless=True)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((np.maximum(c, 0) + 0.055) / 1.055) ** 2.4)
def thin(p, n):
    """Fewer strips where nobody looks, the belly and the inside of the legs; more down the legs and where face and neck are joined."""
    leg = zones(p)[5]; return (1 + 4 * seam(p)) * (1 + 0.6 * leg) * (1 - 0.5 * (1 - leg) * sm(-0.55, -0.9, dorsal(p)) * (p[:, 2] < 70)) * (1 - 0.5 * leg * sm(0.1, 0.5, -n[:, 0] * np.sign(p[:, 0])))
def grow(count, wide, seed, fine=True):
    """Strips of hair over the skin, thickest where the hair is long. Each keeps the joints of its root."""
    R = np.random.default_rng(seed); V = np.concatenate([BV, FV]); N = np.concatenate([BN, FN]); Wt = np.concatenate([BW, FW]); T = np.concatenate([BT, FT[~inside] + len(BV)]); A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) / 2; c = V[T].mean(1); L = length(c, unit(N[T].mean(1))); bare = nose(c) + lips(c); eye = np.linalg.norm((np.stack([np.abs(c[:, 0]), c[:, 1], c[:, 2]], -1) - EYE) / np.array([1.3, 1.0, 1.6]), axis=-1) < 3.6; ok = (bare < 0.4) & ~eye & ~((c[:, 1] < 5) | ((c[:, 1] < 9) & (N[T].mean(1)[:, 1] < -0.3))); w = A * ok / (np.maximum(2, L) * (0.22 * L + 0.9)) * (0.3 + 0.7 * sm(3, 12, L)) * (sm(1.8, 2.8, L) if fine else sm(2.8, 6, L)) * thin(c, unit(N[T].mean(1)))
    t = R.choice(len(T), count, p=w / w.sum()); a, b = R.random(count), R.random(count); s = a + b > 1; a[s], b[s] = 1 - a[s], 1 - b[s]; g = np.stack([1 - a - b, a, b], -1); p = (V[T[t]] * g[..., None]).sum(1); n = unit((N[T[t]] * g[..., None]).sum(1)); wt = (Wt[T[t]] * g[..., None]).sum(1); l = length(p, n) * (0.75 + 0.5 * R.random(count)); f = unit(flow(p, n) + 0.3 * (R.random((count, 3)) - 0.5)); f = unit(f - (f * n).sum(-1, keepdims=True) * n); side = np.cross(f, n); roll = (R.random(count) - 0.5) * 0.5; side = unit(side * np.cos(roll)[:, None] + n * np.sin(roll)[:, None]); lift = (0.12 + 0.2 * R.random(count)) * (1 - 0.35 * sm(9, 2.5, l)) * (1 + 1.1 * zones(p)[5] * sm(5, 20, p[:, 1]) + 1.3 * np.exp(-((p[:, 2] - 66) / 20) ** 2) * sm(0.2, 0.8, dorsal(p))); wd = wide * (0.22 * l + 0.9) * (0.8 + 0.4 * R.random(count)) * 0.5
    col, tip = coat(p, n); clump = strokes(p, f, 5.0, 12, 23); k = np.clip(tip * (0.7 + 0.5 * clump), 0, 1); light = (0.98 + 0.04 * R.random(count) + 0.14 * (noise(p * 0.12, 51) - 0.5))[:, None]; long = sm(2.5, 9, l)[:, None]; rows = []; q = p - n * 0.3
    for r, (u, up, dk, br) in enumerate(((0, 0, 0.45, 0.95), (0.5, 1, 0.6, 1.0), (1, 1.15, 0.85, 1.03))):
        if r: q = q + unit(f * np.cos(lift * (1.1 - 0.75 * u))[:, None] + n * np.sin(lift * (1.1 - 0.75 * u))[:, None] + np.array([0, -0.22 * u, 0])) * (l * 0.5)[:, None]
        c = mix(col, DARK, k * dk) * (1 + (br - 1) * long) * light; c = lin(np.clip(c, 0, 1)); ww = wd * (1.0 if r < 2 else 0.8); rows += [(q - side * ww[:, None], c), (q + side * ww[:, None], c)]
    lock = np.where(R.random(count) < sm(0.08, 0.35, tip), R.integers(0, 4, count), R.integers(4, 8, count)); P = np.stack([r[0] for r in rows], 1); C = np.stack([r[1] for r in rows], 1); nn = unit(n + 0.07 * (R.random((count, 3)) - 0.5)); leg = zones(p)[5]; o = np.argsort((p[:, 2] + 0.34 * p[:, 1]) * (1 - leg) + (p[:, 1] - 200) * leg)  # hair that lies on other hair is drawn after it, so its soft edges mix with what is below
    return P[o], nn[o], lock[o], C[o, ::2], wt[o]

# ---- file
blob = bytearray(); head = {'bones': [[n, p, [round(v, 5) for v in ((q[0]) * S, (q[1] + UP) * S, (q[2] + FWD) * S)]] for n, p, q in J], 'parts': {}, 'hair': {}}
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, a.size, a.dtype.name]
def four(Wt):
    i = np.argsort(-Wt, 1)[:, :4]; w = np.take_along_axis(Wt, i, 1); w = w / np.maximum(1e-6, w.sum(1, keepdims=True)); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); i = np.where(q > 0, i, 0); return i.astype(np.uint8), q.astype(np.uint8)
def strips(name, P, n, lock, C, Wt):
    """60 bytes for each strip: six corners, direction, which lock, joints, weights, three colours; the game makes the corners from them."""
    i, w = four(Wt); a = np.zeros(len(P), [('p', '<i2', 18), ('n', 'i1', 3), ('lock', 'u1'), ('i', 'u1', 4), ('w', 'u1', 4), ('c', 'u1', 9), ('_', 'u1', 3)]); a['p'] = np.round((P + np.array([0, UP, FWD])) * S * 16000).reshape(-1, 18); a['n'] = np.round(n * 127); a['lock'] = lock; a['i'] = i; a['w'] = w; a['c'] = to8(C).reshape(-1, 9); head['hair'][name] = [put(a)[0], len(P)]; print(name, len(P) * 4, 'triangles')
def write(name, P, N, U, Wt, T):
    i, w = four(Wt); P = (P + np.array([0, UP, FWD])) * S; N16 = np.zeros((len(P), 4), np.int16); N16[:, :3] = np.round(N * 32767); d = {'position': put(P.astype(np.float32)), 'normal': put(N16), 'uv': put(U.astype(np.float32)), 'skinIndex': put(i), 'skinWeight': put(w), 'index': put(T.astype(np.uint32 if len(P) > 65535 else np.uint16).reshape(-1))}
    head['parts'][name] = d; print(name, len(P), 'points', len(T), 'triangles')
def flat(items):
    """Corners that share place and picture become one."""
    Ps, Ns, Us, Ws, Ts = [], [], [], [], []; o = 0
    for V, N, Wt, T, uv in items:
        k = np.concatenate([T.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 16384)], 1).astype(np.int64); _, f, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); v = T.reshape(-1)[f]; Ps.append(V[v]); Ns.append(N[v]); Us.append(uv.reshape(-1, 2)[f]); Ws.append(Wt[v]); Ts.append(inv.reshape(-1, 3) + o); o += len(f)
    return [np.concatenate(q) for q in (Ps, Ns, Us, Ws, Ts)]
if AGAIN:
    for k, q in OLD['parts'].items(): head['parts'][k] = {a: put(PARTS[k][a]) for a in q}
else:
    MO = [(V, N, Wt, T, sheet(U, k)) for V, Wt, T, U, N, k in MOUTH]; EY = (EV, EN, EW, ET, sheet(EU, 'eye'))
    write('skin', *flat([(BV, BN, BW, BT, sheet(BU, 'body')), (FV, FN, FW, FT, sheet(FU, 'face')), *MO, EY]))
strips('fur', *grow(int(sys.argv[3]) if len(sys.argv) > 3 else 13000, 1.0, 1))
strips('fur_far', *grow(2200, 2.1, 2, False))
if not AGAIN:
    low = [(lambda V, Wt, T, U: (lambda n: (V - n * mix(np.clip(0.22 * length(V, n) - 1.6, -1.2, 3)[:, None], np.full((len(V), 1), 0.0 if k == 'body' else -1.0), sm(96, 104, V[:, 2]) if k == 'body' else np.ones(len(V))) + 1.0 * (k == 'body') * n * sm(110, 118, V[:, 2])[:, None], n, weigh(V, Wt), T, sheet(U, k)))(normals(V, T)))(*part(o, 0, r)) for o, k, r in (('Object_20', 'body', 0.3), ('Object_19', 'face', 0.3))]; write('shade', *flat(low))
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(f'{OUT}/wolf.bin', 'wb').write(struct.pack('<I', len(h)) + h + bytes(blob)); print('wolf.bin', (len(blob) + len(h)) // 1024, 'KB')
