"""Movements with a rifle in both hands, made by Kimodo (NVIDIA): what was asked for, how the rifle is locked into the hands, and how steps.py reads them.
python gun.py <folder with kimodo> <folder of the model> <texts.npz, see kimodo.py> <folder for the movements> [style_way ...]    asks for them, half a minute for four
python gun.py --pack <folder of the movements>    puts those of USED on our skeleton, closes both hands around the rifle and writes gun.npz, which steps.py --made reads."""
import os, sys
import made as makers
from made import *
STORE = f'{HERE}/gun.npz'
TEXT = dict(
    ready='A soldier walks with the rifle at low ready, the stock at the shoulder and the muzzle pointing to the ground.', ready_run='A soldier runs forward with a rifle held across the chest in both hands, looking straight ahead.',
    ready_wait='A soldier stands holding a rifle with both hands, muzzle pointing down to the left, alert, breathing calmly.', aim='A soldier walks forward slowly aiming a rifle with the stock at the right shoulder and the knees slightly bent.',
    aim_wait='A soldier stands aiming a rifle forward with the stock at the right shoulder.', low='A soldier sneaks forward in a deep crouch with the knees strongly bent, holding a rifle low in both hands.',
    lowb='A person walks in a deep squat, keeping very low, holding a long object with both hands in front of the chest.', low_wait='A soldier crouches down low behind a wall with a rifle in both hands and waits without moving.')
"""Style: text walking, running and waiting, metres a second walking and running."""
STYLE = dict(ready=('ready', 'ready_run', 'ready_wait', 1.5, 3.6), dash=('ready', 'ready_run', 'ready_wait', 1.5, 5), swift=('ready_run', 'ready_run', 'ready_wait', 3.7, 3.7), aim=('aim', 'aim', 'aim_wait', 1.3, 2.2), aimf=('aim', 'aim', 'aim_wait', 2.2, 2.8), aimr=('aim', 'aim', 'aim_wait', 3.7, 3.7), low=('low', 'low', 'low_wait', 1.2, 2), lowb=('lowb', 'lowb', 'low_wait', 1.2, 1.9))
def ways(w, r):
    """The ways a player really goes, five seconds each: (seconds, metres a second, direction he goes, where he looks, degrees; 90 is his left)."""
    D = {}
    for n, v in (('w', w), ('r', r)):
        D |= {n + 'go': [(0.8, 0, 0, 0), (4.2, v, 0, 0)], n + 'stop': [(2.6, v, 0, 0), (2.4, 0, 0, 0)], n + 'left': [(2, v, 0, 0), (3, v, 90, 90)], n + 'right': [(2, v, 0, 0), (3, v, -90, -90)], n + 'about': [(1.8, v, 0, 0), (3.2, v, 180, 180)]}
        for s, o in (('l', 28), ('r', -28)): D[f'{n}bend{s}'] = [(0.6, v, 0, 0), *[(0.88, v, o * i, o * i) for i in range(1, 6)]]
    for s, o in (('l', 1), ('r', -1)):
        D |= {'go' + ('lr' if o > 0 else 'rl'): [(0.8, 0, 0, 0), (2, w, 90 * o, 0), (2.2, w, -90 * o, 0)], 'slant' + s: [(0.5, w, 0, 0), (2.2, w, 45 * o, 0), (2.3, w * .85, 225 * o, 0)], 'go' + s: [(0.8, 0, 0, 0), (4.2, w, 90 * o, 90 * o)], 'far' + s: [(0.8, 0, 0, 0), (4.2, w, 90 * o, 0)]}
        D['spot' + s] = [(0.8, 0, 0, 0), (1.4, 0, 0, 90 * o), (1.4, 0, 0, 180 * o), (1.4, 0, 0, 180 * o)]
    return D | dict(back=[(0.8, 0, 0, 0), (2.8, w * .85, 180, 0), (1.4, 0, 180, 0)], farb=[(0.8, 0, 0, 0), (4.2, w * .85, 180, 0)], goab=[(0.8, 0, 0, 0), (4.2, w, 180, 180)], wait=None)
