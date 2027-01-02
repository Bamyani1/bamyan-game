"""She answers: pushed to any side, a sway, a stumble, a look round a corner or over a wall, one knee. Writes react.bin and react.json, read by src/ajian/react.ts, trip.ts and corner.ts.
OMP_NUM_THREADS=1 <python> tools/characters/ajian/react.py [--look]"""
import multiprocessing as mp
from base import *
LOOK = '--look' in sys.argv; clips = {}
DIE = 6.   # the game's push dies away by exp(-DIE t): 6.5 for her, 5.5 for everybody else
SIDES = [0, 45, 90, 135, 180]   # where it sends her, degrees to the right of ahead
def _made(job): return make(job[0], **job[1])
def family(jobs):
    """Their generator does one family of movements for each process."""
    with mp.get_context('spawn').Pool(1) as p: return p.map(_made, jobs)
def smooth3(a, wide): return gaussian_filter1d(a, wide, axis=0, mode='nearest')
def stands(R, hip, fast, low=.05):
    """When each foot is off the ground, in order: [0 left | 1 right, from, to] in seconds."""
    X = sk.fk(R, hip); out = []
    for i, s in enumerate('LR'):
        b, a = X[:, I[s + '_Toe0']], X[:, I[s + '_Foot']]; h = np.minimum(b[:, 1] - sk.p0[I[s + '_Toe0'], 1], a[:, 1] - sk.p0[I[s + '_Foot'], 1]); v = np.linalg.norm(np.gradient(b, axis=0)[:, [0, 2]], axis=1) * FPS
        out += [[i, int(a), int(z)] for a, z in runs(~((v < fast) & (h < low)), 3)]
    return sorted(out, key=lambda q: q[1])
def secs(m, n): return [[i, round(a / FPS, 3), round(min(z, n - 1) / FPS, 3)] for i, a, z in m]
def hold(R, hip, by):
    """The hips moved by `by` (rows, 3), the feet stay."""
    X = sk.fk(R, hip); hip = hip + by
    for s in 'LR': solve(sk, R, hip, s, X[:, I[s + '_Foot']])
    return hip
def put(name, R, hip, other=None, **more):
    """`other`: the name of the same with left and right changed over."""
    clips[name] = dict(R=R, hip=hip, **more)
    if other:
        R, hip = flip(R, hip); m = dict(more); m['steps'] = [[1 - i, a, z] for i, a, z in more['steps']]
        if 'far' in m: m['far'] = [-m['far'][0], m['far'][1]]
        if 'side' in m: m['side'] = -m['side']
        clips[other] = dict(R=R, hip=hip, **m)

def pushes():
    jobs = [(g, peak, a) for g, peak in (('s', .68), ('m', .95), ('l', 1.3)) for a in SIDES] + [('sway', .42, a) for a in SIDES]
    for (g, peak, a), d in zip(jobs, family([('balance/SaveHeels', dict(peak=peak, direction=float(a), life=.5, seed=381 + a)) for _, peak, a in jobs])):
        R, hip, _ = body(d); m = stands(R, hip, .35); one = a in (0, 180); other = None if one else f'{g}_{360 - a}'
        if g == 'sway': R, hip = timed(R, hip, [(29, 0), (29 + 38, 38 / FPS / 1.15)]); put(f'{g}_{a}', R, hip - [hip[0, 0], 0, hip[0, 2]], other, steps=[]); continue
        a0, z0, fast = m[0][1] - 4, m[-1][2] + 16, 1.2; far = (hip[-1] - hip[0]) * [1, 0, 1]; R, hip = timed(R, hip, [(a0, 0), (z0, (z0 - a0) / FPS / fast)]); n = len(R); hip = hip - [hip[0, 0], 0, hip[0, 2]]
        way = far * (1 - np.exp(-DIE * np.arange(n) / FPS))[:, None]
        # the game throws her off at once, the clip lets her hips follow: half way between the two
        hip = hold(R, hip, .45 * (way - hip * [1, 0, 1])); m = stands(R, hip, .35); put(f'{g}_{a}', R, hip - way, other, steps=secs(m, n), far=far[[0, 2]].round(3).tolist())
        print(f'{g}_{a}', 'far', far[[0, 2]].round(2), 'steps', secs(m, n), 'hips behind', np.abs(hip - way)[:, [0, 2]].max().round(2), 'lowest', hip[:, 1].min().round(2), n)
