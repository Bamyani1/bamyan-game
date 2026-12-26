"""Builds the store of recorded steps that src/actors/steps.ts picks from: public/assets/characters/steps.bin and steps.json.
python steps.py <work folder>    clips/ in it comes from takes.py, `motion` holds the bvh files (docs/credits/v3_steps.json says where all of it comes from).
python steps.py <work folder> <motion folder> --renew <folder of an older store>    takes that store without the takes of DROP, brings its runners to one posture and puts the takes of NEW behind it (docs/credits/v3_steps.json names the commit with the older store).
python steps.py --made <folder of an older store>    that store with nothing but its takes of KEEP, and behind them the movements in made.npz and those with a rifle in gun.npz: needs no other file.
python steps.py --recorded <folder of an older store>    standing, walking and running as people were recorded, from that store and with nothing put right by us, and behind them what the store of today has crouched, on the floor and with a rifle.
python steps.py <work folder> <motion folder> --add    keeps the store as it is and puts the takes of MORE behind it, measured by the same mean and spread: needs only the files of MORE."""
import sys, functools
from markers import *
import made as makers, gun as guns
W = sys.argv[1]; MO = sys.argv[2] if len(sys.argv) > 2 else f'{W}/motion'; OUT = f'{HERE}/../../public/assets/characters'
E = f'{MO}/emm/ex/DataEMM/emm'; A = f'{MO}/accad'
sk = Skeleton()
o3 = lambda n, f: (read_npz(f'{W}/clips/o3/{n}.npz'), O3DE, False); rb = lambda n, f: (read_npz(f'{W}/clips/rb/{n}.npz'), ROCKET, True); emm = lambda n, f: (read_bvh(f'{E}/{n}.bvh', 1, f), XSENS, False)
sty = lambda n, f: (read_bvh(f"{MO}/100style/{n.split('_')[0]}/{n}.bvh", 0.01, f), XSENS, False)
def acc(n, f):
    m = n.split('_')[0]; t = read_bvh(f'{A}/{m}_bvh/{n}.bvh', 0.01, f)
    if m[0] == 'M': s = read_bvh(f'{A}/{m}_bvh/{m}_A1_Stand.bvh', 0.01); t['R0'], t['p0'] = s['R'][0], s['P'][0]   # the men's files have no upright rest pose of their own, so it is taken from a man who stands still
    return t, ACCAD, False
SPRINTER = dict(Pelvis='root', Spine='lowerback', Spine1='upperback', Spine2='thorax', Neck='neck', Head='head', **sides(dict(side=dict(L='l', R='r'), limb=dict(Clavicle='*shoulderjoint', UpperArm='*humerus', Forearm='*radius', Hand='*hand', Thigh='*femur', Calf='*tibia', Foot='*foot', Toe0='*toes'))))
made = lambda n, f: (makers.read_made(n, f), makers.SOMA, False)
eric = lambda n, f: (read_bvh(f'{A}/old/{n}.bvh', 0.01, f), SPRINTER, False)
@functools.lru_cache(8)
def bath(n, f):
    who, what = n.split('_', 1); belt = BELT[who][what]; d = f'{MO}/bath/{who}'; t = read_markers(f'{d}_{what}_1.c3d', f'{d}_Static_1.c3d', f, belt); return t, SELF, False
from takes_list import TAKES, MORE, NEW, KEEP, DROP, POSTURE, STIFF, BELT, BENDS, UPRIGHT, OTHERS, ROUND

def root(sk, R, hip):
    """The way over the ground (x, z), and the direction he faces, both without the sway of a single step."""
    X = sk.fk(R, hip); side = unit((X[:, I['L_Thigh']] - X[:, I['R_Thigh']]) * [1, 0, 1]) + unit((X[:, I['L_UpperArm']] - X[:, I['R_UpperArm']]) * [1, 0, 1]); f = np.cross(side, [0, 1, 0]); f = unit(gaussian_filter1d(unit(f), 5, axis=0)); yaw = np.unwrap(np.arctan2(f[:, 0], f[:, 2]))
    return gaussian_filter1d(hip[:, [0, 2]], 4, axis=0), yaw

def look_up(sk, R, most=0.14):
    """People in a studio watch their feet; here nobody looks further down than this."""
    h = I['Head']; f = R[:, h] @ sk.R0[h].T @ np.array([0, 0, 1.]); a = np.maximum(0, gaussian_filter1d(-np.arcsin(np.clip(f[:, 1], -1, 1)), 3) - most); ax = unit(np.cross([0, 1, 0], f))
    for b, w in ((h, 1.), (I['Neck'], 0.5), (I['Spine2'], 0.12)): t = -a * w / 2; R[:, b] = q2m(np.concatenate([ax * np.sin(t)[:, None], np.cos(t)[:, None]], -1)) @ R[:, b]

