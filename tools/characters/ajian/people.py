"""The people of the street with Ajian's movements (MIT): looped walks, ways of standing, and work on the pavement with the way of the tool. Writes people.bin|json and work.bin|json; src/ajian/people.ts and work.ts play them.
Ours are read from the game's own files (needs node), so that a skirt is opened no wider than ours opens it and the arms of those who stand stay ours."""
import subprocess, multiprocessing
from base import *
from motion import ground
def apart(key, c):
    """`make` in a process of its own: theirs knows one family of movements at a time."""
    with multiprocessing.get_context('fork').Pool(1) as p: return p.apply(make, (key,), c)
READ = '''const fs=require('fs'),f=process.argv[1],want=process.argv[2].split(','),b=fs.readFileSync(f),n=b.readUInt32LE(12),J=JSON.parse(b.subarray(20,20+n)),B=b.subarray(28+n);
import(process.argv[3]).then(async({MeshoptDecoder:M})=>{await M.ready;const V=J.bufferViews.map((v)=>{const e=v.extensions?.EXT_meshopt_compression;if(!e)return B.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength);const t=new Uint8Array(e.count*e.byteStride);M.decodeGltfBuffer(t,e.count,e.byteStride,B.subarray(e.byteOffset??0,(e.byteOffset??0)+e.byteLength),e.mode,e.filter);return t});
const acc=(i)=>{const a=J.accessors[i],v=V[a.bufferView],k={SCALAR:1,VEC3:3,VEC4:4}[a.type],w=a.componentType===5126?4:2,s=J.bufferViews[a.bufferView].byteStride||J.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride||k*w,o=[],d=new DataView(v.buffer,v.byteOffset);for(let r=0;r<a.count;r++)for(let c=0;c<k;c++){const p=(a.byteOffset??0)+r*s+c*w;o.push(w===4?d.getFloat32(p,true):d.getInt16(p,true)/32767)}return o};
const out={};for(const a of J.animations)if(want.includes(a.name))out[a.name]=a.channels.map((c)=>[J.nodes[c.target.node].name,c.target.path,acc(a.samplers[c.sampler].input),acc(a.samplers[c.sampler].output)]);console.log(JSON.stringify(out))})'''
WALKS = ['walk', 'run', 'sprint', 'scared_run', 'crouch_walk', 'idle', 'idle_look', 'walk_b', 'walk_fast', 'walk_f', 'walk_f2', 'walk_old', 'idle_b', 'idle_c', 'idle_f', 'idle_f2', 'idle_wait']
def read_ours():
    """Our clips at 30 a second: {name: (R, hip)}."""
    A = os.path.realpath(f'{HERE}/../../..'); lib = f'file://{A}/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js'; out = {}
    for f in ('anims.glb', 'anims2.glb'):
        for name, tracks in json.loads(subprocess.run(['node', '-e', READ, f'{A}/public/assets/characters/{f}', ','.join(WALKS), lib], capture_output=True, text=True, check=True).stdout).items():
            n = int(round(max(t[2][-1] for t in tracks) * FPS)) + 1; T = np.arange(n) / FPS; L = np.stack([sk.R0[b] if sk.par[b] < 0 else sk.R0[sk.par[b]].T @ sk.R0[b] for b in range(len(BODY))]); L = np.repeat(L[None], n, 0); hip = np.repeat(sk.p0[:1], n, 0)
            for bone, path, t, v in tracks:
                b = I.get(bone.replace('Bip01_', '').replace('Bip01 ', ''))
                if b is None: continue
                v = np.array(v).reshape(len(t), -1)
                if path == 'rotation': v = even(v); L[:, b] = q2m(unit(np.stack([np.interp(T, t, c) for c in v.T], 1)))
                elif path == 'translation' and b == 0: hip = np.stack([np.interp(T, t, c) for c in v.T], 1)
            R = L.copy()
            for b in range(1, len(BODY)): R[:, b] = R[:, sk.par[b]] @ L[:, b]
            out[name] = (R, hip)
    return out
