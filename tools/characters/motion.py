"""Recorded motion on the game's skeleton, in numpy alone: reads bvh and the npz of takes.py, turns every bone the way it turned in the recording, and holds the feet to the ground."""
import json, struct, re, os
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
HERE = os.path.dirname(os.path.abspath(__file__)); FPS = 30
BODY = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s}_{b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
I = {b: i for i, b in enumerate(BODY)}

def q2m(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(np.shape(x) + (3, 3))
def m2q(M):
    M = np.asarray(M, float); t = np.stack([1 + M[..., 0, 0] - M[..., 1, 1] - M[..., 2, 2], 1 - M[..., 0, 0] + M[..., 1, 1] - M[..., 2, 2], 1 - M[..., 0, 0] - M[..., 1, 1] + M[..., 2, 2], 1 + M[..., 0, 0] + M[..., 1, 1] + M[..., 2, 2]], -1)
    k = t.argmax(-1); a, b, c = M[..., 2, 1] - M[..., 1, 2], M[..., 0, 2] - M[..., 2, 0], M[..., 1, 0] - M[..., 0, 1]; d, e, f = M[..., 1, 0] + M[..., 0, 1], M[..., 0, 2] + M[..., 2, 0], M[..., 2, 1] + M[..., 1, 2]
    Q = np.stack([np.stack([t[..., 0], d, e, a], -1), np.stack([d, t[..., 1], f, b], -1), np.stack([e, f, t[..., 2], c], -1), np.stack([a, b, c, t[..., 3]], -1)], -2)
    q = np.take_along_axis(Q, k[..., None, None].repeat(4, -1), -2)[..., 0, :]; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def rot(axis, a):
    a = np.asarray(a, float); q = np.zeros(a.shape + (4,)); q[..., 'xyz'.index(axis)] = np.sin(a / 2); q[..., 3] = np.cos(a / 2); return q2m(q)
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def between(a, b):
    """The shortest turn from a to b, for lists of directions."""
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); a, b = np.broadcast_arrays(a, b); q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1); return q2m(unit(q))

class Skeleton:
    """The rest pose of the game's people, from anims.glb: y up, looking along +z, metres."""
    def __init__(s, path=f'{HERE}/../../public/assets/characters/anims.glb'):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; N = json.loads(b[20:20 + n])['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}
        at = {x['name']: i for i, x in enumerate(N)}; R, P = {}, {}
        def go(i):
            if i in R: return
            r, p = q2m(N[i].get('rotation', [0, 0, 0, 1])), np.array(N[i].get('translation', [0, 0, 0.]))
            if i in par: go(par[i]); p = P[par[i]] + R[par[i]] @ p; r = R[par[i]] @ r
            R[i], P[i] = r, p
        for i in range(len(N)): go(i)
        ids = [at['Bip01_' + b] for b in BODY]; s.R0 = np.array([R[i] for i in ids]); s.p0 = np.array([P[i] for i in ids]); s.par = []
        for i in ids:
            p = par[i]
            while p in par and p not in ids: p = par[p]
            s.par.append(ids.index(p) if p in ids else -1)
        s.off = np.array([s.p0[i] if p < 0 else s.R0[p].T @ (s.p0[i] - s.p0[p]) for i, p in enumerate(s.par)]); s.leg = sum(np.linalg.norm(s.off[I[f'L_{b}']]) for b in ('Calf', 'Foot'))
    def fk(s, R, hip):
        X = np.zeros(R.shape[:2] + (3,)); X[:, 0] = hip
        for i in range(1, len(BODY)): X[:, i] = X[:, s.par[i]] + np.einsum('fij,j->fi', R[:, s.par[i]], s.off[i])
        return X

def read_npz(f):
    d = np.load(f); M = d['M'].astype(float); r = d['rest'].astype(float); un = lambda A: A / np.linalg.norm(A, axis=-2, keepdims=True)
    return dict(names=d['names'].tolist(), R=un(M[:, :, :3, :3]), P=M[:, :, :3, 3], R0=un(r[:, :3, :3]), p0=r[:, :3, 3])
def read_bvh(f, unit_m, fps=FPS):
    L = open(f).read().split('\n'); names, off, par, order, stack, new, i = [], [], [], [], [], -1, 0
    while not L[i].strip().startswith('MOTION'):
        w = L[i].split(); i += 1
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): new = len(names); names.append(w[1]); par.append(stack[-1] if stack else -1); off.append(None)
        elif w[0] == 'End': new = -1
        elif w[0] == '{': stack.append(new)
        elif w[0] == '}': stack.pop()
        elif w[0] == 'OFFSET' and stack[-1] >= 0: off[stack[-1]] = [float(x) for x in w[1:4]]
        elif w[0] == 'CHANNELS': order += [(stack[-1], c) for c in w[2:]]
    dt = float(L[i + 2].split()[2]); D = np.array([l.split() for l in L[i + 3:] if l.strip()], float); step = 1 / fps / dt; T = np.arange(0, len(D) - 1, step); even = abs(step - round(step)) < 0.02
    if even: D = D[np.round(T).astype(int)]
    n = len(names); loc = np.broadcast_to(np.eye(3), (len(D), n, 3, 3)).copy(); pos = np.broadcast_to(np.array(off, float), (len(D), n, 3)).copy()
    for c, (j, k) in enumerate(order):
        if k.endswith('position'): pos[:, j, 'XYZ'.index(k[0])] = D[:, c]
        else: loc[:, j] = loc[:, j] @ rot(k[0].lower(), np.radians(D[:, c]))
    R, P = np.zeros_like(loc), np.zeros_like(pos); p0 = np.zeros((n, 3))
    for j in range(n):
        p = par[j]; R[:, j] = loc[:, j] if p < 0 else R[:, p] @ loc[:, j]; P[:, j] = pos[:, j] if p < 0 else P[:, p] + np.einsum('fij,fj->fi', R[:, p], pos[:, j]); p0[j] = 0 if p < 0 else p0[p] + off[j]
    if not even:   # between two recorded moments: a smooth curve, not the nearest one, which makes hands and feet stutter
        q = m2q(R); q = np.concatenate([q[:1], q[1:] * np.cumprod(np.where((q[1:] * q[:-1]).sum(-1, keepdims=True) < 0, -1, 1), 0)]); at = np.arange(len(D)); R, P = q2m(unit(CubicSpline(at, q)(T))), CubicSpline(at, P)(T)
    return dict(names=names, R=R, P=P * unit_m, R0=np.broadcast_to(np.eye(3), (n, 3, 3)), p0=p0 * unit_m)

