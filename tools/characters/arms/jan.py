"""Jan's forearms and hands for his own view: python3 tools/characters/arms/jan.py <sniper_animated.glb as downloaded> public/assets/arms/jan.glb
The hands of one recording (skeleton of its own) are put into the rest pose of the skeleton of demo_ak.glb, on which every movement hangs, and get his skin, his shirt and worn brown gloves.
Needs numpy, scipy, Pillow; docs/credits/part1_arms.json says where the model comes from."""
import sys
from pathlib import Path
import numpy as np
from scipy.interpolate import LinearNDInterpolator, NearestNDInterpolator
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

sys.path.insert(0, str(Path(__file__).parent))
from paint import paint
from glb import Glb, Out

ROOT = Path(__file__).resolve().parents[3]
AK, HERO = ROOT / 'public/assets/arms/demo_ak.glb', ROOT / 'public/assets/characters/hero.glb'
LONG, HALF, BEND = 32.11, 1000, -2.0  # forearm; numbers of the islands on the right arm; the sleeve is stretched from here on
EDGE = 30.2  # the sleeve ends so far from the elbow, over the edge of the glove at 30; one unit is 8.5 mm
SLEEVE, SKIN = (24, 25), (11, 13, 14, 15, 16, 17)  # islands of the picture, numbered by their first point
FINGERS = ('thumb', 'point', 'middle', 'ring', 'pink')


def rest(g):
    s = g.j['skins'][0]
    back = g.array(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(np.float64)
    return [g.names[i] for i in s['joints']], np.linalg.inv(back)


def word(n):
    """L_ring2_017 -> L_ring2; the palms have names without a side in one of the two files"""
    n = {'palm_016': 'L_palm_', 'palm_2_040': 'R_palm_'}.get(n, n)
    return '_'.join(n.split('_')[:2])


def fit(ak, bolt):
    """place of every joint of the recording -> place in the rest pose of the AK's skeleton, as one matrix each; None for joints without skin"""
    (na, A), (nb, B) = rest(ak), rest(bolt)
    to = {word(n): i for i, n in enumerate(na)}
    ia = [to.get(word(n), -1) for n in nb]
    M = np.zeros((len(nb), 4, 4))
    for i, n in enumerate(nb):
        w = word(n)
        if ia[i] < 0 or w[2:].rstrip('123') not in (*FINGERS, 'arm', 'elbow', 'wrist'):
            continue
        # fingers bend about x in the recording and about y here
        s = 1 if w[0] == 'L' else -1
        turn = np.array([[0, -s, 0, 0], [s, 0, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1.0]])
        after = {'arm': 'elbow', 'elbow': 'wrist'}.get(w[2:], w[2:-1] + str(int(w[-1]) + 1) if w[-1].isdigit() else '')
        long = 1.0
        if f'{w[:2]}{after}' in to:
            e = next(k for k, q in enumerate(nb) if word(q) == w[:2] + after)
            d = lambda P, a, b: np.linalg.norm(P[a][:3, 3] - P[b][:3, 3])
            long = d(A, ia[i], to[w[:2] + after]) / d(B, i, e)
        M[i] = A[ia[i]] @ turn @ np.diag([1, 1, long, 1]) @ np.linalg.inv(B[i])
    for i, n in enumerate(nb):
        if 'palm' in n:
            M[i] = M[next(k for k, q in enumerate(nb) if word(q) == word(n)[:2] + 'wrist')]
    return na, A, nb, ia, M


def islands(tri, n):
    G = coo_matrix((np.ones(len(tri) * 2), (np.r_[tri[:, 0], tri[:, 1]], np.r_[tri[:, 1], tri[:, 2]])), (n, n))
    return connected_components(G, False)[1]


def finer(m, pick):
    """every picked triangle becomes four"""
    t, new = m['tri'][pick], {}
    n = len(m['POSITION'])
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
    u, k = np.unique(e, axis=0, return_inverse=True)
    k = k.ravel().reshape(3, -1).T + n
    for a in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'W'):
        new[a] = np.concatenate([m[a], (m[a][u[:, 0]] + m[a][u[:, 1]]) / 2])
    new['isle'] = np.concatenate([m['isle'], m['isle'][u[:, 0]]])
    x, y, z = t.T
    p, q, r = k.T
    new['tri'] = np.concatenate([m['tri'][~pick], np.stack([x, p, r, p, y, q, r, q, z, p, q, r], 1).reshape(-1, 3)])
    return new


