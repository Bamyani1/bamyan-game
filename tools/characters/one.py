"""A store of steps from the recordings of one man, taken as they are: nothing is bent, only the feet are held to the ground.
python one.py <out folder> <hold|sty> <bvh>[:from:to[:tag]] ...    tag: any (default), stand, walk, run
python one.py <out folder> --add <folder of the bvh files> [takes_list.MAN by default, or a json with [name, from, to] in it]    the game's store, and behind it the man of HOLD as `man`, measured by the store's own mean and spread"""
import sys, os, json
args = sys.argv[1:]; sys.argv = sys.argv[:1] + ['none']
from steps import *
from takes_list import MAN, EVEN
VICON = dict(Pelvis='Hips', Spine='Spine', Spine1='Spine1', Spine2='Spine3', Neck='Neck', Head='Head', **sides(dict(side=dict(L='Left', R='Right'), limb=dict(Clavicle='*Shoulder', UpperArm='*Arm', Forearm='*ForeArm', Hand='*Hand', Thigh='*UpLeg', Calf='*Leg', Foot='*Foot', Toe0='*ToeBase'))))
TABLE = dict(sty=(XSENS, 0.01), hold=(VICON, 1.0))
def upright(t):
    """HOLD stands on z: turned so that y is up and the man at rest looks along +z."""
    M = rot('x', -np.pi / 2); n = t['names'].index; p = t['p0'] @ M.T; s = p[n('LeftUpLeg')] - p[n('RightUpLeg')]; M = rot('y', -np.arctan2(-s[2], s[0])) @ M
    return dict(names=t['names'], R=M @ t['R'] @ M.T, P=t['P'] @ M.T, R0=t['R0'], p0=t['p0'] @ M.T)

SMALLER = 0.9   # Arman against the man of HOLD: a smaller body swings its legs quicker, by the root of it
KNEE = 16.0   # degrees: Arman's knees point outwards at rest and his did not. Without this turn the knee bends across its own hinge
def hinged(R):
    X0 = sk.p0
    for S, g in (('L', KNEE), ('R', -KNEE)):
        for a, b in (('Thigh', 'Calf'), ('Calf', 'Foot')):
            i, j = I[f'{S}_{a}'], I[f'{S}_{b}']; d = sk.R0[i].T @ unit(X0[j] - X0[i]); x, y, z = d; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); w = np.radians(g); R[:, i] = R[:, i] @ (np.eye(3) + np.sin(w) * K + (1 - np.cos(w)) * K @ K)
    return R

def read(kind, takes):
    table, metre = TABLE[kind]; Q, H, V, C, F, parts, at = [], [], [], [], [], [], 0
    for x in takes:
        f, a, b, tag = (x.split(':') + ['', '', ''])[:4]; hold = kind == 'hold'; t = read_bvh(f, metre, FPS * SMALLER ** 0.5) if hold else read_bvh(f, metre); t = upright(t) if hold else t; R, hip, k = retarget(sk, t, table); R = hinged(R) if hold else R
        con = ground(sk, R, hip); p, yaw = root(sk, R, hip); X = sk.fk(R, hip); a, b = int(float(a or 0) * FPS), int(float(b) * FPS) if b else len(R); q, h, v, g = (y[a:b] for y in moments(sk, R, hip, X, p, yaw)); con = con[a:b]; n = len(q); sp = gaussian_filter1d(np.linalg.norm(v[:, :2], axis=1), 6)
        for o, y in ((Q, q), (H, h), (V, v), (C, con), (F, g)): o.append(y)
        parts.append(dict(name=os.path.basename(f)[:-4], from_=at, to=at + n, tag=tag or 'any', sec=round(a / FPS, 1))); at += n; print(f'{parts[-1]["name"]:40s} {n:6d} moments  speed {np.median(sp):.2f} / {np.percentile(sp, 95):.2f}  size {k:.3f}', flush=True)
    return (*(np.concatenate(x) for x in (Q, H, V, C, F)), parts)