def ask(code, model, texts, out, names):
    import torch, kimodo as K; K.TEXT.update(TEXT); M = K.load(code, model, texts); from kimodo.constraints import Root2DConstraintSet as Way
    for i in range(0, len(names), 4):
        L = []
        for n in names[i:i + 4]:
            s, w, *seed = n.split('_'); S = STYLE[s]; legs = ways(*S[3:])[w]; c = []
            if legs:
                t0 = 0; keys = []
                for k, (s_, v, d, f) in enumerate(legs): keys += [(t0 + (0.45 if k else 0), v, d, f), (t0 + s_, v, d, f)]; t0 += s_
                t = np.arange(150) / 30; A = np.array(keys, float); g = lambda x: np.interp(t, A[:, 0], x); a = np.radians(A[:, 2]); v = np.stack([gaussian_filter1d(g(A[:, 1] * f(a)), 2) for f in (np.sin, np.cos)], 1) / 30; y = torch.tensor(gaussian_filter1d(np.radians(g(A[:, 3])), 2), dtype=torch.float32)
                c = [Way(M.skeleton, torch.arange(150), torch.tensor(np.concatenate([[[0, 0]], np.cumsum(v[:-1], 0)]), dtype=torch.float32), global_root_heading=torch.stack([y.cos(), y.sin()], -1))]
            L.append((n, TEXT[S[2] if w == 'wait' else S[1] if w[0] == 'r' else S[0]], c)); torch.manual_seed(int(seed[0]) + 11 if seed else 11)
        o = M([j[1] for j in L], [150] * len(L), 25, constraint_lst=[j[2] for j in L], cfg_weight=[2., 2.], return_numpy=True, post_processing=True, progress_bar=lambda x: x)   # post_processing: the makers' own correction holds feet and way
        for k, j in enumerate(L): np.savez(f'{out}/k_{j[0]}.npz', R=o['global_rot_mats'][k].astype('f4'), P=o['posed_joints'][k].astype('f4'), names=np.array(M.output_skeleton.bone_order_names))
        print(*names[i:i + 4], flush=True)

"""Movement: tag in the store. `~`: left and right of the body changed over, before the rifle is put into the hands: he often made them left-handed, and turned over they all go to one side."""
def used():
    ALL = 'wgo wstop wleft wright wabout wbendl wbendr golr gorl back slantl slantr gol gor goab spotl spotr wait'.split(); RUN = 'rgo rstop rleft rright rabout rbendl rbendr'.split()
    U = {f'ready_{w}': 'gun' for w in ALL} | {f'{s}_{w}': 'gunrun' for s in ('ready', 'dash') for w in RUN} | {f'aim_{w}': 'gunaim' for w in ALL + RUN} | {f'{s}_{w}': t for s, t in (('aimf', 'gunaim'), ('aimr', 'gunaim'), ('swift', 'gunrun')) for w in ('golr', 'gorl', 'back', 'slantl', 'slantr') if s != 'aimr' or w[0] == 'g'} | {('~' if w == 'farr' else '') + f'{s}_{w}': t for s, t in (('aimf', 'gunaim'), ('aimr', 'gunaim'), ('swift', 'gunrun')) for w in ('farl', 'farr', 'farb')} | {f'aim_far{w}': 'gunaim' for w in 'lrb'} | {'~ready_slantr': 'gun', '~aim_slantr': 'gunaim', '~aimf_slantr': 'gunaim', '~swift_slantr': 'gunrun'} | {f'{s}_{w}': 'gunaim' for s in ('aimf', 'aimr') for w in ('rgo', 'rstop', 'rleft', 'rright')}
    return U | {n: 'gunlow' for n in 'low_wgo low_wstop low_back low_golr low_slantl low_slantr low_spotl low_spotr low_wait low_wabout low_wbendl low_gol_1 low_gorl low_wleft_1 low_wright_1 lowb_goab lowb_rbendl lowb_rbendr lowb_rleft lowb_rstop lowb_wright low_farl ~low_farr low_farb ~low_slantr ~low_gol_1 ~lowb_rleft ~low_wbendl lowb_rabout_1'.split()}
USED = used()

