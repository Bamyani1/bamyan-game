"""Movements made by Kimodo (NVIDIA) and asked for by kimodo.py: how they are read and put right for steps.py."""
import functools
from motion import *
SOMA = dict(Pelvis='Hips', Spine='Spine1', Spine1='Spine2', Spine2='Chest', Neck='Neck1', Head='Head', **sides(dict(side=dict(L='Left', R='Right'), limb=dict(Clavicle='*Shoulder', UpperArm='*Arm', Forearm='*ForeArm', Hand='*Hand', Thigh='*Leg', Calf='*Shin', Foot='*Foot', Toe0='*ToeBase'))))
TILT = dict(Head=10, Neck1=4, Chest=3, Spine2=2)   # degrees: a level gaze and a straight back lie so much further back in their figure than in ours
CROUCH = dict(run=0.60, still=0.54, least=0.36)   # metres of the hips above the ground, on the move and waiting
KNEE = 0.94   # how far a leg may stretch when the hips are lifted
TRUNK = ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head')
def facing(sk, R, hip):
    X = sk.fk(R, hip); f = np.cross(sum(unit((X[:, I['L_' + b]] - X[:, I['R_' + b]]) * [1, 0, 1]) for b in ('Thigh', 'UpperArm')), [0, 1, 0]); f = unit(gaussian_filter1d(unit(f), 5, axis=0)); return np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
soft = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
even = lambda q: q * np.cumprod(np.concatenate([np.ones_like(q[:1, ..., :1]), np.where((q[1:] * q[:-1]).sum(-1, keepdims=True) < 0, -1, 1)]), 0)

STORE = f'{HERE}/made.npz'
TAG = dict(W='walk', R='run', S='run', C='crouch', D='crouch', F='strafe', J='strafe', T='turn', I='stand')   # by the first letter of a movement's name
BENDS = dict(R_42=(0.35, 0.8, 1.4), R_42b=(0.8, 1.4), S_run4=(0.35, 0.8))   # straight runs led round curves too, radians a second
def pack(folder, names, rest):
    """Keeps of every movement the 22 bones that ours follow, as small numbers. `rest`: their upright figure, by bone."""
    out = dict(bones=np.array(list(SOMA.values())), rest=np.array([rest[b] for b in SOMA.values()], 'f4'))
    for n in names:
        d = np.load(f'{folder}/{n}.npz'); at = [d['names'].tolist().index(b) for b in SOMA.values()]; out[n + '_q'] = (even(m2q(d['R'][:, at])) * 32767).round().astype('<i2'); out[n + '_p'] = d['P'][:, [at[I['L_Thigh']], at[I['R_Thigh']]]].astype('<f4')
    np.savez_compressed(STORE, **out)

def read_made(n, fps=FPS):
    d = np.load(STORE); names = d['bones'].tolist(); q, at = unit(d[n + '_q'].astype(float)), [I['L_Thigh'], I['R_Thigh']]; P = np.zeros((len(q), len(names), 3)); P[:, at] = d[n + '_p']; R0 = np.broadcast_to(np.eye(3), (len(names), 3, 3)).copy()
    for b, a in TILT.items(): R0[names.index(b)] = rot('x', -np.radians(a))
    if abs(fps - 30) > 1e-6: k = np.arange(len(q)); T = np.arange(0, len(q) - 1, 30 / fps); q, P = unit(CubicSpline(k, q)(T)), CubicSpline(k, P)(T)
    return dict(names=names, R=q2m(q), P=P, R0=R0, p0=d['rest'].astype(float))

def takes():
    """For steps.py: name, reader, from second, to second, repeats, tag. A start begins just before he moves, since a long stand ahead of it would hold him there; the ends, where he slows down for want of a goal, are left out."""
    d = np.load(STORE); out = []
    for n in sorted(k[:-2] for k in d.files if k.endswith('_p') and not k.startswith('like_')):
        p = d[n + '_p'].mean(1); v = np.linalg.norm(np.gradient(p[:, [0, 2]], axis=0), axis=1) * 30; a = 0
        if '_go' in n or 'start' in n: a = max(0, int(np.argmax(v > 0.25)) - (0 if n[0] in 'RS' else 3)) / 30
        cut = 0.1 if 'stop' in n or n[0] in 'IT' else 0.85 if n.startswith('S_run') else 0.55; out.append((n, 'made', a, len(p) / 30 - cut, 1, TAG[n[0]]))
    return out + [(*x, 1, w) for x in out for w in BENDS.get(x[0], ())]

