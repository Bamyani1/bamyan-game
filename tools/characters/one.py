"""A store of steps from the recordings of one man, taken as they are: nothing is bent, only the feet are held to the ground.
python one.py <out folder> <hold|sty> <bvh>[:from:to[:tag]] ...    tag: any (default), stand, walk, run
python one.py <out folder> --add <folder of the bvh files> [a json with {take: 'from-to from-to'} or {take: ''} for all of it; else takes_list.MAN]
python one.py <folder of a store> --leaps <folder of the bvh files>    his jumps behind all that
about --add:    the game's store, and behind it the man of HOLD as `man`, measured by the store's own mean and spread"""
import sys, os, json
args = sys.argv[1:]; sys.argv = sys.argv[:1] + ['none']
from steps import *
from takes_list import MAN, EVEN, LEAPS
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

TILT = {'L_Foot': (-20.5, -7.8), 'R_Foot': (-19.3, 7.6), 'L_Toe0': (6, 0), 'R_Toe0': (4.5, 0)}   # degrees down at the toes and to the side, where a take has no still foot to measure it by
def flat(R, hip):
    """A foot that stands still while he stands or walks lies flat on the floor. The studio's foot points another way at rest: untreated he went on the balls of his feet, his heels 7 cm up. The tilt that is always there is taken out."""
    X = sk.fk(R, hip); go = gaussian_filter1d(np.linalg.norm(np.gradient(hip[:, [0, 2]], axis=0), axis=1) * FPS, 5); v = lambda b: np.linalg.norm(np.gradient(X[:, I[b]], axis=0), axis=1) * FPS
    for S in 'LR':
        still = (v(f'{S}_Foot') < 0.12) & (v(f'{S}_Toe0') < 0.12) & (go < 2); F = {}
        for b in (f'{S}_Foot', f'{S}_Toe0'):
            i = I[b]; M = R[:, i] @ sk.R0[i].T; z = M @ np.array([0, 0, 1.]); E = rot('y', -np.arctan2(z[:, 0], z[:, 2])) @ M
            if still.sum() > 20: p, r = (np.median(E[still][:, 1, k]) for k in (2, 0))   # how far its front and its left side point up
            else: p, r = np.sin(np.radians(TILT[b]))
            up = np.cross([0, p, np.sqrt(1 - p * p)], [np.sqrt(1 - r * r), r, 0]); up /= np.linalg.norm(up); f = np.array([0, p, np.sqrt(1 - p * p)]); f -= up * (f @ up); f /= np.linalg.norm(f); F[i] = np.stack([np.cross(up, f), up, f], 1)
        for i, E in F.items(): R[:, i] = R[:, i] @ sk.R0[i].T @ E.T @ sk.R0[i]
    return R

def read(kind, takes):
    table, metre = TABLE[kind]; Q, H, V, C, F, parts, at = [], [], [], [], [], [], 0
    for x in takes:
        f, a, b, tag = (x.split(':') + ['', '', ''])[:4]; hold = kind == 'hold'; t = read_bvh(f, metre, FPS * SMALLER ** 0.5) if hold else read_bvh(f, metre); t = upright(t) if hold else t; R, hip, k = retarget(sk, t, table); R = flat(hinged(R), hip) if hold else R
        con = ground(sk, R, hip, lift=(0, 0) if hold else (0.005, 0.012)); p, yaw = root(sk, R, hip); X = sk.fk(R, hip); a, b = int(float(a or 0) * FPS), int(float(b) * FPS) if b else len(R); q, h, v, g = (y[a:b] for y in moments(sk, R, hip, X, p, yaw)); con = con[a:b]; n = len(q); sp = gaussian_filter1d(np.linalg.norm(v[:, :2], axis=1), 6)
        for o, y in ((Q, q), (H, h), (V, v), (C, con), (F, g)): o.append(y)
        parts.append(dict(name=os.path.basename(f)[:-4], from_=at, to=at + n, tag=tag or 'any', sec=round(a / FPS, 1))); at += n; print(f'{parts[-1]["name"]:40s} {n:6d} moments  speed {np.median(sp):.2f} / {np.percentile(sp, 95):.2f}  size {k:.3f}', flush=True)
    return (*(np.concatenate(x) for x in (Q, H, V, C, F)), parts)
