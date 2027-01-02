"""Walking and running: makes public/assets/characters/ajian/steps.bin and steps.json, the parts that src/ajian/store.ts puts in the place of ours. Same form as steps.py writes, measured by the mean and spread of our store, so that the search of steps.ts weighs theirs and ours alike.
python walk.py [name ...]    names: only these are made and described, nothing is written. AJKEEP=<folder> keeps what the generator made, for the next time."""
import sys, os, json, hashlib
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
HERE = os.path.dirname(os.path.abspath(__file__)); ONLY = sys.argv[1:]; sys.argv = sys.argv[:1] + ['none']; sys.path[:0] = [HERE, f'{HERE}/..']
from base import *
from motion import ground
w = lambda v: round(v / K, 3)
KEEP = os.environ.get('AJKEEP')

# ---- what is asked for: name, tag, preset, settings. Speeds are ours.
JOBS = []
def job(name, tag, preset, **set): JOBS.append((name, tag, preset, set))
def levels(*l): return [[w(v) if v else 0, t] for v, t in l]
for i, (st, sg) in enumerate([(.184, .073), (.211, -.045), (.19, .02), (.2, .05)]): job(f'std{i}', 'man', 'move/shift', seconds=14, seed=500 + i, stance=st, stagger=sg, transfer=[[0, -.04 + .02 * i], [5, -.03], [6.5, .04], [14, .03]], gaze=[[0, 0], [4, 6], [9, -5], [14, 0]])
for n, v in enumerate((.9, 1.5, 2.0, 2.8, 3.6, 4.6)):
    for lead, sharp in ((False, .5), (True, .9)): job(f'go{v}_{int(lead)}', 'man', 'move/StandingRush', levels=levels((0, 1.0), (v, 2.2), (0, 1.2)), effort=0., seed=700 + 2 * n + lead, left_lead=lead, sharp=sharp)
for i, L in enumerate(([1.5, 2.9, 1.5, 2.6, 1.9, 2.9], [1.9, 2.5, 3.3, 2.5, 1.9, 2.9], [2.2, 2.8, 2.2, 3.3, 2.2], [1.0, 1.6, 2.1, 1.5, 3.0])): job(f'chg{i}', 'man', 'move/Cooldown', levels=levels((0, .6), *((v, 1.9) for v in L), (0, 1.0)), seed=4200 + i if i < 3 else 802)
for v in (1.0, 1.5, 1.9): job(f'even{v}', 'man', 'move/firstwalk', speed=w(v), seconds=12, seed=900 + int(v * 10))
for v in (2.0, 2.5, 2.9, 3.3, 4.0, 5.0, 5.8, 6.3): job(f'even{v}', 'man', 'move/naturalRun', speed=w(v), seconds=12, seed=4000 + int(v * 10)) if v != 2.0 else job('run2.0', 'man', 'move/naturalRun', speed=w(v), seconds=12, seed=4020)
for i, L in enumerate(([[0, 3.3], [3, 3.3], [4.2, 6.3], [10, 6.3], [11.5, 3.3], [14, 3.3]], [[0, 4.4], [2, 4.4], [3, 6.3], [6, 6.3], [7.5, 4.8], [10, 4.8], [11, 6.3], [14, 6.3]], [[0, 2.4], [3, 2.4], [4, 3.3], [7, 3.3], [8, 2.4], [10, 2.9], [14, 2.9]])): job(f'mix{i}', 'man', 'move/naturalRun', speed=w(L[0][1]), seconds=14, seed=4100 + i, speeds=[[t, w(v)] for t, v in L])
for v, g, R in ((1.5, 'firstwalk', (20, 45, 80)), (3.3, 'naturalRun', (30, 70)), (5.8, 'naturalRun', (25, 50))):
    for i, r in enumerate(R): job(f'curve{v}_{r}', 'man', f'move/{g}', speed=w(v), seconds=9, seed=950 + i if v == 1.5 else 4300 + r, angles=[[0, 0], [1, 0], [4.5, r * 3.5], [5, r * 3.5], [8.5, 0], [9, 0]])
