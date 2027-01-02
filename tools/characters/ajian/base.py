"""Ajian's movements (MIT) on the game's skeleton: asks their generator for clips or takes ready ones, puts them on our bones, holds feet and hands, cuts and re-times them, and writes the files that src/ajian/clips.ts reads.
Needs a clone of github.com/Ajian-Motion/ajian-motion at f2fcfed (AJIAN=<folder>, standard /tmp/ajian/repo) and a Python with numpy below 2.3 and scipy 1.14."""
import sys, os, json, copy
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.environ.get('AJIAN', '/tmp/ajian/repo'); OUT = f'{HERE}/../../../public/assets/characters/ajian'
sys.dont_write_bytecode = True; sys.path.insert(0, f'{HERE}/..')
import numpy as np
from scipy.ndimage import gaussian_filter1d
from motion import Skeleton, BODY, I, FPS, q2m, m2q, rot, unit, between, retarget, solve, runs, sides
sk = Skeleton(); S = np.diag([-1., 1, 1]); RIG = json.load(open(f'{REPO}/rig.json')); IDS, PAR, REST, NAMES = RIG['ids'], RIG['parent'], np.array(RIG['rest']), RIG['names']
K = .916   # a speed or length of theirs times K is ours, so ask for ours / K
TABLE = dict(Pelvis='hips', Spine='spine', Spine1='mid', Spine2='chest', Neck='neck', Head='head', **sides(dict(side=dict(L='left', R='right'), limb=dict(Clavicle='*Shoulder', UpperArm='*UpperArm', Forearm='*LowerArm', Hand='*Hand', Thigh='*UpperLeg', Calf='*LowerLeg', Foot='*Foot', Toe0='*Toes'))))
SIDE = dict(L='left', R='right')
_solve = None
def make(preset, **changes):
    """A clip from their generator. `preset`: an id of skills65/presets.json, or '@' and one of inputs.json. Lists are allowed, which their command line refuses."""
    global _solve
    if _solve is None:
        sys.path[:0] = [f'{REPO}/skills65', REPO]; import solve as s; _solve = s
        def parameters(key, ch):
            c = copy.deepcopy((s.INPUTS[key[1:]] if key[0] == '@' else s.CATALOG[key])['params'])
            for k, v in ch.items():
                if k not in c: raise KeyError(f'{key} has no setting {k}: {sorted(c)}')
                c[k] = v
            return c
        s.parameters = parameters
    return json.loads(json.dumps(_solve.clip(preset, changes), default=_solve.as_json))
def ready(id): return json.load(open(f'{REPO}/Motions/JSON/{id}.json'))
class Theirs:
    """Their clip at 30 a second in our frame: +x is the left, +z ahead. R, P: turns and places of their joints, in their size."""
    def __init__(s, d, fps=FPS):
        x = np.array(d['poses'], float); n = len(x); T = np.arange(0, d['duration'] + 1e-6, 1 / fps); t = np.linspace(0, d['duration'], n); i = np.clip(np.searchsorted(t, T, 'right') - 1, 0, n - 2); w = ((T - t[i]) / (t[i + 1] - t[i]))[:, None]
        q = x[:, 3:].reshape(n, -1, 4); a, b = q[i], q[i + 1]; b = b * np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); L = q2m(unit(a * (1 - w[:, None]) + b * w[:, None])); root = x[i, :3] * (1 - w) + x[i + 1, :3] * w; W = {0: np.broadcast_to(np.eye(3), (len(T), 3, 3))}; P = {}
        for k, j in enumerate(IDS): p = PAR[j]; W[j] = W[p] @ L[:, k]; P[j] = root if j == 1 else P[p] + np.einsum('fij,j->fi', W[p], REST[j] - REST[p])
        R = S @ np.stack([W[j] for j in IDS], 1) @ S; P = np.stack([P[j] for j in IDS], 1) * [-1, 1, 1]; p0 = np.array([REST[j] for j in IDS]) * [-1, 1, 1]
        a, c = NAMES.index('spine'), NAMES.index('chest'); qa, qc = m2q(R[:, a]), m2q(R[:, c]); mid = q2m(unit(qa * np.where((qa * qc).sum(-1, keepdims=True) < 0, -1, 1) + qc))
        s.names = NAMES + ['mid']; s.R = np.concatenate([R, mid[:, None]], 1); s.P = np.concatenate([P, P[:, a:a + 1]], 1); s.p0 = np.concatenate([p0, p0[a:a + 1]]); s.R0 = np.broadcast_to(np.eye(3), (len(s.names), 3, 3)); s.d = d; s.k = None
    def __getitem__(s, k): return getattr(s, k)
    def at(s, joint): return s.P[:, s.names.index(joint)] * s.k
    def rest(s, joint): return s.p0[s.names.index(joint)] * s.k
    def prop(s, name):
        """Places and turns of one of their things, thirty a second, in our frame and size: xyz, xyzw."""
        X = np.array(s.d['props'][name]['xyz_xyzw'], float); u = np.clip(np.arange(len(s.R)) / FPS / s.d['duration'], 0, 1) * (len(X) - 1); i = np.minimum(u.astype(int), max(0, len(X) - 2)); w = (u - i)[:, None]; a, b = X[i], X[np.minimum(i + 1, len(X) - 1)].copy()
        b[:, 3:] *= np.where((a[:, 3:] * b[:, 3:]).sum(1, keepdims=True) < 0, -1, 1); X = (a * (1 - w) + b * w) * [-1, 1, 1, 1, -1, -1, 1]; X[:, 3:] = unit(X[:, 3:]); X[:, :3] *= s.k; return X
