"""Makes the light Jan of the game out of the heavy pieces of build.py: thin, bake, write.

  python3 tools/characters/jan/export.py <work> <out> --tex <pictures> --libs <xatlas, embreex>

Several folders of pictures, with commas between: the first one that has a picture counts.
<work> holds body.npz and face3.npz, <out> has dress.pkl and gets raw/jan.glb and raw/jan_lod1.glb. glb.mjs packs these for public/assets.
Triangles: BUDGET. Colours: LOOK in look_page.ts, so the page and the game show the same cloth."""
import argparse, io, json, multiprocessing, os, pickle, re, struct, sys, time

a = argparse.ArgumentParser()
a.add_argument('work'); a.add_argument('out'); a.add_argument('--tex', required=True); a.add_argument('--libs', default='')
a.add_argument('--look', default=''); a.add_argument('--hero', default='public/assets/characters/hero.glb'); a.add_argument('--detail', type=float, default=1.0); a.add_argument('--only', default='', help='head: a new head, beard and hair on the jan.glb that is there, his clothes stay as they are; hair: only beard and hair')
a.add_argument('--rig', default='/tmp/w/mpfbx/data/rigs/standard/weights.default.json')
a.add_argument('--stand', default='/mnt/project-files/sangar/part1/sewing/scratch/pose_stand.npz'); a.add_argument('--aim', default='/mnt/project-files/sangar/part1/sewing/scratch/pose_aim.npz')
a.add_argument('--hard', default='/mnt/project-files/characters/base/hard_poses/hard_poses.npz')
a = a.parse_args()
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path += [a.libs] if a.libs else []
import bpy
import cv2
import numpy as np
import xatlas
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

import head as heads, lidmove, poses, skin, wear

START = time.time()
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
gl = lambda p: np.c_[p[:, 0], p[:, 2], -p[:, 1]]
TALLER, NAMES, JOINT = .07, [], {}
CLOTH, SKIN, HARD, EYE, ROLL, MASK, TEETH = 0, 1, 2, 4, 5, 6, 7  # the same numbers as in src/actors/look/shade.ts and jan.ts
"""Key: triangles near, picture it is baked into, how much finer than the rest there, kind of surface, triangles far away."""
BUDGET = {
    'wool': (12000, 'cloth', 1, CLOTH, 1500), 'leather': (700, 'cloth', 1, HARD, 100), 'horn': (500, 'cloth', 1.4, HARD, 0), 'trousers': (9000, 'cloth', 1, CLOTH, 1100), 'shirt': (1300, 'cloth', .8, CLOTH, 80),
    'scarf': (2700, 'cloth', 1.3, CLOTH, 300), 'scarfroll': (1300, 'cloth', 1.3, ROLL, 120), 'scarfup': (1900, 'cloth', 1.2, MASK, 160), 'fringe': (700, 'cloth', 1.4, CLOTH, 0), 'hand': (4400, 'cloth', 3, SKIN, 300), 'eye': (3000, 'head', 1, EYE, 0), 'teeth': (1500, 'cloth', 4.5, TEETH, 0), 'lowteeth': (800, 'cloth', 4.5, TEETH, 0),
    'bootleather': (3400, 'gear', 1.35, HARD, 420), 'dark': (500, 'gear', .8, HARD, 0), 'rubber': (1300, 'gear', .8, HARD, 200), 'brass': (700, 'gear', 1, HARD, 0), 'lace': (1500, 'gear', 1, HARD, 0),
    'canvas': (6000, 'gear', 1, CLOTH, 1700), 'webbing': (900, 'gear', .8, CLOTH, 120), 'strap': (700, 'gear', .8, CLOTH, 140), 'plastic': (450, 'gear', .8, HARD, 0), 'steel': (360, 'gear', 1, HARD, 60),
    'skin': (0, 'head', 1, SKIN, 900), 'cap': (0, '', 1, HARD, 500),
}
INSIDE = 'eye teeth lowteeth'.split()  # what lids and lips cover while he stands still: kept, and without the shade of now
PACK = 'canvas webbing strap plastic steel'.split()  # what comes off with his backpack
"""The piece of clothing a key belongs to, for other colours in the shop: jacket, trousers, shirt, scarf, backpack. The same numbers as in jan.ts."""
WORN = dict(wool=1, trousers=2, shirt=3, scarf=4, scarfroll=4, scarfup=4, fringe=4, **{k: 5 for k in PACK})
SIZE = dict(head=2048, cloth=2048, gear=2048, far=1024)
"""Joints of the game and the parts of the face of MakeHuman that move with them (weights.default.json, CC0)."""
FACE = {'MJaw': 'jaw', 'MBottomLip': 'oris01', 'MUpperLip': 'oris05', 'MMouth': ''}
for s in 'LR': FACE |= {f'{s}MouthBottom': f'oris07.{s}', f'{s}Upperlip': f'oris03.{s}', f'{s}MouthCorner': f'levator05.{s}', f'{s}Caninus': f'levator06.{s}', f'{s}Cheek': f'risorius03.{s}', f'{s}EyeBlinkTop': f'orbicularis03.{s}', f'{s}EyeBlinkBottom': f'orbicularis04.{s}'}


def said(*t): print(f'{time.time() - START:5.0f} s', *t, flush=True)


def found(name): return next((p for p in (f'{d}/{name}' for d in a.tex.split(',')) if os.path.exists(p)), None)


def looks():
    text = re.search(r'const LOOK[^=]*= \{(.*?)\n\};', open(a.look or f'{HERE}/look_page.ts').read(), re.S).group(1)
    text = re.sub(r'0x([0-9a-fA-F]+)', lambda m: str(int(m.group(1), 16)), re.sub(r"'", '"', text))
    L = json.loads('{' + re.sub(r'(\w+):', r'"\1":', text).strip().rstrip(',') + '}')
    L['scarfroll'] = dict(L['scarf'])
    for k, s in L.items():  # a picture that nobody has made yet: the plain colour, for skin the one of the hands so far
        for p in ('map', 'nor', 'rmap'):
            if p in s and not found(s[p] if '.' in s[p] else s[p] + '.jpg'):
                print('no picture', k, s.pop(p)); L[k] |= dict(c=0xc39076) if (k, p) == ('hand', 'map') else {}
    return L


def linear(c): c = np.asarray(c, float); return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


# ---- the heavy pieces ----

class Mesh:
    """Triangles with everything the baker asks for. uv and colour belong to corners and points."""
    def __init__(self, P, F, N=None, uv=None, W=None, col=None): self.P, self.F, self.uv, self.W, self.col = P, np.asarray(F, np.int64), uv, W, col; self.N = normals(P, self.F) if N is None else N
    def keep(self, on):
        F = self.F[on]; u, i = np.unique(F, return_inverse=True); pick = lambda x: None if x is None else x[u]
        return Mesh(self.P[u], i.reshape(-1, 3), self.N[u], None if self.uv is None else self.uv[on], pick(self.W), pick(self.col))


def normals(P, F):
    A = P[F]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); out = np.zeros_like(P)
    for k in range(3):
        e, f = unit(A[:, (k + 1) % 3] - A[:, k]), unit(A[:, (k + 2) % 3] - A[:, k]); np.add.at(out, F[:, k], unit(n) * np.arccos(np.clip((e * f).sum(1), -1, 1))[:, None])
    return unit(out)