def blocks(Q, H, V, C, G): return [pack(Q), (H * 16384).round().astype('<i2').tobytes(), (V * 1024).round().astype('<i2').tobytes(), G.tobytes(), (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes()]
def evened(Q, H, V, parts, runs):
    """Long even runs out of his strides: [speed looked for, slowest and fastest stride, seconds, radians a second of the curve]."""
    from even import Even
    end = np.concatenate([np.full(p['to'] - p['from_'], p['to'] - 1) for p in parts]); use = np.concatenate([np.full(p['to'] - p['from_'], 'each' not in p['name']) for p in parts]);   # not where he reaches for something
    out = []; at = parts[-1]['to']
    for goal, low, high, sec, turn in runs:
        R, hip, _, cut, _, s = Even(Q[use], H[use], V[use], np.searchsorted(np.flatnonzero(use), end[use]), goal, low, high, turn=turn).run(sec); con = ground(sk, R, hip, lift=(0, 0)); p, yaw = root(sk, R, hip); q, h, v, g = moments(sk, R, hip, sk.fk(R, hip), p, yaw); n = len(q)
        out.append((q, h, v, con, g)); parts.append(dict(name=f'even_{goal}_{turn}', from_=at, to=at + n, tag='man', sec=0)); at += n; print(f'{parts[-1]["name"]:40s} {n:6d} moments  speed {s.mean():.2f}, {s.min():.2f} to {s.max():.2f}  {len(cut)} changes')
    return [np.concatenate(x) for x in zip(*out)]

def add(out, folder, pieces, runs=EVEN):
    """`pieces`: {take: 'from-to from-to'} in moments. The even runs are made of the strides of all these takes, whole; then only the pieces are kept."""
    J = json.load(open(f'{OUT}/steps.json')); old = open(f'{OUT}/steps.bin', 'rb').read(); N = J['frames']; n = min([p['from'] for p in J['parts'] if p['tag'] == 'man'], default=N); size = [len(BODY) * 6, 6, 6, 27, 1]; at = np.cumsum([0] + [k * N for k in size])
    *A, parts = read('hold', [f'{folder}/{x}.bvh:::man' for x in pieces]); keep, new, m = [], [], n
    if runs: A = [np.concatenate(x) for x in zip(A, evened(*A[:3], parts, runs))]
    for p in parts:
        for piece in (pieces.get(p['name']) or f'0-{p["to"] - p["from_"]}').split():
            a, b = map(int, piece.split('-')); b = min(b, p['to'] - p['from_']); keep.append(np.arange(a, b) + p['from_']); new.append(dict(name=p['name'], from_=m, to=m + b - a, tag='man', sec=round(a / FPS, 1))); m += b - a
    Q, H, V, C, F = (x[np.concatenate(keep)] for x in A); new_ = blocks(Q, H, V, C, np.clip((F - np.array(J['mean'])) / np.array(J['std']) * 28, -127, 127).round().astype('i1')); os.makedirs(out, exist_ok=True)
    J.update(frames=m, parts=[p for p in J['parts'] if p['to'] <= n] + name(new)); all_ = b''.join(old[at[i]:at[i] + size[i] * n] + new_[i] for i in range(5)); open(f'{out}/steps.bin', 'wb').write(all_); json.dump(J, open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(n, '+', len(Q), 'moments', round(len(all_) / 1e6, 2), 'MB')

def leapt(out, folder, takes=LEAPS, before=0.75, after=1.2):
    """Behind the man: how he jumps, and how he gets down from a box, as `leap`. The body is put down by as much as his lower foot is up, since the game itself lifts and drops him. steps.json tells of each where he leaves the ground and where he is on it again."""
    J = json.load(open(f'{out}/steps.json')); old = open(f'{out}/steps.bin', 'rb').read(); N = J['frames']; n = min([p['from'] for p in J['parts'] if p['tag'] == 'leap'], default=N); size = [len(BODY) * 6, 6, 6, 27, 1]; at = np.cumsum([0] + [k * N for k in size]); A, new, L, m = [], [], [], n
    for x in takes:
        t = upright(read_bvh(f'{folder}/{x}.bvh', 1.0, FPS * SMALLER ** 0.5)); R, hip, _ = retarget(sk, t, VICON); R = flat(hinged(R), hip); X = sk.fk(R, hip); up = np.min([X[:, I[f'{S}_{b}'], 1] - sk.p0[I[f'{S}_{b}'], 1] for S in 'LR' for b in ('Foot', 'Toe0')], axis=0); up -= np.percentile(up, 10)
        feet = [X[:, I[f'{S}_Toe0']] for S in 'LR']; still = np.any([np.linalg.norm(np.gradient(p, axis=0), axis=1) * FPS < 0.6 for p in feet], axis=0); high = gaussian_filter1d(up, 1); best = max(runs(~still, 5), key=lambda r: (high[max(r[0] - 3, 0)] - high[min(r[1] + 3, len(up) - 1)] if x[0] == 'I' else np.ptp(hip[r[0]:r[1], 1])))
        off, on = best; fall = high[max(off - 3, 0)] - high[min(on + 3, len(up) - 1)]; hip[:, 1] -= high; con = ground(sk, R, hip, lift=(0, 0)); con[off:on] = False; p, yaw = root(sk, R, hip); q = moments(sk, R, hip, sk.fk(R, hip), p, yaw); a, b = max(0, off - int(before * FPS)), min(len(R), on + int(after * FPS)); v = np.linalg.norm(q[2][:, :2], axis=1)
        A.append([y[a:b] for y in (*q[:3], con, q[3])]); new.append(dict(name=x, from_=m, to=m + b - a, tag='leap', sec=round(a / FPS, 1))); L.append(dict(from_=m, off=m + off - a, on=m + on - a, to=m + b - a, v=round(float(v[max(off - 3, 0):off + 3].mean()), 2), last=round(float(v[on:on + 4].mean()), 2), fall=round(float(fall), 2))); m += b - a
        print(f'{x:6s} leaves the ground at {off / FPS:5.2f} s with {L[-1]["v"]:.2f} m/s, {(on - off) / FPS:.2f} s in the air, {fall:+.2f} m down, comes down with {L[-1]["last"]:.2f} m/s')
    Q, H, V, C, F = (np.concatenate(x) for x in zip(*A)); b_ = blocks(Q, H, V, C, np.clip((F - np.array(J['mean'])) / np.array(J['std']) * 28, -127, 127).round().astype('i1')); J.update(frames=m, parts=[p for p in J['parts'] if p['to'] <= n] + name(new), leaps=[{k.rstrip('_'): v for k, v in l.items()} for l in L])
    all_ = b''.join(old[at[i]:at[i] + size[i] * n] + b_[i] for i in range(5)); open(f'{out}/steps.bin', 'wb').write(all_); json.dump(J, open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(n, '+', len(Q), 'moments', round(len(all_) / 1e6, 2), 'MB')

def build(out, kind, takes):
    Q, H, V, C, F, parts = read(kind, takes); mean = F.mean(0); mean[[0, 3, 6, 9, 12]] = 0; mean[15:21:2] = 0; mean[21:27:2] = 0; std = np.zeros(27)
    for i in (1, 2, 7, 8): mean[i] = mean[i + 3] = (mean[i] + mean[i + 3]) / 2
    for a, b in [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15), (15, 17), (17, 19), (19, 21), (21, 27)]: std[a:b] = F[:, a:b].std(0).mean()
    std[0:6] = std[0:6].mean(); std[6:12] = std[6:12].mean(); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1'); os.makedirs(out, exist_ok=True)
    open(f'{out}/steps.bin', 'wb').write(b''.join(blocks(Q, H, V, C, G)))
    json.dump(dict(frames=len(Q), fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=name(parts)), open(f'{out}/steps.json', 'w'), separators=(',', ':')); print(len(Q), 'moments', round(os.path.getsize(f'{out}/steps.bin') / 1e6, 2), 'MB')
if __name__ == '__main__':
    if args[1] == '--leaps': leapt(args[0], args[2])
    elif args[1] == '--add': add(args[0], args[2], json.load(open(args[3])) if len(args) > 3 else MAN)
    else: build(args[0], args[1], args[2:])