def hung(R, hip, k=.25):
    """On our skeleton the legs hang on the lowest bone of the back, on theirs on the hips: with the turn of their back our hips would rock twice as far as theirs."""
    X = sk.fk(R, hip); feet = {s: X[:, I[f'{s}_Foot']].copy() for s in 'LR'}; mid = X[:, I['L_Thigh']] + X[:, I['R_Thigh']]; i = I['Spine']
    a, b = m2q(R[:, 0] @ sk.R0[0].T), m2q(R[:, i] @ sk.R0[i].T); b *= np.where((a * b).sum(-1, keepdims=True) < 0, -1, 1); R[:, i] = q2m(unit(a * (1 - k) + b * k)) @ sk.R0[i]
    X = sk.fk(R, hip); hip += (mid - X[:, I['L_Thigh']] - X[:, I['R_Thigh']]) / 2
    for s in 'LR': solve(sk, R, hip, s, feet[s])
def body(d):
    """R (rows, 22, 3, 3) and hip (rows, 3) on our skeleton, the balls of the feet where theirs are, and their clip."""
    t = Theirs(d); R, hip, t.k = retarget(sk, t, TABLE); up = sk.p0[I['L_Toe0'], 1] - t.rest('leftToes')[1]; hip[:, 1] += sk.p0[I['L_Foot'], 1] - t.rest('leftFoot')[1]
    for s, n in SIDE.items(): X = sk.fk(R, hip); solve(sk, R, hip, s, X[:, I[s + '_Foot']] + t.at(n + 'Toes') + [0, up, 0] - X[:, I[s + '_Toe0']])
    hung(R, hip); return R, hip, t
def reach(R, hip, s, goal, w=None):
    """Two-bone reach of an arm: the wrist to `goal` (rows, 3) as far as `w` (rows) says; the hand keeps its turn. Returns how far it stays away. Their shoulders are 20 cm lower than ours, so whatever a hand touches needs this."""
    X = sk.fk(R, hip); a, b, c = (I[f'{s}_{n}'] for n in ('UpperArm', 'Forearm', 'Hand')); U, E, Z = X[:, a], X[:, b], X[:, c]; l1, l2 = np.linalg.norm(sk.off[b]), np.linalg.norm(sk.off[c])
    if w is not None: goal = Z + (goal - Z) * np.asarray(w)[:, None]
    v = goal - U; L = np.clip(np.linalg.norm(v, axis=1, keepdims=True), .08, (l1 + l2) * .998); v = unit(v); ca = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); pole = E - U; pole = unit(pole - v * (pole * v).sum(1, keepdims=True) + 1e-6)
    e = U + v * l1 * ca + pole * l1 * np.sqrt(1 - ca * ca); Q = between(E - U, e - U); R[:, a] = Q @ R[:, a]; R[:, b] = Q @ R[:, b]; R[:, b] = between(np.einsum('fij,fj->fi', Q, Z - E), U + v * L - e) @ R[:, b]
    return np.linalg.norm(sk.fk(R, hip)[:, c] - goal, axis=1)
def wrist(t, s):
    """Where our wrist belongs so that our palm is where theirs is."""
    n = SIDE[s]; return t.at(n + 'Hand') + (t.at(n + 'MiddleProximal') - t.at(n + 'Hand')) * .1