def smooth(P, tri, use):
    """normals over the seams of the picture"""
    _, w = np.unique(np.round(P, 3), axis=0, return_inverse=True)
    w, t = w.ravel(), tri[use]
    f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]])
    N = np.zeros((w.max() + 1, 3))
    for k in range(3):
        np.add.at(N, w[t[:, k]], f)
    N = N[w]
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def sleeve(m, names, A):
    """The sleeve reaches further down the arm, falls in folds and ends in a turned-up cuff; forearm and sleeve hang on two more bones"""
    m = finer(m, np.isin(m['isle'][m['tri'][:, 0]], SLEEVE) | np.isin(m['isle'][m['tri'][:, 0]], [i + HALF for i in SLEEVE]))
    P, isle, W = m['POSITION'], m['isle'] % HALF, m['W']
    m['along'] = np.zeros(len(P))
    drop = np.zeros(len(P), bool)
    for s, sign in (('L', 1), ('R', -1)):
        side = P[:, 0] * sign > 0
        at = {k: next(i for i, n in enumerate(names) if n.startswith(f'{s}_{k}')) for k in ('arm', 'elbow', 'wrist', 'twist1', 'twist2')}
        E = A[at['elbow']]
        q = (P - E[:3, 3]) @ E[:3, :3]
        a, r, th = -q[:, 2], np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0] * sign)
        skin = side & (isle == 13)
        pts = np.concatenate([np.stack([a[skin], (th[skin] + d) * 5], 1) for d in (-2 * np.pi, 0, 2 * np.pi)])
        val = np.tile(r[skin], 3)
        near, line = NearestNDInterpolator(pts, val), LinearNDInterpolator(pts, val)

        def arm(x, y):
            v = line(x, y * 5)
            return np.where(np.isnan(v), near(x, y * 5), v)

        c = side & np.isin(isle, SLEEVE) & (a > BEND)
        top = a[side & np.isin(isle, SLEEVE)].max()
        b = BEND + (a[c] - BEND) * (EDGE - BEND) / (top - BEND)
        off = r[c] - arm(np.maximum(a[c], 7.2), th[c])
        rim = off < 0.45
        y, k = th[c], np.clip((b - BEND) / 6, 0, 1)
        slant = b + 1.1 * np.sin(y + 0.6) + 0.5 * np.sin(2 * y + b * 0.25)
        fold = np.abs(np.sin(slant * np.pi / 4.1 + 0.4 * np.sin(3 * y))) ** 0.7 * (0.62 + 0.38 * np.sin(y * 1.0 + b * 0.9))
        cuff = np.clip((b - (EDGE - 4.3)) / 0.5, 0, 1)
        loose = np.maximum(off * 0.8, 0.55) + k * (0.15 + (1 - cuff) * 0.75 * fold + cuff * (0.5 + 0.12 * np.sin(5 * y)))
        low = np.where(b > EDGE - 1.2, np.minimum(b, EDGE), b)
        R = arm(np.maximum(low, 7.2), y) + np.where(rim & (b > EDGE - 3), 0.3, np.maximum(loose, 0.6))
        R = np.where(b < 6, r[c] + (R - r[c]) * k, R)
        q[c] = np.stack([np.cos(y) * R * sign, np.sin(y) * R, -b], 1)
        P[c] = q[c] @ E[:3, :3].T + E[:3, 3]
        a = -q[:, 2]
        m['along'][side] = a[side]
        # weights: no upper arm in what lies on the forearm; then the forearm is shared out between elbow and the two new bones
        fore = side & np.isin(isle, (*SLEEVE, 13))
        w = W[fore]
        u = np.clip((a[fore] - 2) / 5, 0, 1)
        w[:, at['elbow']] += w[:, at['arm']] * u
        w[:, at['arm']] *= 1 - u
        u = np.clip((a[fore] - EDGE + 0.5) / 2.5, 0, 1)  # what lies in the sleeve does not bend with the wrist, or it comes through the cloth
        hand = [i for i, n in enumerate(names) if n.startswith((f'{s}_wrist', f'{s}_palm'))]
        w[:, at['elbow']] += (w[:, hand] * (1 - u)[:, None]).sum(1)
        w[:, hand] *= u[:, None]
        x, e = np.clip(a[fore] / 32.11 * 3, 0, 2), w[:, at['elbow']].copy()
        w[:, at['elbow']] = e * np.clip(1 - x, 0, 1)
        w[:, at['twist1']] = e * (1 - np.abs(x - 1)).clip(0, 1)
        w[:, at['twist2']] = e * np.clip(x - 1, 0, 1)
        W[fore] = w
        drop |= skin & (a < EDGE - 3)
    m['tri'] = m['tri'][~drop[m['tri']].all(1)]
    cloth = np.isin(isle, SLEEVE)
    N = smooth(P, m['tri'], cloth[m['tri'][:, 0]])
    m['NORMAL'][cloth] = N[cloth]
    keep = np.unique(m['tri'])
    to = np.zeros(len(P), int)
    to[keep] = np.arange(len(keep))
    m['tri'] = to[m['tri']]
    for k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'W', 'along', 'isle'):
        m[k] = m[k][keep]
    return m