def join(L):
    n = np.cumsum([0] + [len(m.P) for m in L]); col = [np.ones((len(m.P), 3)) if m.col is None else m.col for m in L]
    return Mesh(np.concatenate([m.P for m in L]), np.concatenate([m.F + k for m, k in zip(L, n)]), np.concatenate([m.N for m in L]), np.concatenate([m.uv for m in L]), np.concatenate([m.W for m in L]), np.concatenate(col))


def pieces(D, look):
    """The pieces by what they are made of, with the uv of the look page (metres of cloth)."""
    G = {}
    for part, d in D.items():
        for m, L in d.items():
            if m in ('hair', 'beard', 'lash', 'flat'): continue  # flat: the sheet a picture was laid on, not a piece
            for x in L:
                key = {('boots', 'leather'): 'bootleather', ('trousers', 'cotton'): 'trousers', ('shirt', 'jersey'): 'shirt'}.get((part, m), m)
                key = {'roll': 'scarfroll', 'mask': 'scarfup'}.get(x.name, key) if key == 'scarf' else 'hand' if key == 'skin' and x.name == 'hands' else x.name if key == 'teeth' else key
                F, uv = [], []; q = x.points
                for i, f in enumerate(x.faces):
                    t = np.zeros((len(f), 2)) if x.uv is None else x.uv[i]
                    for j in range(1, len(f) - 1): F.append((f[0], f[j], f[j + 1])); uv.append((t[0], t[j], t[j + 1]))
                G.setdefault(key, []).append(Mesh(q, F, getattr(x, 'normal', None), np.array(uv, float), x.weights, getattr(x, 'colour', None)))
    return {k: join(v) for k, v in G.items()}


def face_weights(suit):
    """The face hangs on the joints that the game moves: jaw, lips, lids, cheeks, brows."""
    W, N = suit.weights.astype(float), suit.names; L = json.load(open(a.rig))['weights']; n = len(W); all_ = np.zeros(n); f = np.zeros_like(W)
    for v in L.values():
        i, w = np.array(v, float).reshape(-1, 2).T; i = i.astype(int); np.add.at(all_, i[i < n], w[i < n])
    for to, frm in FACE.items():
        if not frm: continue
        i, w = np.array(L[frm], float).T; i = i.astype(int); f[i, N.index(to)] += w
    for s, x0 in (('L', 1), ('R', -1)):
        i, w = np.array(L[f'oculi01.{s}'], float).T; i = i.astype(int); x = suit.points[i, 0] * x0; o = np.clip((x - .018) / .022, 0, 1); m = np.clip(1 - x / .012, 0, 1); q = lambda k: next(j for j, y in enumerate(N) if y.endswith(k))
        f[i, q(s + 'OuterEyebrow')] += w * o; f[i, q(s + 'InnerEyebrow')] += w * (1 - o) * (1 - m); f[i, q('MMiddleEyebrow')] += w * (1 - o) * m
    f /= np.maximum(all_, 1e-9)[:, None]
    f[:, [N.index(f'{s}EyeBlink{k}') for s in 'LR' for k in ('Top', 'Bottom')]] = 0  # his new lids have ways of their own: blink()
    f *= np.clip(1 / np.maximum(f.sum(1), 1e-9), 0, 1)[:, None]
    suit.weights = W * (1 - f.sum(1, keepdims=True)) + f


def blink(x, names, most):
    """Points of lids and lashes go with the joints of a blink as lidmove.py says; most: the greatest way down, the full weight in the game."""
    on = np.where(x.lid.any(1))[0]; up, low = x.lid[on, 0] / most, x.lid[on, 1]; low = np.minimum(low, 1 - np.minimum(up, 1)); up = np.minimum(up, 1); W = x.weights = x.weights.astype(float); W[on] *= (1 - up - low)[:, None]
    for i, s in ((x.points[on, 0] > 0, 'L'), (x.points[on, 0] <= 0, 'R')): W[on[i], names.index(s + 'EyeBlinkTop')] += up[i]; W[on[i], names.index(s + 'EyeBlinkBottom')] += low[i]


LID = []  # the joints of his upper lids


def rolled(face):
    """The ways his skin looks. A joint of a lid only slides, so the lid takes the ways it has when it is shut: a crease that is stretched with those of the open eye would be a black band."""
    F = np.array([(f[0], f[j], f[j + 1]) for f in face.faces for j in range(1, len(f) - 1)]); N, q = normals(face.points, F), face.points.copy(); q += np.c_[np.zeros(len(q)), -lidmove.OUT * face.lid[:, 0], lidmove.RISE * face.lid[:, 1] - lidmove.DOWN * face.lid[:, 0]] / 1000
    return unit(N * (1 - face.own[:, None]) + normals(q, F) * face.own[:, None])


# ---- thinner ----

def scene(tri): s = rtcore_scene.EmbreeScene(); TriangleMesh(s, tri.astype(np.float32)); return s
def around(n, seed): v = unit(np.random.default_rng(seed).normal(size=(n, 3))); return v



def side_by_side(work, jobs, many=4):
    """The same work for every job, several at a time; each worker starts as a copy of this program."""
    ctx = multiprocessing.get_context('fork'); q = ctx.Queue(); jobs = list(jobs)
    ps = [ctx.Process(target=lambda n=n: [q.put((i, work(jobs[i]))) for i in range(n, len(jobs), many)]) for n in range(many)]
    [p.start() for p in ps]; out = dict(q.get(timeout=300) for _ in jobs); [p.join() for p in ps]
    return [out[i] for i in range(len(jobs))]


def tuck(under, over, gap=.004, along=0):
    """Cloth under other cloth goes behind it, however far it sticks out, or it would come through the thinner folds. along: so near to an edge of the other cloth it moves with it."""
    d, i = cKDTree(np.c_[over.P, over.N * .03]).query(np.c_[under.P, under.N * .03]); n = over.N[i]; v = under.P - over.P[i]; out = (v * n).sum(1); aside = np.sqrt(np.maximum((v * v).sum(1) - out ** 2, 0))
    k = np.clip((.02 - aside) / .008, 0, 1) * ((n * under.N).sum(1) > .3) * (out < .03); move = -n * (np.maximum(out + gap, 0) * k)[:, None]
    if along:  # a turned in hem looks the other way: it goes where the cloth before it goes
        face = np.where((under.N[:, :2] * (under.P[:, :2] - under.P[:, :2].mean(0))).sum(1) > 0)[0]; near = face[cKDTree(under.P[face]).query(under.P)[1]]; same = np.arange(len(k)); same[np.setdiff1d(same, face)] = near[np.setdiff1d(same, face)]; move = move[same]
        k = (np.clip((along - aside) / .012, 0, 1) * (out < .03))[same, None]; under.W = under.W * (1 - k) + over.W[i[same]] * k
    under.P = under.P + move