def loop(R, hip, times):
    """One whole cycle again and again, going on where the last one ended."""
    n = len(R) - 1; d = (hip[-1] - hip[0]) * [1, 0, 1]; k = np.arange(n) / n; e = R[0] @ np.swapaxes(R[-1], -1, -2)   # the small gap between end and beginning, spread over the cycle
    q = m2q(e); q *= np.where(q[..., 3:] < 0, -1, 1); a = 2 * np.arccos(np.clip(q[..., 3], -1, 1)); ax = unit(q[..., :3]); H = hip[:-1] + (hip[0, 1] - hip[-1, 1]) * k[:, None] * [0, 1, 0]
    S = np.stack([q2m(np.concatenate([ax * np.sin(a * t / 2)[:, None], np.cos(a * t / 2)[:, None]], -1)) @ R[i] for i, t in enumerate(k)]); return np.concatenate([S] * times), np.concatenate([H + d * i for i in range(times)])

def posture(sk, R, hip, lean, lift, slow=False):
    """Runners of different sources, brought to one way of running: the upper body leans `lean` further ahead and the hips ride `lift` higher, over the same feet. `slow`: at every speed, not only when he runs."""
    p, yaw = root(sk, R, hip); v = gaussian_filter1d(np.linalg.norm(np.gradient(p, axis=0), axis=1) * FPS, 6); w = np.clip((v - 1.2) / 1.2, 0, 1); w = w * w * (3 - 2 * w) if not slow else 0 * w + 1; X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; axis = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1)
    for b, n in enumerate(BODY):
        k = {'Pelvis': 0, 'Spine': 0.35, 'Spine1': 0.7, 'Neck': 0.7, 'Head': 0.2}.get(n, 0 if n[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 1); a = w * lean * k / 2; R[:, b] = q2m(np.concatenate([axis * np.sin(a)[:, None], np.cos(a)[:, None]], 1)) @ R[:, b]
    hip[:, 1] += lift * w
    for s in 'LR': solve(sk, R, hip, s, feet[s])

def arms(sk, R, hip):
    """The runner of Bath carries his elbows far out and his hands high: they come closer to the body and open a little, with the swing left as it is."""
    X = sk.fk(R, hip); yaw = root(sk, R, hip)[1]; unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True); turn = lambda axis, a: q2m(np.concatenate([axis * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], 1)); less = lambda a, free, k: np.where(a > free, (a - free) * k, 0)
    for s, o in (('L', 1), ('R', -1)):
        arm, fore, hand = (I[f'{s}_{n}'] for n in ('UpperArm', 'Forearm', 'Hand')); side = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1) * o; u = unit(X[:, fore] - X[:, arm]); out = np.arcsin(np.clip((u * side).sum(1), -1, 1)); T = turn(unit(np.cross(side, u)), less(out, 0.17, 0.55))
        for b in (arm, fore, hand): R[:, b] = T @ R[:, b]
        u = np.einsum('fij,fj->fi', T, u); f = np.einsum('fij,fj->fi', T, unit(X[:, hand] - X[:, fore])); T = turn(unit(np.cross(f, u)), less(np.arccos(np.clip((u * f).sum(1), -1, 1)), 1.45, 0.4))
        for b in (fore, hand): R[:, b] = T @ R[:, b]

def loose(sk, R, hip):
    """The man of O3DE turns his toes in and hangs his arms like sticks: toes and knees go out, the elbows bend a little. A foot that stands turns about its own ankle, so it stands as still as before."""
    X = sk.fk(R, hip); yaw = root(sk, R, hip)[1]; unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True); turn = lambda axis, a: q2m(np.concatenate([axis * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], 1)); one = np.ones(len(R)); up = np.tile([0., 1, 0], (len(R), 1)); ahead = np.stack([np.sin(yaw), 0 * yaw, np.cos(yaw)], 1); left = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1)
    for s, o in (('L', 1), ('R', -1)):
        thigh, calf, foot, toe, arm, fore, hand = (I[f'{s}_{n}'] for n in ('Thigh', 'Calf', 'Foot', 'Toe0', 'UpperArm', 'Forearm', 'Hand')); T, K = turn(up, 0.2 * o * one), turn(unit(X[:, thigh] - X[:, foot]), 0.12 * o * one)
        for b in (foot, toe): R[:, b] = T @ R[:, b]
        for b in (thigh, calf): R[:, b] = K @ R[:, b]
        u, f = unit(X[:, fore] - X[:, arm]), unit(X[:, hand] - X[:, fore]); more = np.exp(-(np.arccos(np.clip((u * f).sum(1), -1, 1)) / 0.6) ** 2); back = turn(left, 0.08 * more); T = turn(unit(np.cross(u, ahead - left * 0.35 * o)), 0.3 * more) @ back
        R[:, arm] = back @ R[:, arm]
        for b in (fore, hand): R[:, b] = T @ R[:, b]