def sides(d): return {f'{S}_{k}': v.replace('*', s) for S, s in d['side'].items() for k, v in d['limb'].items()}
ROCKET = {b: 'Bip01_' + b for b in BODY}
O3DE = dict(Pelvis='C_pelvis_JNT', Spine='C_spine_02_JNT', Spine1='C_spine_03_JNT', Spine2='C_spine_04_JNT', Neck='C_neck_01_JNT', Head='C_head_JNT', **sides(dict(side=dict(L='L', R='R'), limb=dict(Clavicle='*_clavicle_JNT', UpperArm='*_arm_JNT', Forearm='*_elbow_JNT', Hand='*_wrist_JNT', Thigh='*_leg_JNT', Calf='*_knee_JNT', Foot='*_foot_JNT', Toe0='*_toe_JNT'))))
XSENS = dict(Pelvis='Hips', Spine='Chest', Spine1='Chest2', Spine2='Chest4', Neck='Neck', Head='Head', **sides(dict(side=dict(L='Left', R='Right'), limb=dict(Clavicle='*Collar', UpperArm='*Shoulder', Forearm='*Elbow', Hand='*Wrist', Thigh='*Hip', Calf='*Knee', Foot='*Ankle', Toe0='*Toe'))))
ACCAD = dict(Pelvis='Hips', Spine='ToSpine', Spine1='Spine', Spine2='Spine1', Neck='Neck', Head='Head', **sides(dict(side=dict(L='Left', R='Right'), limb=dict(Clavicle='*Shoulder', UpperArm='*Arm', Forearm='*ForeArm', Hand='*Hand', Thigh='*UpLeg', Calf='*Leg', Foot='*Foot', Toe0='*ToeBase'))))

def retarget(sk, t, table, same=False):
    """World turns of our bones and the way of the hips. `same`: the recording stands on our own skeleton."""
    at = [t['names'].index(table[b]) for b in BODY]; R = t['R'][:, at]; P = t['P'][:, at]; R0 = t['R0'][at]; p0 = t['p0'][at]
    leg = np.linalg.norm(p0[I['L_Calf']] - p0[I['L_Thigh']]) + np.linalg.norm(p0[I['L_Foot']] - p0[I['L_Calf']]); k = sk.leg / leg
    if same: out = R.copy()
    else:
        out = np.zeros_like(R); D = np.einsum('fbij,bkj->fbik', R, R0); fwd = np.cross(p0[I['L_Thigh']] - p0[I['R_Thigh']], [0, 1, 0]); turn = np.eye(3) if fwd[2] > 0 else rot('y', np.pi)
        for b, n in enumerate(BODY):
            A = np.eye(3); nxt = {'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot', 'Foot': 'Toe0', 'Clavicle': 'UpperArm'}.get(n[2:])
            if nxt:
                a, c = sk.p0[I[n[:2] + nxt]] - sk.p0[b], p0[I[n[:2] + nxt]] - p0[b]
                if n.endswith('Foot'): a, c = a * [1, 0, 1], c * [1, 0, 1]
                A = between(a, turn @ c)
            elif n.endswith('Hand'): A = between(sk.p0[b] - sk.p0[I[n[:2] + 'Forearm']], turn @ (p0[b] - p0[I[n[:2] + 'Forearm']]))
            elif n.endswith('Toe0'): f = n[:2] + 'Foot'; A = between((sk.p0[b] - sk.p0[I[f]]) * [1, 0, 1], turn @ ((p0[b] - p0[I[f]]) * [1, 0, 1]))
            out[:, b] = np.einsum('fij,jk,kl->fil', D[:, b], turn.T @ A, sk.R0[b])
    hip = (P[:, I['L_Thigh']] + P[:, I['R_Thigh']]) / 2 * k; X = sk.fk(out, np.zeros((len(out), 3))); mid = (X[:, I['L_Thigh']] + X[:, I['R_Thigh']]) / 2
    return out, hip - mid, k