def gait(R, hip):
    """Speed, rounds and phase as measureGaits of look/library.ts finds them, and how far a skirt is opened."""
    X = sk.fk(R, hip)[:-1]; l, r = X[:, I['L_Foot']], X[:, I['R_Foot']]; d = l[:, 2] - r[:, 2]; amp = np.abs(d).max() * .4; up = d[-1] > 0; cyc = 0
    for k in range(2):
        cyc = 0
        for x in d:
            if not up and x > amp: up = True; cyc += 1
            elif up and x < -amp: up = False
    cyc = max(1, cyc); per = len(d) / cyc; i = int(np.argmax(d[:int(np.ceil(per))])); low = l[:-1, 1] < r[:-1, 1]; v = np.where(low, -np.diff(l[:, 2]), -np.diff(r[:, 2])) * FPS; v.sort()
    thigh = [X[:, I[f'{s}_Calf']] - X[:, I[f'{s}_Thigh']] for s in 'LR']; a = [np.degrees(np.arctan2(t[:, 2], -t[:, 1])) for t in thigh]; knee = max((X[:, I[f'{s}_Calf'], 1] - X[:, I[f'{s}_Thigh'], 1]).max() for s in 'LR')
    return dict(speed=round(float(v[int(len(v) * .55)]), 3), cycles=cyc, phase=round(i / per, 4)), dict(n=len(R), per=round(per / FPS, 2), open=round(float(np.abs(a[0] - a[1]).max())), ahead=round(float(max(map(np.max, a)))), back=round(float(min(map(np.min, a)))), knee=round(float(knee), 3), wide=round(float((l[:, 0] - r[:, 0]).mean()), 3), width=round(float(np.ptp(l[:, 0] - r[:, 0])), 3), ankles=round(float(np.linalg.norm(l - r, axis=1).max()), 2), hip=round(float(hip[:, 1].mean()), 3), lean=round(float(np.degrees(np.arctan2(X[:, I['Neck'], 2] - X[:, I['Pelvis'], 2], X[:, I['Neck'], 1] - X[:, I['Pelvis'], 1])).mean())))
def ahead(X):
    """Moments at which the left foot is furthest before the right one, between two rows."""
    d = soft(X[:, I['L_Foot'], 2] - X[:, I['R_Foot'], 2], 1.2); e = []
    for i in range(1, len(d) - 1):
        if d[i] >= d[i - 1] and d[i] > d[i + 1] and d[i] > d.max() * .6: a, b, c = d[i - 1:i + 2]; e.append(i + (a - c) / (2 * (a - 2 * b + c)))
    return np.array(e)
def round_(R, hip, k, keep=None):
    """`k` double steps as one loop without a seam: every double step equally long in time and way, the last one melting into the one before the first; feet that stand go back at exactly the speed of the clip. Returns R, hip and the speed."""
    e = ahead(sk.fk(R, hip)); P = int(round(np.diff(e).mean())); N = k * P; best = None
    for j in range(1, len(e) - k):
        if e[j - 1] < 20 or e[j + k] > len(R) - 12: continue
        q = m2q(R[[int(round(e[j])), int(round(e[j + k]))]]); m = np.arccos(np.clip(np.abs((q[0] * q[1]).sum(-1)), 0, 1)).max()
        if best is None or m < best[0]: best = (m, j)
    j = best[1]; ev = e[j - 1:j + k + 1]; z = np.interp(ev, np.arange(len(hip)), soft(hip[:, 2], 4)); h = hip.copy(); h[:, 2] -= np.interp(np.arange(len(hip)), ev, z); h[:, 0] -= gaussian_filter1d(hip[:, 0], P / 2, mode='nearest'); yaw = gaussian_filter1d(facing(R), P, mode='nearest'); R = rot('y', -yaw)[:, None] @ R
    A, B = timed(R, h, [(x, i * P / FPS) for i, x in enumerate(ev)]); v = np.diff(z)[1:].mean() / P * FPS; f = np.arange(N); w = np.clip((f - (N - P)) / P, 0, 1); w = w * w * (3 - 2 * w); q = m2q(A); a, b = q[P + f], q[np.maximum(0, f + P - N)]; b = b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1)
    R, h = q2m(unit(a * (1 - w[:, None, None]) + b * w[:, None, None])), B[P + f] * (1 - w[:, None]) + B[np.maximum(0, f + P - N)] * w[:, None]
    return (*still(R, h, v), v)
def still(R, h, v):
    """The feet of a loop held to the ground, which goes back at `v`. One row more than the loop: the first again."""
    n = len(h); R, h = np.concatenate([R] * 3), np.concatenate([h] * 3); h[:, 2] += v / FPS * np.arange(3 * n); ground(sk, R, h, fast=max(.3, .17 * v)); h[:, 2] -= v / FPS * np.arange(3 * n); R, h = R[n:2 * n + 1], h[n:2 * n + 1]; R[-1], h[-1] = R[0], h[0]; return R, h