def calmer(Q, k, wide=10):
    """Turns in the frame of the body, kept near what they are on average over a stride: `k` of the swing is left, more than 1 makes it larger."""
    q = m2q(Q)
    for i in range(1, len(q)): q[i] *= 1 if (q[i] * q[i - 1]).sum() >= 0 else -1
    M = q2m(unit(gaussian_filter1d(q, wide, axis=0, mode='nearest'))); d = m2q(Q @ np.swapaxes(M, -1, -2)); d *= np.where(d[:, 3:] < 0, -1, 1); a = 2 * np.arccos(np.clip(d[:, 3], -1, 1)) * k; return q2m(np.concatenate([unit(d[:, :3] + [1e-12, 0, 0]) * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], 1)) @ M

def carriage(sk, R, hip, round_=False):
    """How a man of action carries himself, whoever was recorded: his feet come down beside each other and not on one line, hips and chest stay quiet over them, the shoulders hang, the elbows are near the body, and the arms swing ahead and back. The trunk only where he goes ahead at an even pace."""
    p, yaw = root(sk, R, hip); d = np.gradient(p, axis=0) * FPS; v = gaussian_filter1d(np.linalg.norm(d, axis=1), 6); ahead = np.cos(np.arctan2(d[:, 0], d[:, 1]) - yaw); ease = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    arms = ease((v - 0.5) / 0.7) * ease((ahead - 0.6) / 0.3); arms = np.maximum(arms, 0.8 * round_); w = gaussian_filter1d(arms * np.exp(-(np.gradient(v) * FPS / 5) ** 2), 4); arms = gaussian_filter1d(arms, 4); still = gaussian_filter1d(ease((0.7 - v) / 0.4) * np.exp(-(np.gradient(np.unwrap(yaw)) * FPS / 0.7) ** 2), 6); run = ease((v - 2) / 1.2); dash = ease((v - 4.7) / 0.8) * arms; left = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1); part = lambda a, b: 1 + w * ((a + (b - a) * run) - 1)
    X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; at = {s: ((feet[s] - hip) * left).sum(1) for s in 'LR'}; low = {s: np.exp(-(np.maximum(0, X[:, I[f'{s}_Toe0'], 1] - np.percentile(X[:, I[f'{s}_Toe0'], 1], 10)) / 0.03) ** 2) + 1e-3 for s in 'LR'}
    usual = {s: gaussian_filter1d(at[s] * low[s], 12, mode='nearest') / gaussian_filter1d(low[s], 12, mode='nearest') for s in 'LR'}; more = np.maximum(np.clip(WIDE[0] + (WIDE[1] - WIDE[0]) * run - (usual['L'] - usual['R']), 0, 0.14) * w, np.clip(WIDE[2] - (usual['L'] - usual['R']), 0, 0.14) * still) / 2
    B = rot('y', -yaw); back = rot('y', yaw); deep = DEEP[0] + (DEEP[1] - DEEP[0]) * gaussian_filter1d(ease(3.2 - v), 3); hip[:, 1] += np.maximum(0, deep - hip[:, 1]) * 0.65
    for b, walk, fast in QUIET: R[:, I[b]] = back @ calmer(B @ R[:, I[b]], part(walk, fast) + (DRIVE * dash if walk > 1 else 0))
    sway = ((hip - np.stack([p[:, 0], hip[:, 1], p[:, 1]], 1)) * left).sum(1); hip -= left * (sway * 0.5 * w)[:, None]; unit_ = lambda x: x / np.linalg.norm(x, axis=-1, keepdims=True); X = sk.fk(R, hip)
    for s, o in (('L', 1), ('R', -1)):
        arm, fore, hand = (I[f'{s}_{n}'] for n in ('UpperArm', 'Forearm', 'Hand')); u = unit_(X[:, fore] - X[:, arm]); side = left * o; out = np.arcsin(np.clip((u * side).sum(1), -1, 1)); a = np.maximum(0, out - ELBOW) * 0.75 * arms; ax = unit_(np.cross(side, u)); T = q2m(np.concatenate([ax * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], 1))
        for b in (arm, fore, hand): R[:, b] = T @ R[:, b]
        solve(sk, R, hip, s, feet[s] + side * more[:, None])
    fw = np.stack([np.sin(yaw), 0 * yaw, np.cos(yaw)], 1); X = sk.fk(R, hip); usual = {}; turn = lambda ax, a: q2m(np.concatenate([ax * np.sin(a / 2)[:, None], np.cos(a / 2)[:, None]], 1))
    for s in 'LR': u = X[:, I[f'{s}_Forearm']] - X[:, I[f'{s}_UpperArm']]; usual[s] = gaussian_filter1d(np.arctan2((u * fw).sum(1), -u[:, 1]), 12, mode='nearest')
    ahead = turn(-left, gaussian_filter1d(np.clip(SWING - 0.07 * dash - (usual['L'] + usual['R']) / 2, 0, 0.8), 6) * run * arms)
    for s in 'LR':
        for b in ('UpperArm', 'Forearm', 'Hand'): R[:, I[f'{s}_{b}']] = ahead @ R[:, I[f'{s}_{b}']]
        X = sk.fk(R, hip); u, f = (unit_(X[:, I[f'{s}_{b}']] - X[:, I[f'{s}_{c}']]) for b, c in (('Forearm', 'UpperArm'), ('Hand', 'Forearm'))); bent = np.arccos(np.clip((u * f).sum(1), -1, 1)); T = turn(unit_(np.cross(f, u) + 1e-9), np.clip(bent - 1.4 - 0.15 * dash, 0, 0.3) * run * arms)
        for b in ('Forearm', 'Hand'): R[:, I[f'{s}_{b}']] = T @ R[:, I[f'{s}_{b}']]
    X = sk.fk(R, hip); up = unit_(X[:, I['Neck']] - X[:, I['Spine1']])
    for s, o in (('L', 1), ('R', -1)):
        c = X[:, I[f'{s}_UpperArm']] - X[:, I[f'{s}_Clavicle']]; high = gaussian_filter1d(((X[:, I[f'{s}_UpperArm']] - X[:, I['Neck']]) * up).sum(1), 10, mode='nearest'); a = np.clip((high - LOW) / np.linalg.norm(c, axis=1), 0, 0.3) / 2; ax = unit_(np.cross(left * o, -up)); R[:, I[f'{s}_Clavicle']] = q2m(np.concatenate([ax * np.sin(a)[:, None], np.cos(a)[:, None]], 1)) @ R[:, I[f'{s}_Clavicle']]

