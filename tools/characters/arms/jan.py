"""Jan's forearms and hands for his own view, taken from his body: bare hands, wool sleeves, leather cuffs.

  python3 tools/characters/arms/jan.py <work: body.npz> <out of ../jan/build.py: dress.pkl> <pictures of ../jan/cloth.py; hand and jacket may be larger ones> public/assets/arms/jan.glb

They are put into the rest pose of the skeleton of demo_ak.glb, on which every movement hangs. One picture holds the hand (both use the left one) and below it the sleeve."""
import pickle
import sys
from pathlib import Path

import bpy
import cv2
import numpy as np
from PIL import Image

HERE, ROOT = Path(__file__).resolve().parent, Path(__file__).resolve().parents[3]
sys.path[:0] = [str(HERE), str(HERE.parent / 'jan')]
import skin
import wear
from glb import Glb, Out

LONG = 32.11  # forearm; one unit is about 7.6 mm of him
FINGERS = ('thumb', 'point', 'middle', 'ring', 'pink')
WIDE, HAND, SLEEVE = 2048, 2048, 1024
BOX = (0.006, 0.618, 0.490, 0.915)  # the left sleeve in the picture of the jacket; the right one lies 0.492 further
HIGH, SHOULDER = 0.17, 0.285  # above the elbow, in metres: the sleeve of his jacket is kept up to the first and goes on as a plain tube up to the second
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def frame(d, p):
    d = unit(d)
    p = unit(p - d * (p @ d))
    return np.stack([d, p, np.cross(d, p)], 1)


