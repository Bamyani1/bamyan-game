"""How people sit: movements by Kimodo (NVIDIA, asked for as kimodo.py does it, with the words of ASKED and no way over the ground) are put on our skeleton, hands and feet are laid down where they rest, and all of it goes to public/assets/characters/sits.glb.
python sits.py                                         builds the file from sits.npz
python sits.py --pack <folder of the movements> <rest.npz: `names` and `place` of their upright figure> <hands.json: turns of the finger bones by name, for `loose` and `fist`>"""
import sys, glob
import made
from motion import *
made.STORE = f'{HERE}/sits.npz'; OUT = f'{HERE}/../../public/assets/characters'; sk = Skeleton(); UP = np.array([0, 1., 0]); STEP = 3
b = open(f'{OUT}/anims.glb', 'rb').read(); NODES = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])['nodes']; AT = {x['name']: i for i, x in enumerate(NODES)}; PAR = {c: i for i, x in enumerate(NODES) for c in x.get('children', [])}
own = lambda i: (q2m(NODES[i].get('rotation', [0, 0, 0, 1])), np.array(NODES[i].get('translation', [0, 0, 0.])))
def above(i):
    """Turn and place of what a node hangs on."""
    if i not in PAR: return np.eye(3), np.zeros(3)
    R, P = above(PAR[i]); r, p = own(PAR[i]); return R @ r, P + R @ p
def frame(f, n): f = unit(np.asarray(f, float)); n = np.asarray(n, float); n = unit(n - f * (n * f).sum(-1, keepdims=True)); return np.stack([f, n, np.cross(f, n)], -1)
def palm(s):
    """Where fingers and palm point in the rest pose."""
    R, P = above(AT[f'Bip01_{s}_Finger1']); first, last = (P + R @ own(AT[f'Bip01_{s}_Finger{i}'])[1] for i in (1, 4)); f = unit((first + last) / 2 - P); return frame(f, np.cross(f, first - last) * (1 if s == 'L' else -1)).T @ sk.R0[I[f'{s}_Hand']]
PALM = {s: palm(s) for s in 'LR'}
ASKED = dict(sitx='A person sits cross-legged on the ground, relaxed, with a slightly rounded back and the hands resting on the lap.', sitknee='A man sits on the ground with one knee raised and the other leg folded, resting one arm on the raised knee.', sittalk='A person sits cross-legged on the floor and talks, gesturing calmly with one hand.',
    sithug='A person sits on the ground with both knees up and the arms around the knees.', chair='A person sits on a chair and leans forward with the forearms resting on the thighs.', bike='A person rides a motorcycle, sitting with bent knees and both hands on the handlebars.')
turn = lambda axis, deg: q2m(np.append(unit(np.array(axis, float)) * np.sin(np.radians(deg) / 2), np.cos(np.radians(deg) / 2)))

line = lambda i: [] if i < 0 else [i] + line(sk.par[i])