WIDE = (0.08, 0.13, 0.17)   # metres between the feet from side to side, at a walk, at a run and when he stands
DEEP = (0.77, 0.83)   # metres, in a run and where he plants a foot or sets off: lower than this the hips come down only a little further; the sportsmen in the studio squat in a sharp turn
SWING = -0.33   # radians: the middle of an upper arm's way in a run, a little behind the body; the runner of Bath never brought his elbows ahead of his ribs
LOW = -0.095   # metres from the neck down to the shoulder joints, as when he stands: runners in a studio pull them up
DRIVE = 0.4   # how much further than in a run the arms go in a sprint
ELBOW = 0.16   # radians an upper arm may stand out
"""How much of its swing each part keeps, at a walk and at a run."""
QUIET = [('Pelvis', 0.85, 0.7), ('Spine', 0.75, 0.6), ('Spine1', 0.7, 0.5), ('Spine2', 0.7, 0.45), ('Neck', 0.6, 0.45), ('Head', 0.6, 0.45), *((f'{s}_Clavicle', 0.7, 0.5) for s in 'LR'), *((f'{s}_{b}', 1.1, 1.2) for s in 'LR' for b in ('UpperArm', 'Forearm', 'Hand'))]

def manner(sk, R, hip, name, tag):
    """What is put right in a recording once his feet are found. True if anything was."""
    fix = next((POSTURE[k] for k in POSTURE if name.startswith(k)), None); stiff = name in STIFF
    if stiff: loose(sk, R, hip)
    if fix and tag in ('run', 'crouch'): posture(sk, R, hip, *fix, slow=tag == 'crouch')
    if tag in ('run', 'walk', 'any'): carriage(sk, R, hip, tag == 'run' and ('Turn' in name or name.startswith('Acceleration'))); return True
    return stiff or bool(fix and tag == 'crouch')

LEAN = (11, 20)   # degrees, at a run and at a sprint
def bend(R, hip, rate):
    """A straight run led round a curve, `rate` radians a second: he turns a little with every moment and leans into it as his speed asks for, but no further than LEAN: the game turns quicker than anybody runs, and there the full lean looks like a motorbike."""
    n = len(R); a = np.minimum(1, np.arange(n) / 15) * rate / FPS; yaw = np.cumsum(a); d = np.diff(hip, axis=0, prepend=hip[:1]); T = rot('y', yaw); d = np.einsum('fij,fj->fi', T, d * [1, 0, 1]); v = np.linalg.norm(gaussian_filter1d(d, 6, axis=0), axis=1) * FPS
    way = np.cumsum(d, axis=0); most = np.radians(np.interp(v, (4.5, 6), LEAN)); tilt = -most * np.tanh(np.arctan(v * a * FPS / 9.81) / most); ahead = np.stack([np.sin(yaw), 0 * yaw, np.cos(yaw)], 1); L = q2m(np.concatenate([ahead * np.sin(tilt / 2)[:, None], np.cos(tilt / 2)[:, None]], 1)); up = np.einsum('fij,fj->fi', L, np.stack([0 * yaw, hip[:, 1], 0 * yaw], 1))
    R = np.einsum('fij,fbjk->fbik', L @ T, R); early = np.sign(rate) * min(abs(rate) * 0.14, 0.2) * np.minimum(1, np.arange(n) / 15)
    for b, name in enumerate(BODY):   # the legs lean, the chest rights itself and looks round the curve before the hips do
        k = np.interp(np.median(v), (4.5, 5.5), (1, 0.6)) * {'Pelvis': 0, 'Spine': 0.15, 'Spine1': 0.3, 'Neck': 0.55, 'Head': 0.7}.get(name, 0 if name[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 0.45)
        if k: R[:, b] = rot('y', early * k) @ q2m(np.concatenate([-ahead * np.sin(tilt * k / 2)[:, None], np.cos(tilt * k / 2)[:, None]], 1)) @ R[:, b]
    return R, hip[:1] * [1, 0, 1] + way + up

def local(sk, R): return np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1)
def joined(sk, L):
    R = L.copy()
    for i in range(1, len(BODY)): R[:, i] = R[:, sk.par[i]] @ L[:, i]
    return R