def fit(ak, suit, bind):
    """his joints -> the joints of the gun's skeleton, one matrix each; the palm looks the same way in both"""
    s = ak.j['skins'][0]
    names = [ak.names[i] for i in s['joints']]
    A = np.linalg.inv(ak.array(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(np.float64))
    M, to = {}, {}
    for S, sign in (('L', 1), ('R', -1)):
        at = lambda k: next(i for i, n in enumerate(names) if n.startswith(f'{S}_{k}'))
        theirs = lambda k: A[at(k)][:3, 3]
        mine = lambda k: suit.joint[f'{S}_{k}']
        palm = lambda wrist, middle, first, last: -sign * np.cross(middle - wrist, last - first)
        pa, pb = palm(*map(theirs, ('wrist', 'middle1', 'point1', 'pink1'))), palm(*map(mine, ('Hand', 'Finger2', 'Finger1', 'Finger4')))
        size = np.mean([np.linalg.norm(theirs(a) - theirs(b)) / np.linalg.norm(mine(c) - mine(d)) for a, b, c, d in (('wrist', 'middle1', 'Hand', 'Finger2'), ('point1', 'pink1', 'Finger1', 'Finger4'))])

        def join(joint, bone, da, db, pa, pb):
            long = np.linalg.norm(da) / np.linalg.norm(db) if np.linalg.norm(db) > 0.03 or 'Finger' in bone else size
            m = np.eye(4)
            m[:3, :3] = frame(da, pa) @ np.diag([long, size, size]) @ frame(db, pb).T
            m[:3, 3] = theirs(joint) - m[:3, :3] @ mine(bone)
            i = suit.names.index(f'{S}_{bone}')
            M[i], to[i] = m, at(joint)

        join('arm', 'UpperArm', theirs('elbow') - theirs('arm'), mine('Forearm') - mine('UpperArm'), pa, pb)
        join('elbow', 'Forearm', theirs('wrist') - theirs('elbow'), mine('Hand') - mine('Forearm'), pa, pb)
        join('wrist', 'Hand', theirs('middle1') - theirs('wrist'), mine('Finger2') - mine('Hand'), pa, pb)
        for f, name in enumerate(FINGERS):
            for k in range(3):
                bone = f'Finger{f}' + ('' if k == 0 else str(k))
                a, b = A[at(f'{name}{k + 1}')], bind[suit.names.index(f'{S}_{bone}')]
                if k < 2:
                    da, db = theirs(f'{name}{k + 2}') - a[:3, 3], mine(f'Finger{f}{k + 1}') - mine(bone)
                else:  # the last ones have nothing after them
                    da, db = -a[:3, 2] * size * 0.02, wear.up(b[:3, 0][None])[0] * 0.02
                join(f'{name}{k + 1}', bone, da, db, sign * a[:3, 0], wear.up(b[:3, 1][None])[0])
    return names, A, M, to


def fewer(piece, share):
    """the same piece with fewer triangles"""
    o = piece.object()
    m = o.modifiers.new('t', 'TRIANGULATE')
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = share
    p = wear.Piece.take(o, piece.names, piece.name)
    bpy.data.objects.remove(o)
    return p


def part(piece, keep):
    """only the faces of these points, and their number"""
    pick = [i for i, f in enumerate(piece.faces) if keep[f].all()]
    faces = [piece.faces[i] for i in pick]
    used, inv = np.unique(np.concatenate(faces), return_inverse=True)
    at = np.cumsum([0] + [len(f) for f in faces])
    p = wear.Piece(piece.name, piece.points[used], [inv[a:b].tolist() for a, b in zip(at, at[1:])], piece.weights[used], piece.names)
    p.uv = [piece.uv[i] for i in pick]
    return p


def longer(sleeve, d, elbow, shift, sides=40, rows=4):
    """a plain tube from the open upper end of the sleeve to the shoulder, or a blow with the rifle would show that end"""
    turn = frame(d, np.array([0.0, 0.0, 1.0]))
    p = (sleeve.points - elbow) @ turn
    rim = np.flatnonzero(p[:, 0] > HIGH - 0.03)
    mid = (p[rim, 1:].max(0) + p[rim, 1:].min(0)) / 2
    angle, r = np.arctan2(*(p[rim, 1:] - mid).T), np.linalg.norm(p[rim, 1:] - mid, axis=1)
    want = np.arange(sides) / sides * 2 * np.pi - np.pi
    near = np.abs((angle[:, None] - want + np.pi) % (2 * np.pi) - np.pi) < 0.25
    wide = np.array([r[k].max() for k in near.T])
    wide = sum(np.roll(wide, k) for k in (-1, 0, 1)) / 3 + 0.002
    n, k = len(sleeve.points), np.linspace(0, 1, rows)
    along = HIGH - 0.02 + k * (SHOULDER - HIGH + 0.02)
    ring = np.stack([np.sin(want), np.cos(want)], 1) * wide[:, None]
    q = np.concatenate([np.c_[np.full(sides, a), mid + ring * (1 - 0.2 * t)] for a, t in zip(along, k)])
    v = BOX[3] - 0.035 - 0.10 * np.abs(want) / np.pi  # there and back again over the plain wool above the elbow, so there is no seam
    at = lambda a, b: n + a * sides + b % sides
    uv = lambda a, b: [0.12 + shift + (along[a] - along[0]) * 0.7, v[b % sides]]
    for a in range(rows - 1):
        for b in range(sides):
            c = [(a, b), (a + 1, b), (a + 1, b + 1), (a, b + 1)]
            sleeve.faces.append([at(*x) for x in c])
            sleeve.uv.append(np.array([uv(*x) for x in c]))
    sleeve.points = np.r_[sleeve.points, elbow + q @ turn.T]
    sleeve.weights = np.r_[sleeve.weights, np.repeat(sleeve.weights[rim].mean(0)[None], len(q), 0)]


def pieces(D, suit):
    """hands, sleeves and cuffs in his own space, uv already in the common picture"""
    out, high = [], HAND + SLEEVE
    hands = fewer(next(x for x in D['head']['skin'] if x.name == 'hands'), 0.62)
    hands.uv = [np.c_[t[:, 0] * HAND / WIDE, t[:, 1] * HAND / high] for t in hands.uv]
    out.append((hands, 'skin'))
    wool = next(x for x in D['jacket']['wool'] if x.name == 'jacket')
    half = len(D['jacket']['flat'][0].points)
    for S, sign in (('L', 1), ('R', -1)):
        a, b = suit.joint[f'{S}_Forearm'], suit.joint[f'{S}_Hand']
        d, up = unit(b - a), unit(suit.joint[f'{S}_UpperArm'] - a)
        far = lambda p: (p - a) @ d
        r = lambda p: np.linalg.norm(p - a - far(p)[:, None] * d, axis=1)
        i = np.arange(len(wool.points))
        fore = (wool.points[:, 0] * sign > 0.2) & (far(wool.points) > 0.05)
        layer = (i < half) if r(wool.points[fore & (i < half)]).mean() > r(wool.points[fore & (i >= half)]).mean() else (i >= half)
        shift = 0 if sign > 0 else 0.492
        inside = {i for f, t in zip(wool.faces, wool.uv) if ((t >= [BOX[0] + shift, BOX[1]]) & (t <= [BOX[2] + shift, BOX[3]])).all() for i in f}
        sleeve = part(wool, layer & np.isin(i, list(inside)) & ((wool.points - a) @ up < HIGH))
        sleeve = fewer(sleeve, 0.12)
        longer(sleeve, up, a, shift)
        cuff = next(x for x in D['jacket']['leather'] if x.name == f'cuff{S}')
        for x in (sleeve, cuff):
            x.uv = [np.c_[(t[:, 0] - shift - BOX[0]) / (BOX[2] - BOX[0]), (HAND + np.clip((t[:, 1] - BOX[1]) / (BOX[3] - BOX[1]), 0, 1) * SLEEVE) / high] for t in x.uv]
            out.append((x, 'cuff' if x.name.startswith('cuff') else 'wool'))
        inside = wear.Piece('lining', cuff.points, [f[::-1] for f in cuff.faces], cuff.weights, cuff.names)  # one looks into it from the front
        axis = a + far(cuff.points)[:, None] * d
        inside.points = cuff.points - unit(cuff.points - axis) * 0.0022
        inside.uv = [u[::-1] for u in cuff.uv]
        out.append((inside, 'cuff'))
    return out


def build(D, suit, names, A, M, to):
    """all pieces as one mesh on the skeleton of the gun, two more joints in each forearm"""
    names, bones = list(names), list(A)
    for S in 'LR':
        e = next(i for i, n in enumerate(names) if n.startswith(S + '_elbow'))
        for k in (1, 2):
            names.append(f'{S}_twist{k}')
            m = np.eye(4)
            m[2, 3] = -LONG * k / 3
            bones.append(A[e] @ m)
    P, N, T, W, F, kind, n = [], [], [], [], [], [], 0
    use = sorted(M)
    mats, target = np.stack([M[i] for i in use]), np.array([to[i] for i in use])
    for x, what in pieces(D, suit):
        w = x.weights[:, use].copy()
        S = np.where(x.points[:, 0] > 0, 0, 1)
        for i, bone in enumerate(use):  # nothing of the other arm
            w[:, i] *= S == 'LR'.index(suit.names[bone][0])
        far = np.zeros(len(x.points))
        for k, s in enumerate('LR'):
            a, b = suit.joint[f'{s}_Forearm'], suit.joint[f'{s}_Hand']
            q = (x.points - a) @ (b - a) / ((b - a) @ (b - a))
            far = np.where(S == k, q, far)
        if what != 'skin':  # the sleeve hangs on the forearm alone, the elbow bends softly
            w[:] = 0
            for k, s in enumerate('LR'):
                u = np.clip((far + 0.10) / 0.28, 0, 1)
                u = u * u * (3 - 2 * u)
                w[S == k, use.index(suit.names.index(f'{s}_Forearm'))] = u[S == k]
                w[S == k, use.index(suit.names.index(f'{s}_UpperArm'))] = 1 - u[S == k]
        else:
            for k, s in enumerate('LR'):  # what lies in the sleeve does not bend with the wrist
                h, f = use.index(suit.names.index(f'{s}_Hand')), use.index(suit.names.index(f'{s}_Forearm'))
                u = np.where(S == k, np.clip((far - 0.90) / 0.14, 0, 1), 1)
                w[:, f] += w[:, h] * (1 - u)
                w[:, h] *= u
        w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
        q = np.einsum('ni,ijk,nk->nj', w, mats, np.c_[x.points, np.ones(len(x.points))])[:, :3]
        joint = np.zeros((len(q), len(names)))
        np.add.at(joint.T, target, w.T)
        for s in 'LR':  # the forearm is shared out between the elbow and the two new joints
            e, t1, t2 = (next(i for i, n_ in enumerate(names) if n_.startswith(f'{s}_{k}')) for k in ('elbow', 'twist1', 'twist2'))
            z, all_ = np.clip(far * 3, 0, 2), joint[:, e].copy()
            joint[:, e], joint[:, t1], joint[:, t2] = all_ * np.clip(1 - z, 0, 1), all_ * (1 - np.abs(z - 1)).clip(0, 1), all_ * np.clip(z - 1, 0, 1)
        tri = np.array([(f[0], f[j], f[j + 1]) for f in x.faces for j in range(1, len(f) - 1)])
        uv = np.array([(t[0], t[j], t[j + 1]) for f, t in zip(x.faces, x.uv) for j in range(1, len(f) - 1)])
        flat = np.cross(q[tri[:, 1]] - q[tri[:, 0]], q[tri[:, 2]] - q[tri[:, 0]])
        normal = np.zeros_like(q)
        for k in range(3):
            np.add.at(normal, tri[:, k], flat)
        corner = np.c_[tri.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 16384)]  # a point for each place in the picture
        _, first, back = np.unique(corner, axis=0, return_index=True, return_inverse=True)
        v = tri.reshape(-1)[first]
        P.append(q[v]), N.append(unit(normal)[v]), T.append(uv.reshape(-1, 2)[first]), W.append(joint[v]), F.append(back.reshape(-1, 3) + n), kind.append(np.full(len(v), ('skin', 'wool', 'cuff').index(what)))
        n += len(v)
    four = np.argsort(-np.concatenate(W), 1)[:, :4]
    return names, np.stack(bones), dict(POSITION=np.concatenate(P), NORMAL=np.concatenate(N), TEXCOORD_0=np.concatenate(T), tri=np.concatenate(F), JOINTS_0=four, WEIGHTS_0=np.take_along_axis(np.concatenate(W), four, 1), kind=np.concatenate(kind))