class Pose:
    """A piece of a movement, facing +z with the hips over the origin."""
    def __init__(s, name, a=0, b=None):
        R, hip, _ = retarget(sk, made.read_made(name), made.SOMA); R, hip = R[a:b], hip[a:b]; T = rot('y', -np.array([made.facing(sk, R, hip).mean()]))[0]; s.R = T @ R; s.hip = hip @ T.T; s.hip -= s.hip.mean(0) * [1, 0, 1]; s.hang()
    @property
    def X(s): return sk.fk(s.R, s.hip)
    def at(s, b): return s.X[:, I[b]]
    def hang(s, low=0.09):
        """The shoulder joints this far below the neck, as when he stands: over the knees they are pulled up in the recordings."""
        X = s.X; up = unit(X[:, I['Neck']] - X[:, I['Spine1']]); left = unit(X[:, I['L_UpperArm']] - X[:, I['R_UpperArm']])
        for k, o in (('L', 1), ('R', -1)):
            c = I[f'{k}_Clavicle']; d = ((X[:, I[f'{k}_UpperArm']] - X[:, I['Neck']]) * up).sum(1).mean() + low; a = np.clip(d / np.linalg.norm(sk.off[I[f'{k}_UpperArm']]), 0, 0.5) / 2; ax = unit(np.cross(left * o, -up)); s.R[:, c] = q2m(np.concatenate([ax * np.sin(a), np.full((len(ax), 1), np.cos(a))], 1)) @ s.R[:, c]
        return s
    def rise(s, y): s.hip[:, 1] += y - s.hip[:, 1].mean(); return s
    def limb(s, names, goal, pole=None):
        """Two bones reach for a place. pole: where the joint between them points, else as before."""
        a, b, c = (I[n] for n in names); X = s.X; A, B, C = X[:, a], X[:, b], X[:, c]; l1, l2 = (np.linalg.norm(sk.off[i]) for i in (b, c)); d = np.broadcast_to(goal, A.shape) - A; L = np.clip(np.linalg.norm(d, axis=-1, keepdims=True), 0.1, (l1 + l2) * 0.998); d = unit(d)
        p = B - A if pole is None else np.broadcast_to(np.array(pole, float), A.shape); p = unit(p - d * (p * d).sum(-1, keepdims=True)); k = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); nb = A + d * l1 * k + p * l1 * np.sqrt(1 - k * k)
        Q = between(B - A, nb - A); s.R[:, a] = Q @ s.R[:, a]; s.R[:, b] = Q @ s.R[:, b]; s.R[:, b] = between(np.einsum('fij,fj->fi', Q, C - B), A + d * L - nb) @ s.R[:, b]; return s
    def foot(s, side, goal, pole=None): return s.limb([f'{side}_{n}' for n in ('Thigh', 'Calf', 'Foot')], goal, pole)
    def hand(s, side, goal, f, n, pole=None):
        """The wrist to `goal`, fingers along `f`, the palm facing `n`."""
        s.limb([f'{side}_{x}' for x in ('UpperArm', 'Forearm', 'Hand')], goal, pole); k = len(s.R); s.R[:, I[f'{side}_Hand']] = frame(np.broadcast_to(f, (k, 3)), np.broadcast_to(n, (k, 3))) @ PALM[side]; return s
    def bend(s, deg, axis=(1, 0, 0), **share):
        """The trunk with all that hangs on it, a share of the turn for every bone."""
        for b, w in share.items(): i = [k for k in range(len(BODY)) if I[b] in line(k)]; s.R[:, i] = turn(axis, deg * w) @ s.R[:, i]
        return s
    def gaze(s, down=6):
        """His eyes on the people about him, not on his feet or the sky."""
        h = I['Head']; f = (s.R[:, h] @ sk.R0[h].T)[:, :, 2]; a = np.degrees(np.arcsin(np.clip(f[:, 1], -1, 1)).mean()) + down
        for b, w in (('Neck', 0.5), ('Head', 1.)): s.R[:, I[b]] = turn((1, 0, 0), a * w) @ s.R[:, I[b]]
        return s
    def closed(s, n=24):
        """The end goes over into the beginning."""
        L, k = m2q(made.local(sk, s.R, 0 * s.hip[:, 0])), made.soft(np.arange(1, n + 1) / (n + 1)); A, B = L[:n], L[-n:]; B = B * np.where((A * B).sum(-1, keepdims=True) < 0, -1, 1); w = k[:, None, None]; L = np.concatenate([L[n:-n], unit(B * (1 - w) + A * w)]); H = np.concatenate([s.hip[n:-n], s.hip[-n:] * (1 - k[:, None]) + s.hip[:n] * k[:, None]])
        return made.even(np.concatenate([L, L[:1]])), np.concatenate([H, H[:1]])

