"""The finished clips he stands, walks and runs with: Microsoft Rocketbox (MIT), docs/credits/v3_steps.json. steps.py --clips puts them into the store of steps, src/actors/sets.ts plays them.
python clips.py --pack <folder>    puts them on our skeleton and writes clips.npz; takes.py makes the folder from Assets/Animations of the library: all_animations_max_motextr_static for the idles, all_animations_max_motextr_xy for the rest."""
import sys
from markers import *
STORE = f'{HERE}/clips.npz'
"""Name, how many rounds of a loop, tag."""
CLIPS = [('m_idle_neutral_03', 1, 'stand'), ('m_walk_neutral', 6, 'walk'), ('m_walk_fast_02', 6, 'walk'), ('m_run_neutral', 8, 'run'), ('m_run_fast_01', 8, 'run'), ('m_run_start', 1, 'run'), ('m_run_stop', 1, 'run'), ('m_walk_start', 1, 'walk'), ('m_walk_stop', 1, 'walk'),
    *((f'm_turn_{s}_{a}_to_walk', 1, 'walk') for s in ('left', 'right') for a in (60, 120, 180)), *((f'm_turn_{s}_{a}', 1, 'turn') for s in ('left', 'right') for a in (60, 90, 120, 180))]

def pack(folder):
    sk = Skeleton(); out = {}
    for n, _, _ in CLIPS: R, hip, _ = retarget(sk, read_npz(f'{folder}/{n}.npz'), ROCKET, True); out[n + '_q'] = (m2q(R) * 32767).round().astype('<i2'); out[n + '_p'] = hip.astype('f4')
    np.savez_compressed(STORE, **out); print(len(CLIPS), 'clips', round(os.path.getsize(STORE) / 1e6, 2), 'MB')

def gather(sk, loop, root, moments, at):
    """All clips as pieces of the store. The first and the last round of a loop are left out, since smoothing bends the ends; a clip that is played once goes on beyond its ends as it does there."""
    d = np.load(STORE); Q, H, V, C, F, parts = [], [], [], [], [], []; flat = [1, 0, 1]
    for n, times, tag in CLIPS:
        q = d[n + '_q'].astype(float); R, hip = q2m(q / np.linalg.norm(q, axis=-1, keepdims=True)), d[n + '_p'].astype(float); one = len(R) - 1
        if times > 1: R, hip = loop(R, hip, times)
        con = ground(sk, R, hip); k = np.arange(1, 15)[:, None]; long = hip if times > 1 else np.concatenate([hip[0] - (hip[3] - hip[0]) / 3 * flat * k[::-1], hip, hip[-1] + (hip[-1] - hip[-4]) / 3 * flat * k]); m = (len(long) - len(hip)) // 2
        p, yaw = (x[m:m + len(R)] for x in root(sk, R[np.clip(np.arange(-m, len(R) + m), 0, len(R) - 1)], long)); s = slice(one, len(R) - one) if times > 1 else slice(None)
        for a, x in zip((Q, H, V, F, C), (*moments(sk, R, hip, sk.fk(R, hip), p, yaw), con)): a.append(x[s])
        l = len(Q[-1]); parts.append(dict(name=n, from_=at, to=at + l, tag=tag, sec=0, round=one if times > 1 else 0)); at += l
    return (*(np.concatenate(x) for x in (Q, H, V, C, F)), parts)
if __name__ == '__main__': pack(sys.argv[2])