for a in (45, 90, 135, 175): job(f'off{a}', 'man', 'move/arc', speed=w(1.5), distance=3.6, bearing_profile=[[0, 0], [.22, a], [1, a]], seed=1000 + a); job(f'corner{a}', 'man', 'move/arc', speed=w(1.5), distance=5.5, bearing_profile=[[.35, 0], [.55, a]], seed=1100 + a)
for a in (35, 60, 90, 120, 150, 180): job(f'pivot{a}', 'man', 'move/p180', angle=a, seed=1200 + a)
for a in (60, 120): job(f'dash{a}', 'man', 'move/StandingRush', levels=levels((0, .5), (3.6, 2.2), (0, 1.0)), turns=[[0, 0], [.05, 0], [.3, a], [1, a]], effort=0., seed=1300 + a)
for a in (90, 120, 150): job(f'cut3.6_{a}', 'man', 'ways/CutLeft', speed=w(3.6), exit=w(3.3), degrees=float(a), seed=2000 + a)
for v in (3.0, 3.6, 4.6):
    for a in (60., 110., 170.): job(f'sweep{v}_{a:g}', 'man', 'ways/SweepBack', enter=w(v), exit=w(v), turn=a)
for v in (3.0, 3.6): job(f'back{v}', 'man', 'reverse/ApprovedReverse', speed=w(v), exit=w(v), degrees=176.)
for v in (3.0, 3.6, 4.2): job(f'about{v}', 'man', 'ways/ReverseFast', speed=w(v), exit=w(v), degrees=-170.)
# Jumps out of a run, and running off an edge. Of both the way he comes down and runs on is kept apart as well.
for v in (1.9, 2.5, 3.2, 4.0, 5.0): job(f'hop{v}', 'leap', 'jump/ShortLeft', speed=w(v), height=.4)
job('hop5.1', 'leap', 'flight/AirFast', speed=w(5.0), exit_speed=w(4.8), width=2.8, approach=0., departure=0., angle=0.)
for v, h in ((2.5, .5), (3.4, .9), (4.2, 1.3), (5.0, .9)): job(f'edge{v}', 'man', 'flight/EdgeStraight', speed=w(v), exit_speed=w(v * .96), angle=0., approach=0., drop=round(h / K, 3))

# Crouched, straight on and in a bend. How he goes down and comes up again is the game's.
for v, a, T in ((1.25, 0, 6), (1.65, 0, 6), (1.0, 75, 2.2), (1.25, 75, 3.5), (1.5, 75, 2.2), (1.25, 75, 1.4)): job(f'low{v}_{a}_{T}', 'crouch', 'balance/LowTurn', speed=w(max(v, 1.1)), low_speed=w(v), exit_speed=w(max(v, 1.1)), level=.67, turn=float(a), gaze=0., low_time=float(T), seed=1600 + int(v * 100) + a)

# The finished clips people near walk with (sets.ts): the same names and tags as ours. Their turns to the right are positive, ours are named by our side.
SIDE, ROUNDS = dict(left=-1, right=1), dict(walk_neutral=(1.36, 'firstwalk'), walk_fast_02=(1.91, 'firstwalk'), run_neutral=(2.97, 'naturalRun'), run_fast_01=(5.62, 'naturalRun'))
job('m_idle_neutral_03', 'stand', 'move/shift', seconds=33, seed=611, stance=.2, stagger=.03, transfer=[[0, -.04], [5, -.03], [6.5, .04], [13, .03], [15, -.045], [22, -.03], [24, .04], [33, .03]], gaze=[[0, 0], [4, 6], [9, -5], [15, 3], [24, -4], [33, 0]])
for n, (v, g) in ROUNDS.items(): job(f'm_{n}', n[:4].strip('_'), f'move/{g}', speed=w(v), seconds=12, seed=int(v * 1000))
for n, v in (('walk', 1.36), ('run', 2.97)):
    for end in ('start', 'stop'): job(f'm_{n}_{end}', n, 'move/StandingRush', levels=levels((0, 1.0), (v, 2.2), (0, 1.2)), effort=0., seed=705, left_lead=True, sharp=.9)
for s, o in SIDE.items():
    for a in (60, 120, 180): job(f'm_turn_{s}_{a}_to_walk', 'walk', 'move/arc', speed=w(1.4), distance=3.6, bearing_profile=[[0, 0], [.22, o * a], [1, o * a]], seed=1400 + a)
    for a in (60, 90, 120, 180): job(f'm_turn_{s}_{a}', 'turn', 'move/p180', angle=o * a, seed=1500 + a)