def blocks(Q, H, V, C, G): return [pack(Q), (H * 16384).round().astype('<i2').tobytes(), (V * 1024).round().astype('<i2').tobytes(), G.tobytes(), (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes()]
def evened(Q, H, V, parts, runs):
    """Long even runs out of his strides: [speed looked for, slowest and fastest stride, seconds, radians a second of the curve]."""
    from even import Even
    end = np.concatenate([np.full(p['to'] - p['from_'], p['to'] - 1) for p in parts]); out = []; at = parts[-1]['to']
    for goal, low, high, sec, turn in runs:
        R, hip, _, cut, _, s = Even(Q, H, V, end, goal, low, high, turn=turn).run(sec); con = ground(sk, R, hip); p, yaw = root(sk, R, hip); q, h, v, g = moments(sk, R, hip, sk.fk(R, hip), p, yaw); n = len(q)
        out.append((q, h, v, con, g)); parts.append(dict(name=f'even_{goal}_{turn}', from_=at, to=at + n, tag='man', sec=0)); at += n; print(f'{parts[-1]["name"]:40s} {n:6d} moments  speed {s.mean():.2f}, {s.min():.2f} to {s.max():.2f}  {len(cut)} changes')
    return [np.concatenate(x) for x in zip(*out)]

def add(out, folder, takes, runs=EVEN):
    J = json.load(open(f'{OUT}/steps.json')); old = open(f'{OUT}/steps.bin', 'rb').read(); N = J['frames']; n = min([p['from'] for p in J['parts'] if p['tag'] == 'man'], default=N); size = [len(BODY) * 6, 6, 6, 27, 1]; at = np.cumsum([0] + [k * N for k in size])
    Q, H, V, C, F, parts = read('hold', [f'{folder}/{x[0]}.bvh:{x[1]}:{x[2] or ""}:man' for x in takes]); Q, H, V, C, F = (np.concatenate(x) for x in zip((Q, H, V, C, F), evened(Q, H, V, parts, runs))) if runs else (Q, H, V, C, F); new = blocks(Q, H, V, C, np.clip((F - np.array(J['mean'])) / np.array(J['std']) * 28, -127, 127).round().astype('i1'))
    for p in parts: p['from_'] += n; p['to'] += n
    os.makedirs(out, exist_ok=True); J.update(frames=n + len(Q), parts=[p for p in J['parts'] if p['to'] <= n] + name(parts)); all_ = b''.join(old[at[i]:at[i] + size[i] * n] + new[i] for i in range(5)); open(f'{out}/steps.bin', 'wb').write(all_); json.dump(J, open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(n, '+', len(Q), 'moments', round(len(all_) / 1e6, 2), 'MB')

def build(out, kind, takes):
    Q, H, V, C, F, parts = read(kind, takes); mean = F.mean(0); mean[[0, 3, 6, 9, 12]] = 0; mean[15:21:2] = 0; mean[21:27:2] = 0; std = np.zeros(27)
    for i in (1, 2, 7, 8): mean[i] = mean[i + 3] = (mean[i] + mean[i + 3]) / 2
    for a, b in [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15), (15, 17), (17, 19), (19, 21), (21, 27)]: std[a:b] = F[:, a:b].std(0).mean()
    std[0:6] = std[0:6].mean(); std[6:12] = std[6:12].mean(); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1'); os.makedirs(out, exist_ok=True)
    open(f'{out}/steps.bin', 'wb').write(b''.join(blocks(Q, H, V, C, G)))
    json.dump(dict(frames=len(Q), fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=name(parts)), open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(len(Q), 'moments', round(os.path.getsize(f'{out}/steps.bin') / 1e6, 2), 'MB')
if __name__ == '__main__':
    if args[1] == '--add': add(args[0], args[2], json.load(open(args[3])) if len(args) > 3 else MAN)
    else: build(args[0], args[1], args[2:])