def unseen(G, look, rays=22, only=None):
    """Drops what nobody ever sees: from both sides of every point some rays must get away, in any of the poses."""
    far = around(rays, 3)

    def count(job):
        free = {k: np.zeros(len(G[k].P)) for k in G if k not in INSIDE}; T, away = job
        keys = [k for k in free if k not in away]; ask = [k for k in keys if k in (only or keys)]; P = {k: wear.bend(G[k].P, G[k].W, T) for k in keys}; s = scene(np.concatenate([P[k][G[k].F] for k in keys]))
        for k in ask:
            n = normals(P[k], G[k].F)
            for side in (1, -1):
                for d in far:
                    d = np.where((n @ d * side)[:, None] > 0, d, -d); on = np.abs((n * d).sum(1)) > .1
                    hit = s.run((P[k] + n * side * .0012).astype(np.float32)[on], d.astype(np.float32)[on], query='OCCLUDED'); free[k][np.where(on)[0][hit < 0]] += 1
        return free
    free = [*side_by_side(count, [(T, w) for T in look.values() for w in (['scarfup'], ['scarfroll'], ['scarfup', *PACK])])]; free = {k: sum(f[k] for f in free) for k in free[0]}  # the scarf round the neck and over the nose, and without the backpack
    for k in [k for k in free if k in (only or free)]:
        if k == 'skin': free[k][G[k].P[:, 2] > 1.49] = 9
        if k == 'trousers': free[k][(G[k].P[:, 2] > .33) & (G[k].P[:, 2] < .97)] = 9  # the legs are seen from all sides when he spreads them
        if k == 'shirt': free[k][(G[k].P[:, 2] < .93) & (G[k].P[:, 1] < .02)] = 9  # its hem shows between the edges of the jacket when he bends
        G[k] = G[k].keep((free[k][G[k].F] >= (3 if k == 'shirt' else 1)).any(1))
    e = G['eye']; G['eye'] = e.keep((e.N[e.F][:, :, 1].mean(1) < .1))
    return G


def thin(m, count):
    """Fewer triangles."""
    me = bpy.data.meshes.new('t'); me.from_pydata(m.P.tolist(), [], m.F.tolist()); me.update()
    o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.decimate_type = 'COLLAPSE'; d.ratio = min(1, count / len(m.F)); d.use_collapse_triangulate = True
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    P = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', P); F = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', F)
    bpy.data.objects.remove(o); r = Mesh(P.reshape(-1, 3), F.reshape(-1, 3)); A = r.P[r.F]; r = r.keep(np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1) > 1e-12)
    return hang(r, m)


def hang(low, high, k=4):
    """Joint weights of the nearest points that look the same way."""
    d, i = cKDTree(np.c_[high.P, high.N * .02]).query(np.c_[low.P, low.N * .02], k=k); w = 1 / (d + 1e-5); w /= w.sum(1, keepdims=True); low.W = (high.W[i] * w[..., None]).sum(1); return low


# ---- pictures ----

def spread(img, on): i = distance_transform_edt(~on, return_distances=False, return_indices=True); return img[i[0], i[1]]
mix = lambda T, uv: T[:, 0] * (1 - uv[:, :1] - uv[:, 1:]) + T[:, 1] * uv[:, :1] + T[:, 2] * uv[:, 1:]


class Baker:
    def __init__(self, G, look, tex): self.G, self.look, self.tex, self.cache = G, look, tex, {}; self.near = {k: scene(m.P[m.F]) for k, m in G.items()}; self.all, self.up, self.bare = (scene(np.concatenate([m.P[m.F] for k, m in G.items() if k not in away])) for away in (['scarfup'], ['scarfroll'], ['scarfup', *PACK])); self.dirs = around(28, 5); self.trees = {}
    def picture(self, name, repeat, per):
        """A picture of cloth, made as coarse as it can be shown: `per` points of the target for one round of it."""
        n = max(8, int(2 ** np.ceil(np.log2(max(per, 8))))); k = (name, n)
        if k not in self.cache: im = cv2.imread(found(name + '.jpg'))[:, :, ::-1]; self.cache[k] = (cv2.resize(im, (min(n, im.shape[1]), min(n, im.shape[0])), interpolation=cv2.INTER_AREA) / 255).astype(np.float32)
        return self.cache[k]
    def sample(self, im, uv, clamp):
        h, w = im.shape[:2]; x, y = (np.clip(uv, 0, 1) if clamp else uv - np.floor(uv)).T; n = len(x); pad = -n % 1024; f = lambda q: np.pad(q, (0, pad)).reshape(-1, 1024).astype(np.float32); im = im if clamp else np.pad(im, ((1, 1), (1, 1), (0, 0)), 'wrap'); o = -.5 if clamp else .5
        return cv2.remap(im, f(x * w + o), f(y * h + o), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).reshape(-1, 3)[:n]
    def find(self, key, P, N):
        """The place on the heavy piece that belongs to each point of the light one: outwards or inwards, whichever is nearer and looks the same way."""
        m, s, n = self.G[key], self.near[key], len(P); best, tri, at = np.full(n, 9.), np.full(n, -1), np.zeros((n, 2))
        for side in (1, -1):
            r = s.run((P - N * side * 1e-5).astype(np.float32), (N * side).astype(np.float32), np.full(n, .02, np.float32), output=1); hit = r['primID'] >= 0
            good = hit & ((unit(r['Ng']) * N).sum(1) * 1.0 > .25) & (r['tfar'] < best) if key != 'x' else hit; tri[good], best[good] = r['primID'][good], r['tfar'][good]; at[good] = np.c_[r['u'], r['v']][good]
        lost = np.where(tri < 0)[0]
        if len(lost):
            if key not in self.trees: self.trees[key] = (cKDTree(np.c_[m.P, m.N * .02]), np.zeros(len(m.P), int)); self.trees[key][1][m.F.ravel()] = np.repeat(np.arange(len(m.F)), 3)
            i = self.trees[key][0].query(np.c_[P[lost], N[lost] * .02])[1]; t = self.trees[key][1][i]; tri[lost] = t; c = (m.F[t] == i[:, None]).argmax(1); at[lost] = np.c_[c == 1, c == 2]
        return tri, at
    def bake(self, low, key, uv, n, per_metre, shade=True, bare=False):
        """Colour, bumps, roughness, metal and shade of the triangles of one key in a picture of n x n: the places and their values."""
        m, s = self.G[key], self.look.get(key, dict(rough=.9)); tri, B = skin.places(uv.astype(np.float64), n); y, x = np.where(tri >= 0); t, b = tri[y, x], B[y, x]; b = np.clip(b, 0, 1); b /= np.maximum(b.sum(1, keepdims=True), 1)
        F = low.F[t]; P, N = mix(low.P[F], b), unit(mix(low.N[F], b)); f, h = self.find(key, P, N); H = m.F[f]; Nh = unit(mix(m.N[H], h)); Ph = mix(m.P[H], h); to = mix(m.uv[f], h) / s.get('size', 1); per = per_metre * s['size'] if 'size' in s else 4096
        c = linear(np.array([s.get('c', 0xffffff) >> k & 255 for k in (16, 8, 0)]) / 255) * mix(m.col[H], h); rough = np.full(len(t), float(s['rough'])); blue = np.full(len(t), float(s.get('metal', 0)))
        if 'map' in s: c = c * linear(self.sample(self.picture(s['map'], 1, per), to, s.get('clamp')))
        if 'rmap' in s: q = self.sample(self.picture(s['rmap'], 1, per), to, s.get('clamp')); rough = q[:, 1] * rough; blue = q[:, 2] if s.get('flesh') else blue  # thin places of skin, where the sun shines through
        if 'nor' in s:
            A, U = m.P[H], m.uv[f]; e1, e2, d1, d2 = A[:, 1] - A[:, 0], A[:, 2] - A[:, 0], U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-14, 1e-14, det)[:, None]
            T, Q = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det, (e2 * d1[:, :1] - e1 * d2[:, :1]) / det; q = self.sample(self.picture(s['nor'], 1, per), to, s.get('clamp')) * 2 - 1; q[:, 2] = np.maximum(q[:, 2], .3)
            T, Q = (unit(v - Nh * (v * Nh).sum(1, keepdims=True)) for v in (T, Q)); Nh = unit(Nh + (T * q[:, :1] + Q * q[:, 1:2]) / q[:, 2:] * s.get('bump', 1))
        # seen in the frame that three.js makes from the uv of the light triangles
        A, U = low.P[F], uv[t]; e1, e2, d1, d2 = A[:, 1] - A[:, 0], A[:, 2] - A[:, 0], U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; turn = np.sign((np.cross(e1, e2) * N).sum(1, keepdims=True)); T = (np.cross(e2, N) * d1[:, :1] + np.cross(N, e1) * d2[:, :1]) * turn; Q = (np.cross(e2, N) * d1[:, 1:] + np.cross(N, e1) * d2[:, 1:]) * turn
        z = 1 / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (Q * Q).sum(1)), 1e-30))[:, None]; T, Q = T * z, Q * z; tt, qq, tq, nt, nq = (T * T).sum(1), (Q * Q).sum(1), (T * Q).sum(1), (Nh * T).sum(1), (Nh * Q).sum(1); D = np.maximum(tt * qq - tq * tq, 1e-9)
        nor = unit(np.c_[(nt * qq - nq * tq) / D, (nq * tt - nt * tq) / D, np.maximum((Nh * N).sum(1), .15)])
        if shade:  # every second point is enough; the rest is smoothed over
            Hn = unit(mix(m.N[H], h)); on = (x + y) % 2 == 0; O = (Ph + Hn * .0012).astype(np.float32)[on]; Hn = Hn[on]

            def free(dirs, near=self.up if key == 'scarfup' else self.all):
                got, all_ = np.zeros(len(O)), np.zeros(len(O))
                for d in dirs: d = np.where((Hn @ d)[:, None] > 0, d, -d); w = (Hn * d).sum(1); got += w * (near.run(O, d.astype(np.float32), np.full(len(O), .22, np.float32), query='OCCLUDED') < 0); all_ += w
                return got, all_
            got, all_ = (sum(q) for q in zip(*(side_by_side(free, np.array_split(self.dirs, 4)) if len(O) > 5e4 else [free(self.dirs)])))

            def smooth(v): o = np.zeros((n, n), np.float32); w = np.zeros((n, n), np.float32); o[y[on], x[on]] = v; w[y[on], x[on]] = 1; r = 2.2; return (cv2.GaussianBlur(o, (0, 0), r) / np.maximum(cv2.GaussianBlur(w, (0, 0), r), 1e-4))[y, x]
            occ = smooth(got / np.maximum(all_, 1e-6))
            if bare: got, all_ = (sum(q) for q in zip(*(side_by_side(lambda d: free(d, self.bare), np.array_split(self.dirs, 4)) if len(O) > 5e4 else [free(self.dirs, self.bare)]))); blue = np.maximum(smooth(got / np.maximum(all_, 1e-6)), occ)  # the shade without his backpack
            if key == 'trousers':  # the legs stand close together only here: what they shade of each other must not stay dark when he spreads them
                near = lambda v, lo, hi: np.clip((v - lo) / (hi - lo), 0, 1); inside = near(-N[:, 0] * np.sign(P[:, 0]), -.35, .25) * near(P[:, 2], .30, .42) * near(.125 - np.abs(P[:, 0]), 0, .03); inside = np.maximum(inside, near(.05 - np.abs(P[:, 0]), 0, .03) * near(P[:, 2], .60, .70) * near(.93 - P[:, 2], 0, .06)); occ = np.maximum(occ, occ * (1 - inside) + inside * (.62 + .38 * occ))
            if key == 'skin': own = np.clip(mix(low.W[F][..., LID].sum(-1, keepdims=True), b)[:, 0] / .3, 0, 1); occ = np.maximum(occ, .85 * own * own * (rough > .5))  # the lids must not carry the shade of the open eye along
        else: occ = np.full(len(t), .6)  # behind his lips
        return y, x, c, nor, np.c_[occ, rough, blue]


