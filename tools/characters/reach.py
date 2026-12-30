"""What chest, shoulder and elbow do when a hand reaches for something -> src/actors/look/reach.data.ts. Fitted to the one-handed reaches of HOLD (CC BY 4.0), docs/credits/v3_steps.json.
python reach.py <folder of the bvh files>"""
import sys, os
folder = sys.argv[1]; sys.argv = sys.argv[:1] + ['none']
import one
from one import *
from made import facing
from scipy.spatial.transform import Rotation
TAKES = [(f'SingleHandAR_00{i}', 'R') for i in range(4)] + [(f'{k}_and_reach_{n}_depth_right_side_{i:02d}' if k == 'stand' else f'{k}_reach_{n}_depth_right_side_{i:02d}', 'L') for k, i0 in (('natural', 7), ('stand', 1)) for i, n in enumerate(('1st', '2nd', '3rd'), i0)]
SCALE = np.array([2, 1.2, 1.6]); POWERS = [(i, j, k) for i in range(4) for j in range(4 - i) for k in range(4 - i - j)]
terms = lambda x: np.stack([np.prod((x * SCALE) ** np.array(p), axis=1) for p in POWERS], 1)
def moments(f, side):
    """All as right hands, seen from the hips: where the hand is; the chest against the pelvis, the collar bone against the chest, the way to the elbow."""
    t = upright(read_bvh(f'{folder}/{f}.bvh', 1.0, FPS)); R, hip, _ = retarget(sk, t, VICON); R = hinged(R); X = sk.fk(R, hip); T = rot('y', -facing(sk, R, hip)); M = np.diag([-1, 1, 1.]) if side == 'L' else np.eye(3)
    turn = lambda b: np.einsum('nij,njk->nik', T, R[:, I[b]] @ sk.R0[I[b]].T); at = lambda b: np.einsum('nij,nj->ni', T, X[:, I[b]] - hip); vec = lambda A: Rotation.from_matrix(M @ A @ M).as_rotvec(); back = lambda A: np.swapaxes(A, 1, 2)
    chest = turn('Spine2'); hand, arm, elbow = (at(f'{side}_{b}') for b in ('Hand', 'UpperArm', 'Forearm')); a = unit(hand - arm); e = elbow - arm; e = unit(e - a * (e * a).sum(-1, keepdims=True)); ok = hip[:, 1] > 0.7
    return (hand @ M)[ok], np.concatenate([vec(chest @ back(turn('Pelvis'))), vec(back(chest) @ turn(f'{side}_Clavicle')), e @ M], 1)[ok]
if __name__ == '__main__':
    A = [moments(*t) for t in TAKES]; x, y = (np.concatenate([a[k] for a in A[:3] + A[4:]]) for k in (0, 1)); fit = lambda x, y: np.linalg.solve(terms(x).T @ terms(x) + 1e-5 * len(x) * np.eye(len(POWERS)), terms(x).T @ y)
    p = terms(A[3][0]) @ fit(x, y); d = np.degrees(np.sqrt(((p - A[3][1]) ** 2).mean(0)))[:6]; print('a take it has not seen: chest off by', d[:3].round(1), 'collar bone', d[3:].round(1), 'of', np.degrees(A[3][1].std(0))[:6].round(1), 'degrees, elbow', np.degrees(np.arccos(np.clip((unit(p[:, 6:]) * A[3][1][:, 6:]).sum(1), -1, 1))).mean().round(1))
    W = fit(*(np.concatenate([a[k] for a in A]) for k in (0, 1))); lo, hi = np.percentile(np.concatenate([a[0] for a in A]), [0.5, 99.5], axis=0); print('hand from', lo.round(2), 'to', hi.round(2))
    row = lambda r: '[' + ', '.join(f'{v:.4g}' for v in r) + ']'
    out = f"""// Made by tools/characters/reach.py out of {len(x) + len(A[3][0])} moments of recorded reaches: do not edit.
// prettier-ignore
export const SCALE = {row(SCALE)}, LOW = {row(lo)}, HIGH = {row(hi)};
/** powers of x, y and z of the hand, and what each term adds: chest, collar bone (turns, radians), the way to the elbow */
// prettier-ignore
export const TERMS = [
{chr(10).join('  [' + ', '.join(map(str, p)) + ', ' + row(w)[1:-1] + '],' for p, w in zip(POWERS, W))}
];
"""
    open(f'{HERE}/../../src/actors/look/reach.data.ts', 'w').write(out); print(len(out), 'bytes')