def quicker(sk, slow, fast, more):
    """A sprint nobody recorded: what one man changes from his easy run to his fast one, carried on `more` times as far, over the steps of the fast run with all that differs from one to the next. slow, fast: (R, hip) of the same man."""
    def cycles(R, hip):
        X = sk.fk(R, hip); g = X[:, I['L_Foot'], 2] - X[:, I['R_Foot'], 2]; k = np.flatnonzero((g[:-1] < 0) & (g[1:] >= 0)); return k + g[k] / (g[k] - g[k + 1])
    grid = np.arange(40) / 40
    def usual(R, hip):
        q = m2q(local(sk, R)); at = cycles(R, hip); q *= np.where((q * q[:1]).sum(-1, keepdims=True) < 0, -1, 1); T = np.concatenate([a + (b - a) * grid for a, b in zip(at, at[1:])]); i = T.astype(int); f = (T - i)[:, None, None]; y = hip[:, 1]
        return q2m(unit((q[i] * (1 - f) + q[i + 1] * f).reshape(-1, 40, len(BODY), 4).mean(0))), (y[i] * (1 - f[:, 0, 0]) + y[i + 1] * f[:, 0, 0]).reshape(-1, 40).mean(0), np.diff(at).mean()
    (A, ya, na), (B, yb, nb) = usual(*slow), usual(*fast); step = m2q(np.swapaxes(A, -1, -2) @ B); step *= np.where(step[..., 3:] < 0, -1, 1); turn = 2 * step[..., :3]; R, hip = fast[0], fast[1].copy(); at = cycles(R, hip); k = np.interp(np.arange(len(R)), at, np.arange(len(at)), left=np.nan, right=np.nan); ok = np.isfinite(k); k = (k[ok] % 1) * 40; i = k.astype(int) % 40; f = k - k.astype(int); j = (i + 1) % 40
    w = (turn[i] * (1 - f)[:, None, None] + turn[j] * f[:, None, None]) * more; a = np.linalg.norm(w, axis=-1, keepdims=True); d = q2m(np.concatenate([w / np.maximum(a, 1e-9) * np.sin(a / 2), np.cos(a / 2)], -1)); rise = (yb - ya) * more; R = joined(sk, local(sk, R[ok]) @ d); v = lambda h: (h[-1, 2] - h[0, 2]) / (len(h) - 1)
    hip = hip[ok]; hip[:, 1] += rise[i] * (1 - f) + rise[j] * f; hip[:, 2] += np.arange(len(hip)) * ((v(fast[1]) * nb + (v(fast[1]) * nb - v(slow[1]) * na) * more) / nb - v(fast[1])); return R, hip, nb / (nb + (nb - na) * more)   # as far as his longer steps carry him, in steps as quick as before; the last number says how much quicker they come

@functools.lru_cache(4)
def sprint(sk, more, f):
    piece = lambda n, f: tuple(x[int(8 * f):int(75 * f)] for x in retarget(sk, *bath(n, f))[:2]); at = lambda f: (piece('P006_flatrun_slow', f), piece('P006_flatrun_fast', f)); pace = quicker(sk, *at(f), more)[2]; return quicker(sk, *at(f / pace), more)[:2]

def features(X, hip, p, yaw):
    """What a moment is known by: feet (place, speed), speed of the hips, and the way ahead in 1/3, 2/3 and one second."""
    n = len(X); c, s = np.cos(yaw), np.sin(yaw); loc = lambda v, c=c, s=s: np.stack([v[..., 0] * c - v[..., -1] * s, v[..., 0] * s + v[..., -1] * c], -1)
    def loc3(v): a = loc(v); return np.stack([a[:, 0], v[:, 1], a[:, 1]], -1)
    o = np.stack([p[:, 0], np.zeros(n), p[:, 1]], -1); L, R = X[:, I['L_Foot']], X[:, I['R_Foot']]; d = lambda v: np.gradient(v, axis=0) * FPS; F = [loc3(L - o), loc3(R - o), loc3(d(L)), loc3(d(R)), loc3(d(hip))]
    k = np.arange(1, 31)[:, None]; g = min(6, n - 1); p = np.concatenate([p, p[-1] + (p[-1] - p[-1 - g]) / g * k]); y = np.concatenate([yaw, yaw[-1] + (yaw[-1] - yaw[-1 - g]) / g * k[:, 0]])   # after its end a recording goes on as it went
    at = [np.arange(n) + k for k in (10, 20, 30)]; F += [loc(p[a] - p[:n]) for a in at]; F += [np.stack([np.sin(y[a] - yaw), np.cos(y[a] - yaw)], -1) for a in at]; return np.concatenate(F, -1)