def slide(R, hip, v):
    """Metres a second that the ball of a foot moves over the ground while it stands, the middle and the worst."""
    X = sk.fk(R, hip); out = []
    for s in 'LR': t = X[:, I[f'{s}_Toe0']]; u = np.hypot(np.diff(t[:, 0]), np.diff(t[:, 2]) + v / FPS) * FPS; m = np.minimum(t[1:, 1], t[:-1, 1]) < sk.p0[I['L_Toe0'], 1] + .013; out.append(u[m])
    out = np.concatenate(out); return round(float(np.median(out)), 3), round(float(np.percentile(out, 90)), 3)
# the thighs hang on the lowest bone of the back, which stays theirs
TRUNK = [i for i, b in enumerate(BODY) if b not in ('Pelvis', 'Spine') and b[2:] not in ('Thigh', 'Calf', 'Foot', 'Toe0')]
def dress(R, k, ours):
    """Our trunk, arms and head over their steps, in step with them: for those whose bearing theirs do not have."""
    O = ours[0]; n = len(O) - 1; u = (np.arange(len(R)) / ((len(R) - 1) / k) + gait(*ours)[0]['phase']) % 1 * n; i = u.astype(int) % n; w = (u - np.floor(u))[:, None, None]; q = even(m2q(O)); q = q2m(unit(q[i] * (1 - w) + q[i + 1] * w)); q = np.einsum('ij,fbjk->fbik', rot('y', -float(facing(O).mean())), q); R[:, TRUNK] = q[:, TRUNK]
def straighten(R, deg):
    """The trunk leans `deg` less far ahead."""
    for i in TRUNK: R[:, i] = rot('x', np.radians(-deg * dict(Spine1=.7, Head=.4).get(BODY[i], 1))) @ R[:, i]
"""name: preset, its settings (speed in ours), double steps in the loop, whose trunk, degrees less lean"""
LOOPS = dict(
    walk=('move/firstwalk', dict(speed=1.24), 3, None, 0), walk_b=('move/firstwalk', dict(speed=1.38, seed=71, stride_width=1.3, arm=.8), 3, None, 0), walk_fast=('move/firstwalk', dict(speed=1.5, seed=305), 3, None, 0),
    walk_f=('move/firstwalk', dict(speed=1.2, tempo=1.15, stride_width=.7, seed=88, arm=.8), 3, None, 0), walk_f2=('move/firstwalk', dict(speed=.88, tempo=1.15, stride_width=.8, seed=42, arm=.65), 3, None, 0), walk_old=('move/firstwalk', dict(speed=.78, tempo=1.05, stride_width=1.5, seed=9), 2, 'walk_old', 0),
    run=('move/naturalRun', dict(speed=2.9), 3, None, 0), sprint=('move/naturalRun', dict(speed=5.6), 3, None, 4), scared_run=('move/naturalRun', dict(speed=4.65, seed=12), 3, 'scared_run', 0), crouch_walk=('balance/DuckWalk', dict(speed=1.1, level=.67, low_time=8), 3, 'crouch_walk', 0))
def walks(O):
    out = {}
    for name, (key, c, k, whose, less) in LOOPS.items():
        c = dict(c, speed=c['speed'] / K, **({} if 'Duck' in key else dict(seconds=9 if 'walk' in key else 6))); R, hip, _ = body(apart(key, c))
        if 'Duck' in key: low = np.flatnonzero(hip[:, 1] < .625); R, hip = R[low[0] + 10:low[-1] - 10], hip[low[0] + 10:low[-1] - 10]
        R, hip, v = round_(R, hip, k)
        if whose: dress(R, k, O[whose])
        if less: straighten(R, less)
        g, m = gait(R, hip); print(name.ljust(12), 'theirs', round(v, 2), slide(R, hip, v), m); g0, m0 = gait(*O[name]); print(''.ljust(12), 'ours  ', g0['speed'], slide(*O[name], SPEED[name]), m0)
        out[name] = dict(R=R, hip=hip, loop=True, speed=round(v, 4), cycles=k, phase=g['phase']); look('aj4_' + name, R, hip)
    return out
