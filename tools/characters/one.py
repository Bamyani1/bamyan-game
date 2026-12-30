"""A store of steps from the recordings of one man, taken as they are: nothing is bent, only the feet are held to the ground.
python one.py <out folder> <hold|sty> <bvh>[:from:to[:tag]] ...    tag: any (default), stand, walk, run"""
import sys, os, json
args = sys.argv[1:]; sys.argv = sys.argv[:1] + ['none']
from steps import *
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

def build(out, kind, takes, mirror=False):
    table, metre = TABLE[kind]; Q, H, V, C, F, parts, at = [], [], [], [], [], [], 0
    for x in takes:
        f, a, b, tag = (x.split(':') + ['', '', ''])[:4]; t = read_bvh(f, metre, FPS * SMALLER ** 0.5) if kind == 'hold' else read_bvh(f, metre); t = upright(t) if kind == 'hold' else t; R, hip, k = retarget(sk, t, table); R = hinged(R) if kind == 'hold' else R; a, b = int(float(a or 0) * FPS), int(float(b) * FPS) if b else len(R); R, hip = R[a:b], hip[a:b]
        con = ground(sk, R, hip); p, yaw = root(sk, R, hip); X = sk.fk(R, hip); q, h, v, g = moments(sk, R, hip, X, p, yaw); n = len(R); sp = gaussian_filter1d(np.linalg.norm(v[:, :2], axis=1), 6)
        for o, y in ((Q, q), (H, h), (V, v), (C, con), (F, g)): o.append(y)
        parts.append(dict(name=os.path.basename(f)[:-4], from_=at, to=at + n, tag=tag or 'any', sec=round(a / FPS, 1))); at += n; print(f'{parts[-1]["name"]:28s} {n:6d} moments  speed {np.median(sp):.2f} / {np.percentile(sp, 95):.2f}  size {k:.3f}', flush=True)
    Q, H, V, C, F = (np.concatenate(x) for x in (Q, H, V, C, F)); mean = F.mean(0); mean[[0, 3, 6, 9, 12]] = 0; mean[15:21:2] = 0; mean[21:27:2] = 0; std = np.zeros(27)
    for i in (1, 2, 7, 8): mean[i] = mean[i + 3] = (mean[i] + mean[i + 3]) / 2
    for a, b in [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15), (15, 17), (17, 19), (19, 21), (21, 27)]: std[a:b] = F[:, a:b].std(0).mean()
    std[0:6] = std[0:6].mean(); std[6:12] = std[6:12].mean(); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1'); os.makedirs(out, exist_ok=True)
    with open(f'{out}/steps.bin', 'wb') as o: o.write(pack(Q) + (H * 16384).round().astype('<i2').tobytes() + (V * 1024).round().astype('<i2').tobytes() + G.tobytes() + (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes())
    json.dump(dict(frames=len(Q), fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=name(parts)), open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(len(Q), 'moments', round(os.path.getsize(f'{out}/steps.bin') / 1e6, 2), 'MB')
if __name__ == '__main__': build(args[0], args[1], args[2:])
