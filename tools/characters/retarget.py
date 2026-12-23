"""Turn extracted npz clips into Clip objects on the shared skeleton."""
from lib import *

def rocket(sk, n):
    """Rocketbox clip: same biped, so world rotations carry over directly."""
    d = np.load(f'{W}/clips/{n}.npz'); nm = list(d['names']); M = d['M'].astype(float); F = len(M)
    R = np.broadcast_to(sk.R0, (F,) + sk.R0.shape).copy()
    face = ('Eye', 'Jaw', 'Lip', 'lip', 'Tongue', 'Mouth', 'Masseter', 'Caninus', 'Cheek', 'Nose')
    for b, name in enumerate(sk.names):
        if name in nm and not any(k in name for k in face):
            A = M[:, nm.index(name), :3, :3]; R[:, b] = A / np.linalg.norm(A, axis=1, keepdims=True)
    P = M[:, nm.index('Bip01_Pelvis'), :3, 3] * (PELVIS_Z / .895)
    c = Clip(sk, R, P)
    h = c.i('Head')
    for b, name in enumerate(sk.names):      # face bones follow the head rigidly
        if any(k in name for k in face): c.R[:, b] = np.einsum('fij,jk,kl->fil', c.R[:, h], sk.R0[h].T, sk.R0[b])
    return c

MAP = dict(Pelvis='pelvis', Spine='spine_01', Spine1='spine_02', Spine2='spine_03', Neck='neck_01', Head='head')
for S, s in (('L', 'l'), ('R', 'r')):
    MAP.update({f'{S}_Clavicle': f'clavicle_{s}', f'{S}_UpperArm': f'upperarm_{s}', f'{S}_Forearm': f'lowerarm_{s}', f'{S}_Hand': f'hand_{s}',
                f'{S}_Thigh': f'thigh_{s}', f'{S}_Calf': f'calf_{s}', f'{S}_Foot': f'foot_{s}', f'{S}_Toe0': f'ball_{s}'})
    for i, f in enumerate(('thumb', 'index', 'middle', 'ring', 'pinky')):
        for j in range(3): MAP[f'{S}_Finger{i}{j or ""}'] = f'{f}_0{j + 1}_{s}'

def m2m(sk, n):
    """mesh2motion clip: apply each bone's world delta from its T-pose, after aligning the T-pose with our A-pose."""
    d = np.load(f'{W}/clips/{n}.npz'); nm = list(d['names']); M = d['M'].astype(float); rest = d['rest'].astype(float); F = len(M)
    R = np.zeros((F,) + sk.R0.shape); un = lambda A: A / np.linalg.norm(A, axis=-2, keepdims=True)
    s0 = lambda k: rest[nm.index(k), :3, 3]; t0 = lambda k: sk.p0[sk.idx['Bip01_' + k]]
    def frame(a, b): a = a / np.linalg.norm(a); b = b - a * (a @ b); b /= np.linalg.norm(b); return np.stack([a, b, np.cross(a, b)], 1)
    for b, name in enumerate(sk.names):
        k = name[6:]
        if k not in MAP:
            p = sk.par[b]; R[:, b] = np.einsum('fij,jk,kl->fil', R[:, p], sk.R0[p].T, sk.R0[b]); continue
        j = nm.index(MAP[k]); A = np.eye(3); S, side = k[0], k[0].lower()
        nxt = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot'}.get(k[2:])
        if nxt: A = between(t0(k) - t0(f'{S}_{nxt}'), s0(MAP[k]) - s0(MAP[f'{S}_{nxt}']))
        elif 'Hand' in k or 'Finger' in k:
            T = frame(t0(f'{S}_Finger2') - t0(f'{S}_Hand'), t0(f'{S}_Finger1') - t0(f'{S}_Finger4'))
            Q = frame(s0(f'middle_01_{side}') - s0(f'hand_{side}'), s0(f'index_01_{side}') - s0(f'pinky_01_{side}')); A = Q @ T.T
        D = np.einsum('fij,kj->fik', un(M[:, j, :3, :3]), un(rest[j, :3, :3])); R[:, b] = D @ A @ sk.R0[b]
    hip = lambda X: (X[..., nm.index('thigh_l'), :3, 3] + X[..., nm.index('thigh_r'), :3, 3]) / 2
    sc = PELVIS_Z / hip(rest)[2]; H = hip(M) * sc
    c = Clip(sk, R, H); X = c.fk(); mid = (X[:, c.i('L_Thigh')] + X[:, c.i('R_Thigh')]) / 2; c.P += H - mid; return c