"""Speeds our walks are known by, metres a second (manifest.json)."""
SPEED = dict(walk=.98, walk_b=1.35, walk_fast=1.44, walk_f=1.28, walk_f2=.86, walk_old=.79, run=2.78, sprint=5.64, scared_run=5.7, crouch_walk=.82)
"""How those who stand shift their weight: metres of the hips to his left at seconds, in our clip's own length (None: the end)."""
STAND = dict(idle_b=501, idle_c=502, idle_f=503, idle_f2=504, idle_wait=505, idle_look=506)
def stands(O):
    """Legs and hips theirs, over our feet; trunk, arms and head ours."""
    out = {}
    for name, seed in STAND.items():
        A, h0 = O[name]; n = len(A); T = (n - 1) / FPS; r = np.random.default_rng(seed); side = r.choice([-1, 1]); t = [[0, .032 * side]]; x = 1.2
        while x < T - 2.7: t.append([round(x, 2), round(float(t[-1][1]), 3)]); side = -side; t.append([round(x + 1.5, 2), round(side * r.uniform(.022, .036), 3)]); x += 1.5 + r.uniform(1.8, 3.5)
        t += [[round(T - 1.2, 2), t[-1][1]], [round(T, 2), t[0][1]]]; X = sk.fk(A, h0); at = {s: X[:, I[f'{s}_Foot']].mean(0) for s in 'LR'}; wide = at['L'][0] - at['R'][0]
        R, hip, _ = body(apart('move/shift', dict(seconds=T + 1.5, seed=seed, stance=round(wide / K, 3), stagger=round((at['L'][2] - at['R'][2]) / K, 3), transfer=t, gaze=[[0, 0], [T, 0]]))); w = np.clip((np.arange(n) - (n - 31)) / 30, 0, 1); w = (w * w * (3 - 2 * w))
        mid = hip.mean(0); hip = hip - [mid[0], 0, mid[2]]; d = hip - hip.mean(0); q = even(m2q(R)); d = d[:n] * (1 - w[:, None]) + d[:1] * w[:, None]; q = unit(q[:n] * (1 - w[:, None, None]) + q[:1] * w[:, None, None]); R = q2m(q); B = A.copy(); D = R[:, 0] @ np.linalg.inv(sk.R0[0]); D = D @ np.linalg.inv(q2m(unit(m2q(D).mean(0)))); B[:, 0] = D @ np.repeat(A[:, 0].mean(0)[None], n, 0); U, _, Vt = np.linalg.svd(B[:, 0]); B[:, 0] = U @ Vt
        h = h0.mean(0) + d; flat = {s: A[:, [I[f'{s}_Foot'], I[f'{s}_Toe0']]].copy() for s in 'LR'}
        for s in 'LR':
            for b in ('Thigh', 'Calf'): B[:, I[f'{s}_{b}']] = D @ A[:, I[f'{s}_{b}']]
            solve(sk, B, h, s, X[:, I[f'{s}_Foot']]); B[:, [I[f'{s}_Foot'], I[f'{s}_Toe0']]] = flat[s]
        Y = sk.fk(B, h); print(name.ljust(10), 'hips move', np.ptp(h, 0).round(3), 'ours', np.ptp(h0, 0).round(3), 'feet off ours', max(np.abs(Y[:, I[f'{s}_Foot']] - X[:, I[f'{s}_Foot']]).max() for s in 'LR').round(4)); out[name] = dict(R=B, hip=h, loop=True); look('aj4_' + name, B, h)
    return out
def endless(R, hip, X, lo, hi, over=18):
    """The part between `lo` and `hi` seconds long that ends most nearly as it begins, as a loop: its last rows melt into those before its first. X: way of the tool."""
    A = np.concatenate([sk.fk(R, hip).reshape(len(R), -1), X[:, :3] * 3], 1); A = np.concatenate([A, np.gradient(A, axis=0) * 6], 1); best = min((float(np.square(A[i] - A[j]).mean()), i, j) for i in range(over, len(R) - int(lo * FPS)) for j in range(i + int(lo * FPS), min(len(R) - 2, i + int(hi * FPS))))
    i, j = best[1:]; f = np.arange(j - i); w = np.clip((f - (len(f) - over)) / over, 0, 1); w = w * w * (3 - 2 * w); k = np.maximum(0, i - len(f) + f); mix = lambda a, u: a[i:j] * (1 - u) + a[k] * u; q = even(m2q(R)); x = even(X[:, None, 3:])[:, 0]
    R, h = still(q2m(unit(mix(q, w[:, None, None]))), mix(hip, w[:, None]), 0); X = np.concatenate([mix(X[:, :3], w[:, None]), unit(mix(x, w[:, None]))], 1); return R, h, np.concatenate([X, X[:1]])