def room(sk, X, hip):
    """How high the hips can be before a leg is stretched, at every moment."""
    out = np.full(len(X), 9.)
    for s in 'LR':
        a, f = X[:, I[f'{s}_Thigh']], X[:, I[f'{s}_Foot']]; flat = np.linalg.norm((a - f)[:, [0, 2]], axis=1); out = np.minimum(out, f[:, 1] + np.sqrt(np.maximum(0.01, (KNEE * sk.leg) ** 2 - flat ** 2)) - (a[:, 1] - hip[:, 1]))
    return out

def height(sk, R, hip, want, wide=3):
    """Brings the hips to these heights over the same feet, as far as the legs reach."""
    X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; lift = np.minimum(want, np.maximum(room(sk, X, hip), hip[:, 1])) - hip[:, 1]; hip[:, 1] += gaussian_filter1d(lift, wide, mode='nearest')
    for s in 'LR': solve(sk, R, hip, s, feet[s])

def local(sk, R, yaw): return np.stack([rot('y', -yaw) @ R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1)
def joined(sk, L, yaw):
    R = L.copy(); R[:, 0] = rot('y', yaw) @ L[:, 0]
    for i in range(1, len(BODY)): R[:, i] = R[:, sk.par[i]] @ L[:, i]
    return R
def part(M, k):
    """`k` of a turn."""
    q = m2q(M); q *= np.where(q[..., 3:] < 0, -1, 1); a = np.arctan2(np.linalg.norm(q[..., :3], axis=-1), q[..., 3])[..., None] * k; return q2m(np.concatenate([unit(q[..., :3] + [1e-12, 0, 0]) * np.sin(a), np.cos(a)], -1))
def usual(M, wide=12): return q2m(unit(gaussian_filter1d(even(m2q(M)), wide, axis=0, mode='nearest')))

BENT = 0.78   # how much of the crouched back of the makers' own is left
ARMS = dict(UpperArm=(0.15, -1, -0.4), Forearm=(-0.25, -0.8, 0.9))   # out from the body, up, ahead: elbows by the ribs, hands low and ready
@functools.lru_cache(1)
def back(sk):
    """How a crouched man holds his back and head."""
    R, hip, _ = retarget(sk, read_made('like_m2'), SOMA); L = local(sk, R, facing(sk, R, hip))[15:-20]; L0 = local(sk, sk.R0[None], np.zeros(1))[0]
    return {b: L0[I[b]] @ part(L0[I[b]].T @ q2m(unit(even(m2q(L[:, I[b]])).mean(0))), BENT) for b in TRUNK}

def low(sk, R, hip, yaw, v):
    """One crouch out of many: hips at one height, a back that is bent the same way, hands low. The sway of each step stays."""
    want = back(sk); X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; L = local(sk, R, yaw)
    for b in TRUNK: i = I[b]; U = usual(L[:, i]); L[:, i] = U @ part(np.swapaxes(U, -1, -2) @ np.broadcast_to(want[b], U.shape), 0.85) @ (np.swapaxes(U, -1, -2) @ L[:, i])
    R[:] = joined(sk, L, yaw); T = rot('y', yaw)
    for s, o in (('L', 1), ('R', -1)):
        solve(sk, R, hip, s, feet[s]); chain = ('UpperArm', 'Forearm', 'Hand')
        for k, b in enumerate(chain[:2]):
            X = sk.fk(R, hip); u = np.einsum('fji,fj->fi', T, unit(X[:, I[f'{s}_{chain[k + 1]}']] - X[:, I[f'{s}_{b}']])); mid = unit(gaussian_filter1d(u, 12, axis=0, mode='nearest')); Q = T @ part(between(mid, np.broadcast_to(np.array(ARMS[b]) * [o, 1, 1], mid.shape)), 0.85) @ np.swapaxes(T, -1, -2)
            for c in chain[k:]: R[:, I[f'{s}_{c}']] = Q @ R[:, I[f'{s}_{c}']]
    base = gaussian_filter1d(hip[:, 1], 12, mode='nearest'); height(sk, R, hip, CROUCH['still'] + (CROUCH['run'] - CROUCH['still']) * gaussian_filter1d(soft(v / 0.8), 5) + (hip[:, 1] - base) * 0.7)

DEEP = 0.80   # metres: lower than this the hips come down only half as far when he plants a foot or sets off
BOW = (-9, 22)   # degrees he may lean back or ahead; further than that only `REST` of it is left
REST = 0.35
def high(sk, R, hip, yaw):
    """Sharp turns, starts and stops without the deep bow of the makers' own: the back comes up over the same feet, then the hips do."""
    X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; ahead = np.stack([np.sin(yaw), 0 * yaw, np.cos(yaw)], 1); left = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1)
    u = X[:, I['Neck']] - hip; lean = np.degrees(np.arctan2((u * ahead).sum(1), u[:, 1])); more = np.radians(gaussian_filter1d((lean - np.clip(lean, *BOW)) * (1 - REST), 2.5, mode='nearest'))
    for b, n in enumerate(BODY):
        k = {'Pelvis': 0.5, 'Spine': 0.8, 'Head': 0.55}.get(n, 0 if n[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 1); t = -more * k / 2
        if k: R[:, b] = q2m(np.concatenate([left * np.sin(t)[:, None], np.cos(t)[:, None]], 1)) @ R[:, b]
    for s in 'LR': solve(sk, R, hip, s, feet[s])
    height(sk, R, hip, hip[:, 1] + np.maximum(0, DEEP - hip[:, 1]) * 0.5, 4)

def near(sk, R, hip):
    """Elbows closer to the ribs: the makers' own let the upper arm stand out twice as far as recorded men do."""
    X = sk.fk(R, hip); T = R[:, I['Spine2']] @ sk.R0[I['Spine2']].T
    for s, o in (('L', 1), ('R', -1)):
        u = np.einsum('fji,fj->fi', T, unit(X[:, I[s + '_Forearm']] - X[:, I[s + '_UpperArm']])); a = np.degrees(np.arcsin(np.clip(u[:, 0] * o, -1, 1))); d = np.maximum(0, a - 10); b = np.radians(a - 0.8 * d * d / (d + 6))
        rest = unit(u * [0, 1, 1]) * np.cos(b)[:, None]; rest[:, 0] = np.sin(b) * o; Q = T @ between(u, rest) @ np.swapaxes(T, -1, -2)
        for c in ('UpperArm', 'Forearm', 'Hand'): R[:, I[f'{s}_{c}']] = Q @ R[:, I[f'{s}_{c}']]

def on_ground(X, C):
    """Who walks always has a foot on the ground: one moment without it, and all of it would count as a run."""
    u = np.stack([np.linalg.norm(np.gradient(gaussian_filter1d(X[:, I[s + '_Toe0']], 1, axis=0), axis=0), axis=-1) for s in 'LR'], 1); no = ~C.any(1); C[no, u[no].argmin(1)] = True

def put_right(sk, R, hip, name, tag, C):
    v = gaussian_filter1d(np.linalg.norm(np.gradient(gaussian_filter1d(hip[:, [0, 2]], 4, axis=0), axis=0), axis=1) * FPS, 3); yaw = facing(sk, R, hip)
    if tag == 'crouch': low(sk, R, hip, yaw, v)
    elif tag == 'run': high(sk, R, hip, yaw)
    if tag not in ('crouch', 'stand'): near(sk, R, hip)
    if tag != 'run' and name[0] != 'J': on_ground(sk.fk(R, hip), C)