def write(clips):
    """A glb with the bones and nothing but these clips; a turn is four short numbers, every third picture."""
    names = ['Bip01_' + b for b in BODY]; hands = np.load(made.STORE); fingers = hands['fingers'].tolist(); nodes = [dict(name=n) for n in names + fingers]; T0, P0 = above(AT['Bip01_Pelvis']); data, views, acc, anims = b'', [], [], []
    def put(x, kind, **more):
        nonlocal data; data += b'\0' * (-len(data) % 4); views.append(dict(buffer=0, byteOffset=len(data), byteLength=x.nbytes)); data += x.tobytes(); acc.append(dict(bufferView=len(views) - 1, componentType=5126 if x.dtype == '<f4' else 5122, count=len(x), type=kind, **more)); return len(acc) - 1
    for name, (pose, grip) in clips.items():
        q, hip = pose.closed(); q[:, 0] = made.even(m2q(T0.T @ q2m(q[:, 0]))); hip = (hip - P0) @ T0; k = np.r_[np.arange(0, len(q) - 1, STEP), len(q) - 1]; t = (k / FPS).astype('<f4'); at = put(t, 'SCALAR', min=[0.], max=[float(t[-1])]); one = put(t[:1], 'SCALAR', min=[0.], max=[0.]); ch, sa = [], []
        def track(node, path, time, x, kind, **m): sa.append(dict(input=time, output=put(x, kind, **m))); ch.append(dict(sampler=len(sa) - 1, target=dict(node=node, path=path)))
        short = lambda x: (x * 32767).round().astype('<i2'); track(0, 'translation', at, hip[k].astype('<f4'), 'VEC3')
        for i in range(len(BODY)): track(i, 'rotation', at, short(q[k, i]), 'VEC4', normalized=True)
        for i, x in enumerate(hands[grip]): track(len(BODY) + i, 'rotation', one, short(x[None]), 'VEC4', normalized=True)
        anims.append(dict(name=name, channels=ch, samplers=sa)); X = pose.X[0]; print(f'{name:14s} {len(q):4d} frames', *(f'{b} {X[I[b]].round(2).tolist()}' for b in ('Pelvis', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot')))
    data += b'\0' * (-len(data) % 4); J = json.dumps(dict(asset=dict(version='2.0', generator='sits.py'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, buffers=[dict(byteLength=len(data))], bufferViews=views, accessors=acc, animations=anims), separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4)
    with open(f'{OUT}/sits.glb', 'wb') as o: o.write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(data)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(data), 0x004E4942) + data)
    print(round(os.path.getsize(f'{OUT}/sits.glb') / 1e3), 'kB')

def rest(p, s, knee=(0, 0.085, -0.06), f=(0, -0.25, 1), n=(0, -1, -0.2), pole=None):
    """A hand on the knee of its side."""
    o = 1 if s == 'L' else -1; return p.hand(s, p.at(f'{s}_Calf') + np.array(knee) * [o, 1, 1], np.array(f, float) * [o, 1, 1], np.array(n, float) * [o, 1, 1], pole and np.array(pole) * [o, 1, 1])
def folded(p, front='L', near=0.17, far=0.3, wide=0.12):
    """Crossed legs that do not go through each other: one shin lies before the other, the feet on their sides."""
    back = 'R' if front == 'L' else 'L'; o = 1 if front == 'L' else -1; p.foot(front, [-o * wide, 0.075, far], (o * 1, 0.55, 0.5)); p.foot(back, [o * wide, 0.06, near], (-o * 1, 0.5, 0.6)); return p
def crossed():
    p = Pose('sitx.1b').rise(0.115); folded(p); rest(p, 'L', (0.0, 0.085, -0.05), (-0.25, -0.35, 1), pole=(0.8, -0.7, -0.4)); rest(p, 'R', (-0.03, 0.09, -0.09), (-0.45, -0.25, 1), pole=(0.8, -0.7, -0.4)); return p.gaze()
def lap():
    p = Pose('sittalk.1a').rise(0.115); folded(p, 'R'); p.hand('R', p.at('Pelvis') * [1, 0, 1] + [-0.07, 0.245, 0.235], (0.9, -0.15, 0.35), (0, -1, -0.15), (-0.7, -0.8, -0.3)); p.hand('L', p.at('Pelvis') * [1, 0, 1] + [0.09, 0.275, 0.25], (-0.9, -0.15, 0.3), (0, -1, -0.15), (0.7, -0.8, -0.3)); return p.gaze()
def skirt():
    """The hands lie on the cloth over her knees, not under it."""
    p = folded(Pose('sitx.1b').rise(0.115)); O = p.at('Pelvis') * [1, 0, 1]; p.hand('R', O + [-0.075, 0.335, 0.3], (0.75, -0.25, 0.6), (0, -1, -0.25), (-0.7, -0.8, -0.3)); p.hand('L', O + [0.09, 0.36, 0.31], (-0.8, -0.2, 0.55), (0, -1, -0.25), (0.7, -0.8, -0.3)); return p.gaze()
def knee():
    p = Pose('sitknee.1b').rise(0.115); p.foot('L', [0.15, 0.085, 0.4], (0.25, 1, 0.4)); p.foot('R', [0.03, 0.06, 0.2], (-1, 0.45, 0.6)); K = p.at('L_Calf'); p.hand('L', K + [-0.05, 0.02, 0.13], (-0.3, -0.75, 0.6), (-0.1, -0.6, -0.8), (0.9, -0.1, -0.2)); rest(p, 'R', (-0.02, 0.09, -0.08), (-0.4, -0.25, 1), pole=(0.8, -0.7, -0.4)); return p.gaze()
def knees():
    p = Pose('sithug.1b', 66).rise(0.115); p.foot('L', [0.17, 0.085, 0.42], (0.2, 1, 0.3)); p.foot('R', [-0.15, 0.085, 0.39], (-0.25, 1, 0.3)); p.hand('L', p.at('L_Calf') + [-0.1, 0.035, 0.1], (-0.75, -0.45, 0.5), (-0.1, -0.8, -0.5), (0.9, 0, -0.2)); p.hand('R', p.at('R_Calf') + [0.1, 0.06, 0.11], (0.7, -0.5, 0.5), (0.1, -0.8, -0.5), (-0.9, 0, -0.2)); return p.gaze()
TRUNK = dict(Pelvis=0.35, Spine=0.25, Spine1=0.25, Spine2=0.15)
def chair():
    p = Pose('chair.1b', 48).bend(13, **TRUNK).rise(0.57); p.foot('L', [0.17, 0.095, 0.43], (0.25, 1, 0.6)); p.foot('R', [-0.14, 0.095, 0.35], (-0.25, 1, 0.6)); rest(p, 'L', (-0.02, 0.095, -0.15), (-0.2, -0.12, 1), pole=(0.7, -0.6, -0.6)); rest(p, 'R', (0, 0.095, -0.2), (-0.35, -0.08, 1), pole=(0.7, -0.6, -0.6)); return p.gaze()
def ahead():
    p = Pose('chair.1b', 48).bend(36, **TRUNK).rise(0.57); p.foot('L', [0.18, 0.095, 0.38], (0.35, 1, 0.6)); p.foot('R', [-0.17, 0.095, 0.42], (-0.35, 1, 0.6)); p.hand('L', p.at('L_Calf') + [-0.13, 0.02, 0.05], (-0.75, -0.55, 0.45), (-0.2, -0.7, -0.6), (0.8, -0.5, -0.4)); p.hand('R', p.at('R_Calf') + [0.12, 0.045, 0.02], (0.8, -0.5, 0.4), (0.2, -0.7, -0.6), (-0.8, -0.5, -0.4)); return p.gaze(10)
def ride():
    p = Pose('bike.1a', 20, 130); p.hip = p.hip * [0, 1, 0]; p.bend(-11, **TRUNK).rise(0.86); p.foot('L', [0.18, 0.37, 0.04], (0.3, 0.6, 1)); p.foot('R', [-0.18, 0.37, 0.04], (-0.3, 0.6, 1)); p.hand('L', [0.31, 1.03, 0.46], (-0.1, -0.3, 0.95), (0, -0.95, -0.3), (0.75, -0.6, -0.3)); p.hand('R', [-0.31, 1.03, 0.46], (0.1, -0.3, 0.95), (0, -0.95, -0.3), (-0.75, -0.6, -0.3)); return p.gaze(4)

if __name__ == '__main__':
    if sys.argv[1:2] == ['--pack']:
        r = np.load(sys.argv[3]); J = json.load(open(sys.argv[4])); made.pack(sys.argv[2], sorted(os.path.basename(f)[:-4] for f in glob.glob(sys.argv[2] + '/*.npz')), dict(zip(r['names'].tolist(), r['place']))); names = sorted(J['loose']); np.savez_compressed(made.STORE, **np.load(made.STORE), fingers=np.array(names), **{k: np.array([J[k][n] for n in names], 'f4') for k in J})
    write(dict(sit_ground=(crossed(), 'loose'), sit_ground_b=(lap(), 'loose'), sit_ground_c=(knee(), 'loose'), sit_ground_d=(knees(), 'loose'), sit_ground_w=(skirt(), 'loose'), sit_chair=(chair(), 'flat'), sit_chair_b=(ahead(), 'loose'), ride=(ride(), 'fist')))