def palms(t, X, rows):
    """Where the palms lie on a tool (its own axes), or at rest in the clip: {side: (place, on the tool?)}."""
    M, out = q2m(X[:, 3:]), {}
    for s, n in SIDE.items(): p = .35 * t.at(n + 'Hand') + .65 * t.at(n + 'MiddleProximal'); own = np.einsum('fji,fj->fi', M, p - X[:, :3]); on = own[rows].std(0).max() < p[rows].std(0).max(); out[s] = (np.median((own if on else p)[rows], 0), on)
    return out
def hold(R, hip, X, P, w=None):
    """The palms led to where they belong; ours lies 8.5 cm beyond the wrist."""
    M = q2m(X[:, 3:]); far = []
    for s, (p, on) in P.items():
        goal = np.einsum('fij,j->fi', M, p) + X[:, :3] if on else np.repeat(p[None], len(R), 0)
        for _ in range(3): Z = sk.fk(R, hip); a = unit(Z[:, I[f'{s}_Hand']] - Z[:, I[f'{s}_Forearm']]); d = reach(R, hip, s, goal - a * .085, w)
        far.append(round(float(d[w > .99].max() if w is not None else d.max()), 3))
    return far
"""name: preset, settings, the tool in the hand, length of the loop in seconds"""
WORK = dict(
    aj_sweep=('yard/Broom', dict(cycles=12), '握杆', 4, 7), aj_rake=('yard/GardenMove', dict(cycles=8, change=0, move=0, turn=0), '握杆', 4, 9), aj_dough=('bench/Roll', dict(cycles=8), '擀面杖握柄', 3, 7),
    aj_pot=('hands/Pot', dict(height=.79 / K, rounds=8), '长柄木勺', 4, 7.5), aj_pump=('bench/Pedal', dict(cycles=8), '打气筒把手和活塞', 4, 7), aj_tray=('hands/Short', dict(height=.76 / K, rounds=8), '折叠布巾', 4.5, 8))
def works():
    out = {}; tidy = lambda P: {('grip' if on else 'rest') + s: p.round(3).tolist() for s, (p, on) in P.items()}
    for name, (key, c, tool, lo, hi) in WORK.items():
        R, hip, t = body(apart(key, c)); X = t.prop(tool); P = palms(t, X, slice(30, -30)); R, hip, X = endless(R, hip, X, lo, hi); far = hold(R, hip, X, P)
        print(name.ljust(9), len(R), 'rows, feet', slide(R, hip, 0), 'hands stay away', far, tidy(P), 'tool', X[:, :3].min(0).round(2), X[:, :3].max(0).round(2)); out[name] = dict(R=R, hip=hip, loop=True, tool=X.round(3).ravel().tolist(), **tidy(P)); look(name, R, hip)
    R, hip, t = body(apart('@crate', dict(height=0, destination=.5 / K, turn=30, departure=0, travel=1.2 / K, leave_turn=175, walk_off=1.6))); ground(sk, R, hip); X = t.prop('搬运箱'); P = palms(t, X, slice(60, 150)); on = [np.linalg.norm(np.einsum('fij,j->fi', q2m(X[:, 3:]), P[s][0]) + X[:, :3] - .35 * t.at(n + 'Hand') - .65 * t.at(n + 'MiddleProximal'), axis=1) < .02 for s, n in SIDE.items()]; on = np.flatnonzero(on[0] & on[1]); a, b = int(on[0]), int(on[-1]); w = np.interp(np.arange(len(R)), [a - 10, a, b, b + 7], [0, 1, 1, 0]); far = hold(R, hip, X, P, w); Y = sk.fk(R, hip)
    sl = [np.percentile((np.linalg.norm(np.diff(Y[:, I[s + '_Toe0']][:, [0, 2]], axis=0), axis=1) * FPS)[Y[1:, I[s + '_Toe0'], 1] < sk.p0[I['L_Toe0'], 1] + .01], [50, 90]).round(3).tolist() for s in 'LR']; R, hip, way = spot(R, hip)
    print('aj_crate ', len(R), 'rows, feet', sl, 'hands stay away', far, tidy(P), 'way', way[-1].round(2), 'held', a, b); out['aj_crate'] = dict(R=R, hip=hip, way=way, touch=[round(a / FPS, 2), round(b / FPS, 2)], tool=X[:b + 2].round(3).ravel().tolist(), **tidy(P)); look('aj_crate', R, hip); return out
if __name__ == '__main__':
    O = read_ours(); what = sys.argv[1:] or ['people', 'work']
    if 'people' in what: save('people', {**walks(O), **stands(O)})
    if 'work' in what: save('work', works())