def hung(R, hip, k=.25):
    """On our skeleton the legs hang on the lowest bone of the back, on theirs on the hips: with the turn of their back our hips would rock twice as far as theirs."""
    X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; mid = X[:, I['L_Thigh']] + X[:, I['R_Thigh']]; i = I['Spine']
    a, b = m2q(R[:, 0] @ sk.R0[0].T), m2q(R[:, i] @ sk.R0[i].T); b *= np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); R[:, i] = q2m(unit(a * (1 - k) + b * k)) @ sk.R0[i]
    X = sk.fk(R, hip); hip += (mid - X[:, I['L_Thigh']] - X[:, I['R_Thigh']]) / 2
    for s in 'LR': solve(sk, R, hip, s, feet[s])

def made(area, jobs):
    """All clips of one family: their solver wants a process for each."""
    out = []
    for name, tag, preset, set in jobs:
        f = KEEP and f'{KEEP}/{hashlib.md5(json.dumps([preset, set]).encode()).hexdigest()}.json'
        try:
            if f and os.path.exists(f): d = json.load(open(f))
            else:
                d = ready(preset) if set.get('ready') else make(preset, **set)
                if f: json.dump(d, open(f, 'w'))
            R, hip, _ = body(d); hung(R, hip); out.append((name, tag, R, hip, d.get('events')))
        except Exception as e: print(f'{name} FAILS: {type(e).__name__} {str(e)[:150]}', flush=True)
    return out
def all_made():
    areas = {}
    for j in JOBS:
        if not ONLY or j[0] in ONLY: areas.setdefault(j[2].split('/')[0], []).append(j)
    with ProcessPoolExecutor(3, mp_context=get_context('spawn')) as P: got = {x[0]: x[1:] for r in P.map(made, areas, areas.values()) for x in r}
    return [(j[0], *got[j[0]]) for j in JOBS if j[0] in got]