def moments(sk, R, hip, X, p, yaw):
    """What the store keeps of a movement: turns of the bones, place of the hips, speed, and what each moment is known by."""
    f = features(X, hip, p, yaw); c, s = np.cos(yaw), np.sin(yaw); w = [0, 1, 0]; inv = rot('y', -yaw); G = R.copy(); G = np.einsum('fij,fbjk->fbik', inv, G)
    loc = np.stack([G[:, 0]] + [np.swapaxes(G[:, sk.par[i]], -1, -2) @ G[:, i] for i in range(1, len(BODY))], 1); q = m2q(loc)
    for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    dx = hip[:, 0] - p[:, 0]; dz = hip[:, 2] - p[:, 1]; h = np.stack([dx * c - dz * s, hip[:, 1] - sk.p0[0, 1], dx * s + dz * c], -1)
    v = np.zeros((len(R), 3)); d = np.diff(p, axis=0) * FPS; v[:-1, 0] = d[:, 0] * c[:-1] - d[:, 1] * s[:-1]; v[:-1, 1] = d[:, 0] * s[:-1] + d[:, 1] * c[:-1]; v[:-1, 2] = np.diff(yaw) * FPS; v[-1] = v[-2]
    return q, h, v, f

def gather(takes, at=0):
    Q, H, V, C, F, parts = [], [], [], [], [], []
    for n, read, a, b, times, tag, pace, curve in ((*x, *(1, 0)[len(x) - 6:]) for x in takes):
        a, b = a / pace, b and b / pace
        if read == 'gun': R, hip, con = guns.read_gun(n); k = 1
        elif read == 'sprint': R, hip = (x.copy() for x in sprint(sk, float(n.split('_sprint')[1]), FPS / pace)); k = 1
        else: t, table, same = globals()[read](n, FPS / pace); R, hip, k = retarget(sk, t, table, same)
        late = 0
        if read in ('bath', 'sprint'): late = a; x, y = int(a * FPS), int(b * FPS); R, hip = R[x:y], hip[x:y]; a, b = 0, None   # minutes of running: only the piece that is asked for
        if read != 'gun': look_up(sk, R)
        if read in ('bath', 'sprint'): arms(sk, R, hip)
        if times > 1: R, hip = loop(R, hip, times)
        if curve: R, hip = bend(R, hip, curve); n = f'{n}_curve{curve:g}'
        if read != 'gun': con = ground(sk, R, hip)
        if read == 'made': makers.put_right(sk, R, hip, n, tag, con)
        elif read != 'gun': manner(sk, R, hip, n, tag)
        lo, hi = int(a * FPS), len(R) if b is None else min(len(R), int(b * FPS)); p, yaw = root(sk, R, hip); X = sk.fk(R, hip)
        q, h, v, f = moments(sk, R, hip, X, p, yaw)
        sp = gaussian_filter1d(np.linalg.norm(v[:, :2], axis=1), 6); hands = np.maximum(X[:, I['L_Hand'], 1], X[:, I['R_Hand'], 1]); odd = hands > (1.4 if tag == 'strafe' else np.interp(sp, [1.5, 2.2], [1.08, 1.45])); ok = np.zeros(len(R), bool); ok[lo:hi] = True; ok &= (gaussian_filter1d(odd.astype(float), 6) < 0.02) | (read in ('made', 'gun'))   # hands that wave, scratch or hold something: not for walking
        for x, y in ((int(a), int(b)) for a, b in runs(ok, 30)): Q.append(q[x:y]); H.append(h[x:y]); V.append(v[x:y]); C.append(con[x:y]); F.append(f[x:y]); parts.append(dict(name=n, from_=at, to=at + y - x, tag=tag, sec=round(x / FPS + late, 1))); at += y - x
        print(f'kept {ok.sum() / max(1, hi - lo):.2f}', end=' '); print(f'{n:26s} {hi - lo:5d} frames  speed {np.median(sp):.2f} / {np.percentile(sp, 95):.2f}  size {k:.3f}', flush=True)
    return (*(np.concatenate(x) for x in (Q, H, V, C, F)), parts)

def pack(Q):
    big = np.abs(Q).argmax(-1); few = np.take_along_axis(Q, np.array([[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]])[big], -1) * np.sign(np.take_along_axis(Q, big[..., None], -1)); few = (few * 1.41422 * 16383).round().astype(int) * 2; few[..., 0] |= big & 1; few[..., 1] |= big >> 1   # three of the four numbers of a turn, and which one is missing
    return few.astype('<i2').tobytes()
name = lambda parts: [{'name': p['name'], 'from': p['from_'], 'to': p['to'], 'tag': p['tag'], 'sec': p['sec']} for p in parts]

