"""Builds the store of recorded steps that src/actors/steps.ts picks from: public/assets/characters/steps.bin and steps.json.
python steps.py <work folder>    clips/ in it comes from takes.py, `motion` holds the bvh files (docs/credits/v3_steps.json says where all of it comes from).
python steps.py <work folder> <motion folder> --add    keeps the store as it is and puts the takes of MORE behind it, measured by the same mean and spread: needs only the files of MORE."""
import sys
from motion import *
W = sys.argv[1]; MO = sys.argv[2] if len(sys.argv) > 2 else f'{W}/motion'; OUT = f'{HERE}/../../public/assets/characters'
E = f'{MO}/emm/ex/DataEMM/emm'; A = f'{MO}/accad'
sk = Skeleton()
o3 = lambda n, f: (read_npz(f'{W}/clips/o3/{n}.npz'), O3DE, False); rb = lambda n, f: (read_npz(f'{W}/clips/rb/{n}.npz'), ROCKET, True); emm = lambda n, f: (read_bvh(f'{E}/{n}.bvh', 1, f), XSENS, False)
sty = lambda n, f: (read_bvh(f"{MO}/100style/{n.split('_')[0]}/{n}.bvh", 0.01, f), XSENS, False)
def acc(n, f):
    m = n.split('_')[0]; t = read_bvh(f'{A}/{m}_bvh/{n}.bvh', 0.01, f)
    if m[0] == 'M': s = read_bvh(f'{A}/{m}_bvh/{m}_A1_Stand.bvh', 0.01); t['R0'], t['p0'] = s['R'][0], s['P'][0]   # the men's files have no upright rest pose of their own, so it is taken from a man who stands still
    return t, ACCAD, False
from takes_list import TAKES, MORE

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

def features(X, hip, p, yaw):
    """What a moment is known by: feet (place, speed), speed of the hips, and the way ahead in 1/3, 2/3 and one second."""
    n = len(X); c, s = np.cos(yaw), np.sin(yaw); loc = lambda v, c=c, s=s: np.stack([v[..., 0] * c - v[..., -1] * s, v[..., 0] * s + v[..., -1] * c], -1)
    def loc3(v): a = loc(v); return np.stack([a[:, 0], v[:, 1], a[:, 1]], -1)
    o = np.stack([p[:, 0], np.zeros(n), p[:, 1]], -1); L, R = X[:, I['L_Foot']], X[:, I['R_Foot']]; d = lambda v: np.gradient(v, axis=0) * FPS; F = [loc3(L - o), loc3(R - o), loc3(d(L)), loc3(d(R)), loc3(d(hip))]
    k = np.arange(1, 31)[:, None]; g = min(6, n - 1); p = np.concatenate([p, p[-1] + (p[-1] - p[-1 - g]) / g * k]); y = np.concatenate([yaw, yaw[-1] + (yaw[-1] - yaw[-1 - g]) / g * k[:, 0]])   # after its end a recording goes on as it went
    at = [np.arange(n) + k for k in (10, 20, 30)]; F += [loc(p[a] - p[:n]) for a in at]; F += [np.stack([np.sin(y[a] - yaw), np.cos(y[a] - yaw)], -1) for a in at]; return np.concatenate(F, -1)

def gather(takes, at=0):
    Q, H, V, C, F, parts = [], [], [], [], [], []
    for n, read, a, b, times, tag, pace in (x if len(x) > 6 else (*x, 1) for x in takes):
        t, table, same = globals()[read](n, FPS / pace); a, b = a / pace, b and b / pace
        R, hip, k = retarget(sk, t, table, same)
        look_up(sk, R)
        if times > 1: R, hip = loop(R, hip, times)
        con = ground(sk, R, hip); lo, hi = int(a * FPS), len(R) if b is None else min(len(R), int(b * FPS)); p, yaw = root(sk, R, hip); X = sk.fk(R, hip)
        f = features(X, hip, p, yaw); c, s = np.cos(yaw), np.sin(yaw); w = [0, 1, 0]; inv = rot('y', -yaw); G = R.copy(); G = np.einsum('fij,fbjk->fbik', inv, G)
        loc = np.stack([G[:, 0]] + [np.swapaxes(G[:, sk.par[i]], -1, -2) @ G[:, i] for i in range(1, len(BODY))], 1); q = m2q(loc)
        for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
        dx = hip[:, 0] - p[:, 0]; dz = hip[:, 2] - p[:, 1]; h = np.stack([dx * c - dz * s, hip[:, 1] - sk.p0[0, 1], dx * s + dz * c], -1)
        v = np.zeros((len(R), 3)); d = np.diff(p, axis=0) * FPS; v[:-1, 0] = d[:, 0] * c[:-1] - d[:, 1] * s[:-1]; v[:-1, 1] = d[:, 0] * s[:-1] + d[:, 1] * c[:-1]; v[:-1, 2] = np.diff(yaw) * FPS; v[-1] = v[-2]
        sp = gaussian_filter1d(np.linalg.norm(v[:, :2], axis=1), 6); hands = np.maximum(X[:, I['L_Hand'], 1], X[:, I['R_Hand'], 1]); odd = hands > (1.4 if tag == 'strafe' else np.interp(sp, [1.5, 2.2], [1.08, 1.45])); ok = np.zeros(len(R), bool); ok[lo:hi] = True; ok &= gaussian_filter1d(odd.astype(float), 6) < 0.02   # hands that wave, scratch or hold something: not for walking
        for x, y in ((int(a), int(b)) for a, b in runs(ok, 30)): Q.append(q[x:y]); H.append(h[x:y]); V.append(v[x:y]); C.append(con[x:y]); F.append(f[x:y]); parts.append(dict(name=n, from_=at, to=at + y - x, tag=tag, sec=round(x / FPS, 1))); at += y - x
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

def main():
    Q, H, V, C, F, parts = gather(TAKES + MORE); groups = [(0, 3), (3, 6), (6, 9), (9, 12), (12, 15), (15, 17), (17, 19), (19, 21), (21, 27)]; mean = F.mean(0); mean[[0, 3, 6, 9, 12]] = 0; mean[15:21:2] = 0; mean[21:27:2] = 0; std = np.zeros(27)
    m = lambda i, j: (mean[i] + mean[j]) / 2
    for i in (1, 2, 7, 8): mean[i] = mean[i + 3 if i < 6 else i + 3] = m(i, i + 3)      # left and right alike, so that a mirrored moment weighs the same
    for a, b in groups: std[a:b] = F[:, a:b].std(0).mean()
    std[0:6] = std[0:6].mean(); std[6:12] = std[6:12].mean(); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1')
    with open(f'{OUT}/steps.bin', 'wb') as o: o.write(pack(Q) + (H * 16384).round().astype('<i2').tobytes() + (V * 1024).round().astype('<i2').tobytes() + G.tobytes() + (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes())
    json.dump(dict(frames=len(Q), fps=FPS, bones=['Bip01_' + b for b in BODY], mean=[round(x, 5) for x in mean], std=[round(x, 5) for x in std], parts=name(parts)), open(f'{OUT}/steps.json', 'w'), separators=(',', ':'))
    print(len(Q), 'frames', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')
if __name__ == '__main__': add() if '--add' in sys.argv else main()