if __name__ == '__main__':
    import steps as ST
    def speed(hip): return gaussian_filter1d(np.linalg.norm(np.gradient(gaussian_filter1d(hip[:, [0, 2]], 4, axis=0), axis=0), axis=1) * FPS, 3)
    def lean(R, hip, yaw): X = sk.fk(R, hip); d = X[:, I['Head']] - X[:, 0]; return np.degrees(np.arctan2(d[:, 0] * np.sin(yaw) + d[:, 2] * np.cos(yaw), d[:, 1]))
    def rock(R, hip):
        X = sk.fk(R, hip); d = X[:, I['L_Thigh']] - X[:, I['R_Thigh']]; return np.ptp(np.percentile(np.degrees(np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2]))), (3, 97)))
    def straight(R, hip, v, yaw):
        """In a sprint their trunk leans further than ours and than a runner's."""
        m = v > .9 * np.percentile(v, 90); top = np.median(v[m]); more = lean(R, hip, yaw)[m].mean() - np.interp(top, (2.3, 3.6, 6.4), (5, 7.5, 10.5))
        if top > 2.3 and more > 0: ST.posture(sk, R, hip, -np.radians(more) * 1.2, 0.)
    def sooner(R, hip, faster=1.6):
        """Out of a stand they lean for half a second before a foot leaves the ground. Who has pressed a key waits for it: what comes before is cut off, the lean goes quicker, and so does, less and less, the way up to his speed."""
        p = ST.root(sk, R, hip)[0]; v = np.linalg.norm(np.gradient(p, axis=0), axis=1) * FPS; a = int(np.argmax(v > .06)); con = ground(sk, R.copy(), hip.copy()); up = a + int(np.argmin(con[a:].all(1))); full = max(up + 6, a + int(np.argmax(v[a:] > .85 * np.percentile(v[a:a + 90], 80))))
        r = np.interp(np.arange(a, len(R)), (up - 2, up + 3, full, full + 5), (faster, 1.3, 1.15, 1)); t = np.concatenate([[0], np.cumsum(1 / r[:-1])]) / FPS; n = len(r) - 1; return timed(R, hip, [*((a + k, t[k]) for k in range(0, n - 2, 2)), (a + n, t[n])])
    def brisk(R, hip, most=1.5):
        """A sharp turn takes them a second and a half. A player wants it in one: the slow middle goes up to so much quicker, but never so that he would be faster than before it."""
        v = speed(hip); top = np.percentile(v[8:-8], 75); r = gaussian_filter1d(np.clip(top / np.maximum(v, .1), 1, most), 3); r[:12] = r[-12:] = 1; t = np.concatenate([[0], np.cumsum(2 / (r[1:] + r[:-1]))]) / FPS
        slow = np.flatnonzero(v[8:-8] < .93 * top) + 8; a, b = max(0, slow[0] - 20), min(len(R), slow[-1] + 26)   # of the run before and after it only some steps
        R, hip = timed(R, hip, [*zip(range(0, len(R) - 3, 3), t[:-3:3]), (len(R) - 1, t[-1])]); a, b = int(t[a] * FPS), int(t[b - 1] * FPS); return R[a:b], hip[a:b]
    def way(R, hip, m=16):
        """The way over the ground and where he faces, as if the clip went on beyond both ends: smoothed over an end they would slow down there."""
        k = np.arange(1, m + 1)[:, None]; flat = [1, 0, 1]; long = np.concatenate([hip[0] - (hip[4] - hip[0]) / 4 * flat * k[::-1], hip, hip[-1] + (hip[-1] - hip[-5]) / 4 * flat * k]); return [x[m:m + len(R)] for x in ST.root(sk, R[np.clip(np.arange(-m, len(R) + m), 0, len(R) - 1)], long)]
    def ring(R, hip):
        """One whole round of steps out of the middle of an even way, the one whose end fits best to its beginning: six times over. Of them the inner four are kept."""
        p, yaw = way(R, hip); X = sk.fk(R, hip) - np.stack([p[:, 0], 0 * yaw, p[:, 1]], 1)[:, None]; X = np.einsum('fji,fkj->fki', rot('y', yaw), X).reshape(len(R), -1); m = len(R) // 2
        gap = lambda a, n: np.abs(X[a:a + 2] - X[a + n:a + n + 2]).mean(); far = [np.mean([gap(a, n) for a in range(m - 40, m + 40, 4)]) for n in range(14, 48)]; n = 14 + next(i for i in range(1, 33) if far[i] <= min(far[i - 1], far[i + 1]) and far[i] < 1.5 * min(far))
        a = min(range(m - 40, m + 40), key=lambda a: gap(a, n)); return (*ST.loop(R[a:a + n + 1].copy(), hip[a:a + n + 1].copy(), 6), n)
    def thrown(R, hip):
        """The rows in which he leaves the ground and is on it again, and how far down it went. Between them the hips are kept without the rise and fall of a thrown body: the game throws him itself."""
        h = gaussian_filter1d(hip[:, 1], 1); a, b = max(runs(np.gradient(np.gradient(h)) * FPS ** 2 < -6, 5), key=lambda r: r[1] - r[0]); up = feet(R, hip); mid = (a + b) // 2; top, floor = np.median(up[a - 6:a - 2]), np.median(up[b + 3:b + 7])
        off = next(i for i in range(mid, a - 5, -1) if up[i] < top + .03) + 1; on = next(i for i in range(mid, b + 5) if up[i] < floor + .03); s = np.arange(on - off + 1) / (on - off); low = np.where(np.arange(len(up)) < off, top, floor)
        low[off:on + 1] = top + (floor - top) * s + 9.81 * K / 2 * ((on - off) / FPS) ** 2 * s * (1 - s); hip[:, 1] -= low; return off, on, float(top - floor)
    def piece(name, v, yaw):
        """Which rows of it a finished clip is."""
        moves = int(np.argmax(v > .1)); top = np.percentile(v, 90)
        if name.endswith('_start'): return moves, int(np.argmax(v > .93 * top)) + 2
        if name.endswith('_stop'): b = len(v) - int(np.argmax(v[::-1] > .9 * top)); return b - 16, b + int(np.argmax(v[b:] < .06)) + 14
        done = np.abs(yaw - yaw[-30:].mean()); turned = int(np.argmax(np.abs(yaw - yaw[:5].mean()) > .05))
        if name.endswith('_walk'): return max(0, min(moves, turned) - 4), max(int(np.argmax(v > .8 * top)), len(v) - int(np.argmax(done[::-1] > .15))) + 2
        return max(0, turned - 6), len(v) - int(np.argmax(done[::-1] > .06)) + 12
    Q, parts, leaps, at = [], [], [], 0; J = json.load(open(f'{HERE}/../../../public/assets/characters/steps.json')); mean, std = np.array(J['mean']), np.array(J['std'])
    for name, tag, R, hip, events in all_made():
        cut, turn = None, 0
        if name.startswith(('go', 'chg', 'dash', 'off')) or name.endswith(('_start', '_to_walk')): R, hip = sooner(R, hip)
        if name.startswith(('back', 'about', 'cut', 'sweep')): R, hip = brisk(R, hip, dict(s=1.2, a=1.0).get(name[0], 1.2))
        v = speed(hip); p, yaw = way(R, hip); r0 = rock(R, hip); l0 = lean(R, hip, yaw)
        straight(R, hip, v, yaw)
        if name[2:] in ROUNDS: R, hip, turn = ring(R, hip); cut = slice(turn, 5 * turn)
        elif tag == 'crouch': ST.posture(sk, R, hip, -.18, 0., slow=True); low = np.flatnonzero(hip[:, 1] < .64); cut = slice(low[0] + 6, low[-1] - 6)
        elif name.startswith('m_') and tag != 'stand': cut = slice(*piece(name, v, yaw))
        air = thrown(R, hip) if name.startswith(('hop', 'edge')) else None
        con = ground(sk, R, hip, lift=(0, 0) if air else (0, .004)); p, yaw = way(R, hip); v = speed(hip); l1 = lean(R, hip, yaw)
        q, h, V, f = ST.moments(sk, R, hip, sk.fk(R, hip), p, yaw)
        if name.startswith(('back', 'about', 'cut')): con[:-2] &= con[2:]   # in a sharp turn the foot is let go a little sooner than it leaves the ground, or the body has gone too far from it
        if air:
            off, on, fall = air; con[off:on] = False; a, b = max(0, off - 22), min(len(R), on + 32); cut = slice(on - 9, max(on + 30, len(R) - int(np.argmax(v[::-1] > .9 * v[on]))))
            if tag == 'leap': Q.append([y[a:b] for y in (q, h, V, con, f)]); parts.append(dict(name=f'aj_{name}', from_=at, to=at + b - a, tag=tag, sec=0)); leaps.append({'from': at, 'off': at + off - a, 'on': at + on - a, 'to': at + b - a, 'v': round(float(v[off]), 2), 'last': round(float(v[on]), 2), 'fall': round(fall, 2)}); at += b - a; print(leaps[-1]); name, tag = f'down{name[3:]}', 'man'
        x = [y[cut or slice(None)] for y in (q, h, V, con, f)]; n = len(x[0]); Q.append(x)
        parts.append(dict(name=name if name.startswith('m_') else f'aj_{name}', from_=at, to=at + n, tag=tag, sec=0, round=turn)); at += n; u, y = (z[cut or slice(None)] for z in (v, yaw))
        print(f'{name:22s} {tag:6s} {n:5d} rows, round {turn:2d}, {u[0]:.2f} {np.percentile(u, 90):.2f} {u[-1]:.2f} m/s, turns {np.degrees(y[-1] - y[0]):5.0f}, rocks {r0:3.0f} > {rock(R, hip):3.0f}, leans {l0.mean():4.1f} > {l1.mean():4.1f}', flush=True)
    if not ONLY:
        Q, H, V, C, F = (np.concatenate(y) for y in zip(*Q)); G = np.clip((F - mean) / std * 28, -127, 127).round().astype('i1'); os.makedirs(OUT, exist_ok=True)
        with open(f'{OUT}/steps.bin', 'wb') as o: o.write(b''.join([ST.pack(Q), (H * 16384).round().astype('<i2').tobytes(), (V * 1024).round().astype('<i2').tobytes(), G.tobytes(), (C[:, 0] + 2 * C[:, 1]).astype('u1').tobytes()]))
        json.dump(dict(frames=at, parts=ST.name(parts), leaps=leaps), open(f'{OUT}/steps.json', 'w'), separators=(',', ':')); print(at, 'rows', round(at / FPS), 's', round(os.path.getsize(f'{OUT}/steps.bin') / 1e6, 2), 'MB')