def shade(m, rays=48):
    """how much of the surroundings each point sees"""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromPolygons(m['POSITION'].tolist(), m['tri'].tolist())
    rng = np.random.default_rng(3)
    way = unit(rng.normal(size=(rays, 3)))
    out = np.zeros(len(m['POSITION']))
    for i, (p, n) in enumerate(zip(m['POSITION'], m['NORMAL'])):
        d = unit(way + n * 1.05)
        o = Vector(p + n * 0.06)
        out[i] = np.mean([tree.ray_cast(o, Vector(a), 14.0)[0] is None for a in d])
    return np.clip(out, 0, 1)


def pictures(folder, m, seen):
    """colour, shade and roughness, bumps: the hand above, the sleeve below; as his body shows them (src/actors/jan.ts)"""
    read = lambda name: cv2.imread(f'{folder}/{name}.jpg')[:, :, ::-1]
    size = lambda a, w, h: cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA if a.shape[1] > w else cv2.INTER_CUBIC)

    def sleeve(name):
        a = read(name)
        s = a.shape[0]
        return size(a[int(BOX[1] * s) : int(BOX[3] * s), int(BOX[0] * s) : int(BOX[2] * s)], WIDE, SLEEVE)

    lin = lambda a: skin.linear(a.astype(np.float32) / 255)
    hand, cloth = lin(size(read('hand_col'), HAND, HAND)), lin(sleeve('jacket_col'))
    g = (hand @ [0.3, 0.59, 0.11])[..., None]
    hand = (hand * 0.86 + 0.14 * g * [1.06, 0.99, 0.93]) * [0.93, 0.825, 0.755]
    g = skin.soft((cloth @ [0.3, 0.59, 0.11] - 0.03) / 0.17)[..., None]
    cloth = cloth * (np.array([0.93, 0.94, 0.96]) * (1 - g) + np.array([0.56, 0.60, 0.65]) * g)
    cloth = cloth * [2.0, 1.66, 1.46]  # his own program lifts dark cloth in the shade, the one of the guns does not
    hand = hand * [1.0, 0.95, 0.86]
    hand = hand * 0.72 + 0.28 * (hand @ [0.3, 0.59, 0.11])[..., None]  # by a fire skin turns red in that program
    colour = skin.srgb(np.concatenate([hand, cloth])) * 255
    normal = np.concatenate([size(read('hand_nor'), HAND, HAND), sleeve('jacket_nor')])
    h, w = colour.shape[0] // 2, WIDE // 2
    rough = np.concatenate([size(read('hand_rough'), w, h - SLEEVE // 2)[..., 1].astype(np.float32) / 255, size(sleeve('jacket_rough'), w, SLEEVE // 2)[..., 1].astype(np.float32) / 255])
    corner = m['TEXCOORD_0'][m['tri']] * [w, h]
    who, a, b, _ = skin.raster(corner.astype(np.float64), np.zeros((len(corner), 3)), w, h)
    ao = skin.spread(m['tri'], seen[:, None].astype(np.float32), who, a, b)
    ao = skin.fill(np.repeat(ao, 3, 2), who >= 0)[..., 0]
    pic = lambda q: Image.fromarray(np.clip(np.round(q), 0, 255).astype(np.uint8))
    return pic(colour), pic(np.stack([ao, rough, np.zeros_like(ao)], 2) * 255), pic(normal)


def main(work, made, folder, out):
    ak, suit = Glb(ROOT / 'public/assets/arms/demo_ak.glb'), wear.Suit(f'{work}/body.npz')
    names, bones, m = build(pickle.load(open(f'{made}/dress.pkl', 'rb')), suit, *fit(ak, suit, np.load(f'{work}/body.npz')['bind']))
    o, J = Out(), ak.j['skins'][0]['joints']
    o.j['nodes'] += [{'name': 'jan', 'children': [1, 2]}, {'name': 'jan_arms', 'mesh': 0, 'skin': 0}]
    for i in J:
        x = {k: v for k, v in ak.nodes[i].items() if k in ('name', 'translation', 'rotation', 'scale')}
        kids = [J.index(c) + 2 for c in ak.nodes[i].get('children', []) if c in J]
        if '_elbow' in x['name']:
            kids += [len(J) + 2 + 'LR'.index(x['name'][0]) * 2, len(J) + 3 + 'LR'.index(x['name'][0]) * 2]
        o.j['nodes'].append({**x, 'children': kids} if kids else x)
    o.j['nodes'] += [{'name': f'{s}_twist{k}', 'translation': [0, 0, -LONG * k / 3]} for s in 'LR' for k in (1, 2)]
    c, r, n = (o.picture(im, q) for im, q in zip(pictures(folder, m, shade(m)), (86, 80, 86)))
    o.j['materials'].append({'name': 'jan_arms', 'pbrMetallicRoughness': {'baseColorTexture': {'index': c}, 'metallicRoughnessTexture': {'index': r}}, 'occlusionTexture': {'index': r}, 'normalTexture': {'index': n}})
    o.mesh('jan_arms', m, 0)
    back = np.linalg.inv(bones).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
    o.j['skins'] = [{'joints': [k + 2 for k in range(len(bones))], 'skeleton': 2, 'inverseBindMatrices': o.array(back, 'MAT4')}]
    print(out, round(o.save(out) / 1e6, 2), 'MB,', len(m['tri']), 'triangles,', len(bones), 'joints')


if __name__ == '__main__':
    main(*sys.argv[1:5])