def main(src, out):
    ak, bolt = Glb(AK), Glb(src)
    na, A, nb, ia, M = fit(ak, bolt)
    m = bolt.mesh('arms_arms_0')
    j, w = m['JOINTS_0'].astype(int), m['WEIGHTS_0'].astype(np.float64)
    w /= w.sum(1, keepdims=True)
    T = (w[..., None, None] * M[j]).sum(1)
    P = np.einsum('nij,nj->ni', T[:, :3, :3], m['POSITION']) + T[:, :3, 3]
    N = np.einsum('nij,nj->ni', np.linalg.inv(T[:, :3, :3]).transpose(0, 2, 1), m['NORMAL'])
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    ia = np.array(ia)
    assert ia[j[w > 0]].min() >= 0
    names, bones = list(na), list(A)
    for side in 'LR':
        e = next(i for i, n in enumerate(na) if n.startswith(side + '_elbow'))
        for k in (1, 2):
            names.append(f'{side}_twist{k}')
            bones.append(A[e] @ np.array([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, -LONG * k / 3], [0, 0, 0, 1.0]]))
    W = np.zeros((len(P), len(names)))
    np.add.at(W, (np.arange(len(P))[:, None], np.maximum(ia[j], 0)), w)
    isle = islands(m['tri'], len(P))
    isle = np.where(P[:, 0] > 0, isle, 0)
    # the right arm is the left one mirrored: its islands get the numbers of the left ones by their place in the picture
    u = {k: m['TEXCOORD_0'][isle == k].mean(0) for k in np.unique(isle) if k}
    raw = islands(m['tri'], len(P))
    for k in np.unique(raw[P[:, 0] < 0]):
        c = m['TEXCOORD_0'][raw == k].mean(0)
        isle[raw == k] = HALF + min(u, key=lambda q: np.abs(u[q] - c).sum())
    body = sleeve({'POSITION': P, 'NORMAL': N, 'TEXCOORD_0': m['TEXCOORD_0'], 'tri': m['tri'], 'W': W, 'isle': isle}, names, bones)
    four = np.argsort(-body['W'], 1)[:, :4]
    body['WEIGHTS_0'], body['JOINTS_0'] = np.take_along_axis(body['W'], four, 1), four
    body['isle'] %= HALF
    save(ak, bolt, body, np.stack(bones), out)


def save(ak, bolt, body, A, out):
    o = Out()
    J = ak.j['skins'][0]['joints']
    o.j['nodes'] += [{'name': 'jan', 'children': [1, 2]}, {'name': 'jan_arms', 'mesh': 0, 'skin': 0}]
    for i in J:
        x = {k: v for k, v in ak.nodes[i].items() if k in ('name', 'translation', 'rotation', 'scale')}
        kids = [J.index(c) + 2 for c in ak.nodes[i].get('children', []) if c in J]
        if '_elbow' in x['name']:
            kids += [len(J) + 2 + 'LR'.index(x['name'][0]) * 2, len(J) + 3 + 'LR'.index(x['name'][0]) * 2]
        o.j['nodes'].append({**x, 'children': kids} if kids else x)
    for side in 'LR':
        o.j['nodes'] += [{'name': f'{side}_twist{k}', 'translation': [0, 0, -LONG * k / 3]} for k in (1, 2)]
    c, r, n = (o.picture(im, q) for im, q in zip(paint(bolt, body, SLEEVE, SKIN, EDGE, HERO), (88, 80, 88)))
    o.j['materials'].append({'name': 'jan_arms', 'pbrMetallicRoughness': {'baseColorTexture': {'index': c}, 'metallicRoughnessTexture': {'index': r}}, 'occlusionTexture': {'index': r}, 'normalTexture': {'index': n}})
    o.mesh('jan_arms', body, 0)
    back = np.linalg.inv(A).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
    o.j['skins'] = [{'joints': [k + 2 for k in range(len(A))], 'skeleton': 2, 'inverseBindMatrices': o.array(back, 'MAT4')}]
    print(out, round(o.save(out) / 1e6, 2), 'MB,', len(body['tri']), 'triangles,', len(A), 'joints')


if __name__ == '__main__':
    main(*sys.argv[1:3])