def trips():
    for v, d in zip((3.2, 4.0), family([('regain/CatchSame14', dict(speed=v / K, after_speed=.86 * v / K, force=.8, drift=.05)) for v in (3.2, 4.0)])):
        R, hip, _ = body(d); a, z = 21, 93; way = smooth3(hip, 5) * [1, 0, 1]; m = [[i, p - a, q - a] for i, p, q in stands(R, hip, 1.2) if q > a and p < z]; R, hip, way = R[a:z], hip[a:z], way[a:z]; n = len(R)
        pace = np.linalg.norm(np.gradient(way, axis=0), axis=1).mean() * FPS
        put(f'trip_l{round(v)}', R, hip - way, f'trip_r{round(v)}', steps=secs([[i, max(0, p), q] for i, p, q in m], n), speed=round(float(pace), 2), enter=.5, leave=1.75); print('trip', v, 'pace', pace.round(2), 'steps', secs(m, n), n)
def looks():
    """Round the end of a wall, and over the top of one. They stand where `spot` says, metres from the corner or from the wall, and the wall is straight ahead of them at yaw 0."""
    T = (.86, 1., 1.16); D = family([('cover/SideWait', dict(duration=3., angle=10., eye=0., life=.8))] + [('cover/EyeLine', dict(height=h / K, duration=3., angle=0., eye=4., wait=.5)) for h in T])
    for h, d in zip((0, *T), D):
        R, hip, t = body(d); e = {k: v for k, v in zip(('turn', 'bear', 'in', 'look', 'out', 'back', 'behind'), (x[1] for x in d['events']))}; r = lambda s: int(s * FPS)
        a, b, z = r(e['look']), r(e['out']), r(e['back']); k = .62; keys = [(a, 0), (b, k), (z - 4, k + (z - 4 - b) / FPS)]; yaw = facing(R)[r(e['in']):a].mean(); R, hip = timed(R, hip, keys); at = hip[0] * [1, 0, 1]
        if not h:
            T_ = rot('y', np.full(len(R), -yaw)); R = T_[:, None] @ R; rel = np.einsum('fij,fj->fi', T_, hip - at)
            put('corner_l', R, rel, 'corner_r', steps=[[1, .06, .3], [0, .26, .52]], spot=at[[0, 2]].round(3).tolist(), turn=round(float(yaw), 3), side=1, hold=k); print('corner at', at, 'yaw', yaw * 57.3, len(R))
        else: put(f'over_{round(h * 100)}', R, hip - at, steps=[[0, .05, .3], [1, .25, .52]], spot=at[[0, 2]].round(3).tolist(), turn=0, high=h, hold=k); print('over', h, 'at', at, 'body turned', yaw * 57.3, 'eyes', sk.fk(R, hip)[-1, I['Head']], len(R))
def knees():
    """Down on one knee out of a crouch, looking about, and up again a step ahead."""
    R, hip, _ = body(family([('balance/KneeObserve', {})])[0]); R, hip = timed(R, hip, [(34, 0), (49, .55), (63, .95), (97, 2.1), (122, 2.95), (135, 3.4)]); m = [q for q in stands(R, hip, .5) if q[1] > 60]
    put('knee', R, hip - [0, 0, .2], steps=sorted([[1, 0., .42], [0, .36, .66]] + secs(m, len(R)), key=lambda q: q[1]), low=.95, up=2.1); print('knee', clips['knee']['steps'], 'hips', hip[::12].round(2).tolist())
if __name__ == '__main__':
    pushes(); trips(); looks(); knees(); save('react', clips)
    if LOOK:
        for n, c in clips.items(): look('w5_' + n, c['R'], c['hip'])