def solve(sk, R, hip, side, goal):
    """Two-bone reach of a leg to where the ankle should be; the foot keeps its turn."""
    X = sk.fk(R, hip); a, b, c = (I[f'{side}_{n}'] for n in ('Thigh', 'Calf', 'Foot')); A, B, C = X[:, a], X[:, b], X[:, c]; l1, l2 = np.linalg.norm(sk.off[b]), np.linalg.norm(sk.off[c])
    d = goal - A; L = np.clip(np.linalg.norm(d, axis=-1, keepdims=True), 0.1, (l1 + l2) * 0.9995); d = unit(d); ca = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); o = unit(C - A); pole = (B - A) - o * ((B - A) * o).sum(-1, keepdims=True)
    fwd = R[:, 0] @ sk.R0[0].T @ np.array([0, 0, 1.]); pole = pole + 0.02 * fwd; pole = unit(pole - d * (pole * d).sum(-1, keepdims=True)); nb = A + d * l1 * ca + pole * l1 * np.sqrt(1 - ca * ca); nc = A + d * L
    Q = between(B - A, nb - A); R[:, a] = Q @ R[:, a]; R[:, b] = Q @ R[:, b]; e = np.einsum('fij,fj->fi', Q, C - B); R[:, b] = between(e, nc - nb) @ R[:, b]

def runs(m, least):
    """Beginnings and ends of the true stretches that last long enough."""
    e = np.flatnonzero(np.diff(np.concatenate([[0], m.astype(int), [0]]))); return [(a, b) for a, b in zip(e[::2], e[1::2]) if b - a >= least]

def ground(sk, R, hip, fast=None, lift=(0.005, 0.012)):
    """Finds when each foot stands, puts the floor at 0 and takes the last sliding out. Returns contacts (frames, 2). Slower than `fast` a foot stands: 0.45 m/s, and in a run 0.3 of his speed, since there it comes to rest for a moment only. `lift`: how far below and above the floor the ball of a standing foot may stay."""
    if fast is None: fast = np.clip(0.3 * np.median(np.linalg.norm(np.diff(hip[:, [0, 2]], axis=0), axis=1)) * FPS, 0.45, 1.5)
    X = sk.fk(R, hip); ank0, toe0 = sk.p0[I['L_Foot'], 1], sk.p0[I['L_Toe0'], 1]; low = np.minimum(X[:, I['L_Toe0'], 1], X[:, I['R_Toe0'], 1]); hip[:, 1] += toe0 - np.percentile(low, 20); X = sk.fk(R, hip); C = np.zeros((len(R), 2), bool)
    for s, S in enumerate('LR'):
        T, A = X[:, I[S + '_Toe0']], X[:, I[S + '_Foot']]; vt, va = (np.linalg.norm(np.gradient(gaussian_filter1d(Y[:, [0, 2]], 0.7, axis=0), axis=0), axis=-1) * FPS for Y in (T, A))
        m = ((vt < fast) & (T[:, 1] < toe0 + 0.05)) | ((va < fast) & (A[:, 1] < ank0 + 0.045)); m = gaussian_filter1d(m.astype(float), 1) > 0.5
        for a, b in runs(~m, 1):
            if b - a < 3 and a > 0 and b < len(m): m[a:b] = True
        goal = A.copy(); w = np.zeros((len(m), 3))
        for a, b in runs(m, 3):
            C[a:b, s] = True; spot = np.median(T[a:b], axis=0); spot[1] = np.clip(spot[1], toe0 - lift[0], toe0 + lift[1]); d = spot - T[a:b]; w[a:b] = d
            for k in range(1, 5):   # eased in and out of the hold
                e = (1 - k / 5) ** 2 * (1 + 2 * k / 5)
                if a - k >= 0 and not m[a - k]: w[a - k] = d[0] * e
                if b + k - 1 < len(m) and not m[b + k - 1]: w[b + k - 1] = d[-1] * e
        goal += w; under = np.minimum(0, (T + w)[:, 1] - (toe0 - 0.004)); goal[:, 1] -= under; under = np.minimum(0, goal[:, 1] - (ank0 - 0.012)); goal[:, 1] -= under; solve(sk, R, hip, S, goal)
    return C
