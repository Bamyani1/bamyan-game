"""One clip for src/combat/fall.ts: from lying on the belly to standing -> public/assets/characters/getup.bin.
python getup.py <folder with Male1_A10_LieToCrouch.bvh and Male1_A7_Crouch.bvh>    (docs/credits/v3_combat_body.json says where they come from)"""
import sys
from motion import *
D = sys.argv[1]; sk = Skeleton(); sm = lambda t: (lambda x: x * x * (3 - 2 * x))(np.clip(t, 0, 1))
take = lambda n: read_bvh(f'{D}/Male1_{n}.bvh', 0.01, FPS)
lie, up = take('A10_LieToCrouch'), take('A7_Crouch'); still = up['R'][0].copy(), up['P'][0].copy()
def ours(t, a, b):
    t['R0'], t['p0'] = still; R, hip, _ = retarget(sk, t, ACCAD); R, hip = R[a:b], hip[a:b]; X = sk.fk(R, hip); s = (X[:, I['L_Thigh']] - X[:, I['R_Thigh']])[-1 if t is lie else 0]; return R, hip, np.arctan2(-s[2], s[0])
def turned(R, hip, a): M = rot('y', a); return np.einsum('ij,fbjk->fbik', M, R), hip @ M.T
def mix(A, B, w): q, p = m2q(A), m2q(B); p *= np.where((q * p).sum(-1, keepdims=True) < 0, -1, 1); return q2m(unit(q + (p - q) * w))

A, ha, ya = ours(lie, 80, 122); B, hb, yb = ours(up, 121, 150); A, ha = turned(A, ha, -ya); B, hb = turned(B, hb, -yb)
n = 9; ha[:, [0, 2]] -= ha[-1, [0, 2]]; hb[:, [0, 2]] -= hb[0, [0, 2]]   # the last frames of the one go over into the first of the other
w = sm((np.arange(n) + 1) / (n + 1)); R = np.concatenate([A[:-n], [mix(A[len(A) - n + i], B[i], w[i]) for i in range(n)], B[n:]]); hip = np.concatenate([ha[:-n], [ha[len(ha) - n + i] * (1 - w[i]) + hb[i] * w[i] for i in range(n)], hb[n:]])
# nothing of him goes through the floor: trunk, knees, hands and feet have their thickness
thick = {'Pelvis': 0.1, 'Spine1': 0.11, 'Spine2': 0.12, 'Head': 0.08, 'L_Calf': 0.055, 'R_Calf': 0.055, 'L_Forearm': 0.045, 'R_Forearm': 0.045, 'L_Hand': 0.03, 'R_Hand': 0.03, 'L_Toe0': 0.02, 'R_Toe0': 0.02, 'L_Foot': 0.05, 'R_Foot': 0.05}
X = sk.fk(R, hip); low = np.min([X[:, I[k], 1] - v for k, v in thick.items()], axis=0); hip[:, 1] -= gaussian_filter1d(low, 2)
X = sk.fk(R, hip); print('lowest', np.round(np.min([X[:, I[k], 1] - v for k, v in thick.items()], axis=0).min(), 3), 'hip', np.round(hip[::6, 1], 2), 'way', np.round(hip[0], 2), np.round(hip[-1], 2), len(R))
loc = np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1); q = m2q(loc)
for i in range(1, len(q)): q[i] *= np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -1, 1)
hip = hip - sk.p0[0]; out = np.concatenate([np.round(q.reshape(len(q), -1) * 32767), np.round(hip * 10000)], -1).astype('<i2')
open(f'{HERE}/../../public/assets/characters/getup.bin', 'wb').write(np.array([len(q), len(BODY)], '<i2').tobytes() + out.tobytes()); print(len(q), 'frames', out.nbytes, 'bytes')
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt; K = list(range(0, len(R), 5)); f, ax = plt.subplots(2, len(K), figsize=(2.2 * len(K), 4.6))
    for c, k in enumerate(K):
        for r, a in enumerate((2, 0)):
            for i, p in enumerate(sk.par):
                if p >= 0: ax[r, c].plot(X[k, [i, p], a], X[k, [i, p], 1], '-', color='r' if BODY[i][0] == 'R' else 'b' if BODY[i][:2] == 'L_' else 'k')
            ax[r, c].axhline(0); ax[r, c].set_aspect('equal'); ax[r, c].set_xlim(-1.3, 1); ax[r, c].set_ylim(-.1, 1.8); ax[r, c].axis('off')
    plt.tight_layout(); plt.savefig(sys.argv[2], dpi=70)