def unwrap(parts, n):
    """One flat layout for several light meshes. parts: mesh and how much finer it should be."""
    lo, hi = 100., n * 3.; best = None
    def lay(per):
        A = xatlas.Atlas()
        for m, k in parts: A.add_mesh((m.P * k).astype(np.float32), m.F.astype(np.uint32), m.N.astype(np.float32))
        c, p = xatlas.ChartOptions(), xatlas.PackOptions(); c.max_cost = 8; c.normal_deviation_weight = 1; c.normal_seam_weight = 1; p.padding = 4; p.resolution = n; p.texels_per_unit = per; p.bilinear = True; A.generate(c, p); return A
    for _ in range(7):
        per = (lo * hi) ** .5; A = lay(per)
        if A.atlas_count == 1 and max(A.width, A.height) <= n: lo, best = per, (A, per)
        else: hi = per
    A, per = best; out = [(v, f.astype(int), t * [A.width / n, A.height / n]) for v, f, t in (A.get_mesh(i) for i in range(len(parts)))]; said('layout', n, 'points a metre', round(per), 'charts', A.chart_count, 'used', round(float(A.utilization), 2)); return out, per


# ---- the file ----

class File:
    def __init__(self): self.j = dict(asset=dict(version='2.0', generator='jan/export.py'), buffers=[{}], bufferViews=[], accessors=[], images=[], textures=[], samplers=[{}], materials=[], meshes=[]); self.b = b''
    def view(self, d): self.b += b'\0' * (-len(self.b) % 4); self.j['bufferViews'].append(dict(buffer=0, byteOffset=len(self.b), byteLength=len(d))); self.b += d; return len(self.j['bufferViews']) - 1
    def put(self, x, kind, type_, norm=False, box=False):
        x = np.ascontiguousarray(x); r = dict(bufferView=self.view(x.tobytes()), componentType=kind, count=len(x) if type_ != 'SCALAR' else x.size, type=type_)
        if norm: r['normalized'] = True
        if box: r.update(min=x.min(0).tolist(), max=x.max(0).tolist())
        self.j['accessors'].append(r); return len(self.j['accessors']) - 1
    def picture(self, im, quality, rgba=False):
        o = io.BytesIO(); Image.fromarray(im).save(o, 'WEBP', quality=quality, method=6, alpha_quality=92); self.j['images'].append(dict(bufferView=self.view(o.getvalue()), mimeType='image/webp')); self.j['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(self.j['images']) - 1)))); return dict(index=len(self.j['textures']) - 1)
    def material(self, name, col, nor=None, orm=None, colour=0xffffff, **k):
        p = dict(baseColorTexture=col, baseColorFactor=[*linear(np.array([colour >> i & 255 for i in (16, 8, 0)]) / 255).tolist(), 1], metallicFactor=0, roughnessFactor=.9)
        if orm: p.update(metallicRoughnessTexture=orm, metallicFactor=1, roughnessFactor=1)
        self.j['materials'].append(dict(name=name, pbrMetallicRoughness=p, **({'normalTexture': nor} if nor else {}), **k)); return len(self.j['materials']) - 1
    def part(self, m, material, uv, extra, pack=0):
        P, N = taller(*fuller(m.P, m.N, m.W, NAMES, pack), m.W, NAMES); i = np.argsort(-m.W, 1)[:, :4]; w = np.take_along_axis(m.W, i, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); i[q == 0] = 0
        at = dict(POSITION=self.put(gl(P).astype(np.float32), 5126, 'VEC3', box=True), NORMAL=self.put(gl(N).astype(np.float32), 5126, 'VEC3'), TEXCOORD_0=self.put(uv.astype(np.float32), 5126, 'VEC2'), JOINTS_0=self.put(i.astype(np.uint8), 5121, 'VEC4'), WEIGHTS_0=self.put(q.astype(np.uint8), 5121, 'VEC4', True), **{k: self.put(v.astype(np.uint8), 5121, 'VEC4', True) for k, v in extra.items()})
        return dict(attributes=at, indices=self.put(m.F.astype(np.uint32).ravel(), 5125, 'SCALAR'), material=material)
    def take(self, path, names):
        """Parts of a file written before, by their material, without the eyeballs that once lay in the clothes."""
        d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j, b, out = json.loads(d[20:20 + n]), d[28 + n:], []; cut = lambda v: b[(q := j['bufferViews'][v]).get('byteOffset', 0):][:q['byteLength']]
        def number(i, x=None): q = dict(j['accessors'][i]); q['bufferView'] = self.view(cut(q['bufferView']) if x is None else x.tobytes()); q.update({} if x is None else dict(count=len(x))); self.j['accessors'].append(q); return len(self.j['accessors']) - 1
        def picture(t): i = j['images'][j['textures'][t['index']]['extensions']['EXT_texture_webp']['source']]; self.j['images'].append(dict(bufferView=self.view(cut(i['bufferView'])), mimeType=i['mimeType'])); self.j['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(self.j['images']) - 1)))); return dict(index=len(self.j['textures']) - 1)
        for p in j['meshes'][0]['primitives']:
            m = json.loads(json.dumps(j['materials'][p['material']]))
            if m['name'] not in names: continue
            for k in ('baseColorTexture', 'metallicRoughnessTexture'): m['pbrMetallicRoughness'][k] = picture(m['pbrMetallicRoughness'][k])
            m['normalTexture'] = picture(m['normalTexture']); self.j['materials'].append(m); F = np.frombuffer(cut(j['accessors'][p['indices']]['bufferView']), '<u4').reshape(-1, 3); kind = np.frombuffer(cut(j['accessors'][p['attributes']['COLOR_1']]['bufferView']), np.uint8).reshape(-1, 4)[:, 0]
            out.append(dict(attributes={k: number(v) for k, v in p['attributes'].items()}, indices=number(p['indices'], F[(kind[F[:, 0]] != EYE) | (m['name'] == 'jan_head')].ravel()), material=len(self.j['materials']) - 1))
        return out
    def write(self, path, name, parts, rest):
        nodes, skin, bind = rest; self.j['meshes'] = [dict(name=name, primitives=parts)]; nodes = json.loads(json.dumps(nodes)); k = next(i for i, x in enumerate(nodes) if 'mesh' in x); nodes[k] = dict(name=name, mesh=0, skin=0)
        inv = self.put(np.linalg.inv(bind).transpose(0, 2, 1).astype(np.float32).reshape(-1, 16), 5126, 'MAT4'); self.j.update(nodes=nodes, skins=[dict(name='Rig', joints=skin, inverseBindMatrices=inv)], scene=0, scenes=[dict(name='Scene', nodes=[next(i for i, x in enumerate(nodes) if x['name'] == 'Rig')])], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
        self.b += b'\0' * (-len(self.b) % 4); self.j['buffers'] = [dict(byteLength=len(self.b))]; t = json.dumps(self.j).encode(); t += b' ' * (-len(t) % 4)
        open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(self.b)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(self.b), b'BIN\0') + self.b)
        return sum(self.j['accessors'][p['indices']]['count'] // 3 for p in parts)


LEGS = re.compile(r'(Thigh|Calf|Foot|Toe0|Pelvis)$')


def rise(z, slope=False):
    """How far a point of the legs at this height goes up. The skeleton of the game has short legs (hip 0.864 m for a man of 1.76 m): TALLER makes them right, the boots stay as they are."""
    lo, hi = .13, .86; r = np.clip((z - lo) / (hi - lo), 0, 1)
    return TALLER * ((.7 + 1.8 * r * (1 - r)) / (hi - lo) * ((z > lo) & (z < hi)) if slope else .7 * r + .3 * r * r * (3 - 2 * r))


def taller(P, N, W, names):
    k = W[:, [bool(LEGS.search(n)) for n in names]].sum(1) / np.maximum(W.sum(1), 1e-9); P, N = P.copy(), N.copy(); N[:, 2] /= 1 + k * rise(P[:, 2], True); P[:, 2] += k * rise(P[:, 2]) + (1 - k) * TALLER
    return P, unit(N)


ARMS, WIDE = re.compile(r'_([LR])_(UpperArm|Forearm|Hand|Finger)'), .011
"""By height: how much wider and how much deeper. He was sewn on a body that is thinner round chest, waist and hips than a slim man of 22."""
FULL = np.array([[.45, 1, 1], [.70, 1.035, 1.02], [.86, 1.07, 1.04], [.95, 1.08, 1.045], [1.10, 1.08, 1.06], [1.25, 1.07, 1.05], [1.32, 1.06, 1.04], [1.38, 1.054, 1.03], [1.42, 1.045, 1.02], [1.47, 1.02, 1], [1.52, 1, 1]])


def fuller(P, N, W, names, pack):
    """Broader trunk and shoulders, the arms go outwards with their joints and get a little thicker, the backpack only goes back with the back; head, hands and feet stay."""
    W = W / np.maximum(W.sum(1, keepdims=True), 1e-9); side = [ARMS.search(n) for n in names]; soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1)); mid = np.array([0, .015, 0])
    s = np.stack([np.interp(P[:, 2], FULL[:, 0], FULL[:, k]) for k in (1, 2)], 1); b = soft((P[:, 1] - .08) / .06) * pack; move = np.c_[P[:, 0] * (s[:, 0] - 1) * (1 - b), (np.minimum(P[:, 1], np.where(pack, .12, 9)) - mid[1]) * (s[:, 1] - 1), 0 * b]; S = np.c_[s, 0 * b + 1]
    for k, x in (('L', 1), ('R', -1)):
        w = W[:, [bool(m and m[1] == k) for m in side]].sum(1)[:, None]; a, e = JOINT[k + '_UpperArm'], JOINT[k + '_Hand']; d = unit(e - a); q = P - a; along = q @ d; r = q - along[:, None] * d; g = np.interp(along / np.linalg.norm(e - a), [0, .5, .95], [.045, .025, 0])[:, None]
        move = move * (1 - w) + (r * g + [x * WIDE, 0, 0]) * w; S = S * (1 - w) + w
    return P + move, unit(N / S)


