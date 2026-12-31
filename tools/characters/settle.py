"""How he sits down and gets up, lifts, sets down and takes something -> public/assets/characters/settle.bin. The ground: movements by Kimodo (NVIDIA). All else: a man recorded for HOLD (CC BY 4.0). docs/credits/v3_steps.json.
python settle.py --man <folder of HOLD>            takes his pieces into settle.npz
python settle.py                                  builds the file from settle.npz
python settle.py --pack <folder of the movements> <folder of the recordings, one npz each: names, R, P>"""
import sys, os
import made as makers
from made import *
STORE = f'{HERE}/settle.npz'; OUT = f'{HERE}/../../public/assets/characters'; SEAT = -0.4   # how far behind his standing place his hips come down on a seat
"""Name: movement, first and last frame."""
FROM = dict(to_ground=('b_floor', 0, 52), from_ground=('b_fup', 18, 112), to_chair=('m_sit_down_chair_01', 4, 64), from_chair=('m_sit_stand_up_chair_01', 6, 56))
def pack(folder, recorded):
    sk = Skeleton(); out = {}
    for name, (f, a, b) in FROM.items():
        if f[0] == 'b':
            d = np.load(f'{folder}/{f}.npz'); names = d['names'].tolist(); rest = np.load(makers.STORE); nm = rest['bones'].tolist(); at = [names.index(x) for x in nm]; R0 = np.broadcast_to(np.eye(3), (len(nm), 3, 3)).copy()
            for k, t in TILT.items(): R0[nm.index(k)] = rot('x', -np.radians(t))
            R, hip, _ = retarget(sk, dict(names=nm, R=d['R'].astype(float)[:, at], P=d['P'].astype(float)[:, at], R0=R0, p0=rest['rest'].astype(float)), SOMA)
        else:
            d = np.load(f'{recorded}/{f}.npz'); nm = d['names'].tolist(); at = [nm.index('Bip01_' + k) for k in BODY]; P = d['P'].astype(float)[:, at]; R = d['R'].astype(float)[:, at]; leg = sum(np.linalg.norm(P[0, I[x]] - P[0, I[y]]) for x, y in (('L_Calf', 'L_Thigh'), ('L_Foot', 'L_Calf'))); hip = P[:, 0] * sk.leg / leg
        ground(sk, R, hip); R, hip = R[a:b], hip[a:b]; out[name + '_q'] = (even(m2q(R)) * 32767).round().astype('<i2'); out[name + '_p'] = hip.astype('f4')
    np.savez_compressed(STORE, **out)

MAN = dict(to_chair=('E1', 6.5, 8.6), from_chair=('E1', 10.1, 12.1), lift=('L5', 5.7, 8.0), lay=('L5', 12.2, 14.4), pick=('SingleHandAR_002', 206.2, 209.2))   # take of HOLD, from second to second
def man(folder):
    """The seat as the man of the steps does it, in the place of the two older recordings."""
    out = dict(np.load(STORE)); argv = sys.argv; sys.argv = argv[:1]; import one; sys.argv = argv; sk = Skeleton()
    for name, (f, a, b) in MAN.items():
        rate = one.FPS * one.SMALLER ** 0.5; t = one.upright(read_bvh(f'{folder}/{f}.bvh', 1.0, rate)); R, hip, _ = retarget(sk, t, one.VICON); R = one.flat(one.hinged(R), hip); ground(sk, R, hip, lift=(0, 0)); a, b = int(a * rate), int(b * rate)
        out[name + '_q'] = (even(m2q(R[a:b])) * 32767).round().astype('<i2'); out[name + '_p'] = hip[a:b].astype('f4')
    np.savez_compressed(STORE, **out)