def add():
    """The store as it is, and behind it the takes of MORE."""
    if not MORE: return print('takes_list.MORE is empty: nothing to add')
    J = json.load(open(f'{OUT}/steps.json')); old = open(f'{OUT}/steps.bin', 'rb').read(); N, n, B = J['frames'], J.get('base', J['frames']), len(J['bones']); size = [B * 6, 6, 6, 27, 1]; at = np.cumsum([0] + [k * N for k in size])
    Q, H, V, C, F, parts = gather(MORE, n); G = np.clip((F - np.array(J['mean'])) / np.array(J['std']) * 28, -127, 127).round().astype('i1'); new = [pack(Q), (H * 16384).round().astype('<i2').tobytes(), (V * 1024).round().astype('<i2').tobytes(), G.tobytes(), (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes()]
    with open(f'{OUT}/steps.bin', 'wb') as o: o.write(b''.join(old[at[i]:at[i] + size[i] * n] + new[i] for i in range(5)))
    J.update(frames=n + len(Q), base=n, parts=[p for p in J['parts'] if p['to'] <= n] + name(parts)); json.dump(J, open(f'{OUT}/steps.json', 'w'), separators=(',', ':')); print(n, '+', len(Q), 'frames', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')

def unpack(few):
    """The four numbers of each turn again."""
    few = few.astype(int); big = (few[..., 0] & 1) | ((few[..., 1] & 1) << 1); x = (few & ~1) / (1.41422 * 32766); Q = np.zeros(few.shape[:-1] + (4,)); np.put_along_axis(Q, np.array([[1, 2, 3], [0, 2, 3], [0, 1, 3], [0, 1, 2]])[big], x, -1)
    np.put_along_axis(Q, big[..., None], np.sqrt(np.maximum(0, 1 - (x * x).sum(-1)))[..., None], -1); return Q

def walked(sk, Q, H, V):
    """A stretch of the store as a recording again: turns in the world and the way of the hips."""
    yaw = np.concatenate([[0], np.cumsum(V[:-1, 2]) / FPS]); T = rot('y', yaw); L = q2m(Q); R = np.zeros_like(L); R[:, 0] = T @ L[:, 0]; way = np.einsum('fij,fj->fi', T, np.stack([V[:, 0], 0 * yaw, V[:, 1]], 1))[:-1] / FPS; p = np.concatenate([np.zeros((1, 3)), np.cumsum(way, 0)])
    for i in range(1, len(BODY)): R[:, i] = R[:, sk.par[i]] @ L[:, i]
    return R, p + np.einsum('fij,fj->fi', T, H) + [0, sk.p0[0, 1], 0], p[:, [0, 2]], yaw

def renew(old, new=NEW, keep=lambda n: n not in DROP):
    """An older store without the takes of DROP, its runners in one posture, and behind it the takes of NEW. Its measure (mean, spread) stays, so that the choice of a walking step stays what it was."""
    J = json.load(open(f'{old}/steps.json')); b = open(f'{old}/steps.bin', 'rb').read(); N, B = J['frames'], len(BODY); at = np.cumsum([0] + [k * N for k in (B * 6, 6, 6, 27, 1)]); cut = lambda i, t, *k: np.frombuffer(b[at[i]:at[i + 1]], t).reshape(N, *k)
    q, h, v, g, c = cut(0, '<i2', B, 3), cut(1, '<i2', 3), cut(2, '<i2', 3), cut(3, 'i1', 27), cut(4, 'u1'); mean, std = np.array(J['mean']), np.array(J['std']); known = lambda F: np.clip((F - mean) / std * 28, -127, 127).round().astype('i1'); out, parts, n = [], [], 0
    for p in J['parts']:
        if not keep(p['name']): continue
        s = slice(p['from'], p['to']); piece = [q[s].tobytes(), h[s], v[s], g[s], c[s]]; R, hip, way, yaw = walked(sk, unpack(q[s]), h[s] / 16384, v[s] / 1024)
        if manner(sk, R, hip, p['name'], p['tag']):
            G = np.einsum('fji,fbjk->fbik', rot('y', yaw), R); L = np.stack([G[:, 0]] + [np.swapaxes(G[:, sk.par[i]], -1, -2) @ G[:, i] for i in range(1, B)], 1)
            H = np.einsum('fji,fj->fi', rot('y', yaw), hip - np.stack([way[:, 0], 0 * yaw + sk.p0[0, 1], way[:, 1]], 1)); piece[0] = pack(m2q(L)); piece[1] = (H * 16384).round().astype('<i2'); F = features(sk.fk(R, hip), hip, way, yaw); piece[3] = g[s].copy(); piece[3][:, :15] = known(F)[:, :15]
        out.append(piece); parts.append(dict(p, **{'from': n, 'to': n + p['to'] - p['from']})); n += p['to'] - p['from']
    Q, H, V, C, F, more = gather(new, n); out.append([pack(Q), (H * 16384).round().astype('<i2'), (V * 1024).round().astype('<i2'), known(F), (C[:, 0] + 2 * C[:, 1]).astype('u1')]); total = n + len(Q)
    with open(f'{OUT}/steps.bin', 'wb') as o:
        for i in range(5): o.write(b''.join(x[i] if isinstance(x[i], bytes) else x[i].tobytes() for x in out))
    J.pop('base', 0); J.update(frames=total, parts=parts + name(more)); json.dump(J, open(f'{OUT}/steps.json', 'w'), separators=(',', ':')); print(N, 'before,', n, 'kept,', total, 'now,', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')

def measure(F):
    """The mean and the spread of what moments are known by: left and right alike, so that a mirrored moment weighs the same."""
    groups = [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15), (15, 17), (17, 19), (19, 21), (21, 27)]; mean = F.mean(0); mean[[0, 3, 6, 9, 12]] = 0; mean[15:27:2] = 0; std = np.zeros(27)
    for i in (1, 2, 7, 8): mean[i] = mean[i + 3] = (mean[i] + mean[i + 3]) / 2
    for a, b in groups: std[a:b] = F[:, a:b].std(0).mean()
    std[0:6] = std[0:6].mean(); std[6:12] = std[6:12].mean(); return mean, std

def recorded(old):
    """People as they were recorded: the upright takes of an older store as they are, the even steps of ROUND again and again, and all of today's store that is not upright and empty-handed."""
    kinds = (('<i2', len(BODY) * 3, 2), ('<i2', 3, 2), ('<i2', 3, 2), ('i1', 27, 1), ('u1', 1, 1)); got, parts, n = [], [], 0
    def put(piece, p):
        nonlocal n
        m = len(piece[4]); got.append(piece); parts.append(dict(p, **{'from': n, 'to': n + m})); n += m
    for folder in (old, OUT):
        J = json.load(open(f'{folder}/steps.json')); b = np.fromfile(f'{folder}/steps.bin', 'u1'); N, o, X = J['frames'], 0, []
        for t, k, z in kinds: X.append(b[o:o + N * k * z].view(t).reshape(N, k)); o += N * k * z
        X[3] = X[3] / 28 * np.array(J['std']) + np.array(J['mean'])
        for p in J['parts']:
            if (p['tag'] in UPRIGHT) != (folder == old) or folder == old and p['name'].startswith(OTHERS): continue
            piece = [x[p['from']:p['to']] for x in X]; put(piece, p)
            for name_, sec, at, long, times in ROUND if folder == old else ():
                if (name_, sec) != (p['name'], p['sec']): continue
                R, hip, _, yaw = walked(sk, unpack(piece[0].reshape(-1, len(BODY), 3)), piece[1] / 16384, piece[2] / 1024); T = rot('y', -yaw[at:at + long + 1].mean() * np.ones(long + 1)); cut = slice(at, at + long + 1)
                r, hip = loop(np.einsum('fij,fbjk->fbik', T, R[cut]), np.einsum('fij,fj->fi', T, hip[cut]), times); con = ground(sk, r, hip); q, h, v, f = (x[long:-long] for x in moments(sk, r, hip, sk.fk(r, hip), *root(sk, r, hip))); con = con[long:-long]
                put([np.frombuffer(pack(q), '<i2').reshape(len(q), -1), (h * 16384).round(), (v * 1024).round(), f, (con[:, :1] + 2 * con[:, 1:])], dict(name=f'{name_}_round', tag=p['tag'], sec=round(sec + at / FPS, 1)))
    F = np.concatenate([x[3] for x in got]); mean, std = measure(F)
    with open(f'{OUT}/steps.bin', 'wb') as o:
        for i, (t, _, _) in enumerate(kinds): o.write((np.clip((F - mean) / std * 28, -127, 127).round() if i == 3 else np.concatenate([x[i] for x in got])).astype(t).tobytes())
    json.dump(dict(frames=n, fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=parts), open(f'{OUT}/steps.json', 'w'), separators=(',', ':')); print(n, 'frames', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')

def main():
    Q, H, V, C, F, parts = gather(TAKES + MORE); mean, std = measure(F); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1')
    with open(f'{OUT}/steps.bin', 'wb') as o: o.write(pack(Q) + (H * 16384).round().astype('<i2').tobytes() + (V * 1024).round().astype('<i2').tobytes() + G.tobytes() + (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes())
    json.dump(dict(frames=len(Q), fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=name(parts)), open(f'{OUT}/steps.json', 'w'), separators=(',', ':'))
    print(len(Q), 'frames', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')
if __name__ == '__main__': recorded(sys.argv[2]) if W == '--recorded' else renew(sys.argv[2], makers.takes() + guns.takes(), lambda n: n.startswith(KEEP)) if W == '--made' else renew(sys.argv[sys.argv.index('--renew') + 1]) if '--renew' in sys.argv else add() if '--add' in sys.argv else main()