def skeleton(eyes):
    """Today's 80 joints. The hands stay as they are; the shoulders go outwards, the joints of the face to the eyes of the new head."""
    d = open(a.hero, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); nodes, skin = j['nodes'], j['skins'][0]['joints']; parent = {c: i for i, x in enumerate(nodes) for c in x.get('children', [])}
    from scipy.spatial.transform import Rotation
    def local(x): m = np.eye(4); m[:3, :3] = Rotation.from_quat(x.get('rotation', [0, 0, 0, 1])).as_matrix(); m[:3, 3] = x.get('translation', [0, 0, 0]); return m
    def world(i): return (world(parent[i]) if i in parent else np.eye(4)) @ local(nodes[i])
    at = {x['name']: i for i, x in enumerate(nodes)}; W = {i: world(i) for i in skin}; top = at['Bip01_Head']; old = [W[at[f'Bip01_{s}Eye']][:3, 3] for s in 'LR']; new = [gl(e[None])[0] for e in eyes]; k = np.linalg.norm(new[0] - new[1]) / np.linalg.norm(old[0] - old[1]); m0, m1 = (old[0] + old[1]) / 2, (new[0] + new[1]) / 2
    def under(i): return i in parent and (parent[i] == top or under(parent[i]))
    N = {i: w.copy() for i, w in W.items()}
    for i in skin:
        if under(i): N[i][:3, 3] = m1 + k * (W[i][:3, 3] - m0)
    for s, e in zip('LR', new): N[at[f'Bip01_{s}Eye']][:3, 3] = e
    for i in skin:
        if under(i): nodes[i]['translation'] = (np.linalg.inv(N[parent[i]]) @ N[i])[:3, 3].tolist()
    M = {i: w.copy() for i, w in N.items()}
    for i in skin: M[i][1, 3] += rise(N[i][1, 3]) if LEGS.search(nodes[i]['name']) or N[i][1, 3] < .2 else TALLER
    for i in skin: m = ARMS.search(nodes[i]['name']); M[i][0, 3] += (WIDE if m[1] == 'L' else -WIDE) if m else 0
    for i in skin: nodes[i]['translation'] = ((np.linalg.inv(M[parent[i]]) if parent.get(i) in M else np.linalg.inv(world(parent[i])) if i in parent else np.eye(4)) @ M[i])[:3, 3].tolist()
    NAMES[:] = [nodes[i]['name'] for i in skin]
    return nodes, skin, np.stack([M[i] for i in skin])