def soft(m, wide=3): return gaussian_filter1d(np.asarray(m, float), wide, mode='nearest')
def even(q): s = np.sign((q[1:] * q[:-1]).sum(-1)); s[s == 0] = 1; q = q.copy(); q[1:] *= np.cumprod(s, 0)[..., None]; return q
def flip(R, hip):
    """Left and right changed over."""
    o = [I[b.replace('L_', 'R_') if b[:2] == 'L_' else b.replace('R_', 'L_') if b[:2] == 'R_' else b] for b in BODY]; D = np.einsum('fbij,bkj->fbik', R, sk.R0)[:, o]; return np.einsum('fbij,bjk->fbik', S @ D @ S, sk.R0), hip * [-1, 1, 1]
def timed(R, hip, keys, *more):
    """Cut and re-timed: keys = [(row in the clip, second in the new one), ...], smooth between them. Further lists of rows go along."""
    from scipy.interpolate import PchipInterpolator
    a, b = zip(*keys); n = int(round(b[-1] * FPS)) + 1; u = np.clip(PchipInterpolator(b, a)(np.arange(n) / FPS), 0, len(R) - 1); i = np.minimum(u.astype(int), len(R) - 2); w = u - i; q = even(m2q(R))
    f = lambda A: A[i] + (A[i + 1] - A[i]) * w.reshape((-1,) + (1,) * (np.ndim(A) - 1)); return (q2m(unit(f(q))), f(hip), *(f(np.asarray(x, float)) for x in more))
def facing(R): h = R[:, 0] @ sk.R0[0].T @ np.array([0, 0, 1.]); return np.unwrap(np.arctan2(h[:, 0], h[:, 2]))
def spot(R, hip, way=None):
    """The clip on its spot, and the way it took: metres ahead, to his left, turn to the left. `way`: (x, z, yaw) for each row, standard: the smoothed hips."""
    if way is None: way = np.stack([soft(hip[:, 0], 5), soft(hip[:, 2], 5), soft(facing(R), 8)], 1)
    T = rot('y', -way[:, 2]); h = np.einsum('fij,fj->fi', T, hip - np.stack([way[:, 0], 0 * way[:, 0], way[:, 1]], 1)); c, s = np.cos(way[0, 2]), np.sin(way[0, 2]); d = way[:, :2] - way[0, :2]
    return T[:, None] @ R, h, np.stack([d[:, 0] * s + d[:, 1] * c, d[:, 0] * c - d[:, 1] * s, way[:, 2] - way[0, 2]], 1)
def feet(R, hip): """Lowest sole of each row, metres over the floor."""; X = sk.fk(R, hip); return np.minimum.reduce([X[:, I[f'{s}_{b}'], 1] - sk.p0[I[f'{s}_{b}'], 1] for s in 'LR' for b in ('Foot', 'Toe0')])
def save(name, clips):
    """clips = {name: dict(R=, hip=, way=?, loop=?, ...)}; further keys go into the list as they are. Writes <name>.bin and <name>.json."""
    rows, out, at = [], [], 0
    for n, c in clips.items():
        R, hip = c['R'], c['hip']; q = even(m2q(np.stack([R[:, 0]] + [np.swapaxes(R[:, sk.par[i]], -1, -2) @ R[:, i] for i in range(1, len(BODY))], 1))); rows.append(np.concatenate([np.round(q.reshape(len(q), -1) * 32767), np.round((hip - sk.p0[0]) * 1e4)], -1).astype('<i2'))
        x = {k: v for k, v in c.items() if k not in ('R', 'hip')}
        if 'way' in x: x['way'] = np.round(np.asarray(x['way']).ravel(), 4).tolist()
        out.append(dict(name=n, at=at, n=len(q), **x)); at += len(q)
    os.makedirs(OUT, exist_ok=True); open(f'{OUT}/{name}.bin', 'wb').write(np.concatenate(rows).tobytes()); json.dump(out, open(f'{OUT}/{name}.json', 'w'), separators=(',', ':')); print(name, len(out), 'clips', at, 'rows', os.path.getsize(f'{OUT}/{name}.bin') // 1024, 'KB')
def look(name, R, hip): """For /tmp/ajian/my/see.mjs and other pictures: bones and turns in the world."""; os.makedirs('/tmp/ajian/out/clips', exist_ok=True); json.dump(dict(bones=['Bip01_' + b for b in BODY], q=m2q(R).round(4).tolist(), p=hip.round(4).tolist(), props=[]), open(f'/tmp/ajian/out/clips/{name}.json', 'w'))
