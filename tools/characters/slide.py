"""The slide of src/actors/skid.ts -> public/assets/characters/slide.bin: a run that goes down onto one hip, the slide itself, and up again.
python -I slide.py <UAL2_Standard.glb> [sheet.png]    (docs/credits/v3_moves.json says where it comes from)
File: frames, bones, frames of each of the three parts (int16), then for each frame the turns of the bones and the way of the hips from their rest, as blows.py writes them."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motion import *
PARTS = ('Slide_Start', 'Slide_Loop', 'Slide_Exit')
UE = dict(Pelvis='pelvis', Spine='spine_01', Spine1='spine_02', Spine2='spine_03', Neck='neck_01', Head='Head', **sides(dict(side=dict(L='l', R='r'), limb=dict(Clavicle='clavicle_*', UpperArm='upperarm_*', Forearm='lowerarm_*', Hand='hand_*', Thigh='thigh_*', Calf='calf_*', Foot='foot_*', Toe0='ball_*'))))

def read_glb(f, parts=PARTS):
    """These clips of a glb or gltf, 30 frames a second, as motion.py wants a recording; the T pose stands for the rest."""
    b = open(f, 'rb').read()
    if b[:4] == b'glTF': n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); D = b[28 + n:]
    else: j = json.loads(b); D = open(os.path.join(os.path.dirname(f), j['buffers'][0]['uri']), 'rb').read()
    N = j['nodes']; par = {c: i for i, x in enumerate(N) for c in x.get('children', [])}; names = [x.get('name', '') for x in N]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; w = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; assert a['componentType'] == 5126 and v.get('byteStride', 4 * w) == 4 * w; return np.frombuffer(D, '<f4', a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w).astype(float)
    order = []; go = lambda i: (order.append(i), [go(c) for c in N[i].get('children', [])]); [go(i) for i in range(len(N)) if i not in par]
    def pose(clip):
        S = clip['samplers']; T = max(acc(s['input']).max() for s in S); t = np.arange(int(round(T * FPS)) + 1) / FPS; R = np.zeros((len(t), len(N), 3, 3)); P = np.zeros((len(t), len(N), 3)); Z = np.ones((len(t), len(N), 3)); got = {(c['target']['node'], c['target']['path']): S[c['sampler']] for c in clip['channels']}
        for i in order:
            def val(path, base):
                s = got.get((i, path))
                if not s: return np.repeat(np.array(N[i].get(path, base), float)[None], len(t), 0)
                x, y = acc(s['input'])[:, 0], acc(s['output']).copy()
                if path == 'rotation':
                    for k in range(1, len(y)): y[k] *= -1 if y[k] @ y[k - 1] < 0 else 1
                return np.stack([np.interp(t, x, y[:, c]) for c in range(y.shape[1])], 1)
            r, p, z = q2m(unit(val('rotation', [0, 0, 0, 1]))), val('translation', [0, 0, 0]), val('scale', [1, 1, 1])
            if i in par: q = par[i]; p = P[:, q] + np.einsum('fij,fj->fi', R[:, q], p * Z[:, q]); r = R[:, q] @ r; z = z * Z[:, q]
            R[:, i], P[:, i], Z[:, i] = r, p, z
        return R, P
    A = {a['name']: a for a in j['animations']}; R0, P0 = pose(A['A_TPose']); return {n: dict(names=names, R=r, P=p, R0=R0[0], p0=P0[0]) for n in parts for r, p in [pose(A[n])]}

def write(sk, L, name, parts):
    """`L`: world turns of the bones and the way of the hips, for each part. Returns where the joints are."""
    X = [sk.fk(R, hip) for R, hip in L]; low = [I[b] for b in ('Pelvis', 'L_Foot', 'R_Foot', 'L_Toe0', 'R_Toe0', 'L_Calf', 'R_Calf')]
    for n, (R, hip), x in zip(parts, L, X): print(n, len(R), 'hips', np.round(hip[[0, -1]], 2).tolist(), 'lowest', np.round(x[:, low, 1].min(0), 2).tolist())
    R, hip = (np.concatenate(a) for a in zip(*L)); q = m2q(np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1))
    for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
    out = np.concatenate([np.round(q.reshape(len(q), -1) * 32767), np.round((hip - sk.p0[0]) * 1e4)], -1).astype('<i2'); open(f'{HERE}/../../public/assets/characters/{name}', 'wb').write(np.array([len(q), len(BODY)] + [len(x) for x in X], '<i2').tobytes() + out.tobytes()); print(len(q), 'frames', out.nbytes, 'bytes'); return np.concatenate(X)
def sheet(sk, X, f):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; K = list(range(0, len(X), 5)); fig, ax = plt.subplots(2, len(K), figsize=(1.6 * len(K), 4))
    for c, k in enumerate(K):
        for r, u in enumerate((2, 0)):
            for i, p in enumerate(sk.par):
                if p >= 0: ax[r, c].plot(X[k, [i, p], u], X[k, [i, p], 1], color='r' if BODY[i][0] == 'R' else 'b' if BODY[i][:2] == 'L_' else 'k')
            ax[r, c].axhline(0, lw=.5); ax[r, c].set_aspect('equal'); ax[r, c].set_xlim(-1, 1); ax[r, c].set_ylim(-.2, 1.8); ax[r, c].axis('off')
        ax[0, c].set_title(str(k), fontsize=8)
    plt.tight_layout(); plt.savefig(f, dpi=60)

if __name__ == '__main__':
    sk = Skeleton(); T = read_glb(sys.argv[1]); X = write(sk, [retarget(sk, T[n], UE)[:2] for n in PARTS], 'slide.bin', PARTS)
    if len(sys.argv) > 2: sheet(sk, X, sys.argv[2])