byte = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)


def atlas(baker, parts, n, per, bare=False):
    """Bakes light meshes that share a layout. parts: key, mesh, uv of its corners. bare: the last colour of the third picture holds the shade without his backpack."""
    c, nor, orm, on = np.zeros((n, n, 3), np.float32), np.zeros((n, n, 3), np.float32) + [0, 0, 1], np.zeros((n, n, 3), np.float32) + [1, .9, 0], np.zeros((n, n), bool)
    for key, m, uv in parts:
        y, x, *v = baker.bake(m, key, uv, n, per, key not in ('teeth', 'lowteeth'), bare=bare and key in ('wool', 'leather', 'shirt', 'trousers', 'scarf')); new = ~on[y, x]
        if bare and key in WORN: said(key, 'is', v[0].mean(0).round(4), 'on average')
        if bare and key not in ('wool', 'leather', 'shirt', 'trousers', 'scarf'): v[2][:, 2] = v[2][:, 0]
        for im, q in zip((c, nor, orm), v): im[y[new], x[new]] = q[new]
        on[y, x] = True
    return [byte(spread(im, on)) for im in (srgb(c), nor * .5 + .5, orm)]


def main():
    look = looks(); D = pickle.load(open(f'{a.out}/dress.pkl', 'rb')); names, _, Q = poses.load(a.stand, a.aim, a.hard); suit = wear.Suit(f'{a.work}/body.npz'); JOINT.update(suit.joint); face_weights(suit); bpy.ops.wm.read_factory_settings(use_empty=True)
    face = D['head']['skin'][0]; same = heads.Head(suit, f'{a.work}/body.npz', f'{a.work}/face3.npz').face(skin.Head(f'{a.work}/body.npz', f'{a.work}/face3.npz', 16))[0]; assert len(same.points) == len(face.points), 'build the head again'; face.weights = same.weights; most = face.lid[:, 0].max(); said('F.shut in src/actors/look/build.ts, mm: down', round(lidmove.DOWN * most, 2), 'forward', round(lidmove.OUT * most, 2))
    face.normal = rolled(face); LID[:] = [suit.names.index(s + 'EyeBlinkTop') for s in 'LR']
    for x in [face, *D['head']['lash']]: blink(x, suit.names, most)
    centre = []
    for x in D['head']['eye']:
        p = x.points[np.abs(x.points[:, 1] - x.points[:, 1].min()) > .006]; s = np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p * p).sum(1), rcond=None)[0][:3]; side = 'L' if s[0] > 0 else 'R'; centre.append((side, s)); x.weights = np.tile(np.eye(len(suit.names))[suit.names.index(side + 'Eye')], (len(x.points), 1))
    centre = dict(centre); rest = skeleton([centre['L'], centre['R']]); said('eyes at', {k: np.round(v, 4).tolist() for k, v in centre.items()})
    G = pieces(D, look); tuck(G['shirt'], G['wool'], .013, .030); tuck(G['trousers'], G['wool']); own = [k for k in G if BUDGET[k][1] == 'head'] if a.only else None; G = G if a.only == 'hair' else unseen(G, {k: v for k, v in Q.items() if k in ('stand', 'aim_game', 'crouch', 'climb', 'sprint', 'reach')}, only=own); said('seen', {k: len(m.F) for k, m in G.items()})
    light = {k: thin(m, BUDGET[k][0] * a.detail) for k, m in G.items() if k != 'skin' and k in (own or G)}; low = light['skin'] = G['skin']
    said('light', {k: len(m.F) for k, m in light.items()}, sum(len(m.F) for m in light.values()))
    baker, f, parts, sheets = a.only != 'hair' and Baker(G, look, a.tex), File(), [], {}
    for sheet in dict(head=['head'], hair=[]).get(a.only, ('head', 'cloth', 'gear')):
        keys = [k for k in light if BUDGET[k][1] == sheet]; n = SIZE[sheet]
        if sheet == 'head':
            m = light['skin']; keyuv = m.F.ravel(); q = np.unique(np.c_[keyuv, np.round(m.uv.reshape(-1, 2) * 16384)].astype(np.int64), axis=0, return_index=True, return_inverse=True); i = q[1]; laid, per = {'skin': (keyuv[i], q[2].reshape(-1, 3), m.uv.reshape(-1, 2)[i])}, n / .75
            e = light['eye']; right = e.P[:, 0] < 0; c = np.where(right[:, None], centre['R'], centre['L']); laid['eye'] = np.arange(len(e.P)), e.F, (e.P - c)[:, [0, 2]] / .0135 * [.034, .021] + np.where(right[:, None], [.872, .0245], [.948, .0245]); laid = [laid[k] for k in keys]  # the balls, seen from the front, lie where the picture had the inside of the old lids
        else: laid, per = unwrap([(light[k], BUDGET[k][2]) for k in keys], n)
        L, U, kind, worn = [], [], [], []
        for k, (v, F, uv) in zip(keys, laid): m = light[k]; q = Mesh(m.P[v], F, m.N[v], None, m.W[v]); L.append(q); U.append(uv); kind.append(np.full(len(v), BUDGET[k][3])); worn.append(np.full(len(v), WORN.get(k, 0)))
        im = atlas(baker, [(k, q, uv[q.F]) for k, q, uv in zip(keys, L, U)], n, per, sheet == 'cloth')
        if sheet == 'head': skin_ = np.array(Image.open(found('face_col.jpg')).convert('RGB').resize((n, n))); box = np.s_[:int(.047 * n), int(.834 * n):int(.986 * n)]; skin_[box] = im[0][box]; im[0] = skin_
        for q in L: q.uv = np.zeros((len(q.F), 3, 2))
        m = join(L); uv = np.concatenate(U); sheets[sheet] = (m, uv, np.concatenate(kind), im); said('baked', sheet)
        if sheet == 'gear': im[2] = cv2.resize(im[2], (n // 2, n // 2), interpolation=cv2.INTER_AREA)  # shade and shine need less
        for q, name in zip(im, ('col', 'nor', 'orm')): Image.fromarray(q).save(f'{a.out}/raw/{sheet}_{name}.png')
        mat = f.material('jan_' + sheet, f.picture(im[0], 86), f.picture(im[1], 90), f.picture(im[2], 84), **({} if sheet == 'head' else dict(doubleSided=True)))
        z = np.zeros((len(m.P), 4)); z[:, 0] = np.concatenate(kind); z[:, 1] = np.concatenate(worn); z[:, 3] = 255; parts.append(f.part(m, mat, uv, dict(COLOR_1=z), z[:, 1] == WORN['canvas']))
    if a.only: parts += f.take(f'{a.out}/raw/jan.glb', ['jan_head'] * (a.only == 'hair') + ['jan_cloth', 'jan_gear'])
    parts.append(strips(f, D['head'], low, look)); print('near', f.write(f'{a.out}/raw/jan.glb', 'jan', parts, rest), 'triangles')
    if not a.only: far(sheets, G, D, rest, look)


"""Where each picture of the hair lies in one of 2048 x 1536: x, y, width, height. The numbers are in src/actors/jan.ts too."""
SHEETS = dict(strands=(0, 0, 2048, 1024), beard=(0, 1024, 1024, 512), lash=(1024, 1024, 1024, 352))


def seen(m, uv, alpha, skin, rays=155, points=8, tries=160):
    """Which strips of hair anybody can see: from their drawn spots some rays must get away between the strips over them. Half of them lie under others or hold no hair at all. Beard, brows and lashes stay: lids and lips move."""
    h, w = alpha.shape; rng = np.random.default_rng(1); r = rng.random((len(m.F), tries, 2)); r = np.where(r.sum(2, keepdims=True) > 1, 1 - r, r); B = np.concatenate([1 - r.sum(2, keepdims=True), r], 2); tri = np.concatenate([m.P[m.F], skin.P[skin.F]])
    def at(t, b): q = (uv[m.F[t]] * b[..., None]).sum(-2); return alpha[(q[..., 1] * h).astype(int).clip(0, h - 1), (q[..., 0] * w).astype(int).clip(0, w - 1)], q[..., 1]
    t = np.arange(len(m.F))[:, None]; on = at(t, B)[0] > .03; first = np.argsort(~on, 1, kind='stable')[:, :points]; B, on = np.take_along_axis(B, first[..., None], 1), np.take_along_axis(on, first, 1); t = np.broadcast_to(t, on.shape)[on]; O = (tri[t] * B[on][..., None]).sum(1)
    i = np.arange(rays / .775) + .5; up = 1 - 2 * i / len(i); turn = np.pi * (1 + 5 ** .5) * i; D = np.c_[np.cos(turn) * np.sqrt(1 - up ** 2), np.sin(turn) * np.sqrt(1 - up ** 2), up]; D = D[up > -.55]  # nobody looks from straight below

    def away(some):
        s, out = scene(tri), np.zeros(len(m.F))
        for d in some:
            o, live, free = (O + d * 3e-5).astype(np.float32), np.arange(len(O)), np.ones(len(O), bool)
            for _ in range(14):
                q = s.run(o[live], np.tile(d, (len(live), 1)).astype(np.float32), query='INTERSECT', output=1); hit = q['primID']; g = hit >= 0; live, hit, u, v, far = live[g], hit[g], q['u'][g], q['v'][g], q['tfar'][g]
                if not len(live): break
                hair = hit < len(m.F); stop = ~hair; a, y = at(hit[hair], np.c_[1 - u - v, u, v][hair]); stop[hair] = (a > .5) & (y < .533) & (y > .033)  # the finest strips fade away from afar
                free[live[stop]] = False; live = live[~stop]; o[live] += (d * (far[~stop, None] + 3e-5)).astype(np.float32)
            out += np.bincount(t[free], minlength=len(out))
        return out
    return on.any(1) & ((sum(side_by_side(away, np.array_split(D, 4))) > .002 * points * len(D)) | (uv[m.F[:, 0], 1] > .667))


def through_ears(m, uv, skin):
    """The locks of which a part comes out through the front of an ear: they end above it."""
    e, k = np.concatenate([m.F[:, [0, 1]], m.F[:, [1, 2]], m.F[:, [2, 0]]]), np.tile(np.arange(len(m.F)), 3); q = (np.abs(m.P[e[:, 0], 0]) > .066) & (uv[e[:, 0], 1] < .667); e, k = e[q], k[q]; a, d = m.P[e[:, 0]], m.P[e[:, 1]] - m.P[e[:, 0]]; far = np.linalg.norm(d, axis=1) + 1e-9
    q = scene(skin.P[skin.F]).run(a.astype(np.float32), (d / far[:, None]).astype(np.float32), query='INTERSECT', output=1); p = a + d * (q['tfar'] / far)[:, None]; x = np.abs(p[:, 0]); n = normals(skin.P, skin.F)[skin.F[np.maximum(q['primID'], 0), 0], 0] * np.sign(p[:, 0])
    out = k[(q['primID'] >= 0) & (q['tfar'] < far) & (x > .076) & (p[:, 1] > -.016) & (p[:, 1] < .0125) & (p[:, 2] > 1.60) & (p[:, 2] < 1.648) & (n > .1)]
    lock = connected_components(coo_matrix((np.ones(len(m.F) * 2), (m.F[:, [0, 0]].ravel(), m.F[:, 1:].ravel())), shape=(len(m.P),) * 2), directed=False)[1][m.F[:, 0]]
    return np.isin(lock, lock[out]) & (m.P[m.F][..., 2].min(1) < 1.6475)


def strips(f, D, low, look):
    """Hair, beard, brows and lashes as they are: strips with the way of the hairs in the points, all in one picture."""
    L, U, flow = [], [], []; im = np.zeros((1536, 2048, 4), np.uint8); tree = cKDTree(low.P)
    for k, (x, y, w, h) in SHEETS.items():
        p = np.array(Image.open(found(k + '.png')).convert('RGBA')).astype(np.float32); p[..., :3] *= p[..., 3:] / 255; p = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA); own = p[..., 3] > 40; p[..., :3] = p[..., :3] / np.maximum(p[..., 3:], 1) * 255; p[..., :3] = spread(p[..., :3], own); im[y:y + h, x:x + w] = p.clip(0, 255)
    for x in D['hair'] + D['beard'] + D['lash']:
        F, key = [], {}
        for q, t in zip(x.faces, x.uv): c = [key.setdefault((i, round(float(u[0]), 5), round(float(u[1]), 5)), len(key)) for i, u in zip(q, t)]; F += [(c[0], c[j], c[j + 1]) for j in range(1, len(c) - 1)]
        src = np.array([k[0] for k in key]); uv = np.array([k[1:] for k in key]).clip(0, 1); X, Y, w, h = SHEETS[getattr(x, 'sheet', 'strands')]; W = low.W[tree.query(x.points)[1]] if getattr(x, 'grown', False) else x.weights
        L.append(Mesh(x.points[src], F, x.normal[src], np.zeros((len(F), 3, 2)), W[src])); U.append((uv * [w - 3, h - 3] + [X + 1.5, Y + 1.5]) / [2048, 1536]); flow.append(np.c_[gl(x.colour * 2 - 1) * .5 + .5, x.shade][src])
    m = join(L); mat = f.material('jan_hair', f.picture(im, 84, True), colour=look['hair'].get('c', 0xffffff), alphaMode='MASK', alphaCutoff=.4, doubleSided=True); Image.fromarray(im).save(f'{a.out}/raw/hair.png')
    uv = np.concatenate(U); on = ~through_ears(m, uv, low); on[on] = seen(Mesh(m.P, m.F[on], m.N), uv, im[..., 3] / 255., low); used = np.unique(m.F[on]); said('hair', len(on), 'triangles, seen', on.sum())
    return f.part(m.keep(on), mat, uv[used], dict(COLOR_1=np.round(np.concatenate(flow)[used].clip(0, 1) * 255)))


def light_on(m, s, rays, side=1):
    """How much of the open air each triangle has before it, 0 to 1."""
    A = m.P[m.F]; n = unit(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])) * side; mid = A.mean(1) + n * 5e-4; free, all_ = np.zeros(len(n)), np.zeros(len(n))
    for d in rays:
        i = np.where(n @ d > .1)[0]; hit = s.run(mid[i].astype(np.float32), np.tile(d, (len(i), 1)).astype(np.float32), query='OCCLUDED'); free[i] += hit < 0; all_[i] += 1
    return free / np.maximum(all_, 1)