"""How he holds it. Barrel: degrees to his left of where the chest points, degrees down; the left hand lies `slid` metres further back than the wood ends; the chest is turned `blade` degrees to the right over the hips; the butt is in the shoulder or not."""
POSE = dict(gun=((22, 36), 0.07, 14, 1), gunrun=((35, 35), 0.05, 0, 0), gunaim=((26, 0), 0.05, 26, 1), gunlow=((22, 22), 0.07, 14, 1))
"""Fingers, palm and place of each hand on the rifle, in its own space: the same as HOLD in src/combat/arm.ts. BUTT: end of its stock."""
GRIP = dict(R=((0.22, -0.42, 0.88), (0.95, 0.2, -0.1), (-0.012, -0.012, -0.012)), L=((-0.72, 0.28, 0.6), (-0.3, 0.95, 0), (0, 0.063, 0.29)))
BUTT = np.array([0, 0.046, -0.282])
def basis(f, n): f = unit(np.array(f, float)); n = np.array(n, float); n = unit(n - f * (n @ f)); return np.stack([f, n, np.cross(f, n)], -1)
def hands(path=f'{HERE}/../../public/assets/characters/anims.glb'):
    """For each hand of the rest pose: its fingers and palm as a frame, and the middle of the palm, both seen from the bone. As `frameOf` in src/actors/rig.ts."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; at = {x['name']: np.array(x.get('translation', [0, 0, 0]), float) for x in json.loads(b[20:20 + n])['nodes']}; out = {}
    for s in 'LR':
        p = lambda k: at[f'Bip01_{s}_Finger{k}']; f = unit(p(2)); a = p(1) - p(4); a = unit(a - f * (a @ f)); u = np.cross(a, f) if s == 'R' else np.cross(f, a); out[s] = (np.stack([f, u, np.cross(f, u)], 1).T, p(2) * 0.9 + u * 0.025)
    return out
wide = lambda x, w: gaussian_filter1d(x, w, axis=0, mode='nearest')
def spun(R, up, k): return q2m(np.concatenate([up * np.sin(k / 2)[:, None], np.cos(k / 2)[:, None]], 1)) @ R

def trunk(sk, R, hip, want, k, up):
    """The back and head of one style alike in all its movements, as far as `k`, and `up` degrees more upright than they were made; the sway of each step stays."""
    yaw = facing(sk, R, hip); L = local(sk, R, yaw); X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}
    for b in TRUNK: i = I[b]; U = usual(L[:, i]); L[:, i] = U @ part(np.swapaxes(U, -1, -2) @ np.broadcast_to(want[b], U.shape), k) @ (np.swapaxes(U, -1, -2) @ L[:, i])
    R[:] = joined(sk, L, yaw); left = np.stack([np.cos(yaw), 0 * yaw, -np.sin(yaw)], 1)
    for n in BODY:
        w = {'Pelvis': 0.3, 'Spine': 0.55, 'Spine1': 0.8, 'Head': 0.3}.get(n, 0 if n[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 1); R[:, I[n]] = spun(R[:, I[n]], left, np.full(len(R), -np.radians(up) * w))
    for s in 'LR': solve(sk, R, hip, s, feet[s])
def mean_trunk(sk, R, hip, a, b): L = local(sk, R, facing(sk, R, hip))[a:b]; return {n: q2m(unit(even(m2q(L[:, I[n]])).mean(0))) for n in TRUNK}

def bladed(sk, R, deg):
    """The chest turned to his right over the hips, the face still ahead: so a man stands behind a rifle, and the left hand reaches it. The thighs hang on Spine, so that one stays."""
    up = np.tile([0., 1, 0], (len(R), 1)); a = np.radians(deg)
    for n in BODY:
        k = {'Spine1': 0.5, 'Neck': 0.55, 'Head': 0}.get(n, 0 if n in ('Pelvis', 'Spine') or n[2:] in ('Thigh', 'Calf', 'Foot', 'Toe0') else 1)
        if k: R[:, I[n]] = spun(R[:, I[n]], up, np.full(len(R), -a * k))
def ahead_(sk, R, most=6.0):
    """He looks where he goes: what his face is turned down further than this on average is taken out in neck and head."""
    f = R[:, I['Head']] @ sk.R0[I['Head']].T @ np.array([0, 0, 1.]); down = np.degrees(np.arcsin(np.clip(-f[:, 1], -1, 1))); w = np.radians(np.minimum(40, wide(np.maximum(0, down - most), 10))); x = unit(np.cross([0, 1., 0], f * [1, 0, 1]))
    for n, k in (('Neck', 0.45), ('Head', 1)): R[:, I[n]] = spun(R[:, I[n]], x, -w * k)

def lock(sk, R, hip, tag, H=hands()):
    """The rifle goes where his recorded hands carry it, then both hands are closed around it."""
    to, slid, _, butt = POSE[tag]; X = sk.fk(R, hip); g = {s: np.array(GRIP[s][2]) for s in 'LR'}; g['L'] -= [0, 0, slid]; hold = {s: basis(*GRIP[s][:2]) @ H[s][0] for s in 'LR'}
    P = {s: X[:, I[f'{s}_Hand']] + np.einsum('fij,j->fi', R[:, I[f'{s}_Hand']], H[s][1]) for s in 'LR'}; z = unit(wide(P['L'] - P['R'], 1)); g0 = unit(g['L'] - g['R']); Y = np.array([0, 1., 0])
    up = unit(0.5 * unit(sum(wide((R[:, I[f'{s}_Hand']] @ hold[s].T)[:, :, 1], 2) for s in 'RL')) + 0.5 * Y); x = unit(np.cross(up, z)); x0 = unit(np.cross(Y, g0)); Q = usual(np.stack([x, np.cross(z, x), z], -1) @ np.stack([x0, np.cross(g0, x0), g0], -1).T, 1)
    # the barrel on average as POSE says, seen from where his chest points; what it moved in the recording stays
    C = R[:, I['Spine2']] @ sk.R0[I['Spine2']].T; f = C[:, :, 2]; y = lambda v: np.arctan2(-v[:, 2], v[:, 0]); d = y(X[:, I['L_Thigh']] - X[:, I['R_Thigh']]) - y(X[:, I['L_UpperArm']] - X[:, I['R_UpperArm']])
    hd = gaussian_filter1d(np.unwrap(np.arctan2(f[:, 0], f[:, 2])), 6, mode='nearest') + np.arctan2(np.sin(d).mean(), np.cos(d).mean()) * 0.5; Q = rot('y', -hd) @ Q; m = unit(Q[:, :, 2].mean(0)); Q = rot('y', hd) @ rot('y', np.radians(to[0])) @ rot('x', np.radians(to[1]) + np.arcsin(m[1])) @ rot('y', -np.arctan2(m[0], m[2])) @ Q
    o = wide(P['R'], 0.6) - np.einsum('fij,j->fi', Q, g['R']); end = o + np.einsum('fij,j->fi', Q, BUTT); arm = X[:, I['R_UpperArm']]
    if butt: goal = arm + C[:, :, 2] * 0.085 + C[:, :, 0] * 0.045   # in the hollow of the right shoulder
    else: goal = end + np.einsum('fij,j->fi', C, CARRIED - np.einsum('fji,fj->fi', C, end - arm).mean(0))
    o += wide(goal - end, 1); miss = 0
    for s in 'RL':
        T = Q @ hold[s]; goal = o + np.einsum('fij,j->fi', Q, g[s]) - np.einsum('fij,j->fi', T, H[s][1]); a, b, c = (I[f'{s}_{n}'] for n in ('UpperArm', 'Forearm', 'Hand')); A, E, W = X[:, a], X[:, b], X[:, c]
        l1, l2 = np.linalg.norm(sk.off[b]), np.linalg.norm(sk.off[c]); d = goal - A; D = np.linalg.norm(d, axis=-1, keepdims=True); miss = max(miss, float((D - l1 - l2).max())); D = np.clip(D, 0.12, (l1 + l2) * 0.995); d = unit(d); k = np.clip((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)
        v = E - A; v = unit(v - d * (v * d).sum(-1, keepdims=True)); e = A + d * l1 * k + v * l1 * np.sqrt(1 - k * k); S = between(E - A, e - A); R[:, a] = S @ R[:, a]; R[:, b] = between(np.einsum('fij,fj->fi', S, W - E), A + d * D - e) @ S @ R[:, b]; R[:, c] = T
    return miss
CARRIED = np.array([0.03, -0.06, 0])   # running: the end of the stock from his right shoulder, in the space of the chest

def read(folder, n, sk):
    """One of the made movements on our skeleton. The model holds the rifle left-handed now and then: then left and right are changed over."""
    d = np.load(f'{folder}/k_{n.lstrip("~")}.npz'); names = d['names'].tolist(); R, P = d['R'].astype(float), d['P'].astype(float); i = [names.index(x) for x in ('LeftHand', 'RightHand', 'LeftArm', 'RightArm')]; p = P[:, i]; left = ((p[:, 0] - p[:, 1]) * np.cross((p[:, 2] - p[:, 3]) * [1, 0, 1], [0, 1, 0])).sum(-1).mean() < 0
    if left != (n[0] == '~'): o = [names.index(x.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right')) for x in names]; m = np.array([-1., 1, 1]); R, P = R[:, o] * m[:, None] * m, P[:, o] * m
    rest = np.load(makers.STORE); nm = rest['bones'].tolist(); at = [names.index(x) for x in nm]; R0 = np.broadcast_to(np.eye(3), (len(nm), 3, 3)).copy()
    for b, a in TILT.items(): R0[nm.index(b)] = rot('x', -np.radians(a))
    R, hip, _ = retarget(sk, dict(names=nm, R=R[:, at], P=P[:, at], R0=R0, p0=rest['rest'].astype(float)), SOMA); return R, hip
"""Whose back and head the others of a style take over: movement, from and to which moment, how far, and how many degrees more upright."""
LIKE = dict(gun=('ready_wgo', 60, 140, 0.7, 9), gunrun=('ready_rgo', 70, 140, 0.7, 4), gunaim=('aim_wgo', 60, 140, 0.75, 6), gunlow=('low_wgo', 60, 140, 0.8, 9))
LOW = dict(run=0.60, still=0.50)   # metres of the hips above the ground, on the move and waiting
def pack(folder):
    sk = Skeleton(); like = {t: mean_trunk(sk, *read(folder, n, sk), a, b) for t, (n, a, b, *_) in LIKE.items()}; out = {}
    for n, tag in USED.items():
        R, hip = read(folder, n, sk); C = (stride if tag == 'gunrun' or n.lstrip('~')[:5] == 'aimr_' else ground)(sk, R, hip); trunk(sk, R, hip, like[tag], *LIKE[tag][3:])
        if tag == 'gunlow': v = gaussian_filter1d(np.linalg.norm(np.gradient(wide(hip[:, [0, 2]], 4), axis=0), axis=1) * FPS, 3); base = wide(hip[:, 1], 12); height(sk, R, hip, LOW['still'] + (LOW['run'] - LOW['still']) * gaussian_filter1d(soft(v / 0.8), 5) + (hip[:, 1] - base) * 0.7)
        ahead_(sk, R); bladed(sk, R, POSE[tag][2]); miss = lock(sk, R, hip, tag); X = sk.fk(R, hip); toe = {s: X[:, I[s + '_Toe0']] for s in 'LR'}; slide = [float((np.linalg.norm(np.diff(toe[s][:, [0, 2]], axis=0), axis=1) * FPS)[C[1:, k] & C[:-1, k]].mean()) for k, s in enumerate('LR')]
        if tag != 'gunrun' and n.lstrip('~')[:5] != 'aimr_': on_ground(X, C)   # who runs has both feet in the air
        out[n + '_q'] = (even(m2q(R)) * 32767).round().astype('<i2'); out[n + '_p'] = hip.astype('f4'); out[n + '_c'] = C; print(f'{n:16s} {tag:7s} hips {hip[:, 1].min():.2f} to {hip[:, 1].max():.2f}  hands fall short by {max(0, miss):.3f} m  standing feet slide {slide[0]:.2f} {slide[1]:.2f} m/s', flush=True)
    np.savez_compressed(STORE, **out)
def stride(sk, R, hip, clear=0.06):
    """The steps of a run: the made ones let a standing foot slide with half his speed, so `ground` found few of them, and drag the other one along the ground. That one now passes `clear` metres above it."""
    v = np.linalg.norm(np.gradient(wide(hip[:, [0, 2]], 3), axis=0), axis=1) * FPS; C = ground(sk, R, hip, np.clip(0.5 * v, 0.45, 2.4)); X = sk.fk(R, hip); toe0 = sk.p0[I['L_Toe0'], 1]
    for k, s in enumerate('LR'):
        A, h = X[:, I[s + '_Foot']].copy(), X[:, I[s + '_Toe0'], 1] - toe0
        for a, b in runs(~C[:, k], 4):
            u = (np.arange(a, b) - a + 1) / (b - a + 1); w = np.sin(np.pi * u) ** 1.5; mid = w > 0.6; A[a:b, 1] += w * max(0, clear * soft(v[a:b].mean() / 3) - h[a:b][mid].min())
        solve(sk, R, hip, s, A)
    return C
def read_gun(n):
    d = np.load(STORE); return q2m(unit(d[n + '_q'].astype(float))), d[n + '_p'].astype(float), d[n + '_c'].copy()
def takes():
    """For steps.py, as in made.py. He stands for less than a second before he sets off, or the long stand would hold him there."""
    d = np.load(STORE); return [(n, 'gun', 0.5 if n.split('_')[1][:2] == 'go' or n.split('_')[1][1:] == 'go' else 0, 4.9 if 'stop' in n or 'spot' in n or 'wait' in n or 'back' in n else 4.65, 1, USED[n]) for n in USED if n + '_q' in d.files]
if __name__ == '__main__':
    if sys.argv[1] == '--pack': pack(sys.argv[2])
    else: ask(*sys.argv[1:5], sys.argv[5:] or sorted({n.lstrip('~') for n in USED}))