def clip(sk, file, name, k=0):
    """One frame of a clip the game has, in the world."""
    b = open(f'{OUT}/{file}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); D = b[28 + n:]; L = [sk.R0[0]] + [sk.R0[sk.par[i]].T @ sk.R0[i] for i in range(1, len(BODY))]; hip = sk.p0[0]; N = J['nodes']; up = next((x for x in N if N.index(next(y for y in N if y['name'] == 'Bip01_Pelvis')) in x.get('children', [])), {}); T = q2m(up.get('rotation', [0, 0, 0, 1])); t0 = np.array(up.get('translation', [0, 0, 0.]))
    for c in (a := next(a for a in J['animations'] if a['name'] == name))['channels']:
        o = J['accessors'][a['samplers'][c['sampler']]['output']]; v = J['bufferViews'][o['bufferView']]; m = 4 if o['type'] == 'VEC4' else 3; x = np.frombuffer(D, '<f4' if o['componentType'] == 5126 else '<i2', o['count'] * m, v['byteOffset'] + o.get('byteOffset', 0)).reshape(-1, m).astype(float)[k]; b_ = N[c['target']['node']]['name'][6:]
        if b_ not in BODY: continue
        if c['target']['path'] == 'translation':
            if b_ == 'Pelvis': hip = T @ x + t0
        else: L[I[b_]] = (T if b_ == 'Pelvis' else np.eye(3)) @ q2m(unit(x))
    R = [L[0]]
    for i in range(1, len(BODY)): R.append(R[sk.par[i]] @ L[i])
    return np.array(R), hip
sm = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1))
def mix(A, B, w):
    """From A to B, every bone on its own way."""
    q, p = m2q(A), m2q(B); p = p * np.where((q * p).sum(-1, keepdims=True) < 0, -1, 1); return q2m(unit(q + (p - q) * np.asarray(w)[..., None, None]))
def calm(R, w=1.4):
    """Takes out where a knee snaps from one side to the other."""
    for i in range(len(BODY)): R[:, i] = q2m(unit(gaussian_filter1d(even(m2q(R[:, i])), w, axis=0, mode='nearest')))
def step(n, a, b, A, B, high):
    """A foot at A until frame a, on the ground at B from frame b, and through the air between."""
    t = np.clip((np.arange(n) - a) / (b - a), 0, 1); return A + (B - A) * sm(t)[:, None] + np.array([0, high, 0]) * (np.sin(np.pi * t) ** 2)[:, None]

def mirror(sk, R, h):
    M = np.diag([-1, 1, 1.]); other = [I[b.replace('L_', 'x_').replace('R_', 'L_').replace('x_', 'R_')] for b in BODY]; T = R @ np.swapaxes(sk.R0, -1, -2); return M @ T[:, other] @ M @ sk.R0, h * [-1, 1, 1]