def outward(G, high=None):
    """Turns every triangle to the side that more light reaches. Some cloth is wound inside out, and with few triangles that shows its dark inside. high: where new weights come from."""
    s, rays, out = scene(np.concatenate([m.P[m.F] for k, m in G.items() if k != 'scarfup'])), around(40, 7), {}
    for k, m in G.items():
        turn = light_on(m, s, rays, -1) > light_on(m, s, rays) + .04; F, uv = m.F.copy(), None if m.uv is None else m.uv.copy(); F[turn] = F[turn][:, ::-1]; said(k, 'turned', int(turn.sum()), 'of', len(F))
        if uv is not None: uv[turn] = uv[turn][:, ::-1]
        out[k] = Mesh(m.P, F, None, uv, m.W, m.col)
        if high: hang(out[k], high[k])
    return out


def outer(m, G):
    """Only what the open air reaches: its colours are never taken from a lining."""
    on = light_on(m, scene(np.concatenate([x.P[x.F] for k, x in G.items() if k != 'scarfup'])), around(40, 8)) > .03; return m.keep(on) if on.any() else m


def shell(G, key='canvas', step=.005):
    """A closed skin round his backpack. Its own canvas has a lining and folds, which come through when there are few triangles."""
    from scipy.ndimage import gaussian_filter; from skimage.measure import marching_cubes
    m = G[key]; s = scene(np.concatenate([x.P[x.F] for k, x in G.items() if k not in ('scarfup', 'steel')])); low = m.P.min(0) - 4 * step; size = np.ceil((m.P.max(0) - low) / step).astype(int) + 4
    P = (low + np.stack(np.meshgrid(*map(np.arange, size), indexing='ij'), -1).reshape(-1, 3) * step).astype(np.float32); free = np.zeros(len(P))
    for d in around(24, 9): free += s.run(P, np.tile(d, (len(P), 1)).astype(np.float32), query='OCCLUDED') < 0
    A = m.P[m.F]; mid = np.concatenate([np.tensordot(w, A, (0, 1)) for w in np.random.default_rng(2).dirichlet((1, 1, 1), 12)]); full = (free < 3).reshape(size); full[tuple(np.round((mid - low) / step).astype(int).T)] = True
    P, F, *_ = marching_cubes(gaussian_filter(full.astype(np.float32), .8), .5); P = low + P * step; d, i = cKDTree(mid).query(P, k=6); near = d[:, 0] < 2.5 * step; P[near] += (mid[i[near]].mean(1) - P[near]) * .8
    return hang(Mesh(P, F[:, ::-1]), m)


