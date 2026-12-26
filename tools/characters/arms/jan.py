"""Jan's forearms and hands for his own view: python3 tools/characters/arms/jan.py <sniper_animated.glb as downloaded> public/assets/arms/jan.glb
The hands of one recording (skeleton of its own) are put into the rest pose of the skeleton of demo_ak.glb, on which every movement hangs, and get his skin, his shirt and worn brown gloves.
Needs numpy, scipy, Pillow; docs/credits/part1_arms.json says where the model comes from."""
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from glb import Glb, Out

ROOT = Path(__file__).resolve().parents[3]
AK, HERO = ROOT / 'public/assets/arms/demo_ak.glb', ROOT / 'public/assets/characters/hero.glb'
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
    joints = np.where(w > 0, np.array(ia)[j], 0)
    assert joints.min() >= 0
    body = {'POSITION': P, 'NORMAL': N, 'TEXCOORD_0': m['TEXCOORD_0'], 'tri': m['tri'], 'JOINTS_0': joints, 'WEIGHTS_0': w}
    save(ak, bolt, body, A, out)


def save(ak, bolt, body, A, out):
    o = Out()
    J = ak.j['skins'][0]['joints']
    o.j['nodes'] += [{'name': 'jan', 'children': [1, 2]}, {'name': 'jan_arms', 'mesh': 0, 'skin': 0}]
    for i in J:
        x = {k: v for k, v in ak.nodes[i].items() if k in ('name', 'translation', 'rotation', 'scale')}
        kids = [J.index(c) + 2 for c in ak.nodes[i].get('children', []) if c in J]
        o.j['nodes'].append({**x, 'children': kids} if kids else x)
    mat = bolt.j['materials'][3]
    c, r, n = (bolt.picture(mat[a][b]['index']) if b else bolt.picture(mat[a]['index']) for a, b in (('pbrMetallicRoughness', 'baseColorTexture'), ('pbrMetallicRoughness', 'metallicRoughnessTexture'), ('normalTexture', None)))
    c, r, n = o.picture(c), o.picture(r), o.picture(n, 94)
    o.j['materials'].append({'name': 'jan_arms', 'pbrMetallicRoughness': {'baseColorTexture': {'index': c}, 'metallicRoughnessTexture': {'index': r}}, 'occlusionTexture': {'index': r}, 'normalTexture': {'index': n}})
    o.mesh('jan_arms', body, 0)
    back = np.linalg.inv(A).transpose(0, 2, 1).reshape(-1, 16).astype(np.float32)
    o.j['skins'] = [{'joints': [k + 2 for k in range(len(J))], 'skeleton': 2, 'inverseBindMatrices': o.array(back, 'MAT4')}]
    print(out, round(o.save(out) / 1e6, 2), 'MB,', len(body['tri']), 'triangles,', len(J), 'joints')


if __name__ == '__main__':
    main(*sys.argv[1:3])