def build():
    sk = Skeleton(); d = np.load(STORE); read = lambda n: (q2m(unit(d[n + '_q'].astype(float))), d[n + '_p'].astype(float)); foot = lambda R, h, s: sk.fk(R, h)[:, I[f'{s}_Foot']]
    R0, h0 = read('stand'); R0, h0 = R0[0], h0[0]; R0 = rot('y', -facing(sk, R0[None], h0[None]))[0] @ R0; h0 = h0 * [0, 1, 0]; stand = {s: foot(R0[None], h0[None], s)[0] for s in 'LR'}; out = {}
    def turned(R, h, a, k): T = rot('y', -np.array(a)); h = (h - h[k] * [1, 0, 1]) @ T.T; return T @ R, h
    # down to the ground: the left foot steps ahead, the right one crosses it, and he lets himself down between them
    R, h = read('to_ground'); R, h = turned(R, h, facing(sk, R, h)[-8:].mean(), -1); F = {s: foot(R, h, s) for s in 'LR'}; n0 = 7; n = len(R) + n0; w = sm((np.arange(n) + 1) / (n0 + 5)); R = np.concatenate([np.repeat(R[:1], n0, 0), R]); h = np.concatenate([np.repeat(h[:1], n0, 0), h]); F = {s: np.concatenate([np.repeat(f[:1], n0, 0), f]) for s, f in F.items()}
    first = h[0] * [1, 0, 1]; h = h - first * (1 - sm(np.arange(n) / 26))[:, None]; R = mix(np.repeat(R0[None], n, 0), R, w); h = h0 * [1, 0, 1] * (1 - w)[:, None] + h * [w[0] * 0 + 1, 0, 1] * w[:, None] + np.array([0, 1., 0]) * (h0[1] * (1 - w) + h[:, 1] * w)[:, None]
    L = step(n, 1, 12, stand['L'], F['L'][12], 0.07); L[12:] = F['L'][12:]; Q = step(n, 12, 26, stand['R'], F['R'][26], 0.06); Q[26:] = F['R'][26:]
    calm(R, 2.2); h = gaussian_filter1d(h, 2.6, axis=0, mode='nearest')   # the made movement trembles
    h[:, 1] += (0.115 - h[-1, 1]) * sm(np.arange(n) / 45); solve(sk, R, h, 'L', L); solve(sk, R, h, 'R', Q); out['to_ground'] = R, h
    # up again: a hand behind him, over his feet, straight. He comes to stand a little ahead of where he sat
    R, h = read('from_ground'); R, h = turned(R, h, facing(sk, R, h)[-8:].mean(), 0); F = {s: foot(R, h, s) for s in 'LR'}; n = len(R); dy = (0.115 - h[0, 1]) * (1 - sm(np.arange(n) / 30)); h[:, 1] += dy; h = gaussian_filter1d(h, 2, axis=0, mode='nearest'); h[:, 1] += (0.115 - h[0, 1]) * (1 - sm(np.arange(n) / 12))
    for s in 'LR': solve(sk, R, h, s, F[s])
    calm(R); out['from_ground'] = R, h
    # a seat: his feet stay where they are
    S, hs = clip(sk, 'sits', 'sit_chair'); hs = hs * [0, 1, 0] + [0, 0, SEAT]; sat = {s: foot(S[None], hs[None], s)[0] for s in 'LR'}
    for name in ('to_chair', 'from_chair'):
        R, h = read(name); down = name[0] == 't'; R, h = turned(R, h, facing(sk, R, h)[-8:].mean() if down else facing(sk, R, h)[:8].mean(), 0 if down else -1); n = len(R); t = np.arange(n)
        if not down: R, h = R[::-1], h[::-1]
        k = (h[0, 1] - h[:, 1]) / (h[0, 1] - h[-1, 1]); h = np.stack([h[:, 0] * (1 - k), h0[1] + (hs[1] - h0[1]) * k, h[:, 2] * (SEAT / h[-1, 2])], 1); w0 = 1 - sm(t / 10); w1 = sm((t - n + 16) / 15); R = mix(mix(R, np.repeat(R0[None], n, 0), w0), np.repeat(S[None], n, 0), w1)
        arm = [i for i, b in enumerate(BODY) if any(x in b for x in ('Clavicle', 'UpperArm', 'Forearm', 'Hand'))]; low = np.argmax(k > 0.97); w2 = sm((t - low + 14) / 20); R[:, arm] = mix(R, np.repeat(S[None], n, 0), w2)[:, arm]   # his hands come to rest on his thighs as he arrives
        for s, a in (('L', 1), ('R', 5)): solve(sk, R, h, s, step(n, a, a + 9, stand[s], sat[s], 0.025))
        out[name] = (R, h) if down else (R[::-1], h[::-1])
    # a load from the ground to his chest and down again: the soles of his feet are under him where they are when he stands. The game reads the height and the distance of his hands in src/actors/reach.ts
    for name in ('lift', 'lay', 'pick'):
        R, h = read(name); R, h = turned(R, h, facing(sk, R, h)[20:40].mean(), 0); at = sum(foot(R, h, s)[30] - stand[s] for s in 'LR') / 2; h = h - at * [1, 0, 1]; out[name] = R, h; X = sk.fk(R, h); X = X[:, I['R_Hand']] if name == 'pick' else (X[:, I['L_Hand']] + X[:, I['R_Hand']]) / 2
        print(name, 'hands: ' + ', '.join(f'[{y:.2f}, {z:.2f}, {q:.2f}]' for y, z, q in zip(X[::3, 1], X[::3, 2], h[::3, 1])), 'feet', [foot(R, h, s)[30].round(2).tolist() for s in 'LR'], 'at rest', [stand[s].round(2).tolist() for s in 'LR'])
    out['pick_l'] = mirror(sk, *out['pick'])   # with the left hand
    return sk, out
def write(sk, out):
    b = b''
    for name in out:
        R, h = out[name]; q = even(m2q(np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1))); b += np.array([len(q), len(BODY)], '<i2').tobytes() + np.concatenate([np.round(q.reshape(len(q), -1) * 32767), np.round((h - sk.p0[0]) * 10000)], -1).astype('<i2').tobytes()
        X = sk.fk(R, h); print(f'{name:12s} {len(R)} frames, hips from {h[0].round(2)} to {h[-1].round(2)}, lowest ankle {X[:, [I["L_Foot"], I["R_Foot"]], 1].min():.3f}, fastest turn of a bone {np.degrees(2 * np.arccos(np.clip(np.abs((q[1:] * q[:-1]).sum(-1)), 0, 1))).max():.0f} deg a frame')
    open(f'{OUT}/settle.bin', 'wb').write(b); print(len(b), 'bytes')
if __name__ == '__main__':
    if sys.argv[1:2] == ['--pack']: pack(*sys.argv[2:4])
    if sys.argv[1:2] == ['--man']: man(sys.argv[2])
    write(*build())