def far(sheets, G, D, rest, look):
    """One mesh and one small picture for him far away; the hair is a cap over the skull."""
    H, look = {}, dict(look, cap=dict(c=0x15110f, rough=.8)); hair = np.concatenate([x.points for x in D['head']['hair'] if x.name != 'single']); c = np.array([0, .004, 1.655]); s = G['skin']; way = unit(s.P - c); tree = cKDTree(unit(hair - c)); d = np.linalg.norm(hair - c, axis=1); dist, i = tree.query(way, k=40); r = np.percentile(d[i], 70, axis=1); on = (dist[:, 12] < .12) & (r > np.linalg.norm(s.P - c, axis=1) - .004)
    q = Mesh(np.where(on[:, None], c + way * (r + .001)[:, None], s.P), s.F, None, s.uv, s.W, np.ones((len(s.P), 3))); H['cap'] = q.keep(on[q.F].all(1)); H.update(G); H = outward(H); L = outward({k: thin(shell(H) if k == 'canvas' else m, BUDGET[k][4]) for k, m in H.items() if BUDGET[k][4]}, H)
    n = SIZE['far']; laid, per = unwrap([(m, 1.6 if k == 'skin' else 1) for k, m in L.items()], n); M, U, kind, worn = [], [], [], []; f, baker = File(), Baker({k: m if k in ('skin', 'cap', 'scarfup') else outer(m, H) for k, m in H.items()}, look, a.tex)
    for (k, m), (v, F, uv) in zip(L.items(), laid): M.append(Mesh(m.P[v], F, m.N[v], np.zeros((len(F), 3, 2)), m.W[v])); U.append(uv); kind.append(np.full(len(v), BUDGET[k][3])); worn.append(np.full(len(v), WORN.get(k, 0)))
    im = atlas(baker, [(k, m, uv[m.F]) for k, m, uv in zip(L, M, U)], n, per); shade = im[2][:, :, :1] / 255.; mat = f.material('jan_far', f.picture(byte(im[0] / 255. * (.55 + .45 * shade)), 82), doubleSided=True); m = join(M); z = np.zeros((len(m.P), 4)); z[:, 0] = np.concatenate(kind); z[:, 1] = np.concatenate(worn); z[:, 3] = 255
    print('far', f.write(f'{a.out}/raw/jan_lod1.glb', 'jan_lod1', [f.part(m, mat, np.concatenate(U), dict(COLOR_1=z), z[:, 1] == WORN['canvas'])], rest), 'triangles'); said('done')


if __name__ == '__main__': os.makedirs(f'{a.out}/raw', exist_ok=True); main()
